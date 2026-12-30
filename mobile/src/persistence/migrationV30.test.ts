import { applyRowOps } from './applyRowOps';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import type { RowOp } from './diff';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import type { Db, SqlValue } from '@shared/persistence/db';
import { TABLE_COLUMNS, TABLES_PARENT_FIRST } from '@shared/persistence/rows';
import { openNodeDb } from './testing/nodeDb';
import { FIXTURE, IDS, NOW, seedFixture } from './testing/syncFixture';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Teslim Revize BM: migration v30 (product_layers CHECK'lerine `katlama`). Tablo yeniden kurulur; hiçbir satır değişmez.

type Row = Record<string, SqlValue>;

const V32_COLUMNS = ['installation_on', 'completed_at', 'completion_kind'];

const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const X = { gone: id(201), goneAddon: id(202), mech: id(203), mechAddon: id(204) };

/** v29 veritabanı: ortak fixture + mekanik katman, silinmiş katman ve bağlı satırları, karışık senkron durumları. */
function seedV29(db: Db = openNodeDb(), { keepColumns = false } = {}): Db {
  for (let index = 0; index < 29; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 29');
  // `applyRowOps` güncel sütunlarla yazar: v31 sütunları yazım boyunca eklenir, sonunda kaldırılır.
  // `keepColumns`: güncel okuyucularla (`loadAll`, `TABLE_COLUMNS`) karşılaştırma için kalan kopya.
  db.exec(MIGRATIONS[30]);
  db.exec(MIGRATIONS[31]);
  db.exec(MIGRATIONS[32]);
  db.exec(MIGRATIONS[33]);
  seedFixture(db);
  const layer = FIXTURE.product_layers[0];
  const upserts: RowOp[] = [
    { kind: 'upsert', table: 'product_layers', row: { ...layer, id: X.mech, sort_index: 3, type: 'stor', segment_id: IDS.segGlass, chain_side: 'right', options: null } },
    { kind: 'upsert', table: 'layer_prices', row: { id: X.mech, order_id: IDS.order, unit_price: 55.25 } },
    { kind: 'upsert', table: 'layer_addons', row: { ...FIXTURE.layer_addons[0], id: X.mechAddon, layer_id: X.mech, source: 'drive', name: 'Motor' } },
    { kind: 'upsert', table: 'addon_prices', row: { id: X.mechAddon, order_id: IDS.order, unit_price: null } },
    { kind: 'upsert', table: 'product_layers', row: { ...layer, id: X.gone, sort_index: 4 } },
    { kind: 'upsert', table: 'layer_prices', row: { id: X.gone, order_id: IDS.order, unit_price: 77 } },
    { kind: 'upsert', table: 'layer_addons', row: { ...FIXTURE.layer_addons[0], id: X.goneAddon, layer_id: X.gone } },
    { kind: 'upsert', table: 'addon_prices', row: { id: X.goneAddon, order_id: IDS.order, unit_price: 9 } },
    { kind: 'upsert', table: 'rustik_attachments', row: { id: X.gone, rustik_layer_id: IDS.layerRustik, order_id: IDS.order } },
  ];
  applyRowOps(db, upserts, NOW);
  applyRowOps(
    db,
    [
      { kind: 'tombstone', table: 'rustik_attachments', id: X.gone },
      { kind: 'tombstone', table: 'addon_prices', id: X.goneAddon },
      { kind: 'tombstone', table: 'layer_addons', id: X.goneAddon },
      { kind: 'tombstone', table: 'layer_prices', id: X.gone },
      { kind: 'tombstone', table: 'product_layers', id: X.gone },
    ],
    '2026-12-01T11:00:00.000Z',
  );
  // gönderilmiş / bekleyen karışımı ve firma kimliği: aynen dönmeli
  for (const table of ['product_layers', 'rustik_attachments', 'layer_addons', 'layer_prices', 'addon_prices']) {
    db.run(`UPDATE ${table} SET firm_id = 'firma', sync_pending = 0, sync_rev = 7, sync_changed_at = NULL WHERE id IN (?, ?)`, [IDS.layerTul, IDS.addon]);
  }
  if (!keepColumns) {
    for (const table of ['product_layers', 'layer_addons', 'order_items']) db.exec(`ALTER TABLE ${table} DROP COLUMN supply_ordered_at`);
    for (const column of [...V32_COLUMNS, 'on_hold_at', 'on_hold_note', 'deposit_on', 'installation_time']) db.exec(`ALTER TABLE orders DROP COLUMN ${column}`);
  }
  return db;
}

const seededWithColumns = (): Db => seedV29(openNodeDb(), { keepColumns: true });

const dump = (db: Db): Record<string, Row[]> =>
  Object.fromEntries(
    TABLES_PARENT_FIRST.map((table) => [
      table,
      // v31 sütunu (hep NULL) bu testin konusu değil.
      db.all<Row>(`SELECT * FROM ${table} ORDER BY id`).map(({ supply_ordered_at: _orderedAt, installation_on: _installation, completed_at: _completed, completion_kind: _kind, on_hold_at: _held, on_hold_note: _holdNote, deposit_on: _depositOn, installation_time: _installationTime, ...row }) => row as Row),
    ]),
  );

const schema = (db: Db): { name: string; sql: string | null }[] =>
  db.all<{ name: string; sql: string | null }>("SELECT name, sql FROM sqlite_master WHERE type IN ('table', 'index') ORDER BY name");

/** Geri yükleme `sync_*` işaretlerini kopyalamaz (mevcut davranış): domain sütunları + firma, zaman, silinme. */
const restored = (db: Db): Row[][] =>
  TABLES_PARENT_FIRST.map((table) => db.all<Row>(`SELECT ${[...TABLE_COLUMNS[table], 'firm_id', 'updated_at', 'deleted'].join(', ')} FROM ${table} ORDER BY id`));

const insertLayer = (db: Db, rowId: string, type: string, extra: Record<string, SqlValue> = {}): void => {
  const row: Record<string, SqlValue> = {
    id: rowId,
    window_id: IDS.window,
    order_id: IDS.order,
    sort_index: 9,
    type,
    updated_at: NOW,
    ...extra,
  };
  const columns = Object.keys(row);
  db.run(`INSERT INTO product_layers (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, columns.map((column) => row[column]));
};

describe('migration v30 (Teslim Revize BM): katlama', () => {
  it('dolu v29 -> v30: her tablonun satırları (silinmiş ve sync_* dahil) birebir', () => {
    const db = seedV29();
    const before = dump(db);
    const loadedBefore = loadAll(seededWithColumns());
    for (const table of ['product_layers', 'rustik_attachments', 'layer_addons', 'layer_prices', 'addon_prices']) {
      expect(before[table].some((row) => row.deleted === 1)).toBe(true);
    }

    migrate(db);

    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    expect(readUserVersion(db)).toBe(34);
    expect(dump(db)).toStrictEqual(before);
    expect(loadAll(db)).toStrictEqual(loadedBefore);
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(db.all<{ foreign_keys: number }>('PRAGMA foreign_keys')[0].foreign_keys).toBe(1);
  });

  it("şema yalnız 'katlama' kadar değişir: tablolar, indeksler, FK'ler aynı; geçici tablo kalmaz", () => {
    const db = seedV29();
    const before = schema(db);
    migrate(db);
    const after = schema(db);
    expect(after.map((item) => ({ ...item, sql: item.sql?.split(", 'katlama'").join('').split(', supply_ordered_at TEXT').join('').split(', installation_on TEXT').join('').split(', completed_at TEXT').join('').split(", completion_kind TEXT CHECK (completion_kind IN ('installed', 'delivered'))").join('').split(', on_hold_at TEXT').join('').split(', on_hold_note TEXT').join('').split(', deposit_on TEXT').join('').split(', installation_time TEXT').join('') ?? null }))).toStrictEqual(before.map((item) => ({ ...item })));
    expect(after.find((item) => item.name === 'product_layers')!.sql!.split("'katlama'")).toHaveLength(4);
    expect(db.all('SELECT name FROM sqlite_temp_master')).toEqual([]);
    for (const table of ['rustik_attachments', 'layer_addons', 'layer_prices']) {
      expect(db.all<{ table: string }>(`PRAGMA foreign_key_list(${table})`).map((key) => key.table)).toContain('product_layers');
    }
  });

  it('katlama + segment_id + chain_side yazılır; bilinmeyen tür ve katlamada taraf hâlâ reddedilir', () => {
    const db = seedV29();
    expect(() => insertLayer(db, 'k0', 'katlama')).toThrow();
    migrate(db);
    expect(() => insertLayer(db, 'k1', 'katlama', { segment_id: IDS.segGlass, chain_side: 'left' })).not.toThrow();
    expect(() => insertLayer(db, 'k2', 'romen')).toThrow();
    expect(() => insertLayer(db, 'k3', 'katlama', { side: 'left' })).toThrow();
    expect(() => insertLayer(db, 'k4', 'tul', { segment_id: IDS.segGlass })).toThrow();
    expect(() => insertLayer(db, 'k5', 'tul', { chain_side: 'left' })).toThrow();
  });

  it('bağlı satırın ebeveyni hâlâ zorunlu; ikinci migrate no-op', () => {
    const db = seedV29();
    migrate(db);
    expect(() => db.run('INSERT INTO layer_prices (id, order_id, updated_at) VALUES (?, ?, ?)', ['yok', IDS.order, NOW])).toThrow();
    const first = dump(db);
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(dump(db)).toStrictEqual(first);
  });

  it('v29 yedeği geri yüklenir: aday v30a çıkar, veri aynen', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v30-'));
    const open: Db[] = [];
    try {
      const file = path.join(directory, 'v29.db');
      const source = seedV29();
      const expected = restored(seededWithColumns());
      writeBackupFile(source, file, NOW);

      const candidate = openNodeDb(file);
      open.push(candidate);
      expect(readUserVersion(candidate)).toBe(29);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: NOW });
      expect(readUserVersion(candidate)).toBe(34);
      candidate.close();
      open.pop();

      const live = openNodeDb(path.join(directory, 'live.db'));
      open.push(live);
      migrate(live);
      restoreFromFile(live, file, NOW);
      expect(restored(live)).toStrictEqual(expected);
      expect(live.all('PRAGMA foreign_key_check')).toEqual([]);
    } finally {
      for (const db of open) db.close();
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
