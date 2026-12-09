import { DatabaseSync } from 'node:sqlite';

import type { Db } from '@shared/persistence/db';

/**
 * Testler için `Db` adaptörü: Node'un yerleşik `node:sqlite`'ı; yol verilmezse bellekte, verilirse dosyada
 * (contract K8). YALNIZ testler import eder. Gerçek SQL çalışır: `CHECK`'ler
 * ve FK'ler mock'lanmaz. `expoDb` ile aynı PRAGMA (`foreign_keys = ON`).
 */
export function openNodeDb(path?: string): Db {
  const database = new DatabaseSync(path ?? ':memory:');
  database.exec('PRAGMA foreign_keys = ON;');

  return {
    exec: (sql) => database.exec(sql),
    run: (sql, params) => {
      database.prepare(sql).run(...params);
    },
    all: <T>(sql: string, params: readonly (string | number | null)[] = []) =>
      database.prepare(sql).all(...params) as T[],
    transaction: (work) => {
      database.exec('BEGIN');
      try {
        work();
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
    close: () => database.close(),
  };
}
