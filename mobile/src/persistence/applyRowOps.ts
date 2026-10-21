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
 * Satır işlemlerini TEK işlemde yazar (contract §4). Upsert her zaman
 * `deleted = 0` ve `updated_at = now` yazar: geri alınan pencere böyle
 * dirilir. Tombstone satırı silmez, `deleted = 1` yapar (K5). `now`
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
        db.run(`UPDATE ${op.table} SET deleted = 1, updated_at = ? WHERE id = ?`, [now, op.id]);
      }
    }
  });
}
