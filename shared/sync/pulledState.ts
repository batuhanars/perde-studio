import type { PersistedState, LiveRows } from '../persistence/buildState';
import { buildState } from '../persistence/buildState';
import { TABLE_COLUMNS, TABLES_PARENT_FIRST, type TableName, type TableRowMap } from '../persistence/rows';
import { fromCloud, type PulledPayload } from './mapping';

/** Canlı satırları `sort_index`e göre kararlı sıralar (eşitlikte gelen sıra korunur); sütun yoksa gelen sıra kalır. */
function orderRows<T extends TableName>(table: T, rows: readonly TableRowMap[T][]): TableRowMap[T][] {
  if (!(TABLE_COLUMNS[table] as readonly string[]).includes('sort_index')) return [...rows];
  const keyed = rows.map((row, position) => ({ row, position, key: (row as unknown as { sort_index: number | null }).sort_index ?? 0 }));
  keyed.sort((a, b) => a.key - b.key || a.position - b.position);
  return keyed.map((entry) => entry.row);
}

/**
 * `sync_pull` cevabından tabletin gördüğü ağacı kurar (Web S2 §1a): eşle, silinmişleri at, `sort_index`'li tabloları
 * sırala, `buildState`'e ver. Tableti sıfırdan kurup buluttan çeken cihazın gördüğü sırayla aynıdır.
 */
export function stateFromPull(payload: PulledPayload): PersistedState {
  const pulled = fromCloud(payload);
  const live = Object.fromEntries(
    TABLES_PARENT_FIRST.map((table) => {
      const rows = (pulled[table] ?? []) as readonly { row: TableRowMap[typeof table]; deleted: boolean }[];
      return [table, orderRows(table, rows.filter((entry) => !entry.deleted).map((entry) => entry.row))];
    }),
  ) as unknown as LiveRows;
  return buildState(live);
}
