import { defaultShopSettings } from '@shared/domain/catalog';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';

// Teslim Revize AI: migration v21 (kurdele aralığı ayarı).

const NOW = '2026-11-05T10:00:00.000Z';

type Row = Record<string, SqlValue>;

/** Tabletteki durumun küçük hali, v20 şemasında: ayar satırı dolu (pay 20, miktar kuralları). */
function v20Db(): Db {
  const db = openNodeDb();
  for (let index = 0; index < 20; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 20');
  db.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
  db.run("INSERT INTO shop_settings (id, fabric_allowance_cm, min_plise_m2, quantity_round_step, updated_at) VALUES ('shop', 20, 1, 0.1, ?)", [NOW]);
  return db;
}

describe('migration v21 (Teslim Revize AI)', () => {
  it('sürüm 21; kurdele aralığı NULL, diğer ayarlar aynen', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(30);
    const db = v20Db();
    migrate(db);
    expect(readUserVersion(db)).toBe(30);
    expect(db.all<Row>("SELECT fabric_allowance_cm, min_plise_m2, quantity_round_step, ribbon_spacing_cm FROM shop_settings WHERE id = 'shop'")).toEqual([
      { fabric_allowance_cm: 20, min_plise_m2: 1, quantity_round_step: 0.1, ribbon_spacing_cm: null },
    ]);
    expect(loadAll(db).settings).toMatchObject({ fabricAllowanceCm: 20, minPliseM2: 1, quantityRoundStep: 0.1, ribbonSpacingCm: null });
  });

  it('ikinci migrate no-op', () => {
    const db = v20Db();
    migrate(db);
    const first = JSON.stringify(db.all('SELECT * FROM shop_settings'));
    migrate(db);
    expect(readUserVersion(db)).toBe(30);
    expect(JSON.stringify(db.all('SELECT * FROM shop_settings'))).toBe(first);
  });

  it('CHECK: 0 ve negatif reddedilir, pozitif ve NULL kabul', () => {
    const db = v20Db();
    migrate(db);
    expect(() => db.run("UPDATE shop_settings SET ribbon_spacing_cm = 20 WHERE id = 'shop'", [])).not.toThrow();
    expect(() => db.run("UPDATE shop_settings SET ribbon_spacing_cm = NULL WHERE id = 'shop'", [])).not.toThrow();
    expect(() => db.run("UPDATE shop_settings SET ribbon_spacing_cm = 0 WHERE id = 'shop'", [])).toThrow();
    expect(() => db.run("UPDATE shop_settings SET ribbon_spacing_cm = -5 WHERE id = 'shop'", [])).toThrow();
  });

  it('kalıcılık gidiş-dönüş: yazılır, yüklenir, boşaltınca NULL (sıfır değil)', () => {
    const db = openNodeDb();
    migrate(db);
    const persister = createPersister(db);
    const settings = { ...defaultShopSettings(), ribbonSpacingCm: 50 };
    const state = { customers: [], orders: [], brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings };
    expect(persister.flush(state).status).toBe('written');
    expect(loadAll(db).settings.ribbonSpacingCm).toBe(50);
    expect(persister.flush({ ...state, settings: { ...settings, ribbonSpacingCm: null } }).status).toBe('written');
    expect(db.all<Row>("SELECT ribbon_spacing_cm FROM shop_settings WHERE id = 'shop'")).toEqual([{ ribbon_spacing_cm: null }]);
    expect(loadAll(db).settings.ribbonSpacingCm).toBeNull();
  });
});
