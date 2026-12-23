import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { useBackupStore } from '../store/backupStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import {
  inspectBackup,
  readLastBackupAt,
  restoreFromFile,
  writeBackupFile,
  writeLastBackupAt,
} from './backup';
import type { Db } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { getAppDb, reloadFromDb, resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';

// `expoDb` yalnız varsayılan `openDb` olarak import edilir; bu testler `openDb` verir
// (bkz. startPersistence.test.ts). Veritabanı mock'u DEĞİL: SQL `node:sqlite`ta çalışır.
jest.mock('./expoDb', () => ({ openAppDb: () => { throw new Error('testte kullanılmaz'); } }));

const BOX = 412;
const T0 = '2026-10-09T10:00:00.000Z';
const T1 = '2026-10-10T08:30:00.000Z';

const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();

let tmpDir: string;
let opened: Db[];

function resetStores() {
  useCustomerStore.setState({ customers: [] });
  useBackupStore.setState({ lastBackupAt: null });
  useMeasurementStore.setState({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
    editingNote: null,
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
  });
}

function tmpPath(name: string): string {
  return path.join(tmpDir, name);
}

/** Dosya veritabanı, üretimdeki gibi WAL. */
function openWalDb(name: string): Db {
  const db = openNodeDb(tmpPath(name));
  db.exec('PRAGMA journal_mode = WAL;');
  opened.push(db);
  return db;
}

function openFile(name: string): Db {
  const db = openNodeDb(tmpPath(name));
  opened.push(db);
  return db;
}

/** Candidate: yalnız migrate edilmiş, boş dosya. */
function emptyV2(name: string): Db {
  const db = openFile(name);
  migrate(db);
  return db;
}

/** `Db`yi sarar: `run` çağrılarını sayar (hydrate'in yazım üretmediğinin ölçüsü). */
function counting(inner: Db): { db: Db; writes: () => number; failWrites: (on: boolean) => void } {
  let writes = 0;
  let fail = false;
  return {
    db: {
      ...inner,
      run: (sql, params) => {
        writes += 1;
        if (fail) throw new Error('disk dolu');
        inner.run(sql, params);
      },
    },
    writes: () => writes,
    failWrites: (on) => (fail = on),
  };
}

function lastWindow() {
  const windows = ms().rooms.find((room) => room.id === ms().selectedRoomId)!.windows;
  return windows[windows.length - 1];
}

/**
 * Zengin ağaç: müşteri -> sipariş -> oda -> D·C·C·D pencere (bir `NULL` ölçü) ->
 * tül, fon + rustik, stor, jaluzi; silinmiş ikinci pencere (tombstone);
 * ikinci müşteri + arşivli sipariş.
 */
function buildTree(): void {
  const customerId = cs().addCustomer({ name: 'Ayşe Yılmaz', phone: '0532', address: 'Kadıköy' })!;
  ms().createOrder(customerId);
  ms().addRoom();
  ms().addWindow(BOX);
  const w1 = lastWindow().id;
  ms().addSegment(w1, 'wall'); // D·C·D·D
  ms().setSegmentKind(w1, lastWindow().widthSegments[2].id, 'glass'); // D·C·C·D
  ms().setSegmentWidth(w1, lastWindow().widthSegments[1].id, 92.5);
  ms().setWindowHeight(w1, 'left', 210); // sağ yükseklik NULL kalır
  ms().addTul(w1);
  ms().addFon(w1, 'left');
  ms().addRustik(w1, lastWindow().productLayers.map((layer) => layer.id)); // tül ve fon asılı (H2): yedek ataması da taşır
  ms().addMechanical(w1, 'stor');
  ms().addMechanical(w1, 'jaluzi');
  ms().setNote(w1, { kind: 'window' }, 'tavan eğimli');

  ms().addWindow(BOX);
  ms().removeWindow(lastWindow().id); // tombstone

  const customer2 = cs().addCustomer({ name: 'Veli Demir', phone: '0533', address: 'Beşiktaş' })!;
  const order2 = ms().createOrder(customer2);
  ms().addRoom();
  ms().archiveOrders([order2], T0);
}

function startOn(db: Db, onSaveFailed: () => void = jest.fn()): void {
  expect(startPersistence({ openDb: () => db, onSaveFailed })).toEqual({ ok: true });
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-backup-'));
  opened = [];
  resetPersistenceForTests();
  resetStores();
});

