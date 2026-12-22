import type { Db, SqlValue } from '@shared/persistence/db';
import { MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';

const NOW = '2026-10-19T10:00:00.000Z';

/** İlk `version` migration uygulanmış veritabanı; v3'ten itibaren ayar satırı (pay + v6'dan firma adı) dolu. */
function seededDb(version: 3 | 4 | 5 | 6 | 7 | 8): Db {
  const db = openNodeDb();
  for (let index = 0; index < version; index += 1) db.exec(MIGRATIONS[index]);
  db.exec(`PRAGMA user_version = ${version}`);
  const row: Record<string, SqlValue> = { id: 'shop', fabric_allowance_cm: 20, updated_at: NOW };
  if (version >= 6) row.shop_name = 'Yıldırım Perde';
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO shop_settings (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
  return db;
}

describe.each([3, 4, 5, 6, 7, 8] as const)('migration v9: v%i -> v9', (from) => {
  it('güncel sürüme çıkar; ayar satırı yerinde; shop_logo NULL', () => {
    const db = seededDb(from);
    migrate(db);

    expect(readUserVersion(db)).toBe(29);
    const settings = db.all<Record<string, SqlValue>>('SELECT * FROM shop_settings');
    expect(settings).toHaveLength(1);
    expect(settings[0].fabric_allowance_cm).toBe(20);
    expect(settings[0].shop_name).toBe(from >= 6 ? 'Yıldırım Perde' : null);
    expect(settings[0].shop_logo).toBeNull();
  });

  it('logo yazılır ve okunur; ikinci migrate no-op, logo yerinde', () => {
    const db = seededDb(from);
    migrate(db);
    db.run('UPDATE shop_settings SET shop_logo = ?', ['data:image/png;base64,AAAA']);

    migrate(db);
    expect(readUserVersion(db)).toBe(29);
    expect(db.all<Record<string, SqlValue>>('SELECT shop_logo FROM shop_settings')[0].shop_logo).toBe('data:image/png;base64,AAAA');
  });
});
