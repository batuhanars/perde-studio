import type { Db } from '@shared/persistence/db';
import { buildState, type LiveRows, type PersistedState } from '@shared/persistence/buildState';
import { TABLE_COLUMNS, TABLES_PARENT_FIRST, type TableName, type TableRowMap } from '@shared/persistence/rows';

export type { PersistedState } from '@shared/persistence/buildState';

/** Yalnız `deleted = 0` satırlar; `sort_index`i olan tablolar onunla, diğerleri ekleniş sırasıyla. */
function selectLive<T extends TableName>(db: Db, table: T): TableRowMap[T][] {
  const columns = TABLE_COLUMNS[table] as readonly string[];
  const order = columns.includes('sort_index') ? 'sort_index, rowid' : 'rowid';
  return db.all<TableRowMap[T]>(`SELECT ${columns.join(', ')} FROM ${table} WHERE deleted = 0 ORDER BY ${order}`);
}

/**
 * Bütün kayıtları yükler, arşivliler dahil (K4): SQLite'tan okur, ağacı saf `buildState` kurar.
 */
export function loadAll(db: Db): PersistedState {
  const rows = Object.fromEntries(TABLES_PARENT_FIRST.map((table) => [table, selectLive(db, table)])) as unknown as LiveRows;
  return buildState(rows);
}

/**
 * En büyük sipariş numarası, SİLİNMİŞLER DAHİL (Teslim D-b): `deleted` filtresi
 * yok, tombstone satırı numarasıyla veritabanında durur. `loadAll`ın yanında
 * çağrılır; store bunu `orderNumberFloor` olarak tutar. Hiç sipariş yoksa 0.
 */
export function loadMaxOrderNumber(db: Db): number {
  return db.all<{ n: number | null }>('SELECT MAX(number) AS n FROM orders')[0]?.n ?? 0;
}
