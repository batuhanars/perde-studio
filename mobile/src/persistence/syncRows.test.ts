import { applyPulledRows, applyRowOps } from './applyRowOps';
import type { PulledRows } from '@shared/persistence/pulledRows';
import type { Db, SqlValue } from '@shared/persistence/db';
import type { RowOp } from './diff';
import { migrate } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { clearPending, FIXTURE, IDS, NOW, seedFixture } from './testing/syncFixture';

// Senkron K4b-1: yazım kapısı işaretleri (test 2), çekilen satırların uygulanması (test 6, yerel kısım),
// sipariş altı tabloların order_id sütunu (v27).

const LATER = '2026-11-30T11:00:00.000Z';
const LATEST = '2026-11-30T12:00:00.000Z';

type Row = Record<string, SqlValue>;

function freshDb(): Db {
  const db = openNodeDb();
  migrate(db);
  return db;
}

function marks(db: Db, table: string, id: string): Row {
  return db.all<Row>(`SELECT sync_pending, sync_rev, sync_changed_at, deleted, updated_at FROM ${table} WHERE id = ?`, [id])[0];
}

describe('yazım kapısı işaretleri (applyRowOps)', () => {
  it('yeni satır: bekliyor, sync_rev 1, sync_changed_at yazım zamanı', () => {
    const db = freshDb();
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] }], NOW);
    expect(marks(db, 'customers', IDS.customer)).toEqual({ sync_pending: 1, sync_rev: 1, sync_changed_at: NOW, deleted: 0, updated_at: NOW });
  });

  it('ikinci yazım: sync_rev artar, sync_changed_at ilk değişiklikte kalır', () => {
    const db = freshDb();
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] }], NOW);
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[0], name: 'Değişti' } }], LATER);
    expect(marks(db, 'customers', IDS.customer)).toEqual({ sync_pending: 1, sync_rev: 2, sync_changed_at: NOW, deleted: 0, updated_at: LATER });
  });

  it('işaret kalktıktan sonraki yazım sync_changed_at\'ı yeniden başlatır, sync_rev artmaya devam eder', () => {
    const db = freshDb();
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] }], NOW);
    clearPending(db);
    expect(marks(db, 'customers', IDS.customer)).toMatchObject({ sync_pending: 0, sync_rev: 1, sync_changed_at: null });
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[0], phone: '1' } }], LATER);
    expect(marks(db, 'customers', IDS.customer)).toMatchObject({ sync_pending: 1, sync_rev: 2, sync_changed_at: LATER });
  });

  it('tombstone: bekliyor, sync_rev artar, sync_changed_at korunur, kişisel alan temiz', () => {
    const db = freshDb();
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] }], NOW);
    clearPending(db);
    applyRowOps(db, [{ kind: 'tombstone', table: 'customers', id: IDS.customer }], LATER);
    expect(marks(db, 'customers', IDS.customer)).toEqual({ sync_pending: 1, sync_rev: 2, sync_changed_at: LATER, deleted: 1, updated_at: LATER });
    expect(db.all<Row>('SELECT name, phone, address FROM customers')[0]).toEqual({ name: '', phone: null, address: null });
    applyRowOps(db, [{ kind: 'tombstone', table: 'customers', id: IDS.customer }], LATEST);
    expect(marks(db, 'customers', IDS.customer)).toMatchObject({ sync_rev: 3, sync_changed_at: LATER });
  });

  it('22 tablonun (16 ana + 6 fiyat) hepsinde upsert işaret yazar', () => {
    const db = freshDb();
    seedFixture(db);
    for (const table of Object.keys(FIXTURE) as (keyof typeof FIXTURE)[]) {
      for (const row of FIXTURE[table]) {
        expect(marks(db, table, row.id)).toMatchObject({ sync_pending: 1, sync_rev: 1, sync_changed_at: NOW });
      }
    }
  });

  it('hata atan işlem geri sarılır: işaretler de yazılmaz', () => {
    const db = freshDb();
    const bad: RowOp[] = [
      { kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] },
      { kind: 'upsert', table: 'orders', row: { ...FIXTURE.orders[0], customer_id: 'yok' } },
    ];
    expect(() => applyRowOps(db, bad, NOW)).toThrow();
    expect(db.all('SELECT id FROM customers')).toEqual([]);
  });
});

