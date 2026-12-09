/**
 * Eski migration testleri için: v27'den sonra fiyat sütunları ayrı tablolarda (`order_prices`, `layer_prices`, ...).
 * Bu SELECT'ler ana satırı fiyat satırıyla birleştirip eski "tek tablo" görünümünü verir; eski testlerin
 * `discount` / `unit_price` beklentileri böylece "veri bire bir korunur" anlamını sürdürür.
 * `ORDER BY` / `WHERE` eklenecekse sütunlar tablo takma adıyla (`o.`, `p.`, `a.`, `f.`, `v.`, `i.`) yazılır.
 */
export const ORDERS_WITH_PRICES =
  'SELECT o.*, p.discount, p.discount_percent, p.discount_divisor, p.discount_includes_items, p.deposit, p.deposit_method FROM orders o LEFT JOIN order_prices p ON p.id = o.id';
export const LAYERS_WITH_PRICES =
  'SELECT p.*, lp.unit_price AS unit_price FROM product_layers p LEFT JOIN layer_prices lp ON lp.id = p.id';
export const ADDONS_WITH_PRICES =
  'SELECT a.*, ap.unit_price AS unit_price FROM layer_addons a LEFT JOIN addon_prices ap ON ap.id = a.id';
export const ITEMS_WITH_PRICES =
  'SELECT i.*, ip.unit_price AS unit_price FROM order_items i LEFT JOIN order_item_prices ip ON ip.id = i.id';
export const FABRICS_WITH_PRICES =
  'SELECT f.*, fp.unit_price AS unit_price, fp.price_updated_at AS price_updated_at FROM fabrics f LEFT JOIN fabric_prices fp ON fp.id = f.id';
export const VARIANTS_WITH_PRICES =
  'SELECT v.*, vp.unit_price AS unit_price FROM product_variants v LEFT JOIN variant_prices vp ON vp.id = v.id';

import type { Db } from '@shared/persistence/db';

type PricedTable = 'orders' | 'product_layers' | 'layer_addons' | 'order_items' | 'fabrics' | 'product_variants';

const VIEWS: Record<PricedTable, { view: string; priceTable: string }> = {
  orders: { view: ORDERS_WITH_PRICES, priceTable: 'order_prices' },
  product_layers: { view: LAYERS_WITH_PRICES, priceTable: 'layer_prices' },
  layer_addons: { view: ADDONS_WITH_PRICES, priceTable: 'addon_prices' },
  order_items: { view: ITEMS_WITH_PRICES, priceTable: 'order_item_prices' },
  fabrics: { view: FABRICS_WITH_PRICES, priceTable: 'fabric_prices' },
  product_variants: { view: VARIANTS_WITH_PRICES, priceTable: 'variant_prices' },
};

/**
 * Hem v27 öncesi hem sonrası şemada çalışır: fiyat tablosu varsa ana satır fiyatla birleştirilir (alt sorgu; \`suffix\`
 * sütunları takma adsız yazılır, ör. \`WHERE id = 'x' ORDER BY sort_index\`), yoksa tablo olduğu gibi okunur.
 */
export function withPrices<T = Record<string, number | string | null>>(db: Db, table: string, suffix = '', params: readonly (string | number | null)[] = []): T[] {
  const spec = (VIEWS as Record<string, { view: string; priceTable: string } | undefined>)[table];
  if (spec === undefined) return db.all<T>(`SELECT * FROM ${table} ${suffix}`, params);
  const { view, priceTable } = spec;
  const exists = db.all<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = ?", [priceTable])[0].n > 0;
  return db.all<T>(exists ? `SELECT * FROM (${view}) ${suffix}` : `SELECT * FROM ${table} ${suffix}`, params);
}
