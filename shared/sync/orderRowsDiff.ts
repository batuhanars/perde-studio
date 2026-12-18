import { flattenOrder, type TableRowEntry } from '../persistence/rows';
import { tombstoneEntryOf } from '../persistence/tombstone';
import type { Order } from '../domain/order';
import type { LocalRowEntry } from './pushPayload';

/**
 * Sipariş değişikliğinin push satırları (Web D3): `before` ve `after` siparişi `flattenOrder` ile satırlara açar,
 * farkı çıkarır (tablet `diff.ts` ile aynı kural, kimlik tablo + id):
 * - yalnız sonrakinde olan satır: tam satır (yeni);
 * - ikisinde de olan ve değişen satır: `before` ile (yalnız değişen sütunlar gider);
 * - yalnız öncekinde olan satır: tombstone (`deleted`, kişisel sütunlar boş).
 * Saf; panel iş mantığı yazmaz, para/durum dönüşümünü `orderMoney.ts` yapar, buradan yalnız yazılacak satırlar çıkar.
 */
export function orderChangeRows(before: Order, after: Order): LocalRowEntry[] {
  const key = (entry: TableRowEntry) => `${entry.table}:${entry.id}`;
  const open = (order: Order): Map<string, TableRowEntry> => {
    const rows: TableRowEntry[] = [];
    flattenOrder(order, rows);
    return new Map(rows.map((entry) => [key(entry), entry]));
  };
  const was = open(before);
  const now = open(after);
  const out: LocalRowEntry[] = [];
  for (const [id, entry] of now) {
    const previous = was.get(id);
    if (previous === undefined) out.push(entry);
    else if (JSON.stringify(previous.row) !== JSON.stringify(entry.row)) out.push({ ...entry, before: previous.row });
  }
  for (const [id, entry] of was) {
    if (!now.has(id)) out.push(tombstoneEntryOf(entry));
  }
  return out;
}
