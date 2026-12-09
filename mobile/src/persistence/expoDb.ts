import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import type { Db } from '@shared/persistence/db';

/**
 * Üretim veritabanı dosyasının adı. Dizin DEĞİŞTİRİLMEZ: expo-sqlite'ın
 * varsayılan dizini (uygulama Documents altı) F1-11'in iOS yedeğine girme
 * şartıdır. Yedekten hariç tutma bayrağı da konmaz (contract §7 S0).
 */
const DATABASE_NAME = 'perde.db';

function wrap(database: SQLiteDatabase): Db {
  return {
    exec: (sql) => database.execSync(sql),
    run: (sql, params) => {
      database.runSync(sql, [...params]);
    },
    all: <T>(sql: string, params: readonly (string | number | null)[] = []) =>
      database.getAllSync<T>(sql, [...params]),
    transaction: (work) => database.withTransactionSync(work),
    close: () => database.closeSync(),
  };
}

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
  return wrap(database);
}

/**
 * Verilen dizindeki bir dosyayı açar (F1-11 aday yedek dosyası). `foreign_keys`
 * açık, WAL AÇILMAZ: aday dosyanın journal moduna dokunulmaz. `directory` düz
 * dosya yoludur (`file://` değil).
 */
export function openDbFile(directory: string, name: string): Db {
  const database = openDatabaseSync(name, undefined, directory);
  database.execSync('PRAGMA foreign_keys = ON;');
  return wrap(database);
}