afterEach(() => {
  resetPersistenceForTests();
  for (const db of opened) {
    try {
      db.close();
    } catch {
      // zaten kapalı
    }
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('writeBackupFile: WAL tuzağı (Y1)', () => {
  it('WAL açıkken yazılan veri tek dosyalık yedeğe girer, -wal olmadan; tombstone da dosyada', () => {
    const db = openWalDb('live.db');
    migrate(db);
    startOn(db);
    buildTree();

    const target = tmpPath('yedek.db');
    writeBackupFile(db, target, T0);

    // Tuzak gerçekten kuruldu mu: canlı dosya WAL'da, ana dosyada veri yok.
    expect(fs.existsSync(tmpPath('live.db-wal'))).toBe(true);
    expect(fs.existsSync(`${target}-wal`)).toBe(false);

    const candidate = openFile('yedek.db');
    const live = loadAll(db);
    expect(live.orders.length).toBe(2);
    expect(loadAll(candidate)).toStrictEqual(live);

    const types = new Set(
      live.orders.flatMap((order) =>
        order.rooms.flatMap((room) =>
          room.windows.flatMap((win) => win.productLayers.map((layer) => layer.type)),
        ),
      ),
    );
    expect([...types].sort()).toEqual(['fon', 'jaluzi', 'rustik', 'stor', 'tul']);
    const window = live.orders[0].rooms[0].windows[0];
    expect(window.widthSegments.map((segment) => segment.kind)).toEqual(['wall', 'glass', 'glass', 'wall']);
    expect(window.rightHeight).toBeNull();

    const tombstones = candidate.all<{ n: number }>('SELECT COUNT(*) AS n FROM windows WHERE deleted = 1')[0].n;
    expect(tombstones).toBe(1);
    expect(fs.statSync(target).size).toBeGreaterThan(4096);
  });
});

describe('restoreFromFile', () => {
  it('gidiş-dönüş: A -> yedek -> B -> geri yükle = A; ardından yeni değişiklik doğru yazılır', () => {
    const db = openWalDb('live.db');
    migrate(db);
    const onSaveFailed = jest.fn();
    startOn(db, onSaveFailed);
    buildTree();
    const stateA = loadAll(db);

    const target = tmpPath('yedek.db');
    writeBackupFile(db, target, T0);

    // B: müşteri ekle, pencere sil, ölçü değiştir, sipariş arşivle
    cs().addCustomer({ name: 'Yeni Kişi', phone: '1', address: 'x' });
    ms().selectOrder(ms().orders[0].id);
    ms().selectRoom(ms().orders[0].rooms[0].id);
    const w1 = ms().orders[0].rooms[0].windows[0].id;
    ms().setSegmentWidth(w1, ms().orders[0].rooms[0].windows[0].widthSegments[1].id, 77);
    ms().removeWindow(w1);
    ms().archiveOrders([ms().orders[0].id], T1);
    expect(loadAll(db)).not.toStrictEqual(stateA);

    restoreFromFile(db, target, T0);
    expect(loadAll(db)).toStrictEqual(stateA);

    reloadFromDb();
    expect(cs().customers).toStrictEqual(stateA.customers);
    expect(ms().orders).toStrictEqual(stateA.orders);

    // yeni değişiklik: persister tabanı çekilmiş, FK/PK hatası yok
    cs().addCustomer({ name: 'Sonradan', phone: '2', address: 'y' });
    ms().selectOrder(ms().orders[0].id);
    ms().addRoom();
    expect(onSaveFailed).not.toHaveBeenCalled();
    const after = loadAll(db);
    expect(after.customers).toStrictEqual(cs().customers);
    expect(after.orders).toStrictEqual(ms().orders);
    expect(after.customers).toHaveLength(stateA.customers.length + 1);
  });

  it('atomiklik: kopya ortasında hata -> canlı veri değişmez, backup ATTACH kalmaz', () => {
    const db = openWalDb('live.db');
    migrate(db);
    startOn(db);
    buildTree();
    const before = loadAll(db);
    const rowCounts = () =>
      db.all<{ n: number }>('SELECT (SELECT COUNT(*) FROM windows) + (SELECT COUNT(*) FROM rooms) AS n')[0].n;
    const rowsBefore = rowCounts();

    // Aday: FK kapalıyken var olmayan window_id'ye bağlı katman (customers..windows kopyası geçer, product_layers patlar)
    const bad = openFile('bad.db');
    bad.exec('PRAGMA foreign_keys = OFF;');
    migrate(bad);
    bad.run("INSERT INTO customers (id, name, created_at, updated_at) VALUES ('cx', 'Hayalet', ?, ?)", [T0, T0]);
    bad.run(
      "INSERT INTO product_layers (id, window_id, order_id, sort_index, type, updated_at) VALUES ('px', 'yok', 'yok', 0, 'tul', ?)",
      [T0],
    );
    bad.close();

    expect(() => restoreFromFile(db, tmpPath('bad.db'), T0)).toThrow();

    expect(loadAll(db)).toStrictEqual(before);
    expect(rowCounts()).toBe(rowsBefore);
    expect(db.all<{ name: string }>('PRAGMA database_list').map((row) => row.name)).not.toContain('backup');
    expect(readLastBackupAt(db)).toBeNull();
  });

  it('last_backup_at = yedeğin snapshot_at\'ı; canlı snapshot_at kopyalanmaz', () => {
    const db = openWalDb('live.db');
    migrate(db);
    startOn(db);
    buildTree();

    const first = tmpPath('birinci.db');
    writeBackupFile(db, first, T0);
    writeBackupFile(db, tmpPath('ikinci.db'), T1); // canlı snapshot_at artık T1

    const candidate = openFile('birinci.db');
    const inspection = inspectBackup(candidate);
    expect(inspection).toMatchObject({ ok: true, snapshotAt: T0 });
    candidate.close();

    restoreFromFile(db, first, T0);

    expect(readLastBackupAt(db)).toBe(T0);
    const live = db.all<{ value: string }>("SELECT value FROM app_meta WHERE key = 'snapshot_at'");
    expect(live).toEqual([{ value: T1 }]);
  });
});

describe('inspectBackup (§5b)', () => {
  it('rastgele baytlar -> not-backup', () => {
    fs.writeFileSync(tmpPath('foto.db'), Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 37 + 11) % 256)));
    expect(inspectBackup(openFile('foto.db'))).toEqual({ ok: false, reason: 'not-backup' });
  });

  it('boş SQLite -> not-backup', () => {
    expect(inspectBackup(openFile('bos.db'))).toEqual({ ok: false, reason: 'not-backup' });
  });

  it('snapshot_at\'sız v2 -> not-backup', () => {
    expect(inspectBackup(emptyV2('canli.db'))).toEqual({ ok: false, reason: 'not-backup' });
  });

  it('user_version = CURRENT + 1 -> newer-version', () => {
    const db = emptyV2('yeni.db');
    db.exec(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION + 1}`);
    expect(inspectBackup(db)).toEqual({ ok: false, reason: 'newer-version' });
  });

  it('geçerli yedek: doğru snapshotAt ve sayılar (arşivli dahil, silinmiş hariç)', () => {
    const db = openWalDb('live.db');
    migrate(db);
    startOn(db);
    buildTree();
    const live = loadAll(db);
    expect(live.orders.some((order) => order.archivedAt !== null)).toBe(true);

    const target = tmpPath('yedek.db');
    writeBackupFile(db, target, T0);
    const candidate = openFile('yedek.db');
    expect(inspectBackup(candidate)).toEqual({
      ok: true,
      snapshotAt: T0,
      customerCount: live.customers.length,
      orderCount: live.orders.length,
    });

    candidate.run("UPDATE orders SET deleted = 1 WHERE id = ?", [live.orders[0].id]);
    candidate.run("UPDATE customers SET deleted = 1 WHERE id = ?", [live.customers[0].id]);
    expect(inspectBackup(candidate)).toMatchObject({
      ok: true,
      customerCount: live.customers.length - 1,
      orderCount: live.orders.length - 1,
    });
  });
});

describe('migration v2 (v4e kadar çıkar)', () => {
  it('v1 veritabanı güncel sürüme çıkar, veri yerinde; ikinci migrate no-op', () => {
    const db = openFile('v1.db');
    db.exec(MIGRATIONS[0]);
    db.exec('PRAGMA user_version = 1');
    db.run("INSERT INTO customers (id, name, created_at, updated_at) VALUES ('c1', 'Ayşe', ?, ?)", [T0, T0]);

    migrate(db);

    expect(readUserVersion(db)).toBe(31);
    expect(CURRENT_SCHEMA_VERSION).toBe(31);
    expect(db.all('SELECT id FROM customers')).toHaveLength(1);
    expect(db.all('SELECT key FROM app_meta')).toEqual([]);

    writeLastBackupAt(db, T0);
    migrate(db);
    expect(readUserVersion(db)).toBe(31);
    expect(readLastBackupAt(db)).toBe(T0);
    expect(db.all('SELECT id FROM customers')).toHaveLength(1);
  });
});

describe('startPersistence + reloadFromDb', () => {
  it('açılışta last_backup_at backupStore\'a yüklenir; getAppDb canlı bağlantıyı verir', () => {
    const db = openFile('live.db');
    migrate(db);
    writeLastBackupAt(db, T0);

    expect(() => getAppDb()).toThrow();
    startOn(db);

    expect(useBackupStore.getState().lastBackupAt).toBe(T0);
    expect(getAppDb()).toBe(db);
  });

  it('geri yükleme sonrası store yüklenen veriye eşit, geçmiş boş, seçim null; ilk flush unchanged', () => {
    const live = counting(openWalDb('live.db'));
    migrate(live.db);
    startOn(live.db);
    buildTree();
    const stateA = loadAll(live.db);
    const target = tmpPath('yedek.db');
    writeBackupFile(live.db, target, T0);

    // B durumu + seçim + geçmiş dolu
    ms().selectOrder(ms().orders[0].id);
    ms().selectRoom(ms().orders[0].rooms[0].id);
    ms().setWindowHeight(ms().orders[0].rooms[0].windows[0].id, 'right', 200);
    expect(Object.keys(ms().historyByRoom).length).toBeGreaterThan(0);
    expect(ms().selectedOrderId).not.toBeNull();

    restoreFromFile(live.db, target, T0);
    const writesBefore = live.writes();
    reloadFromDb();

    expect(cs().customers).toStrictEqual(stateA.customers);
    expect(ms().orders).toStrictEqual(stateA.orders);
    expect(ms().historyByRoom).toEqual({});
    expect(ms().selectedOrderId).toBeNull();
    expect(ms().selectedRoomId).toBeNull();
    expect(ms().selectedWindowId).toBeNull();
    expect(ms().rooms).toEqual([]);

    // hydrate yazım üretmedi; yalnız-UI değişikliği de yazım üretmiyor (unchanged)
    expect(live.writes()).toBe(writesBefore);
    ms().selectOrder(ms().orders[0].id);
    expect(live.writes()).toBe(writesBefore);
  });
});
