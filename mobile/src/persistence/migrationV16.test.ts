import { defaultShopSettings } from '@shared/domain/catalog';
import { buildContractSnapshot, type OrderContract } from '@shared/domain/contract';
import type { Order } from '@shared/domain/order';
import { applyRowOps } from './applyRowOps';
import type { Db, SqlValue } from '@shared/persistence/db';
import { diffCatalog, diffOrders } from './diff';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { ORDERS_WITH_PRICES } from './testing/priceViews';

const NOW = '2026-11-04T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** v15 şemasında küçük tablet: kilitli sipariş + imzalı sözleşme + firma ayarı. */
function v15Db(): Db {
  const db = openNodeDb();
  for (let index = 0; index < 15; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 15');
  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, locked_at: NOW, deposit: 500, updated_at: NOW });
  insert(db, 'shop_settings', { id: 'shop', shop_name: 'Yıldırım Perde', updated_at: NOW });
  const snapshot = buildContractSnapshot({
    order: baseOrder(),
    customer: { name: 'Ayşe', address: null, phone: null },
    shop: { ...defaultShopSettings(), shopName: 'Yıldırım Perde' },
    clauses: [],
    fabrics: [],
    pleatTypes: [],
  });
  insert(db, 'order_contracts', {
    id: 'o1',
    order_id: 'o1',
    snapshot: JSON.stringify(snapshot),
    customer_signature: JSON.stringify({ width: 100, height: 50, strokes: [[1, 2, 90, 40]] }),
    customer_signed_at: NOW,
    updated_at: NOW,
  });
  return db;
}

function baseOrder(): Order {
  return {
    id: 'o1', customerId: 'c1', number: 1, status: 'measuring', orderDate: NOW, deliveryDate: null, modelNo: null, note: null,
    archivedAt: null, discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, paymentTerms: null, deposit: 500, depositMethod: null, payments: [],
    lockedAt: NOW, contract: null, items: [], rooms: [],
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
  };
}

describe('migration v16: vergi bilgisi, ödeme şartları, müşteri TC, yeniden açılma (Teslim Revize P)', () => {
  it('v15 -> v16: sürüm 16, eski veri yerinde, beş yeni alan NULL', () => {
    const db = v15Db();
    migrate(db);

    expect(readUserVersion(db)).toBe(34);
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    const order = db.all<Record<string, SqlValue>>(ORDERS_WITH_PRICES)[0];
    expect(order).toMatchObject({ id: 'o1', deposit: 500, locked_at: NOW, payment_terms: null });
    const shop = db.all<Record<string, SqlValue>>('SELECT * FROM shop_settings')[0];
    expect(shop).toMatchObject({ shop_name: 'Yıldırım Perde', shop_tax_office: null, shop_tax_number: null });
    const contract = db.all<Record<string, SqlValue>>('SELECT * FROM order_contracts')[0];
    expect(contract).toMatchObject({ customer_signed_at: NOW, customer_national_id: null, reopened_at: null });
    expect(contract.customer_signature).not.toBeNull();

    const state = loadAll(db);
    expect(state.orders[0].paymentTerms).toBeNull();
    expect(state.orders[0].contract).toMatchObject({ customerNationalId: null, reopenedAt: null });
    expect(state.orders[0].contract!.customerSignature).not.toBeNull();
    expect(state.settings).toMatchObject({ shopName: 'Yıldırım Perde', shopTaxOffice: null, shopTaxNumber: null });
  });

  it('ikinci migrate no-op, veri yerinde', () => {
    const db = v15Db();
    migrate(db);
    const first = db.all('SELECT * FROM order_contracts');
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(db.all('SELECT * FROM order_contracts')).toEqual(first);
  });

  it('boş veritabanından (v1 -> v16) kurulur', () => {
    const db = openNodeDb();
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
  });

  it('kalıcılık gidiş-dönüşü: payment_terms, vergi dairesi/no, müşteri TC, reopened_at', () => {
    const db = v15Db();
    migrate(db);
    const loaded = loadAll(db);
    const contract: OrderContract = {
      ...loaded.orders[0].contract!,
      customerNationalId: '12345678901',
      reopenedAt: '2026-11-05T09:00:00.000Z',
    };
    const next: Order = { ...loaded.orders[0], paymentTerms: 'Kapora peşin,\nkalan teslimde', contract };
    applyRowOps(db, diffOrders(loaded.orders, [next]), NOW);

    const settings = { ...loaded.settings, shopTaxOffice: 'Osmangazi', shopTaxNumber: '0123456789' };
    applyRowOps(
      db,
      diffCatalog(
        { brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: loaded.settings },
        { brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings },
      ),
      NOW,
    );

    const again = loadAll(db);
    expect(again.orders[0].paymentTerms).toBe('Kapora peşin,\nkalan teslimde');
    expect(again.orders[0].contract).toStrictEqual(contract);
    // Vergi no metin: baştaki sıfır korunur.
    expect(again.settings).toMatchObject({ shopTaxOffice: 'Osmangazi', shopTaxNumber: '0123456789' });
  });
});
