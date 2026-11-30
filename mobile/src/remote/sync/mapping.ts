import type { PulledRow, PulledRows } from '../../persistence/applyRowOps';
import type { OrderIdIndex } from '../../persistence/orderIdIndex';
import { TABLE_COLUMNS, type TableName, type TableRowMap } from '../../persistence/rows';

/**
 * Yerel satır <-> bulut satırı eşlemesi (Senkron K4b-2, contract §4). SAF fonksiyonlar: Supabase import etmez,
 * ağa dokunmaz, veritabanı okumaz (`order_id` haritası parametre). Bulut sütunları:
 * `supabase/migrations/20261130000000_cloud_schema.sql`; yük biçimi K4a §3.1, çekme biçimi K4a §4.
 */

export type CloudTable =
  | 'customers'
  | 'orders'
  | 'order_prices'
  | 'order_items'
  | 'order_item_prices'
  | 'order_payments'
  | 'order_contracts'
  | 'rooms'
  | 'windows'
  | 'width_segments'
  | 'product_layers'
  | 'layer_prices'
  | 'layer_addons'
  | 'addon_prices'
  | 'rustik_attachments'
  | 'fabrics'
  | 'fabric_prices'
  | 'pleat_types'
  | 'product_variants'
  | 'variant_prices'
  | 'contract_clauses';

export type CloudRow = Record<string, unknown>;

/** Yerel satır + silinmişlik (SQLite `deleted` sütunu; verilmezse canlı). */
export type LocalRow<T extends TableName = TableName> = TableRowMap[T] & { deleted?: 0 | 1 };

/** Gönderilecek tek bulut satırı. `company_settings` için `table = 'company_settings'`, `id = null`. */
export interface CloudEntry {
  table: CloudTable | 'company_settings';
  id: string | null;
  row: CloudRow;
}

/**
 * Bir yerel satırın bulut karşılığı: ana satır + varsa fiyat satırı. Çözülemeyen JSON metni ya da bulunamayan
 * sipariş bağı satırı `invalid` yapar: tablet sunucuya göndermeden `rejected` listesine ekler.
 */
export type ToCloudResult = { ok: true; entries: CloudEntry[] } | { ok: false; detail: string };

/** `sync_pull` cevabı (K4a §4). Satırlarda `sync_txid` yok. */
export interface PulledPayload {
  cursor: string;
  server_now?: string;
  company_settings: CloudRow | null;
  tables: Partial<Record<CloudTable, CloudRow[]>>;
}

type OrderScope = 'self' | 'row' | 'index' | 'none';

interface TableSpec {
  cloud: CloudTable;
  /**
   * `self`: ana satır siparişin kendisi (bulut ana satırında `order_id` yok, fiyat satırında `order_id = id`);
   * `row`: yerel satırda `order_id` var; `index`: yok, `order_id` haritasından türetilir; `none`: siparişe bağlı değil.
   */
  scope: OrderScope;
  /** `scope = 'index'` ise haritanın hangi tablosu. */
  index?: keyof OrderIdIndex;
  price?: { table: CloudTable; columns: readonly string[] };
  /** Buluta gitmeyen, çekmede yerelde korunan sütunlar (§8.1.7). */
  localOnly?: readonly string[];
}

const SPECS: { [T in TableName]: TableSpec | null } = {
  customers: { cloud: 'customers', scope: 'none' },
  orders: {
    cloud: 'orders',
    scope: 'self',
    price: {
      table: 'order_prices',
      columns: ['discount', 'discount_percent', 'discount_divisor', 'discount_includes_items', 'deposit', 'deposit_method'],
    },
  },
  order_items: { cloud: 'order_items', scope: 'row', price: { table: 'order_item_prices', columns: ['unit_price'] } },
  order_payments: { cloud: 'order_payments', scope: 'row' },
  order_contracts: { cloud: 'order_contracts', scope: 'row' },
  rooms: { cloud: 'rooms', scope: 'row' },
  windows: { cloud: 'windows', scope: 'index', index: 'windows' },
  width_segments: { cloud: 'width_segments', scope: 'index', index: 'width_segments' },
  product_layers: {
    cloud: 'product_layers',
    scope: 'index',
    index: 'product_layers',
    price: { table: 'layer_prices', columns: ['unit_price'] },
  },
  rustik_attachments: { cloud: 'rustik_attachments', scope: 'index', index: 'rustik_attachments' },
  layer_addons: {
    cloud: 'layer_addons',
    scope: 'index',
    index: 'layer_addons',
    price: { table: 'addon_prices', columns: ['unit_price'] },
  },
  fabrics: {
    cloud: 'fabrics',
    scope: 'none',
    price: { table: 'fabric_prices', columns: ['unit_price', 'price_updated_at'] },
    localOnly: ['last_used_at'],
  },
  pleat_types: { cloud: 'pleat_types', scope: 'none' },
  product_variants: { cloud: 'product_variants', scope: 'none', price: { table: 'variant_prices', columns: ['unit_price'] } },
  contract_clauses: { cloud: 'contract_clauses', scope: 'none' },
  shop_settings: null, // company_settings: ayrı eşleme (aşağıda)
};

