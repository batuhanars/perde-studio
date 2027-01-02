import { applyRowOps } from '../../persistence/applyRowOps';
import type { Db, SqlValue } from '@shared/persistence/db';
import { CURRENT_SCHEMA_VERSION, migrate } from '../../persistence/migrations';
import { openNodeDb } from '../../persistence/testing/nodeDb';
import { clearPending, FIXTURE, IDS, NOW, SEED_ORDER, seedFixture } from '../../persistence/testing/syncFixture';
import { RemoteFailure } from '../errors';
import {
  acknowledgeRejection,
  PUSH_CHUNK_LIMIT,
  pushPending,
  runInitialUpload,
  runTurn,
  type EngineDeps,
  type PushPayload,
  type PushResponse,
  type SyncCacheState,
  type SyncTransport,
} from './engine';
import type { CloudRow, CloudTable, PulledPayload } from '@shared/sync/mapping';

// Senkron K4b-3: motor testleri (contract §7: 5, 6, 7). Gerçek SQLite (`node:sqlite`) + sahte sunucu.

type Row = Record<string, SqlValue>;

function freshDb(): Db {
  const db = openNodeDb();
  migrate(db);
  return db;
}

/** Sahte sunucu: gönderilen satırları saklar, çekmede geri verir. Reddi ve araya girişi test ayarlar. */
function fakeServer() {
  const rows = new Map<string, { table: string; row: CloudRow; v: number }>();
  let clock = 0;
  const server = {
    pushes: [] as PushPayload[],
    pulls: [] as (string | null)[],
    rejectKeys: new Map<string, { reason: string; detail: string }>(),
    /** Gönderim sürerken yerel düzeltme benzetimi. */
    duringPush: null as null | (() => void),
    failPushAt: null as null | { call: number; error: unknown },
    failPull: null as null | unknown,
    settings: null as CloudRow | null,
    transport: null as unknown as SyncTransport,
  };

  server.transport = {
    async push(payload: PushPayload): Promise<PushResponse> {
      server.pushes.push(payload);
      if (server.failPushAt !== null && server.pushes.length === server.failPushAt.call) throw server.failPushAt.error;
      server.duringPush?.();
      const accepted: PushResponse['accepted'] = [];
      const rejected: PushResponse['rejected'] = [];
      const take = (table: string, id: string | null, row: CloudRow) => {
        const refusal = server.rejectKeys.get(`${table}:${id ?? 'null'}`);
        if (refusal !== undefined) {
          rejected.push({ table, id, reason: refusal.reason, detail: refusal.detail });
          return;
        }
        clock += 1;
        if (table === 'company_settings') server.settings = { ...row };
        else rows.set(`${table}:${id}`, { table, row: { ...row }, v: clock });
        accepted.push({ table, id, row_version: clock });
      };
      if (payload.company_settings !== undefined) take('company_settings', null, payload.company_settings);
      for (const [table, list] of Object.entries(payload.tables)) {
        for (const row of list ?? []) take(table, row.id as string, row);
      }
      return { accepted, rejected, server_now: NOW };
    },
    async pull(cursor: string | null): Promise<PulledPayload> {
      server.pulls.push(cursor);
      if (server.failPull !== null) throw server.failPull;
      const after = cursor === null ? -1 : Number(cursor);
      const tables: Partial<Record<CloudTable, CloudRow[]>> = {};
      for (const entry of rows.values()) {
        if (entry.v <= after) continue;
        if (cursor === null && entry.row.deleted === true) continue;
        ((tables as Record<string, CloudRow[]>)[entry.table] ??= []).push({ ...entry.row, company_id: 'c', row_version: entry.v });
      }
      return { cursor: String(clock), company_settings: cursor === null ? server.settings : null, tables };
    },
  };
  return server;
}

function memoryCache(initial: Partial<SyncCacheState> = {}) {
  let state: SyncCacheState = { cursor: null, cursorSchema: null, lastSuccessAt: null, initialSyncDone: false, rejections: [], conflicts: [], ...initial };
  return {
    read: () => state,
    write: (patch: Partial<SyncCacheState>) => {
      state = { ...state, ...patch };
    },
  };
}

function depsFor(db: Db, server: ReturnType<typeof fakeServer>, cache = memoryCache(), reload = jest.fn()): EngineDeps & { reload: jest.Mock } {
  return { db, transport: server.transport, cache, reload, now: () => '2026-11-30T12:00:00.000Z' };
}

