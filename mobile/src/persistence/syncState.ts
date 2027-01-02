import type { Db } from '@shared/persistence/db';
import { TABLE_COLUMNS, TABLES_PARENT_FIRST, type TableName, type TableRowMap } from '@shared/persistence/rows';

/**
 * Yerel senkron durumunun okunması (Senkron K4b-3). Yalnız okur; işaretleri `applyRowOps.ts` yazar.
 */

/** Ebeveyn önce. Gönderimde tablo sırası sunucuda zaten sabit; burada yalnız okuma sırası. */
export const SYNC_TABLES: readonly TableName[] = TABLES_PARENT_FIRST;

export interface PendingRow {
  table: TableName;
  row: TableRowMap[TableName] & { deleted: 0 | 1 };
  /** Okuma anındaki `sync_rev`; kabulde işaret yalnız bununla eşleşirse kalkar. */
  rev: number;
}

/** `sync_pending = 1` satırları (silinmişler dahil). `skip`: `table:id` anahtarları (reddedilip bekleyenler). */
export function selectPendingRows(db: Db, skip: ReadonlySet<string> = new Set()): PendingRow[] {
  const out: PendingRow[] = [];
  for (const table of SYNC_TABLES) {
    const columns = (TABLE_COLUMNS[table] as readonly string[]).join(', ');
    const rows = db.all<Record<string, unknown>>(
      `SELECT ${columns}, deleted, sync_rev FROM ${table} WHERE sync_pending = 1 ORDER BY rowid`,
    );
    for (const raw of rows) {
      if (skip.has(`${table}:${raw.id as string}`)) continue;
      const { sync_rev: rev, ...row } = raw;
      out.push({ table, row: row as unknown as PendingRow['row'], rev: rev as number });
    }
  }
  return out;
}

/** Gönderilen satırın bağlı olduğu canlı müşteri/oda (`withPushParents`). */
export function readParentRow(db: Db, table: 'customers' | 'rooms', id: string): Record<string, unknown> | undefined {
  const columns = table === 'customers' ? 'id, name, phone, address' : 'id, name';
  return db.all<Record<string, unknown>>(`SELECT ${columns} FROM ${table} WHERE id = ? AND deleted = 0`, [id])[0];
}

/** Yerelde canlı (`deleted = 0`) satırı olan en az bir tablo var mı (§6 durum ayrımı). */
export function hasLiveData(db: Db): boolean {
  return SYNC_TABLES.some((table) => db.all<{ one: number }>(`SELECT 1 AS one FROM ${table} WHERE deleted = 0 LIMIT 1`).length > 0);
}

export interface PendingSummary {
  /** Bekleyen satırların ait olduğu sipariş sayısı (sipariş altındakiler ve ödeme/sözleşme dahil). */
  pendingOrderCount: number;
  /** Bekleyen müşteri sayısı (müşteri değişikliği bir siparişe ait değildir). */
  pendingCustomerCount: number;
  /** Katalog (kumaş, pile, perde türü, sözleşme maddesi, kumaş ve tür fiyatı) ya da firma ayarı bekliyor. */
  pendingSettings: boolean;
  /** Bekleyen satırların en eski `sync_changed_at`'ı (3 gün bandı, K4c). */
  oldestPendingAt: string | null;
}

/** Sipariş altındaki bütün tablolar (v27: hepsinde `order_id` var, zincir gezilmez; fiyat tabloları dahil). */
export const ORDER_SCOPED_TABLES: readonly TableName[] = [
  'order_prices',
  'order_items',
  'order_item_prices',
  'order_payments',
  'order_contracts',
  'rooms',
  'windows',
  'width_segments',
  'product_layers',
  'layer_prices',
  'rustik_attachments',
  'layer_addons',
  'addon_prices',
];

const ORDER_OF_ROW_SQL = [
  'SELECT id AS order_id FROM orders WHERE sync_pending = 1',
  ...ORDER_SCOPED_TABLES.map((table) => `SELECT order_id FROM ${table} WHERE sync_pending = 1`),
].join(' UNION ');

export function readPendingSummary(db: Db): PendingSummary {
  const orders = db.all<{ order_id: string }>(ORDER_OF_ROW_SQL).length;
  const customers = db.all<{ n: number }>('SELECT COUNT(*) AS n FROM customers WHERE sync_pending = 1')[0]?.n ?? 0;
  const settingsTables: TableName[] = [
    'shop_settings',
    'brands',
    'fabrics',
    'fabric_prices',
    'pleat_types',
    'product_variants',
    'variant_prices',
    'contract_clauses',
  ];
  const settings = settingsTables.some(
    (table) => db.all<{ one: number }>(`SELECT 1 AS one FROM ${table} WHERE sync_pending = 1 LIMIT 1`).length > 0,
  );
  const oldest = db
    .all<{ at: string | null }>(
      SYNC_TABLES.map((table) => `SELECT MIN(sync_changed_at) AS at FROM ${table} WHERE sync_pending = 1`).join(' UNION ALL '),
    )
    .map((row) => row.at)
    .filter((at): at is string => at !== null)
    .sort()[0];
  return { pendingOrderCount: orders, pendingCustomerCount: customers, pendingSettings: settings, oldestPendingAt: oldest ?? null };
}

/** Canlı (silinmemiş) müşteri ve sipariş sayısı: ilk yükleme onay metni (Senkron K4c §5). Arşivdekiler dahil, silinmişler hariç. */
export function readLiveCounts(db: Db): { customers: number; orders: number } {
  const count = (table: 'customers' | 'orders') =>
    db.all<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE deleted = 0`)[0]?.n ?? 0;
  return { customers: count('customers'), orders: count('orders') };
}

/** Marka satırı henüz buluta gönderilmedi mi (tedarikçi bağı sunucuda marka ister). */
export function isBrandPending(db: Db, brandId: string): boolean {
  return db.all<{ one: number }>('SELECT 1 AS one FROM brands WHERE id = ? AND sync_pending = 1 LIMIT 1', [brandId]).length > 0;
}

/** Müşteri satırı henüz buluta gönderilmedi mi (randevu kaydı sunucuda müşteri ister). */
export function isCustomerPending(db: Db, customerId: string): boolean {
  return db.all<{ one: number }>('SELECT 1 AS one FROM customers WHERE id = ? AND sync_pending = 1 LIMIT 1', [customerId]).length > 0;
}
