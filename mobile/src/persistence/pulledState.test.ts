import { stateFromPull } from '@shared/sync/pulledState';
import { CLOUD_SCHEMA_VERSION } from '@shared/sync/schemaVersion';
import { toCloud, type CloudTable, type PulledPayload } from '@shared/sync/mapping';
import { defaultShopSettings } from '@shared/domain/catalog';
import { TABLES_PARENT_FIRST, type TableName } from '@shared/persistence/rows';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, migrate } from './migrations';
import { FIXTURE, seedFixture } from './testing/syncFixture';
import { openNodeDb } from './testing/nodeDb';

type Fixture = { [T in TableName]: Record<string, unknown>[] };

/** Fixture satırlarını `toCloud` ile bulut biçimine çevirip `sync_pull` yükü kurar (opsiyonel dönüştürücü). */
function payloadFrom(fixture: Fixture, tweak?: (table: TableName, rows: Record<string, unknown>[]) => Record<string, unknown>[]): PulledPayload {
  const tables: Partial<Record<CloudTable, Record<string, unknown>[]>> = {};
  let companySettings: Record<string, unknown> | null = null;
  for (const table of TABLES_PARENT_FIRST) {
    const localRows = tweak ? tweak(table, fixture[table]) : fixture[table];
    for (const local of localRows) {
      const result = toCloud(table, local as never);
      if (!result.ok) throw new Error(result.detail);
      for (const entry of result.entries) {
        if (entry.table === 'company_settings') companySettings = entry.row;
        else (tables[entry.table] ??= []).push(entry.row);
      }
    }
  }
  return { cursor: '0', company_settings: companySettings, tables };
}

describe('stateFromPull', () => {
  it('loadAll çıktısıyla eşdeğerdir', () => {
    const db = openNodeDb();
    migrate(db);
    seedFixture(db);
    const payload = payloadFrom(FIXTURE as unknown as Fixture);
    const local = loadAll(db);
    // `fabrics.last_used_at` yalnız yereldir, buluta gitmez (mapping LOCAL_ONLY): bulut görünümünde null.
    const expected = { ...local, fabrics: local.fabrics.map((fabric) => ({ ...fabric, lastUsedAt: null })) };
    expect(stateFromPull(payload)).toEqual(expected);
  });

  it('silinmiş satır gelmez', () => {
    const payload = payloadFrom(FIXTURE as unknown as Fixture);
    const customers = payload.tables.customers!;
    customers[1] = { ...customers[1], deleted: true };
    const state = stateFromPull(payload);
    expect(state.customers.map((c) => c.id)).toEqual([customers[0].id]);
  });

  it('ters sırayla gelen sort_index satırları sıralanır, eşitlikte gelen sıra korunur', () => {
    const payload = payloadFrom(FIXTURE as unknown as Fixture);
    const base = payload.tables.pleat_types![0];
    payload.tables.pleat_types = [
      { ...base, id: 'c', name: 'C', sort_index: 2 },
      { ...base, id: 'a', name: 'A', sort_index: 0 },
      { ...base, id: 'b1', name: 'B1', sort_index: 1 },
      { ...base, id: 'b2', name: 'B2', sort_index: 1 },
    ];
    expect(stateFromPull(payload).pleatTypes.map((p) => p.name)).toEqual(['A', 'B1', 'B2', 'C']);
  });

  it('company_settings null ise varsayılan ayar gelir', () => {
    const payload = { ...payloadFrom(FIXTURE as unknown as Fixture), company_settings: null };
    expect(stateFromPull(payload).settings).toEqual(defaultShopSettings());
  });

  it('boş yük boş ağaç verir', () => {
    const state = stateFromPull({ cursor: '0', company_settings: null, tables: {} });
    expect(state.customers).toEqual([]);
    expect(state.orders).toEqual([]);
  });
});

describe('CLOUD_SCHEMA_VERSION', () => {
  it('tabletin güncel şema sürümüyle aynıdır', () => {
    expect(CLOUD_SCHEMA_VERSION).toBe(CURRENT_SCHEMA_VERSION);
  });
});