function pendingCount(db: Db, table: string): number {
  return db.all<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE sync_pending = 1`)[0].n;
}

function allPending(db: Db): number {
  return SEED_ORDER.reduce((sum, table) => sum + pendingCount(db, table), 0);
}

const TOTAL = SEED_ORDER.reduce((sum, table) => sum + FIXTURE[table].length, 0);

describe('gönderim (test 5)', () => {
  it('kabul edilen satırların işareti kalkar; sync_changed_at temizlenir', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    const result = await pushPending(depsFor(db, server));
    expect(result.rejected).toBe(0);
    expect(allPending(db)).toBe(0);
    expect(db.all('SELECT id FROM customers WHERE sync_changed_at IS NOT NULL')).toEqual([]);
    // v27: yerel yapı bulutla bire bir; her yerel satır tam bir bulut satırı
    expect(result.accepted).toBe(TOTAL);
  });

  it('accepted ama gönderim sırasında sync_rev artmış satır bekler kalır; öbürleri temizlenir', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.duringPush = () => {
      applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[0], name: 'Gönderim sırasında düzeltildi' } }], '2026-11-30T11:00:00.000Z');
    };
    await pushPending(depsFor(db, server));
    expect(pendingCount(db, 'customers')).toBe(1);
    expect(db.all<Row>('SELECT id, sync_rev FROM customers WHERE sync_pending = 1')).toEqual([{ id: IDS.customer, sync_rev: 2 }]);
    expect(allPending(db)).toBe(1);
    // ikinci tur düzeltmeyi gönderir
    server.duringPush = null;
    await pushPending(depsFor(db, server));
    expect(allPending(db)).toBe(0);
  });

  it('fiyat satırı reddedilince yalnız o satır bekler kalır (ana satır temizlenir); rejections\'a girer', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.rejectKeys.set(`order_prices:${IDS.order}`, { reason: 'invalid', detail: 'check constraint' });
    const cache = memoryCache();
    const result = await pushPending(depsFor(db, server, cache));
    expect(result.rejected).toBe(1);
    expect(db.all<Row>('SELECT id FROM order_prices WHERE sync_pending = 1')).toEqual([{ id: IDS.order }]);
    expect(db.all('SELECT id FROM orders WHERE sync_pending = 1')).toEqual([]);
    expect(allPending(db)).toBe(1);
    expect(cache.read().rejections).toEqual([
      { table: 'order_prices', id: IDS.order, reason: 'invalid', detail: 'check constraint', at: '2026-11-30T12:00:00.000Z' },
    ]);
  });

  it('reddedilen satır sonraki turda yükte yok; acknowledgeRejection işareti kaldırır', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.rejectKeys.set(`customers:${IDS.customer2}`, { reason: 'not_visible', detail: 'x' });
    const cache = memoryCache();
    await pushPending(depsFor(db, server, cache));
    expect(allPending(db)).toBe(1);
    expect(cache.read().rejections.map((item) => [item.table, item.id, item.reason])).toEqual([['customers', IDS.customer2, 'not_visible']]);

    server.pushes.length = 0;
    await pushPending(depsFor(db, server, cache));
    expect(server.pushes).toHaveLength(0); // başka bekleyen yok, ret yeniden gönderilmedi

    const remaining = acknowledgeRejection({ db, cache }, IDS.customer2, 'customers');
    expect(remaining).toEqual([]);
    expect(cache.read().rejections).toEqual([]);
    expect(allPending(db)).toBe(0);
    // içerik dokunulmadı
    expect(db.all<Row>('SELECT name FROM customers WHERE id = ?', [IDS.customer2])).toEqual([{ name: 'İkinci Deneme' }]);
  });

  it('bilinmeyen sebep invalid\'e düşer; sunucunun tanıdığı sebepler korunur', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.rejectKeys.set(`customers:${IDS.customer}`, { reason: 'permission', detail: '' });
    server.rejectKeys.set(`customers:${IDS.customer2}`, { reason: 'baska', detail: '' });
    const cache = memoryCache();
    await pushPending(depsFor(db, server, cache));
    expect(cache.read().rejections.map((item) => item.reason).sort()).toEqual(['invalid', 'permission']);
  });

  it('edit_held reddi korunur, siparişin kimliğiyle onEditHeld çağrılır (Web D1 §2d)', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.rejectKeys.set(`rooms:${IDS.room}`, { reason: 'edit_held', detail: 'Ayşe Yılmaz düzenliyor' });
    const cache = memoryCache();
    const onEditHeld = jest.fn();
    await pushPending({ ...depsFor(db, server, cache), onEditHeld });
    expect(cache.read().rejections).toEqual([
      expect.objectContaining({ table: 'rooms', id: IDS.room, reason: 'edit_held', detail: 'Ayşe Yılmaz düzenliyor' }),
    ]);
    expect(onEditHeld).toHaveBeenCalledTimes(1);
    expect(onEditHeld).toHaveBeenCalledWith(IDS.order, 'Ayşe Yılmaz düzenliyor');
  });

  it('başka sebeplerde onEditHeld çağrılmaz', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.rejectKeys.set(`rooms:${IDS.room}`, { reason: 'invalid', detail: 'x' });
    const onEditHeld = jest.fn();
    await pushPending({ ...depsFor(db, server), onEditHeld });
    expect(onEditHeld).not.toHaveBeenCalled();
  });

  it('bozuk JSON: satır sunucuya gitmez, invalid olarak rejections\'a girer', async () => {
    const db = freshDb();
    seedFixture(db);
    db.run('UPDATE product_layers SET options = ? WHERE id = ?', ['{bozuk', IDS.layerTul]);
    const server = fakeServer();
    const cache = memoryCache();
    const result = await pushPending(depsFor(db, server, cache));
    expect(result.rejected).toBe(1);
    const sentLayers = server.pushes.flatMap((payload) => payload.tables.product_layers ?? []).map((row) => row.id);
    expect(sentLayers).not.toContain(IDS.layerTul);
    expect(sentLayers).toEqual(expect.arrayContaining([IDS.layerFon, IDS.layerRustik]));
    expect(cache.read().rejections).toEqual([
      expect.objectContaining({ table: 'product_layers', id: IDS.layerTul, reason: 'invalid', detail: expect.stringContaining('options') }),
    ]);
    expect(db.all<Row>('SELECT id FROM product_layers WHERE sync_pending = 1')).toEqual([{ id: IDS.layerTul }]);
  });

  it('boyut sınırı: büyük siparişler ayrı parçalara bölünür; katalog + ayar + müşteri ilk parçada, sipariş bütünü bir arada', async () => {
    const db = freshDb();
    seedFixture(db);
    const big = 'x'.repeat(Math.floor(PUSH_CHUNK_LIMIT * 0.6));
    db.run('UPDATE orders SET note = ? WHERE id = ?', [big, IDS.order]);
    db.run('UPDATE orders SET note = ? WHERE id = ?', [big, IDS.order2]);
    const server = fakeServer();
    const result = await pushPending(depsFor(db, server));
    expect(result.chunks).toBe(2);
    expect(server.pushes).toHaveLength(2);
    const [first, second] = server.pushes;
    expect(first.company_settings).toBeDefined();
    expect(second.company_settings).toBeUndefined();
    expect((first.tables.customers ?? []).length).toBe(2);
    expect((first.tables.fabrics ?? []).length).toBe(1);
    // sipariş + altı aynı parçada: ilk sipariş (rooms, layers ... ) birinci parçada, ikincisi ikincide
    const orderIdsIn = (payload: PushPayload) => (payload.tables.orders ?? []).map((row) => row.id);
    expect(orderIdsIn(first)).toHaveLength(1);
    expect(orderIdsIn(second)).toHaveLength(1);
    expect(orderIdsIn(first)[0]).not.toBe(orderIdsIn(second)[0]);
    const firstOrder = orderIdsIn(first)[0];
    for (const row of first.tables.rooms ?? []) expect(row.order_id).toBe(firstOrder);
    expect(allPending(db)).toBe(0);
  });

  it('ağ hatası: o ana kadar kabul edilen parçanın işareti kalkmıştır, kalanlar bekler, tur "offline"', async () => {
    const db = freshDb();
    seedFixture(db);
    const big = 'x'.repeat(Math.floor(PUSH_CHUNK_LIMIT * 0.6));
    db.run('UPDATE orders SET note = ? WHERE id = ?', [big, IDS.order]);
    db.run('UPDATE orders SET note = ? WHERE id = ?', [big, IDS.order2]);
    const server = fakeServer();
    server.failPushAt = { call: 2, error: new RemoteFailure('network', 'kopuk') };
    const outcome = await runTurn(depsFor(db, server, memoryCache({ initialSyncDone: true, cursor: '0', cursorSchema: CURRENT_SCHEMA_VERSION })));
    expect(outcome).toEqual({ kind: 'offline' });
    expect(pendingCount(db, 'customers')).toBe(0);
    expect(pendingCount(db, 'orders')).toBe(1); // ikinci parçadaki sipariş
    expect(server.pulls).toEqual([]); // push başarısızsa çekme yapılmaz
  });

  it('sunucu istisnası (ağ değil): tur "error", mesaj taşınır', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.failPushAt = { call: 1, error: new RemoteFailure('unknown', 'Abonelik süresi dolmuş') };
    const outcome = await runTurn(depsFor(db, server, memoryCache({ initialSyncDone: true, cursor: '0', cursorSchema: CURRENT_SCHEMA_VERSION })));
    expect(outcome).toEqual({ kind: 'error', message: 'Abonelik süresi dolmuş' });
    expect(allPending(db)).toBe(TOTAL);
  });

  it('sürüm kapısı (push): tur "update_required", işaretler yerinde, önbellekte ret yok, çekme yapılmaz', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.failPushAt = { call: 1, error: new RemoteFailure('update_required', 'update_required') };
    const cache = memoryCache({ initialSyncDone: true, cursor: '0', cursorSchema: CURRENT_SCHEMA_VERSION });
    const outcome = await runTurn(depsFor(db, server, cache));
    expect(outcome).toEqual({ kind: 'update_required' });
    expect(allPending(db)).toBe(TOTAL);
    expect(cache.read().rejections).toEqual([]);
    expect(server.pulls).toEqual([]);
  });

  it('sürüm kapısı (pull): tur "update_required", imleç ilerlemez', async () => {
    const db = freshDb();
    const server = fakeServer();
    server.failPull = new RemoteFailure('update_required', 'update_required');
    const cache = memoryCache({ initialSyncDone: true, cursor: '5', cursorSchema: CURRENT_SCHEMA_VERSION });
    expect(await runTurn(depsFor(db, server, cache))).toEqual({ kind: 'update_required' });
    expect(cache.read().cursor).toBe('5');
  });

  it('sürüm kapısı: ilk yükleme update_required döner, canlı satırlar işaretli kalır', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.failPushAt = { call: 1, error: new RemoteFailure('update_required', 'update_required') };
    const cache = memoryCache();
    expect(await runInitialUpload(depsFor(db, server, cache))).toEqual({ kind: 'update_required' });
    expect(cache.read().initialSyncDone).toBe(false);
    expect(allPending(db)).toBe(TOTAL);
  });

  it('bekleyen yoksa ağ çağrısı yok (gönderim)', async () => {
    const db = freshDb();
    const server = fakeServer();
    await pushPending(depsFor(db, server));
    expect(server.pushes).toEqual([]);
  });

  it('"Tamam": işaret kalkar, imlecin sürümü sıfırlanır, sonraki tur tam çekme yapar ve farklı satırı sunucu hâliyle yazar (K4c test 5)', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    const cache = memoryCache();
    // ilk gönderim tam kabul: sunucuda İkinci Deneme var
    await pushPending(depsFor(db, server, cache));
    cache.write({ initialSyncDone: true, cursor: '5' });
    // yerelde düzeltme; sunucu reddeder
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[1], name: 'Yerelde değişti' } }], '2026-11-30T11:00:00.000Z');
    server.rejectKeys.set(`customers:${IDS.customer2}`, { reason: 'not_visible', detail: '' });
    await pushPending(depsFor(db, server, cache));
    expect(cache.read().rejections).toHaveLength(1);
    expect(db.all<Row>('SELECT name FROM customers WHERE id = ?', [IDS.customer2])).toEqual([{ name: 'Yerelde değişti' }]);

    const remaining = acknowledgeRejection({ db, cache }, IDS.customer2, 'customers');
    expect(remaining).toEqual([]);
    expect(allPending(db)).toBe(0);
    expect(cache.read()).toMatchObject({ cursor: '5', cursorSchema: null });

    server.rejectKeys.clear();
    server.pulls.length = 0;
    const reload = jest.fn();
    const outcome = await runTurn(depsFor(db, server, cache, reload));
    expect(outcome).toEqual({ kind: 'done' });
    expect(server.pulls).toEqual(['5', null]); // önce silinenler, sonra tam çekme
    expect(db.all<Row>('SELECT name FROM customers WHERE id = ?', [IDS.customer2])).toEqual([{ name: 'İkinci Deneme' }]);
    expect(reload).toHaveBeenCalled();
    expect(allPending(db)).toBe(0);
  });

  it('"Tamam" eşleşen kayıt bulamazsa imleç korunur', () => {
    const db = freshDb();
    const cache = memoryCache({ cursor: '7' });
    acknowledgeRejection({ db, cache }, 'yok', 'customers');
    expect(cache.read().cursor).toBe('7');
  });
});

describe('çekme (test 6)', () => {
  function synced(): { db: Db; server: ReturnType<typeof fakeServer>; cache: ReturnType<typeof memoryCache> } {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    return { db, server, cache: memoryCache({ initialSyncDone: true, cursor: '0', cursorSchema: CURRENT_SCHEMA_VERSION }) };
  }

  it('kendi gönderdiğimiz satır geri gelince yazılmaz ve reloadFromDb çağrılmaz', async () => {
    const { db, server, cache } = synced();
    const deps = depsFor(db, server, cache);
    expect(await runTurn(deps)).toEqual({ kind: 'done' });
    expect(server.pulls).toEqual(['0']);
    expect(deps.reload).not.toHaveBeenCalled();
    expect(cache.read().cursor).not.toBe('0');
    expect(db.all<Row>('SELECT updated_at FROM customers WHERE id = ?', [IDS.customer])[0].updated_at).toBe(NOW);
  });

  it('farklı satır yazılır ve reloadFromDb TEK kez çağrılır; imleç ilerler', async () => {
    const { db, server, cache } = synced();
    const deps = depsFor(db, server, cache);
    await runTurn(deps);
    deps.reload.mockClear();
    // başka cihaz müşteriyi değiştirdi + yeni sipariş altı satırı ekledi
    await server.transport.push({
      tables: {
        customers: [{ id: IDS.customer, name: 'Başka cihaz', phone: null, address: null, created_at: NOW, archived_at: null, deleted: false }],
        pleat_types: [{ id: 'aaaaaaaa-0000-4000-8000-000000000001', sort_index: 1, name: 'Yeni pile', ratio: 3, archived_at: null, deleted: false }],
      },
    });
    const before = cache.read().cursor;
    await runTurn(deps);
    expect(deps.reload).toHaveBeenCalledTimes(1);
    expect(db.all<Row>('SELECT name FROM customers WHERE id = ?', [IDS.customer])).toEqual([{ name: 'Başka cihaz' }]);
    expect(db.all('SELECT id FROM pleat_types')).toHaveLength(2);
    expect(Number(cache.read().cursor)).toBeGreaterThan(Number(before));
    expect(pendingCount(db, 'customers')).toBe(0);
  });

  it('bekleyen yerel satır ezilmez: gönderimi reddedilse de çekilen sunucu hâli üstüne yazılmaz', async () => {
    const { db, server, cache } = synced();
    const deps = depsFor(db, server, cache);
    await runTurn(deps);
    // sunucuda başka cihaz müşteriyi değiştirdi; bu cihazda da bekleyen yerel düzeltme var ve gönderimi reddedilecek
    await server.transport.push({
      tables: { customers: [{ id: IDS.customer, name: 'Sunucu hali', phone: null, address: null, created_at: NOW, archived_at: null, deleted: false }] },
    });
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[0], name: 'Yerel düzeltme' } }], '2026-11-30T13:00:00.000Z');
    server.rejectKeys.set(`customers:${IDS.customer}`, { reason: 'not_visible', detail: '' });
    await runTurn(deps);
    expect(db.all<Row>('SELECT name FROM customers WHERE id = ?', [IDS.customer])).toEqual([{ name: 'Yerel düzeltme' }]);
    expect(pendingCount(db, 'customers')).toBe(1);
  });

  it('silinmiş gelen satır yerelde tombstone + kişisel alanlar temiz, reload çağrılır', async () => {
    const { db, server, cache } = synced();
    const deps = depsFor(db, server, cache);
    await runTurn(deps);
    deps.reload.mockClear();
    await server.transport.push({
      tables: { customers: [{ id: IDS.customer, name: '', phone: null, address: null, created_at: NOW, archived_at: null, deleted: true }] },
    });
    await runTurn(deps);
    expect(db.all<Row>('SELECT name, phone, address, deleted, sync_pending FROM customers WHERE id = ?', [IDS.customer])).toEqual([
      { name: '', phone: null, address: null, deleted: 1, sync_pending: 0 },
    ]);
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });

  it('çekme hatası: imleç ilerlemez', async () => {
    const { db, server, cache } = synced();
    server.failPull = new RemoteFailure('network', 'kopuk');
    const outcome = await runTurn(depsFor(db, server, cache));
    expect(outcome).toEqual({ kind: 'offline' });
    expect(cache.read().cursor).toBe('0');
  });

  it('yetim satır atlanır: öbürleri yazılır, imleç ilerlemez, tur "error"; üst kayıt gelince toparlanır', async () => {
    const { db, server, cache } = synced();
    const orphan = { id: 'aaaaaaaa-0000-4000-8000-0000000000aa', order_id: 'yok-sipariş', sort_index: 5, name: 'Yetim', deleted: false };
    const healthy = { ...orphan, id: 'aaaaaaaa-0000-4000-8000-0000000000bb', order_id: IDS.order, name: 'Sağlam' };
    await server.transport.push({ tables: { rooms: [orphan, healthy] } });

    const outcome = await runTurn(depsFor(db, server, cache));

    expect(outcome).toEqual({ kind: 'error', message: 'pull orphan rows: rooms' });
    expect(cache.read().cursor).toBe('0');
    expect(db.all('SELECT name FROM rooms WHERE id = ?', [healthy.id])).toEqual([{ name: 'Sağlam' }]);
    expect(db.all('SELECT id FROM rooms WHERE id = ?', [orphan.id])).toHaveLength(0);

    await server.transport.push({ tables: { rooms: [{ ...orphan, deleted: true }] } });
    expect(await runTurn(depsFor(db, server, cache))).toEqual({ kind: 'done' });
    expect(cache.read().cursor).not.toBe('0');
  });

  it('açık silme soruları saklanır; cevapta alan yoksa liste boşalır', async () => {
    const { db, server, cache } = synced();
    const pull = server.transport.pull;
    const raw = { id: 'q1', kind: 'customer', name: 'Ayşe', order_id: 'o1', order_number: 12 };
    server.transport.pull = async (cursor) => ({ ...(await pull(cursor)), conflicts: [raw, { id: 'bozuk' }] });
    await runTurn(depsFor(db, server, cache));
    expect(cache.read().conflicts).toEqual([{ id: 'q1', kind: 'customer', name: 'Ayşe', orderId: 'o1', orderNumber: 12 }]);
    server.transport.pull = pull;
    await runTurn(depsFor(db, server, cache));
    expect(cache.read().conflicts).toEqual([]);
  });
});

describe('üst kayıt bilgisi ve geri getirme', () => {
  it('ilk yükleme `restore` ve üst kayıt adlarını gönderir, normal tur `restore` göndermez', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    const cache = memoryCache();
    await runInitialUpload(depsFor(db, server, cache));
    const first = server.pushes[0];
    expect(first.restore).toBe(true);
    expect(first.parents?.customers?.[0]).toMatchObject({ id: first.tables.orders?.[0].customer_id, name: first.tables.customers?.[0].name });
    expect(first.parents?.rooms?.[0].id).toBe(first.tables.windows?.[0].room_id);

    db.run('UPDATE orders SET sync_pending = 1', []);
    await runTurn(depsFor(db, server, cache));
    expect(server.pushes.at(-1)).not.toHaveProperty('restore');
    expect(server.pushes.at(-1)?.parents?.customers).toHaveLength(1);
  });

  it('ilk indirmede yetim satır "henüz gönderilmedi" durumuna düşürmez, sonraki tur yine tam çeker', async () => {
    const db = freshDb();
    const server = fakeServer();
    const cache = memoryCache();
    await server.transport.push({
      tables: { rooms: [{ id: 'aaaaaaaa-0000-4000-8000-0000000000aa', order_id: 'yok', sort_index: 0, name: 'Yetim', deleted: false }] },
    });
    expect((await runTurn(depsFor(db, server, cache))).kind).toBe('error');
    expect(cache.read()).toMatchObject({ initialSyncDone: true, cursor: null });
    await runTurn(depsFor(db, server, cache));
    expect(server.pulls).toEqual([null, null]);
  });
});

describe('ilk eşitleme (test 7)', () => {
  it('(a) yerel boş: otomatik tam indirme, initialSyncDone, imleç saklanır', async () => {
    // sunucuyu başka bir cihaz doldurur
    const source = freshDb();
    seedFixture(source);
    const server = fakeServer();
    expect(await runInitialUpload(depsFor(source, server))).toEqual({ kind: 'done' });

    const target = freshDb();
    const cache = memoryCache();
    const deps = depsFor(target, server, cache);
    expect(await runTurn(deps)).toEqual({ kind: 'done' });
    expect(server.pulls[server.pulls.length - 1]).toBeNull();
    expect(cache.read().initialSyncDone).toBe(true);
    expect(cache.read().cursor).not.toBeNull();
    expect(deps.reload).toHaveBeenCalledTimes(1);
    for (const table of SEED_ORDER) {
      expect(target.all<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE deleted = 0`)[0].n).toBe(FIXTURE[table].length);
    }
    expect(allPending(target)).toBe(0);
    // içerik: kumaşın fiyatı ve JSON sütunları geldi
    expect(target.all<Row>('SELECT unit_price, price_updated_at FROM fabric_prices')).toEqual([{ unit_price: 120.5, price_updated_at: '2026-11-20T08:00:00.000Z' }]);
    expect(target.all<Row>('SELECT options FROM product_layers WHERE id = ?', [IDS.layerTul])).toEqual([{ options: '{"a":1,"b":[true,null]}' }]);
  });

  it('(a) yerelde yalnız silinmiş satır varsa boş sayılır, bekleyen tombstone işareti düşer', async () => {
    const db = freshDb();
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] }], NOW);
    applyRowOps(db, [{ kind: 'tombstone', table: 'customers', id: IDS.customer }], NOW);
    const server = fakeServer();
    expect(await runTurn(depsFor(db, server))).toEqual({ kind: 'done' });
    expect(server.pushes).toEqual([]);
    expect(allPending(db)).toBe(0);
  });

  it('(b) yerelde canlı veri var: kendiliğinden başlamaz, ağ çağrısı yok', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    const cache = memoryCache();
    expect(await runTurn(depsFor(db, server, cache))).toEqual({ kind: 'awaiting_initial_upload' });
    expect(server.pushes).toEqual([]);
    expect(server.pulls).toEqual([]);
    expect(cache.read().initialSyncDone).toBe(false);
  });

  it('(b) startInitialUpload canlıları işaretler, silinmişleri işaretlemez; gönderir, indirir, initialSyncDone', async () => {
    const db = freshDb();
    seedFixture(db);
    clearPending(db); // eski, gönderilmiş gibi: tombstone da yaratalım
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[0], id: 'bbbbbbbb-0000-4000-8000-000000000001', name: 'Silinecek' } }], NOW);
    applyRowOps(db, [{ kind: 'tombstone', table: 'customers', id: 'bbbbbbbb-0000-4000-8000-000000000001' }], NOW);
    expect(pendingCount(db, 'customers')).toBe(1); // bekleyen tombstone

    const server = fakeServer();
    const cache = memoryCache();
    expect(await runInitialUpload(depsFor(db, server, cache))).toEqual({ kind: 'done' });
    const sentCustomers = server.pushes.flatMap((payload) => payload.tables.customers ?? []).map((row) => row.id);
    expect(sentCustomers.sort()).toEqual([IDS.customer, IDS.customer2].sort()); // tombstone gitmedi
    expect(cache.read().initialSyncDone).toBe(true);
    expect(server.pulls).toEqual([null]);
    expect(allPending(db)).toBe(0);
    // sipariş başına bulut satırı: orders + order_prices aynı id
    const sent = server.pushes.flatMap((payload) => payload.tables.order_prices ?? []);
    expect(sent.map((row) => row.id).sort()).toEqual([IDS.order, IDS.order2].sort());
  });

  it('(b) ret varsa initialSyncDone false kalır, indirme yok; düğme tekrar basılabilir (idempotent)', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.rejectKeys.set(`rooms:${IDS.room}`, { reason: 'invalid', detail: 'x' });
    const cache = memoryCache();
    expect(await runInitialUpload(depsFor(db, server, cache))).toEqual({ kind: 'rejected', count: 1 });
    expect(cache.read().initialSyncDone).toBe(false);
    expect(server.pulls).toEqual([]);
    expect(cache.read().rejections).toHaveLength(1);

    // sorun giderildi: tekrar bas
    server.rejectKeys.clear();
    expect(await runInitialUpload(depsFor(db, server, cache))).toEqual({ kind: 'done' });
    expect(cache.read().initialSyncDone).toBe(true);
    expect(cache.read().rejections).toEqual([]);
    expect(allPending(db)).toBe(0);
  });

  it('(b) ağ yoksa initialSyncDone false, satırlar işaretli kalır; tekrar basınca tamamlanır', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    server.failPushAt = { call: 1, error: new RemoteFailure('network', 'kopuk') };
    const cache = memoryCache();
    expect(await runInitialUpload(depsFor(db, server, cache))).toEqual({ kind: 'offline' });
    expect(cache.read().initialSyncDone).toBe(false);
    expect(allPending(db)).toBe(TOTAL);
    server.failPushAt = null;
    expect(await runInitialUpload(depsFor(db, server, cache))).toEqual({ kind: 'done' });
  });

  it('initialSyncDone sonrası normal tur: önce gönder, sonra çek', async () => {
    const db = freshDb();
    seedFixture(db);
    const server = fakeServer();
    const cache = memoryCache();
    await runInitialUpload(depsFor(db, server, cache));
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[0], phone: '0555' } }], '2026-11-30T14:00:00.000Z');
    const calls: string[] = [];
    const wrapped: SyncTransport = {
      push: async (payload) => {
        calls.push('push');
        return server.transport.push(payload);
      },
      pull: async (cursor) => {
        calls.push('pull');
        return server.transport.pull(cursor);
      },
    };
    expect(await runTurn({ ...depsFor(db, server, cache), transport: wrapped })).toEqual({ kind: 'done' });
    expect(calls).toEqual(['push', 'pull']);
    expect(allPending(db)).toBe(0);
  });
});

