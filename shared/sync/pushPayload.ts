import type { TableName, TableRowEntry } from '../persistence/rows';
import type { PushParents } from './pushParents';
import { toCloud, type CloudEntry, type CloudRow, type CloudTable, type LocalRow, type ToCloudResult } from './mapping';

/**
 * `sync_push` yükü (Web D2 §3): bulut satırı girdilerinden (`toCloud` çıktısı) yük kurar ve istemci zarfını (şema
 * sürümü + `client_id`) ekler. Tablet motoru ve web paneli aynı iki fonksiyonu kullanır. Saf: ağa dokunmaz.
 */
export interface PushPayload {
  company_settings?: CloudRow;
  /** `suppliers` yalnız web panelinden yazılır (TD). */
  tables: Partial<Record<CloudTable | 'suppliers', CloudRow[]>>;
  /** Üst kayıtların adı (`withPushParents`). */
  parents?: PushParents;
  /** Yalnız ilk toplu gönderim (yedekten gelen kayıtlar dahil): bulutta silinmiş iş geri gelebilir. */
  restore?: true;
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

/**
 * Yerel satır girdisi + silinmişlik (tombstone için `deleted: 1`). `before` (önceki yerel satır) verilirse satır var
 * olan bir satırın güncellemesidir: buluta yalnız `id` + değişen sütunlar gider (Web D2e; sunucu var olan satırda
 * yalnız gelen sütunları yazar, başka istemcinin değiştirdiği alan ezilmez). `before` yoksa tam satır (yeni satır).
 */
export type LocalRowEntry = TableRowEntry & { deleted?: 0 | 1; before?: TableRowEntry['row']; beforeDeleted?: 0 | 1 };

export type RowsPayloadResult = { ok: true; payload: PushPayload } | { ok: false; detail: string };

/**
 * Önceki ve sonraki bulut satırından kısmi satır: `id` her zaman, ayrıca değeri değişen sütunlar. Hiçbir sütun
 * değişmediyse `null` (gönderilecek bir şey yok). Dönüştürme kuralları `toCloud`dadır; burada yalnız fark seçilir.
 */
export function buildPartialRow(before: CloudRow, after: CloudRow): CloudRow | null {
  const partial: CloudRow = { id: after.id };
  let changed = false;
  for (const [column, value] of Object.entries(after)) {
    if (column === 'id') continue;
    if (JSON.stringify(before[column]) === JSON.stringify(value)) continue;
    partial[column] = value;
    changed = true;
  }
  return changed ? partial : null;
}

function cloudEntryOf(table: TableName, row: unknown, deleted: 0 | 1 | undefined): ToCloudResult {
  return toCloud(table, { ...(row as object), deleted } as unknown as LocalRow);
}

/**
 * Yerel satır girdilerinden (`flattenOrder`, `customerToRow` vb.) push yükü kurar: her satır `toCloud` ile bulut
 * satırına çevrilir (`before` varsa yalnız fark, bkz. `buildPartialRow`). Çözülemeyen satır (bozuk JSON) tüm yükü
 * `ok: false` yapar; kısmi yük gönderilmez.
 */
export function buildPushPayloadFromRows(rows: readonly LocalRowEntry[]): RowsPayloadResult {
  const entries: CloudEntry[] = [];
  for (const entry of rows) {
    const table = entry.table as TableName;
    const result = cloudEntryOf(table, entry.row, entry.deleted);
    if (!result.ok) return { ok: false, detail: result.detail };
    if (entry.before === undefined) {
      entries.push(...result.entries);
      continue;
    }
    const before = cloudEntryOf(table, entry.before, entry.beforeDeleted);
    if (!before.ok) return { ok: false, detail: before.detail };
    result.entries.forEach((after, index) => {
      const partial = buildPartialRow(before.entries[index]?.row ?? {}, after.row);
      if (partial !== null) entries.push({ ...after, row: partial });
    });
  }
  return { ok: true, payload: buildPushPayload(entries) };
}