describe('order_id (v27): sipariş altı her satır siparişini taşır', () => {
  it('fixture: pencere, parça, katman, aksesuar, rustik ataması ve fiyat satırları doğru siparişte', () => {
    const db = freshDb();
    seedFixture(db);
    for (const table of ['rooms', 'windows', 'width_segments', 'product_layers', 'layer_addons', 'rustik_attachments', 'layer_prices', 'addon_prices', 'order_item_prices'] as const) {
      const rows = db.all<{ order_id: string }>(`SELECT order_id FROM ${table}`);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) expect(row.order_id).toBe(IDS.order);
    }
    expect(db.all('SELECT id, order_id FROM order_prices ORDER BY id')).toEqual(
      [IDS.order, IDS.order2].sort().map((id) => ({ id, order_id: id })),
    );
  });

  it('order_id NOT NULL ve siparişe bağlı: olmayan sipariş FK ile reddedilir', () => {
    const db = freshDb();
    seedFixture(db);
    expect(() =>
      applyRowOps(db, [{ kind: 'upsert', table: 'windows', row: { ...FIXTURE.windows[0], id: '00000000-0000-4000-8000-000000000102', order_id: 'yok' } }], LATER),
    ).toThrow();
  });
});

describe('çekilen satırlar (applyPulledRows)', () => {
  it('yeni satır yazılır: bekleyen yok, sync_rev 0, sayı doğru', () => {
    const db = freshDb();
    const pulled: PulledRows = {
      customers: [{ row: FIXTURE.customers[0], deleted: false }],
      orders: [{ row: FIXTURE.orders[0], deleted: false }],
    };
    expect(applyPulledRows(db, pulled, LATER)).toBe(2);
    expect(marks(db, 'customers', IDS.customer)).toEqual({ sync_pending: 0, sync_rev: 0, sync_changed_at: null, deleted: 0, updated_at: LATER });
    expect(db.all<Row>('SELECT name FROM customers')).toEqual([{ name: 'Deneme Müşteri' }]);
  });

  it('bekleyen yerel satır ezilmez', () => {
    const db = freshDb();
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[0], name: 'Yerel düzeltme' } }], NOW);
    const changed = applyPulledRows(db, { customers: [{ row: { ...FIXTURE.customers[0], name: 'Sunucu hali' }, deleted: false }] }, LATER);
    expect(changed).toBe(0);
    expect(db.all<Row>('SELECT name FROM customers')).toEqual([{ name: 'Yerel düzeltme' }]);
    expect(marks(db, 'customers', IDS.customer)).toMatchObject({ sync_pending: 1, sync_rev: 1 });
  });

  it('bekleyen yerel satır silinmiş gelen satırla da ezilmez', () => {
    const db = freshDb();
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] }], NOW);
    expect(applyPulledRows(db, { customers: [{ row: FIXTURE.customers[0], deleted: true }] }, LATER)).toBe(0);
    expect(marks(db, 'customers', IDS.customer)).toMatchObject({ deleted: 0, sync_pending: 1 });
  });

  it('aynı içerikli satır yazılmaz (değişen sayısı 0, updated_at ve işaretler dokunulmaz)', () => {
    const db = freshDb();
    seedFixture(db);
    clearPending(db);
    const pulled: PulledRows = {};
    for (const table of Object.keys(FIXTURE) as (keyof typeof FIXTURE)[]) {
      (pulled as Record<string, unknown>)[table] = FIXTURE[table].map((row) => ({ row, deleted: false }));
    }
    expect(applyPulledRows(db, pulled, LATER)).toBe(0);
    expect(marks(db, 'customers', IDS.customer)).toMatchObject({ updated_at: NOW, sync_rev: 1, sync_pending: 0 });
  });

  it('JSON sütununda yalnız anahtar sırası farklıysa aynı sayılır', () => {
    const db = freshDb();
    seedFixture(db);
    clearPending(db);
    const layer = FIXTURE.product_layers[0];
    expect(applyPulledRows(db, { product_layers: [{ row: { ...layer, options: '{"b":[true,null],"a":1}' }, deleted: false }] }, LATER)).toBe(0);
    expect(applyPulledRows(db, { product_layers: [{ row: { ...layer, options: '{"a":2,"b":[true,null]}' }, deleted: false }] }, LATER)).toBe(1);
  });

  it('farklı satır yazılır: işaret kalkık kalır, sync_rev dokunulmaz', () => {
    const db = freshDb();
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] }], NOW);
    clearPending(db);
    expect(applyPulledRows(db, { customers: [{ row: { ...FIXTURE.customers[0], name: 'Başka cihazdan' }, deleted: false }] }, LATER)).toBe(1);
    expect(db.all<Row>('SELECT name FROM customers')).toEqual([{ name: 'Başka cihazdan' }]);
    expect(marks(db, 'customers', IDS.customer)).toEqual({ sync_pending: 0, sync_rev: 1, sync_changed_at: null, deleted: 0, updated_at: LATER });
  });

  it('silinmiş gelen satır yerelde tombstone olur, kişisel alanlar temizlenir, bekleyen işaret yok', () => {
    const db = freshDb();
    seedFixture(db);
    clearPending(db);
    expect(applyPulledRows(db, { customers: [{ row: FIXTURE.customers[0], deleted: true }] }, LATER)).toBe(1);
    expect(db.all<Row>('SELECT name, phone, address, deleted, sync_pending FROM customers WHERE id = ?', [IDS.customer])).toEqual([
      { name: '', phone: null, address: null, deleted: 1, sync_pending: 0 },
    ]);
    // ikinci kez: zaten silinmiş
    expect(applyPulledRows(db, { customers: [{ row: FIXTURE.customers[0], deleted: true }] }, LATEST)).toBe(0);
  });

  it('yerelde olmayan satırın silinmiş hâli yazılmaz (hayalet tombstone yok)', () => {
    const db = freshDb();
    expect(applyPulledRows(db, { customers: [{ row: FIXTURE.customers[0], deleted: true }] }, LATER)).toBe(0);
    expect(db.all('SELECT id FROM customers')).toEqual([]);
  });

  it('silinmiş yerel satır canlı gelirse dirilir', () => {
    const db = freshDb();
    applyRowOps(db, [{ kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] }], NOW);
    applyRowOps(db, [{ kind: 'tombstone', table: 'customers', id: IDS.customer }], NOW);
    clearPending(db);
    expect(applyPulledRows(db, { customers: [{ row: FIXTURE.customers[0], deleted: false }] }, LATER)).toBe(1);
    expect(marks(db, 'customers', IDS.customer)).toMatchObject({ deleted: 0, sync_pending: 0 });
    expect(db.all<Row>('SELECT name FROM customers')).toEqual([{ name: 'Deneme Müşteri' }]);
  });

  it('kumaşta last_used_at yerelde korunur (güncelleme); yeni satırda satırdan gelir', () => {
    const db = freshDb();
    seedFixture(db);
    clearPending(db);
    const incoming = { ...FIXTURE.fabrics[0], model: 'Yeni model', last_used_at: null };
    expect(applyPulledRows(db, { fabrics: [{ row: incoming, deleted: false }] }, LATER)).toBe(1);
    expect(db.all<Row>('SELECT model, last_used_at FROM fabrics')).toEqual([{ model: 'Yeni model', last_used_at: FIXTURE.fabrics[0].last_used_at }]);
    // yalnız last_used_at farklıysa içerik aynı sayılır
    expect(applyPulledRows(db, { fabrics: [{ row: { ...incoming, last_used_at: '2030-01-01T00:00:00.000Z' }, deleted: false }] }, LATEST)).toBe(0);
  });

  it('ebeveyn önce yazılır: katman, pencere ve odadan önce gelse de FK patlamaz', () => {
    const db = freshDb();
    const pulled: PulledRows = {
      product_layers: [{ row: FIXTURE.product_layers[2], deleted: false }],
      windows: [{ row: FIXTURE.windows[0], deleted: false }],
      rooms: [{ row: FIXTURE.rooms[0], deleted: false }],
      orders: [{ row: FIXTURE.orders[0], deleted: false }],
      customers: [{ row: FIXTURE.customers[0], deleted: false }],
    };
    expect(applyPulledRows(db, pulled, LATER)).toBe(5);
  });

  it('hata atan çekme tek işlemde geri sarılır', () => {
    const db = freshDb();
    const pulled: PulledRows = {
      customers: [{ row: FIXTURE.customers[0], deleted: false }],
      orders: [{ row: { ...FIXTURE.orders[0], customer_id: 'yok' }, deleted: false }],
    };
    expect(() => applyPulledRows(db, pulled, LATER)).toThrow();
    expect(db.all('SELECT id FROM customers')).toEqual([]);
  });

  it('çekilen satır bekleyen sayılmaz (ilk yükleme onu gönderilecek sanmaz)', () => {
    const db = freshDb();
    applyPulledRows(db, { customers: [{ row: FIXTURE.customers[0], deleted: false }] }, LATER);
    expect(db.all<Row>('SELECT COUNT(*) AS n FROM customers WHERE sync_pending = 1')).toEqual([{ n: 0 }]);
  });
});
