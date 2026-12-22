import type { Db, SqlValue } from '@shared/persistence/db';
import { MIGRATIONS } from '../migrations';
import { TABLES_PARENT_FIRST, type TableName } from '@shared/persistence/rows';

/**
 * v27 testleri için: v26 şemasında (fiyat sütunları ana tablolarda, `order_id` yalnız eskiden olduğu yerde) boş veritabanı
 * açar ve bir v27 veritabanının satırlarını v26 biçiminde içine kopyalar (fiyat satırı ana satıra birleştirilir).
 * Böylece gerçekçi bir "tabletteki v26 verisi" testte elle yazılmadan üretilir.
 */
export function initV26(db: Db): void {
  for (let index = 0; index < 26; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 26');
}

type Row = Record<string, SqlValue>;

/** Fiyat tablosu -> ana tablo (v27). */
export const PRICE_TABLES: Readonly<Record<string, TableName>> = {
  order_prices: 'orders',
  layer_prices: 'product_layers',
  addon_prices: 'layer_addons',
  order_item_prices: 'order_items',
  fabric_prices: 'fabrics',
  variant_prices: 'product_variants',
};

const NOT_PRICE_COLUMNS = new Set(['id', 'firm_id', 'order_id', 'updated_at', 'deleted', 'sync_pending', 'sync_rev', 'sync_changed_at']);

/** `target` v26 şemasında ve boş olmalı; FK sırasına uyarak ebeveyn önce yazılır. */
export function copyAsV26(source: Db, target: Db): void {
  const priceOf = new Map<TableName, string>(Object.entries(PRICE_TABLES).map(([price, main]) => [main, price]));
  for (const table of TABLES_PARENT_FIRST) {
    if (table in PRICE_TABLES) continue;
    const targetColumns = new Set(target.all<{ name: string }>(`PRAGMA table_info(${table})`).map((column) => column.name));
    if (targetColumns.size === 0) continue; // v26'da olmayan tablo (v28 `brands`)
    const priceTable = priceOf.get(table);
    const prices = new Map<string, Row>();
    if (priceTable !== undefined) {
      for (const row of source.all<Row>(`SELECT * FROM ${priceTable}`)) prices.set(row.id as string, row);
    }
    for (const row of source.all<Row>(`SELECT * FROM ${table} ORDER BY rowid`)) {
      const merged: Row = { ...row };
      const price = prices.get(row.id as string);
      if (price !== undefined) {
        for (const [column, value] of Object.entries(price)) if (!NOT_PRICE_COLUMNS.has(column)) merged[column] = value;
      }
      const columns = Object.keys(merged).filter((column) => targetColumns.has(column));
      target.run(
        `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
        columns.map((column) => merged[column]),
      );
    }
  }
}
