import { openDatabaseSync } from 'expo-sqlite';

import type { Db } from './db';

/**
 * Üretim veritabanı dosyasının adı. Dizin DEĞİŞTİRİLMEZ: expo-sqlite'ın
 * varsayılan dizini (uygulama Documents altı) F1-11'in iOS yedeğine girme
 * şartıdır. Yedekten hariç tutma bayrağı da konmaz (contract §7 S0).
 */
const DATABASE_NAME = 'perde.db';

/**
 * Uygulama veritabanını açar. `expo-sqlite`'ı import eden TEK dosya
 * (contract K8, CLAUDE.md kural 5'in aynı mantığı).
 *
 * `foreign_keys` her bağlantıda açılır (migration'da değil: işlem içinde
 * PRAGMA etkisizdir). K3: eşzamanlı API, her yazım tek işlem.
 */
export function openAppDb(): Db {
  const database = openDatabaseSync(DATABASE_NAME);
  database.execSync('PRAGMA foreign_keys = ON;');
  database.execSync('PRAGMA journal_mode = WAL;');

  return {
    exec: (sql) => database.execSync(sql),
    run: (sql, params) => {
      database.runSync(sql, [...params]);
    },
    all: <T>(sql: string, params: readonly (string | number | null)[] = []) =>
      database.getAllSync<T>(sql, [...params]),
    transaction: (work) => database.withTransactionSync(work),
  };
}