/** Yerel `0/1` <-> bulut `boolean`. */
const BOOLEAN_COLUMNS: ReadonlySet<string> = new Set(['quantity_manual', 'included', 'discount_includes_items']);

/** Yerel JSON metni <-> bulut `jsonb`. */
const JSON_COLUMNS: ReadonlySet<string> = new Set(['options', 'snapshot', 'customer_signature', 'seller_signature']);

/** Bulutta `timestamptz`: Postgres başka biçimde döner (`+00:00`, mikrosaniye), yerelde ISO `...sssZ` tutulur. */
const TIMESTAMP_COLUMNS: ReadonlySet<string> = new Set([
  'created_at',
  'archived_at',
  'order_date',
  'locked_at',
  'customer_signed_at',
  'seller_signed_at',
  'reopened_at',
  'price_updated_at',
]);

/** `shop_settings` <-> `company_settings` ad eşlemesi (yerel -> bulut). Listede olmayanlar aynı ad. */
const SETTINGS_RENAMES: Readonly<Record<string, string>> = {
  shop_name: 'name',
  shop_address: 'address',
  shop_phone: 'phone',
  shop_logo: 'logo',
  shop_tax_office: 'tax_office',
  shop_tax_number: 'tax_number',
};

const SETTINGS_COLUMNS = (TABLE_COLUMNS.shop_settings as readonly string[]).filter((column) => column !== 'id');

/** Bir bulut tablosunun (ana ya da fiyat) yerel karşılığı; reddedilen satırı yerel satıra bağlamak için. */
export function localTableFor(cloud: CloudTable | 'company_settings'): TableName {
  if (cloud === 'company_settings') return 'shop_settings';
  for (const table of Object.keys(SPECS) as TableName[]) {
    const spec = SPECS[table];
    if (spec !== null && (spec.cloud === cloud || spec.price?.table === cloud)) return table;
  }
  throw new Error(`Bilinmeyen bulut tablosu: ${cloud}`);
}

function settingsCloudName(local: string): string {
  return SETTINGS_RENAMES[local] ?? local;
}

type JsonResult = { ok: true; value: unknown } | { ok: false; detail: string };

function parseJsonColumn(column: string, text: unknown, deleted: boolean): JsonResult {
  if (text === null || text === undefined) return { ok: true, value: null };
  if (typeof text !== 'string') return { ok: false, detail: `${column}: metin değil` };
  // Tombstone kişisel alanları boşaltır (`snapshot = ''`); bulutta `snapshot` NOT NULL jsonb.
  if (text === '' && deleted) return { ok: true, value: column === 'snapshot' ? {} : null };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, detail: `${column}: JSON çözülemedi` };
  }
}

function normalizeTimestamp(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const time = Date.parse(value);
  return Number.isNaN(time) ? value : new Date(time).toISOString();
}

function toCloudSettings(row: Record<string, unknown>): CloudEntry {
  const cloud: CloudRow = {};
  for (const column of SETTINGS_COLUMNS) cloud[settingsCloudName(column)] = row[column] ?? null;
  // Boş ad göndermek sunucuda mevcut adı korur (K4a §3.4); yine de null gönder, boş metin değil.
  const name = cloud.name;
  if (typeof name === 'string' && name.trim() === '') cloud.name = null;
  return { table: 'company_settings', id: null, row: cloud };
}

/**
 * Bir yerel satırı bulut satır(lar)ına çevirir. `fabrics.last_used_at` gitmez. `firm_id` zaten satırda yok.
 * `order_id` yerelde olmayan tablolar için `orderIds` haritasından türetilir.
 */