describe('sürüm yükseltmesinde tam çekiş (Teslim BB2)', () => {
  const BRAND_ID = 'bbbbbbbb-0000-4000-8000-000000000001';
  const FABRIC_ID = 'bbbbbbbb-0000-4000-8000-000000000002';

  async function serverWithBrand() {
    const server = fakeServer();
    await server.transport.push({
      tables: {
        brands: [{ id: BRAND_ID, name: 'Taç', supplier_name: null, phone: null, email: null, address: null, note: null, created_at: NOW, archived_at: null, deleted: false }],
        fabrics: [{ id: FABRIC_ID, category: 'fabric', brand: 'Taç', brand_id: BRAND_ID, model: 'Gold', color: null, unit: 'mt', created_at: NOW, archived_at: null, deleted: false }],
      },
    });
    return server;
  }

  it('önbellekte cursorSchema yok (sahadaki mevcut kurulum): imleç ne olursa olsun tam çekiş (null), sonra imleç + cursorSchema yazılır, sonraki tur artımlı', async () => {
    const server = await serverWithBrand();
    const db = freshDb();
    const cache = memoryCache({ initialSyncDone: true, cursor: '2' });
    const deps = depsFor(db, server, cache);
    server.pulls.length = 0;

    expect(await runTurn(deps)).toEqual({ kind: 'done' });
    expect(server.pulls).toEqual(['2', null]);
    expect(cache.read().cursorSchema).toBe(CURRENT_SCHEMA_VERSION);
    const stored = cache.read().cursor;

    await runTurn(deps);
    expect(server.pulls).toEqual(['2', null, stored]);
  });

  it('cursorSchema eski (27): tam çekiş, markalar yerelde dolar ve fabrics.brand_id yazılır; cursorSchema güncellenir', async () => {
    const server = await serverWithBrand();
    const db = freshDb();
    const cache = memoryCache({ initialSyncDone: true, cursor: '2', cursorSchema: 27 });
    server.pulls.length = 0;

    await runTurn(depsFor(db, server, cache));

    expect(server.pulls).toEqual(['2', null]);
    expect(db.all<Row>('SELECT id, name FROM brands')).toEqual([{ id: BRAND_ID, name: 'Taç' }]);
    expect(db.all<Row>('SELECT id, brand_id FROM fabrics')).toEqual([{ id: FABRIC_ID, brand_id: BRAND_ID }]);
    expect(cache.read().cursorSchema).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('cursorSchema güncel: artımlı çekiş, tam çekiş yok', async () => {
    const server = await serverWithBrand();
    const db = freshDb();
    const cache = memoryCache({ initialSyncDone: true, cursor: '2', cursorSchema: CURRENT_SCHEMA_VERSION });
    server.pulls.length = 0;

    await runTurn(depsFor(db, server, cache));

    expect(server.pulls).toEqual(['2']);
    expect(db.all('SELECT id FROM brands')).toEqual([]);
  });

  it('itme çevrimdışı/hatalıysa çekiş yapılmaz, cursorSchema eski kalır (bir sonraki turda tam çekiş)', async () => {
    const server = await serverWithBrand();
    const db = freshDb();
    seedFixture(db);
    server.failPushAt = { call: server.pushes.length + 1, error: new RemoteFailure('network', 'kopuk') };
    const cache = memoryCache({ initialSyncDone: true, cursor: '2', cursorSchema: 27 });
    server.pulls.length = 0;

    expect(await runTurn(depsFor(db, server, cache))).toEqual({ kind: 'offline' });
    expect(server.pulls).toEqual([]);
    expect(cache.read()).toMatchObject({ cursor: '2', cursorSchema: 27 });
    expect(pendingCount(db, 'customers')).toBeGreaterThan(0);
  });

  it('bekleyen yerel satır tam çekişte ezilmez (itme reddedilse bile)', async () => {
    const server = await serverWithBrand();
    const db = freshDb();
    seedFixture(db);
    clearPending(db);
    await server.transport.push({
      tables: { customers: [{ id: IDS.customer, name: 'Sunucu hali', phone: null, address: null, created_at: NOW, archived_at: null, deleted: false }] },
    });
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[0], name: 'Yerel düzeltme' } }], '2026-11-30T13:00:00.000Z');
    server.rejectKeys.set(`customers:${IDS.customer}`, { reason: 'not_visible', detail: '' });
    const cache = memoryCache({ initialSyncDone: true, cursor: '0', cursorSchema: 27 });
    server.pulls.length = 0;

    await runTurn(depsFor(db, server, cache));

    expect(server.pulls).toEqual(['0', null]);
    expect(db.all<Row>('SELECT name FROM customers WHERE id = ?', [IDS.customer])).toEqual([{ name: 'Yerel düzeltme' }]);
    expect(pendingCount(db, 'customers')).toBe(1);
  });

  async function deletedElsewhere() {
    const server = fakeServer();
    const row = { id: IDS.customer, name: 'Silinecek', phone: null, address: null, created_at: NOW, archived_at: null };
    await server.transport.push({ tables: { customers: [{ ...row, deleted: false }] } });
    const db = freshDb();
    const cache = memoryCache({ initialSyncDone: true, cursor: '0', cursorSchema: 27 });
    await runTurn(depsFor(db, server, cache));
    cache.write({ cursorSchema: 27 });
    await server.transport.push({ tables: { customers: [{ ...row, deleted: true }] } });
    return { server, db, cache };
  }
  const liveCustomers = (db: Db) => db.all<Row>('SELECT id FROM customers WHERE deleted = 0');

  it('yükseltmeden önce başka cihazda silinen kayıt bu cihazda da silinir', async () => {
    const { server, db, cache } = await deletedElsewhere();
    expect(liveCustomers(db)).toHaveLength(1);
    await runTurn(depsFor(db, server, cache));
    expect(liveCustomers(db)).toEqual([]);
  });

  it('tam çekiş yarıda kalırsa imleç ve sürüm eski kalır, sonraki tur ikisini de yineler', async () => {
    const { server, db, cache } = await deletedElsewhere();
    const before = cache.read().cursor;
    const pull = server.transport.pull;
    server.transport.pull = async (cursor) => {
      if (cursor === null) throw new RemoteFailure('network', 'kopuk');
      return pull(cursor);
    };
    expect(await runTurn(depsFor(db, server, cache))).toEqual({ kind: 'offline' });
    expect(cache.read()).toMatchObject({ cursor: before, cursorSchema: 27 });
    server.transport.pull = pull;
    expect(await runTurn(depsFor(db, server, cache))).toEqual({ kind: 'done' });
    expect(cache.read().cursorSchema).toBe(CURRENT_SCHEMA_VERSION);
  });
});
