import type { CloudRow } from './mapping';
import type { PushPayload } from './pushPayload';

export interface PushParents {
  customers?: { id: string; name: string; phone: unknown; address: unknown }[];
  rooms?: { id: string; name: string }[];
}

export interface ParentLookup {
  customer: (id: string) => CloudRow | undefined;
  room: (id: string) => CloudRow | undefined;
}

function idsOf(rows: readonly CloudRow[] | undefined, column: string): string[] {
  const ids = (rows ?? []).filter((row) => row.deleted !== true).map((row) => row[column]);
  return [...new Set(ids.filter((id): id is string => typeof id === 'string'))];
}

const isNamed = (row: CloudRow | undefined): row is CloudRow => row !== undefined && typeof row.name === 'string' && row.name !== '';

/**
 * Gönderilen işlerin müşterisi ve pencerelerin odası: üst kayıt bu arada başka cihazda silindiyse (adı da temizlenir)
 * sunucu onu adıyla geri getirebilsin. Üst kayıt canlıysa sunucu bunlara bakmaz.
 */
export function withPushParents(payload: PushPayload, lookup: ParentLookup): PushPayload {
  const customers = idsOf(payload.tables.orders, 'customer_id')
    .map(lookup.customer)
    .filter(isNamed)
    .map((row) => ({ id: String(row.id), name: String(row.name), phone: row.phone ?? null, address: row.address ?? null }));
  const rooms = idsOf(payload.tables.windows, 'room_id')
    .map(lookup.room)
    .filter(isNamed)
    .map((row) => ({ id: String(row.id), name: String(row.name) }));
  if (customers.length === 0 && rooms.length === 0) return payload;
  return { ...payload, parents: { ...(customers.length > 0 && { customers }), ...(rooms.length > 0 && { rooms }) } };
}