export function toCloud<T extends TableName>(table: T, localRow: LocalRow<T>, orderIds: OrderIdIndex): ToCloudResult {
  const row = localRow as unknown as Record<string, unknown>;
  const deleted = row.deleted === 1;

  if (table === 'shop_settings') return { ok: true, entries: [toCloudSettings(row)] };

  const spec = SPECS[table] as TableSpec;
  const id = row.id as string;

  let orderId: string | null = null;
  if (spec.scope === 'self') orderId = id;
  else if (spec.scope === 'row') orderId = (row.order_id as string | null) ?? null;
  else if (spec.scope === 'index') orderId = orderIds[spec.index as keyof OrderIdIndex].get(id) ?? null;
  if (spec.scope !== 'none' && orderId === null) {
    return { ok: false, detail: `order_id bulunamadı (${table})` };
  }

  const priceColumns = spec.price?.columns ?? [];
  const main: CloudRow = {};
  const price: CloudRow = {};
  for (const column of TABLE_COLUMNS[table] as readonly string[]) {
    if (spec.localOnly?.includes(column)) continue;
    let value: unknown = row[column] ?? null;
    if (BOOLEAN_COLUMNS.has(column)) value = row[column] === 1;
    else if (JSON_COLUMNS.has(column)) {
      const parsed = parseJsonColumn(column, row[column], deleted);
      if (!parsed.ok) return { ok: false, detail: parsed.detail };
      value = parsed.value;
    }
    if (priceColumns.includes(column)) price[column] = value;
    else main[column] = value;
  }
  main.deleted = deleted;
  if (spec.scope === 'index') main.order_id = orderId;

  const entries: CloudEntry[] = [{ table: spec.cloud, id, row: main }];
  if (spec.price !== undefined) {
    const priceRow: CloudRow = { id, ...price, deleted };
    if (spec.scope !== 'none') priceRow.order_id = orderId;
    entries.push({ table: spec.price.table, id, row: priceRow });
  }
  return { ok: true, entries };
}

function fromCloudColumn(column: string, value: unknown): unknown {
  if (value === undefined) return null;
  if (BOOLEAN_COLUMNS.has(column)) return value === true ? 1 : 0;
  if (JSON_COLUMNS.has(column)) return value === null ? null : JSON.stringify(value);
  if (TIMESTAMP_COLUMNS.has(column)) return normalizeTimestamp(value);
  return value;
}

/**
 * `sync_pull` cevabını yerel satırlara çevirir; fiyat satırlarını ana satıra geri birleştirir. Eksik fiyat
 * satırı `null` fiyat olur (ana ve fiyat satırı hep aynı işlemde yazıldığı için aynı çekmede gelir). Ana satırı
 * olmayan fiyat satırı yok sayılır. `fabrics.last_used_at` `null` gelir; `applyPulledRows` yerel değeri korur.
 * `firm_id` / `company_id` yerele yazılmaz. `company_settings` varsa `shop_settings` satırı olur.
 */
export function fromCloud(payload: PulledPayload): PulledRows {
  const out: Record<string, PulledRow<TableName>[]> = {};

  for (const table of Object.keys(SPECS) as TableName[]) {
    const spec = SPECS[table];
    if (spec === null) continue;
    const mains = payload.tables[spec.cloud] ?? [];
    if (mains.length === 0) continue;

    const prices = new Map<string, CloudRow>();
    if (spec.price !== undefined) {
      for (const priceRow of payload.tables[spec.price.table] ?? []) prices.set(priceRow.id as string, priceRow);
    }

    out[table] = mains.map((cloudRow) => {
      const price = spec.price === undefined ? undefined : prices.get(cloudRow.id as string);
      const local: Record<string, unknown> = {};
      for (const column of TABLE_COLUMNS[table] as readonly string[]) {
        if (spec.localOnly?.includes(column)) local[column] = null;
        else if (spec.price?.columns.includes(column)) local[column] = fromCloudColumn(column, price?.[column]);
        else local[column] = fromCloudColumn(column, cloudRow[column]);
      }
      return { row: local as unknown as TableRowMap[TableName], deleted: cloudRow.deleted === true };
    });
  }

  if (payload.company_settings !== null && payload.company_settings !== undefined) {
    const cloud = payload.company_settings;
    const local: Record<string, unknown> = { id: 'shop' };
    for (const column of SETTINGS_COLUMNS) local[column] = fromCloudColumn(column, cloud[settingsCloudName(column)]);
    out.shop_settings = [{ row: local as unknown as TableRowMap['shop_settings'], deleted: false }];
  }

  return out as PulledRows;
}
