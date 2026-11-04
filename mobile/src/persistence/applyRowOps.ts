import type { Db, SqlValue } from './db';
import type { RowOp } from './diff';
import { TABLE_COLUMNS, type TableName } from './rows';

function upsertSql(table: TableName): string {
  const columns = TABLE_COLUMNS[table] as readonly string[];
  const allColumns = [...columns, 'updated_at', 'deleted'];
  const updates = [...columns.filter((column) => column !== 'id'), 'updated_at', 'deleted']
    .map((column) => `${column} = excluded.${column}`)
    .join(', ');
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

function tombstoneSql(table: TableName): { sql: string; values: SqlValue[] } {
  const purge = TOMBSTONE_PURGE[table] ?? {};
  const assignments = Object.keys(purge).map((column) => `${column} = ?`);
  return {
    sql: `UPDATE ${table} SET ${['deleted = 1', 'updated_at = ?', ...assignments].join(', ')} WHERE id = ?`,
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
        db.run(upsertSql(op.table), [...values, now, 0]);
      } else {
        const { sql, values } = tombstoneSql(op.table);
        db.run(sql, [now, ...values, op.id]);
      }
    }
  });
}
