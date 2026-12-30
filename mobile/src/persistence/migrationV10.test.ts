import { defaultShopSettings } from '@shared/domain/catalog';
import type { Order } from '@shared/domain/order';
import { orderMoney } from '@shared/domain/orderSummary';
import { inspectBackup } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll, type PersistedState } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';

const NOW = '2026-10-20T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** v9 veritabanı: TL iskontolu (500) bir sipariş. Gerçek tabletteki durum. */
function v9Db(): Db {
  const db = openNodeDb();
  for (let index = 0; index < 9; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 9');
  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', {
    id: 'o1',
    customer_id: 'c1',
    number: 1,
    status: 'measuring',
    order_date: NOW,
    discount: 500,
    deposit: 100,
    updated_at: NOW,
  });
  insert(db, 'order_items', {
    id: 'i1',
    order_id: 'o1',
    sort_index: 0,
    name: 'Korniş',
    quantity: 10,
    unit: 'mt',
    unit_price: 100,
    updated_at: NOW,
  });
  return db;
}

describe('migration v10: orders.discount_percent', () => {
  it('v9 -> v10: TL iskonto yerinde, yüzde NULL, para zinciri aynı', () => {
    const db = v9Db();
    migrate(db);

    expect(readUserVersion(db)).toBe(34);
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    const order = loadOrder(db);
    expect(order.discount).toBe(500);
    expect(order.discountPercent).toBeNull();
    // Liste 0 (oda yok): iskonto 500 TL olduğu gibi hesaba girer, aksesuar 10 x 100.
    expect(orderMoney(order)).toMatchObject({ discount: 500, accessories: 1000, deposit: 100, grandTotal: 500, remaining: 400 });
  });

  it('v9 yedeği geri yükleme yolunda (inspectBackup) v10\'a çıkar, iskonto korunur', () => {
    const db = v9Db();
    insert(db, 'app_meta', { key: 'snapshot_at', value: NOW });
    expect(inspectBackup(db)).toMatchObject({ ok: true, orderCount: 1 });
    expect(readUserVersion(db)).toBe(34);
    expect(loadOrder(db)).toMatchObject({ discount: 500, discountPercent: null });
  });

  it('yeni sipariş: ikisi de NULL; yüzde yaz -> yükle aynı döner (0 ayrı saklanır)', () => {
    const db = openNodeDb();
    migrate(db);
    const persister = createPersister(db, undefined, () => NOW);
    const base: Order = {
      id: 'o1',
      customerId: 'c1',
      number: 1,
      status: 'draft',
      orderDate: NOW,
      deliveryDate: null,
      modelNo: null,
      note: null,
      archivedAt: null,
      discount: null,
      discountPercent: null,
      discountDivisor: null,
      discountIncludesItems: false,
      paymentTerms: null,
      deposit: null,
      depositMethod: null, payments: [],
      lockedAt: null,
      cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
      contract: null,
      items: [],
      rooms: [],
    };
    const state = (order: Order): PersistedState => ({
      customers: [{ id: 'c1', name: 'A', phone: null, address: null, createdAt: NOW, archivedAt: null }],
      orders: [order],
      brands: [], fabrics: [],
      pleatTypes: [],
      productVariants: [], contractClauses: [],
      settings: defaultShopSettings(),
    });

    persister.flush(state(base));
    expect(loadOrder(db)).toMatchObject({ discount: null, discountPercent: null });

    persister.flush(state({ ...base, discountPercent: 7.5 }));
    expect(loadOrder(db)).toMatchObject({ discount: null, discountPercent: 7.5 });

    persister.flush(state({ ...base, discountPercent: 0 }));
    expect(loadOrder(db).discountPercent).toBe(0);
  });
});

function loadOrder(db: Db): Order {
  return loadAll(db).orders[0];
}
