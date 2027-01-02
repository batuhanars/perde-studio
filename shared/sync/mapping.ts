import type { PulledRow, PulledRows } from '../persistence/pulledRows';
import { SERVER_ONLY_COLUMNS, TABLE_COLUMNS, TABLES_PARENT_FIRST, type TableName, type TableRowMap } from '../persistence/rows';

/**
 * Yerel satır <-> bulut satırı eşlemesi (Senkron K4b-2, contract §4). SAF fonksiyonlar: Supabase import etmez,
 * ağa dokunmaz, veritabanı okumaz (`order_id` yerel satırda). Bulut sütunları:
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
  | 'brands'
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
 * Bir yerel satırın bulut karşılığı (v27: tek satır; `entries` dizisi motorla uyum için kaldı). Çözülemeyen JSON metni
 * satırı `invalid` yapar: tablet sunucuya göndermeden `rejected` listesine ekler.
 */
export type ToCloudResult = { ok: true; entries: CloudEntry[] } | { ok: false; detail: string };

/** `sync_pull` cevabı (K4a §4). Satırlarda `sync_txid` yok. */
export interface PulledPayload {
  cursor: string;
  server_now?: string;
  company_settings: CloudRow | null;
  /** `suppliers` yalnız web panelinin okuduğu tablodur (TD); tablet eşlemesi (`fromCloud`) yok sayar. */
  tables: Partial<Record<CloudTable | 'suppliers', CloudRow[]>>;
  /** Açık silme soruları (`parseSyncConflicts`); eski sunucuda yok. */
  conflicts?: unknown;
}

/**
 * Yerel tablolar bulutla bire bir (v27): her yerel tablo aynı adlı bulut tablosuna gider, fiyat bölme / birleştirme
 * yoktur. Tek ad farkı `shop_settings` -> `company_settings` (aşağıda, ayrı eşleme).
 */
const CLOUD_TABLES: readonly Exclude<TableName, 'shop_settings'>[] = TABLES_PARENT_FIRST.filter(
  (table): table is Exclude<TableName, 'shop_settings'> => table !== 'shop_settings',
);

/** Buluta gitmeyen, çekmede yerelde korunan sütunlar (§8.1.7). */
const LOCAL_ONLY: Readonly<Record<string, readonly string[] | undefined>> = {
  fabrics: ['last_used_at'],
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
  'cancelled_at',
  'completed_at',
  'on_hold_at',
  'customer_signed_at',
  'seller_signed_at',
  'reopened_at',
  'price_updated_at',
  'supply_ordered_at',
]);

/** Bulutta `time`: Postgres `14:00:00` döner, yerelde `HH:MM` tutulur. */
const TIME_COLUMNS: ReadonlySet<string> = new Set(['installation_time']);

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

/** Bir bulut tablosunun yerel karşılığı (ad aynı; `company_settings` -> `shop_settings`); reddedilen satırı yerel satıra bağlamak için. */
export function localTableFor(cloud: CloudTable | 'company_settings'): TableName {
  return cloud === 'company_settings' ? 'shop_settings' : cloud;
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
 * Bir yerel satırı bulut satırına çevirir. `fabrics.last_used_at` ve sunucu sütunları (`SERVER_ONLY_COLUMNS`) gitmez; `firm_id` ve `sync_*` zaten satırda yok.
 * `order_id` yerel satırdadır (v27), türetilmez. Çözülemeyen JSON metni satırı `invalid` yapar.
 */
export function toCloud<T extends TableName>(table: T, localRow: LocalRow<T>): ToCloudResult {
  const row = localRow as unknown as Record<string, unknown>;
  const deleted = row.deleted === 1;

  if (table === 'shop_settings') return { ok: true, entries: [toCloudSettings(row)] };

  const localOnly = LOCAL_ONLY[table] ?? [];
  const cloud: CloudRow = {};
  for (const column of TABLE_COLUMNS[table] as readonly string[]) {
    if (localOnly.includes(column) || SERVER_ONLY_COLUMNS.has(column)) continue;
    let value: unknown = row[column] ?? null;
    if (BOOLEAN_COLUMNS.has(column)) value = row[column] === 1;
    else if (JSON_COLUMNS.has(column)) {
      const parsed = parseJsonColumn(column, row[column], deleted);
      if (!parsed.ok) return { ok: false, detail: parsed.detail };
      value = parsed.value;
    }
    cloud[column] = value;
  }
  cloud.deleted = deleted;
  return { ok: true, entries: [{ table: table as CloudTable, id: row.id as string, row: cloud }] };
}

function fromCloudColumn(column: string, value: unknown): unknown {
  if (value === undefined) return null;
  if (BOOLEAN_COLUMNS.has(column)) return value === true ? 1 : 0;
  if (JSON_COLUMNS.has(column)) return value === null ? null : JSON.stringify(value);
  if (TIMESTAMP_COLUMNS.has(column)) return normalizeTimestamp(value);
  if (TIME_COLUMNS.has(column) && typeof value === 'string') return value.slice(0, 5);
  return value;
}

/**
 * `sync_pull` cevabını yerel satırlara çevirir; her bulut tablosu aynı adlı yerel tabloya (fiyat tabloları dahil)
 * olduğu gibi gider. `fabrics.last_used_at` `null` gelir; `applyPulledRows` yerel değeri korur. `company_id` yerele
 * yazılmaz. `company_settings` varsa `shop_settings` satırı olur.
 */
export function fromCloud(payload: PulledPayload): PulledRows {
  const out: Record<string, PulledRow<TableName>[]> = {};

  for (const table of CLOUD_TABLES) {
    const mains = payload.tables[table] ?? [];
    if (mains.length === 0) continue;
    const localOnly = LOCAL_ONLY[table] ?? [];
    out[table] = mains.map((cloudRow) => {
      const local: Record<string, unknown> = {};
      for (const column of TABLE_COLUMNS[table] as readonly string[]) {
        local[column] = localOnly.includes(column) ? null : fromCloudColumn(column, cloudRow[column]);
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
