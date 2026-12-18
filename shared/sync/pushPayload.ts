import type { CloudEntry, CloudRow, CloudTable } from './mapping';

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
