import type { TableName, TableRowEntry } from '../persistence/rows';
import { toCloud, type CloudEntry, type CloudRow, type CloudTable, type LocalRow } from './mapping';

/**
 * `sync_push` yükü (Web D2 §3): bulut satırı girdilerinden (`toCloud` çıktısı) yük kurar ve istemci zarfını (şema
 * sürümü + `client_id`) ekler. Tablet motoru ve web paneli aynı iki fonksiyonu kullanır. Saf: ağa dokunmaz.
 */
export interface PushPayload {
  company_settings?: CloudRow;
  tables: Partial<Record<CloudTable, CloudRow[]>>;
}

/** Sunucunun beklediği tam yük: `client_schema` (K5 kapısı) ve `client_id` (D2 kapısı, tutuş denetimi) zorunlu. */
export interface PushEnvelope extends PushPayload {
  client_schema: number;
  client_id: string;
}

export function buildPushPayload(entries: readonly CloudEntry[]): PushPayload {
  const payload: PushPayload = { tables: {} };
  for (const entry of entries) {
    if (entry.table === 'company_settings') payload.company_settings = entry.row;
    else (payload.tables[entry.table] ??= []).push(entry.row);
  }
  return payload;
}

export function withPushEnvelope(payload: PushPayload, envelope: { clientSchema: number; clientId: string }): PushEnvelope {
  return { ...payload, client_schema: envelope.clientSchema, client_id: envelope.clientId };
}

/** Yerel satır girdisi + silinmişlik (tombstone için `deleted: 1`). */
export type LocalRowEntry = TableRowEntry & { deleted?: 0 | 1 };

export type RowsPayloadResult = { ok: true; payload: PushPayload } | { ok: false; detail: string };

/**
 * Yerel satır girdilerinden (`flattenOrder`, `customerToRow` vb.) push yükü kurar: her satır `toCloud` ile bulut
 * satırına çevrilir. Çözülemeyen satır (bozuk JSON) tüm yükü `ok: false` yapar; kısmi yük gönderilmez.
 */
export function buildPushPayloadFromRows(rows: readonly LocalRowEntry[]): RowsPayloadResult {
  const entries: CloudEntry[] = [];
  for (const entry of rows) {
    const result = toCloud(entry.table as TableName, { ...entry.row, deleted: entry.deleted } as unknown as LocalRow);
    if (!result.ok) return { ok: false, detail: result.detail };
    entries.push(...result.entries);
  }
  return { ok: true, payload: buildPushPayload(entries) };
}
