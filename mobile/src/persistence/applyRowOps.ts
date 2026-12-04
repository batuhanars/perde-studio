import type { Db, SqlValue } from './db';
import type { RowOp } from './diff';
import { TABLE_COLUMNS, TABLES_PARENT_FIRST, type TableName, type TableRowMap } from './rows';

function upsertSql(table: TableName): string {
  const columns = TABLE_COLUMNS[table] as readonly string[];
  // Senkron işaretleri (v26, K4b-1): yeni satır `sync_rev = 1`; var olan satırda artar, `sync_changed_at`
  // ilk bekleyen değişikliğin zamanında kalır. Bu kapıdan geçen her satır buluta gitmeyi bekler.
  const allColumns = [...columns, 'updated_at', 'deleted', 'sync_pending', 'sync_rev', 'sync_changed_at'];
  const updates = [
    ...[...columns.filter((column) => column !== 'id'), 'updated_at', 'deleted'].map((column) => `${column} = excluded.${column}`),
    'sync_pending = 1',
    `sync_rev = ${table}.sync_rev + 1`,
    `sync_changed_at = COALESCE(${table}.sync_changed_at, excluded.sync_changed_at)`,
  ].join(', ');
  return (
    `INSERT INTO ${table} (${allColumns.join(', ')}) VALUES (${allColumns.map(() => '?').join(', ')}) ` +
    `ON CONFLICT(id) DO UPDATE SET ${updates}`
  );
}

/**
 * Tombstone yazılırken aynı `UPDATE`te temizlenen kişisel alanlar (Teslim S2). Tombstone yalnız kimlik ve
 * silinme bilgisini taşır; TC, imza, sözleşme görüntüsü, müşteri adı/telefonu satırda ve `VACUUM INTO`
 * yedeğinde kalmaz. `NULL` yazılamayan `NOT NULL` sütunlar boş metne çekilir. Listede olmayan tablolar
 * bugünkü gibi yalnız `deleted = 1` olur. Migration v18 aynı eşlemeyi elle yazar (yayınlanmış migration kodu import etmez).
 *
 * Teslim Revize V5: serbest metin sütunları da eklendi (oda adı, pencere / parça / perde notu, aksesuar adı, model no).
 * Migration v19 aynı eşlemeyi bir kez eski silinmiş satırlara uygular. Canlı satıra dokunulmaz; geri alınan (dirilen)
 * satırı upsert bütün sütunlarıyla yeniden yazdığı için metin geri gelir.
 */
export const TOMBSTONE_PURGE: Partial<Record<TableName, Readonly<Record<string, '' | null>>>> = {
  order_contracts: {
    snapshot: '',
    customer_signature: null,
    customer_signed_at: null,
    seller_signature: null,
    seller_signed_at: null,
    customer_national_id: null,
    reopened_at: null,
  },
  customers: { name: '', phone: null, address: null },
  orders: { note: null, payment_terms: null, model_no: null },
  rooms: { name: '' },
  windows: { note: null },
  width_segments: { note: null },
  product_layers: { note: null },
  order_items: { name: '' },
};

/** `markPending`: yerel yazım (bekliyor işareti, `sync_rev` artar, parametre sırası: now, purge..., now, id); `false`: çekilen satır (now, purge..., id). */
function tombstoneSql(table: TableName, markPending: boolean): { sql: string; values: SqlValue[] } {
  const purge = TOMBSTONE_PURGE[table] ?? {};
  const assignments = Object.keys(purge).map((column) => `${column} = ?`);
  const sync = markPending
    ? ['sync_pending = 1', 'sync_rev = sync_rev + 1', 'sync_changed_at = COALESCE(sync_changed_at, ?)']
    : ['sync_pending = 0', 'sync_changed_at = NULL'];
  return {
    sql: `UPDATE ${table} SET ${['deleted = 1', 'updated_at = ?', ...assignments, ...sync].join(', ')} WHERE id = ?`,
    values: Object.values(purge),
  };
}

/**
 * Satır işlemlerini TEK işlemde yazar (contract §4). Upsert her zaman
 * `deleted = 0` ve `updated_at = now` yazar: geri alınan pencere böyle
 * dirilir. Tombstone satırı silmez, `deleted = 1` yapar (K5) ve kişisel alanları temizler (S2). `now`
 * parametre, test edilebilirlik için. Hata atarsa işlem geri sarılır ve
 * hata yeniden atılır.
 */
