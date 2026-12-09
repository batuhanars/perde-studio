import type { Db } from '@shared/persistence/db';
import { migrate } from './migrations';
import { readRejectionLookup } from './rejectionLookup';
import { openNodeDb } from './testing/nodeDb';
import { FIXTURE, IDS, seedFixture } from './testing/syncFixture';
import { applyRowOps } from './applyRowOps';
import { readLiveCounts } from './syncState';
import { initialUploadConfirmText } from '../screens/sync/syncTexts';

// Senkron K4c: ret satırının yerel veriden okunması ve ilk yükleme onayı sayıları (contract §4.1, §5; testler 4, 6).

function freshDb(): Db {
  const db = openNodeDb();
  migrate(db);
  seedFixture(db);
  return db;
}

describe('readRejectionLookup', () => {
  it('sipariş ve siparişe bağlı satır: numara ve müşteri adı', () => {
    const db = freshDb();
    expect(readRejectionLookup(db, 'orders', IDS.order)).toEqual({ orderNumber: 41, customerName: 'Deneme Müşteri', recordName: null });
    expect(readRejectionLookup(db, 'windows', IDS.window)).toEqual({ orderNumber: 41, customerName: 'Deneme Müşteri', recordName: null });
    expect(readRejectionLookup(db, 'order_payments', IDS.payment).orderNumber).toBe(41);
  });

  it('müşteri: ad hem müşteri adı hem kayıt adı', () => {
    const db = freshDb();
    expect(readRejectionLookup(db, 'customers', IDS.customer)).toEqual({ orderNumber: null, customerName: 'Deneme Müşteri', recordName: 'Deneme Müşteri' });
  });

  it('katalog kaydı: kumaş, pile, perde türü, madde ve fiyat tabloları ana kaydın adını verir', () => {
    const db = freshDb();
    expect(readRejectionLookup(db, 'fabrics', IDS.fabric).recordName).toBe('Marka Model 1 Krem');
    expect(readRejectionLookup(db, 'fabric_prices', IDS.fabric).recordName).toBe('Marka Model 1 Krem');
    expect(readRejectionLookup(db, 'pleat_types', IDS.pleat).recordName).toBe('Pileli');
    expect(readRejectionLookup(db, 'product_variants', IDS.variant).recordName).toBe('Düz tül');
    expect(readRejectionLookup(db, 'variant_prices', IDS.variant).recordName).toBe('Düz tül');
    expect(readRejectionLookup(db, 'contract_clauses', IDS.clause).recordName).toBe('Teslim 20 gündür.');
  });

  it('bulunamayan kayıt ve ayar: hepsi null', () => {
    const db = freshDb();
    const none = { orderNumber: null, customerName: null, recordName: null };
    expect(readRejectionLookup(db, 'orders', 'yok')).toEqual(none);
    expect(readRejectionLookup(db, 'windows', 'yok')).toEqual(none);
    expect(readRejectionLookup(db, 'fabrics', 'yok')).toEqual(none);
    expect(readRejectionLookup(db, 'shop_settings', 'shop')).toEqual(none);
  });
});

describe('readLiveCounts (test 6)', () => {
  it('canlı müşteri ve sipariş sayılır (arşivliler dahil); silinmişler sayılmaz', () => {
    const db = freshDb();
    expect(readLiveCounts(db)).toEqual({ customers: FIXTURE.customers.length, orders: FIXTURE.orders.length });
    expect(FIXTURE.customers.some((customer) => customer.archived_at !== null)).toBe(true);

    applyRowOps(db, [{ kind: 'tombstone', table: 'customers', id: IDS.customer2 }], '2026-11-30T11:00:00.000Z');
    applyRowOps(db, [{ kind: 'tombstone', table: 'orders', id: IDS.order2 }], '2026-11-30T11:00:00.000Z');
    const counts = readLiveCounts(db);
    expect(counts).toEqual({ customers: FIXTURE.customers.length - 1, orders: FIXTURE.orders.length - 1 });
    expect(initialUploadConfirmText(counts.customers, counts.orders)).toContain(`${counts.customers} müşteri ve ${counts.orders} sipariş`);
  });
});
