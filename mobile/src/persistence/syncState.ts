import type { Db } from './db';
import { TABLE_COLUMNS, type TableName, type TableRowMap } from './rows';

/**
 * Yerel senkron durumunun okunması (Senkron K4b-3). Yalnız okur; işaretleri `applyRowOps.ts` yazar.
 */

/** Ebeveyn önce. Gönderimde tablo sırası sunucuda zaten sabit; burada yalnız okuma sırası. */
export const SYNC_TABLES: readonly TableName[] = [
  'customers',
  'fabrics',
  'pleat_types',
  'product_variants',
  'contract_clauses',
  'shop_settings',
  'orders',
  'order_contracts',
  'order_items',
  'order_payments',
  'rooms',
  'windows',
  'width_segments',
  'product_layers',
  'rustik_attachments',
  'layer_addons',
];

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

/** Yerelde canlı (`deleted = 0`) satırı olan en az bir tablo var mı (§6 durum ayrımı). */
export function hasLiveData(db: Db): boolean {
  return SYNC_TABLES.some((table) => db.all<{ one: number }>(`SELECT 1 AS one FROM ${table} WHERE deleted = 0 LIMIT 1`).length > 0);
}

export interface PendingSummary {
  /** Bekleyen satırların ait olduğu sipariş sayısı (sipariş altındakiler ve ödeme/sözleşme dahil). */
  pendingOrderCount: number;
  /** Bekleyen müşteri sayısı (müşteri değişikliği bir siparişe ait değildir). */
  pendingCustomerCount: number;
  /** Katalog (kumaş, pile, perde türü, sözleşme maddesi) ya da firma ayarı bekliyor. */
  pendingSettings: boolean;
  /** Bekleyen satırların en eski `sync_changed_at`'ı (3 gün bandı, K4c). */
  oldestPendingAt: string | null;
}

const ORDER_OF_ROW_SQL = `
SELECT id AS order_id FROM orders WHERE sync_pending = 1
UNION SELECT order_id FROM order_items WHERE sync_pending = 1
UNION SELECT order_id FROM order_payments WHERE sync_pending = 1
UNION SELECT order_id FROM order_contracts WHERE sync_pending = 1
UNION SELECT order_id FROM rooms WHERE sync_pending = 1
UNION SELECT r.order_id FROM windows w JOIN rooms r ON r.id = w.room_id WHERE w.sync_pending = 1
UNION SELECT r.order_id FROM width_segments s JOIN windows w ON w.id = s.window_id JOIN rooms r ON r.id = w.room_id WHERE s.sync_pending = 1
UNION SELECT r.order_id FROM product_layers p JOIN windows w ON w.id = p.window_id JOIN rooms r ON r.id = w.room_id WHERE p.sync_pending = 1
UNION SELECT r.order_id FROM layer_addons a JOIN product_layers p ON p.id = a.layer_id JOIN windows w ON w.id = p.window_id JOIN rooms r ON r.id = w.room_id WHERE a.sync_pending = 1
UNION SELECT r.order_id FROM rustik_attachments ra JOIN product_layers p ON p.id = ra.rustik_layer_id JOIN windows w ON w.id = p.window_id JOIN rooms r ON r.id = w.room_id WHERE ra.sync_pending = 1
`;

export function readPendingSummary(db: Db): PendingSummary {
  const orders = db.all<{ order_id: string }>(ORDER_OF_ROW_SQL).length;
  const customers = db.all<{ n: number }>('SELECT COUNT(*) AS n FROM customers WHERE sync_pending = 1')[0]?.n ?? 0;
  const settingsTables: TableName[] = ['shop_settings', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses'];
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