export function applyRowOps(db: Db, ops: readonly RowOp[], now: string): void {
  if (ops.length === 0) return;

  db.transaction(() => {
    for (const op of ops) {
      if (op.kind === 'upsert') {
        const row = op.row as unknown as Record<string, SqlValue>;
        const values = (TABLE_COLUMNS[op.table] as readonly string[]).map((column) => row[column]);
        db.run(upsertSql(op.table), [...values, now, 0, 1, 1, now]);
      } else {
        const { sql, values } = tombstoneSql(op.table, true);
        db.run(sql, [now, ...values, now, op.id]);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Çekilen satırlar (Senkron K4b-1): "tek yazım kapısı" ilkesinin ikinci ve son istisnası.

/** Buluttan gelen tek satır: yerel biçimde (eşleme `fromCloud` yapar) + silinmişlik. */
export interface PulledRow<T extends TableName> {
  row: TableRowMap[T];
  deleted: boolean;
}

export type PulledRows = { [T in TableName]?: readonly PulledRow<T>[] };

/** Ebeveyn önce (FK açık); fiyat tabloları ana tablolarından sonra, aynı kapıdan geçer. */
const PULL_ORDER: readonly TableName[] = TABLES_PARENT_FIRST;

/** Çekmede yerelde korunan sütunlar: güncellemede ve karşılaştırmada yok sayılır, yeni satırda satırdan gelir. */
const PULL_PRESERVED: Partial<Record<TableName, readonly string[]>> = {
  fabrics: ['last_used_at'],
};

/** Metin olarak saklanan JSON sütunları: karşılaştırma anahtar sırasından bağımsız (jsonb anahtarları yeniden sıralar). */
const JSON_TEXT_COLUMNS: ReadonlySet<string> = new Set(['options', 'snapshot', 'customer_signature', 'seller_signature']);

function canonicalJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(source).sort().map((key) => [key, canonicalJson(source[key])]));
  }
  return value;
}

function sameColumn(column: string, local: unknown, pulled: unknown): boolean {
  if (local === pulled) return true;
  if (JSON_TEXT_COLUMNS.has(column) && typeof local === 'string' && typeof pulled === 'string') {
    try {
      return JSON.stringify(canonicalJson(JSON.parse(local))) === JSON.stringify(canonicalJson(JSON.parse(pulled)));
    } catch {
      return false;
    }
  }
  return false;
}

function pulledUpsertSql(table: TableName): string {
  const columns = TABLE_COLUMNS[table] as readonly string[];
  const preserved = PULL_PRESERVED[table] ?? [];
  const allColumns = [...columns, 'updated_at', 'deleted', 'sync_pending', 'sync_rev', 'sync_changed_at'];
  const updates = [
    ...columns.filter((column) => column !== 'id' && !preserved.includes(column)).map((column) => `${column} = excluded.${column}`),
    'updated_at = excluded.updated_at',
    'deleted = 0',
    'sync_pending = 0',
    'sync_changed_at = NULL',
  ].join(', ');
  return (
    `INSERT INTO ${table} (${allColumns.join(', ')}) VALUES (${allColumns.map(() => '?').join(', ')}) ` +
    `ON CONFLICT(id) DO UPDATE SET ${updates}`
  );
}

/**
 * Çekilen satırları TEK işlemde yazar (contract §5.2 madde 3). Dönen sayı gerçekten değişen satır sayısı:
 * 0 ise çağıran store'ları yenilemez.
 *
 * - Yerel satır bekliyorsa (`sync_pending = 1`) dokunulmaz: yerel düzeltme sunucu hâliyle ezilmez.
 * - Silinmiş gelen satır: yerelde canlıysa tombstone (`TOMBSTONE_PURGE` dahil); yerelde yoksa ya da zaten
 *   silinmişse atlanır (çekmede hayalet tombstone üretilmez).
 * - Canlı gelen satır: yerelle içerik aynıysa atlanır (kendi gönderdiğimiz satır geri geldiğinde yazım yok);
 *   değilse upsert. Yazılan satırın `sync_pending = 0`, `sync_changed_at = NULL`; `sync_rev` dokunulmaz
 *   (yeni satırda 0).
 * - `touchedOrderIds` verilirse değişen satırların bağlı olduğu sipariş kimlikleri oraya eklenir (K5-4: açık
 *   ölçü ekranı yalnız kendi siparişi değiştiyse sıfırlanır).
 * - `PULL_PRESERVED` sütunlar (kumaşta `last_used_at`) yerelde kalır.
 */
export function applyPulledRows(db: Db, pulled: PulledRows, now: string, touchedOrderIds?: Set<string>): number {
  let changed = 0;
  /** Değişen satır bir siparişe aitse (siparişin kendisi ya da `order_id`si) o sipariş "dokunuldu" sayılır. */
  const touch = (table: TableName, row: Record<string, SqlValue>) => {
    if (touchedOrderIds === undefined) return;
    const orderId = table === 'orders' ? row.id : row.order_id;
    if (typeof orderId === 'string') touchedOrderIds.add(orderId);
  };
  db.transaction(() => {
    for (const table of PULL_ORDER) {
      const entries = pulled[table] as readonly PulledRow<TableName>[] | undefined;
      if (entries === undefined || entries.length === 0) continue;
      const columns = TABLE_COLUMNS[table] as readonly string[];
      const preserved = PULL_PRESERVED[table] ?? [];

      for (const entry of entries) {
        const row = entry.row as unknown as Record<string, SqlValue>;
        const existing = db.all<Record<string, SqlValue>>(
          `SELECT ${columns.join(', ')}, sync_pending, deleted FROM ${table} WHERE id = ?`,
          [row.id],
        )[0];

        if (existing !== undefined && existing.sync_pending === 1) continue;

        if (entry.deleted) {
          if (existing === undefined || existing.deleted === 1) continue;
          const { sql, values } = tombstoneSql(table, false);
          db.run(sql, [now, ...values, row.id]);
          changed += 1;
          touch(table, row);
          continue;
        }

        if (
          existing !== undefined &&
          existing.deleted === 0 &&
          columns.every((column) => preserved.includes(column) || sameColumn(column, existing[column], row[column]))
        ) {
          continue;
        }
        db.run(pulledUpsertSql(table), [...columns.map((column) => row[column]), now, 0, 0, 0, null]);
        changed += 1;
        touch(table, row);
      }
    }
  });
  return changed;
}

// ---------------------------------------------------------------------------
// Senkron işaretlerinin kendisi (K4b-3): içerik değil yalnız `sync_*` sütunları yazılır.

/**
 * Gönderim kabul edilince işareti kaldırır — YALNIZ `sync_rev` gönderim anındakiyle aynıysa (§5.1 madde 4:
 * gönderim sürerken yapılan düzeltme `sync_rev`i artırmıştır, işaret kalır, kayıp olmaz). Kaldırıldıysa `true`.
 */
export function clearSyncPendingIfRev(db: Db, table: TableName, id: string, rev: number): boolean {
  let cleared = false;
  db.transaction(() => {
    db.run(`UPDATE ${table} SET sync_pending = 0, sync_changed_at = NULL WHERE id = ? AND sync_rev = ? AND sync_pending = 1`, [id, rev]);
    cleared = db.all<{ n: number }>('SELECT changes() AS n')[0]?.n === 1;
  });
  return cleared;
}

/** Kullanıcı reddi "Tamam" deyince: satırın içeriği dokunulmaz, yalnız işaret kalkar (sunucu hâli sonraki çekmede ezebilir). */
export function clearSyncPending(db: Db, table: TableName, id: string): void {
  db.run(`UPDATE ${table} SET sync_pending = 0, sync_changed_at = NULL WHERE id = ?`, [id]);
}

/**
 * İlk yükleme hazırlığı (§6b): önce silinmiş satırların bekleme işareti kalkar (silinmişler gitmez, §8.2),
 * sonra canlı (`deleted = 0`) bütün satırlar işaretlenir. TEK işlemde.
 */
export function markLiveRowsPending(db: Db, now: string): void {
  db.transaction(() => {
    for (const table of PULL_ORDER) {
      db.run(`UPDATE ${table} SET sync_pending = 0, sync_changed_at = NULL WHERE deleted = 1`, []);
      db.run(
        `UPDATE ${table} SET sync_pending = 1, sync_rev = sync_rev + 1, sync_changed_at = COALESCE(sync_changed_at, ?) WHERE deleted = 0`,
        [now],
      );
    }
  });
}

/** Yerelde canlı veri yokken (yeni cihaz) biriken silinmiş-satır işaretleri boşuna gitmesin. */
export function dropDeletedPending(db: Db): void {
  db.transaction(() => {
    for (const table of PULL_ORDER) {
      db.run(`UPDATE ${table} SET sync_pending = 0, sync_changed_at = NULL WHERE deleted = 1`, []);
    }
  });
}
