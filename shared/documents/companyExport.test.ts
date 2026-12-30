import type { Fabric } from '../domain/catalog';
import type { Customer } from '../domain/customer';
import { newOrder, type Order } from '../domain/order';
import { orderMoney } from '../domain/orderSummary';
import { createFon, createTul } from '../domain/product';
import type { Room } from '../domain/types';
import type { PersistedState } from '../persistence/buildState';
import { buildAccountingReport, type AccountingCell, type AccountingSheet } from './accountingExport';
import { companyExportFileName, companyExportSheets } from './companyExport';

const DECEMBER = { from: '2026-12-01', to: '2026-12-31' };
const TODAY = '2026-12-24';

const FABRIC = {
  id: 'f1', category: 'fabric', brand: 'Brillant', brandId: null, model: '-12', color: null, unit: 'mt', unitPrice: 670,
  priceUpdatedAt: '2026-12-01T10:00:00.000Z', lastUsedAt: null, createdAt: '2026-11-01T10:00:00.000Z', archivedAt: '2026-12-02T10:00:00.000Z',
} as Fabric;

const CUSTOMERS: Customer[] = [
  { id: 'c1', name: '=HYPERLINK("x")', phone: '+90 555', address: null, createdAt: '2026-12-01T22:30:00.000Z', archivedAt: null },
  { id: 'c2', name: '@Ayşe', phone: null, address: 'Merkez', createdAt: '2026-11-01T09:00:00.000Z', archivedAt: '2026-12-02T09:00:00.000Z' },
];

function room(): Room {
  const tul = createTul();
  const fon = createFon('left');
  return {
    id: 'r1', sortIndex: 0, name: 'Salon',
    windows: [
      {
        id: 'w1', sortIndex: 0, leftHeight: 260, rightHeight: 260, canvasPosition: { x: 0, y: 0 }, note: null,
        widthSegments: [{ id: 's1', sortIndex: 0, kind: 'glass', width: 300, note: null }],
        productLayers: [
          {
            ...tul, note: '-kısa olacak', pricing: { ...tul.pricing, fabricId: 'f1', quantity: 9.71, unitPrice: 670 },
            addons: [{ id: 'a1', name: 'Motor', unit: 'adet', quantity: 1, unitPrice: 1000, source: 'manual', supplyStatus: 'ordered', supplyOrderedAt: null }],
          },
          // Ölçüsü ve fiyatı girilmemiş, işe dahil değil.
          { ...fon, included: false },
        ],
      },
    ],
  };
}

function order(number: number, extra: Partial<Order>): Order {
  return { ...newOrder({ id: `o${number}`, customerId: 'c1', number, orderDate: '2026-12-05T12:00:00' }), lockedAt: '2026-12-06T22:00:00.000Z', completedAt: '2026-12-06T22:00:00.000Z', ...extra };
}

const ORDERS: Order[] = [
  order(3, { cancelledAt: '2026-12-09T10:00:00.000Z', rooms: [room()], deposit: 100 }),
  order(1, {
    rooms: [room()], discountPercent: 10, deposit: 500, depositMethod: 'cash', payments: [{ id: 'p1', paidOn: '2026-12-10', amount: 0.1, method: null }],
    items: [{ id: 'i1', name: '+Halka', quantity: 2, unit: 'adet', unitPrice: null, supplyStatus: 'not_ordered', supplyOrderedAt: null }],
  }),
  order(2, { customerId: 'c2', archivedAt: '2026-12-08T10:00:00.000Z', rooms: [room()], note: '=1+1', modelNo: '-5' }),
];

const state = (extra: Partial<PersistedState> = {}): PersistedState => ({
  customers: CUSTOMERS, orders: ORDERS, brands: [], fabrics: [FABRIC], pleatTypes: [], productVariants: [], contractClauses: [],
  settings: {} as PersistedState['settings'],
  ...extra,
});

const sheets = companyExportSheets(state());
const sheet = (name: string, list: AccountingSheet[] = sheets) => list.find((entry) => entry.sheet === name) as AccountingSheet;
const value = (cell: AccountingCell) => (cell === null ? null : cell.value);
/** Başlık → değer eşlemesiyle satırlar. */
const records = (name: string) => {
  const [header, ...rows] = sheet(name).data;
  return rows.map((row) => Object.fromEntries(header.map((cell, index) => [value(cell), value(row[index])])));
};
const day = (month: number, date: number) => new Date(Date.UTC(2026, month - 1, date));

describe('companyExportSheets', () => {
  it('beş sayfa, ilk satır sabit, her satır başlık kadar hücre', () => {
    expect(sheets.map((entry) => entry.sheet)).toEqual(['Müşteriler', 'İşler', 'Ürünler', 'Ödemeler', 'Katalog']);
    for (const entry of sheets) {
      expect(entry.stickyRowsCount).toBe(1);
      for (const row of entry.data) expect(row).toHaveLength(entry.columns.length);
    }
  });

  it('boş firma: yalnız başlıklar', () => {
    const empty = companyExportSheets(state({ customers: [], orders: [], fabrics: [] }));
    expect(empty.map((entry) => entry.data.length)).toEqual([1, 1, 1, 1, 1]);
  });

  it('müşteri: iş sayısı, İstanbul günü, arşiv işareti', () => {
    const byName = Object.fromEntries(records('Müşteriler').map((row) => [row.Ad, row]));
    // 22:30 UTC = İstanbul'da ertesi gün.
    expect(byName['=HYPERLINK("x")']).toMatchObject({ 'İş Sayısı': 2, 'Kayıt Tarihi': day(12, 2), 'Arşivde mi': 'Hayır', Adres: null });
    expect(byName['@Ayşe']).toMatchObject({ 'İş Sayısı': 1, 'Arşivde mi': 'Evet', Telefon: null });
  });

  it('formül görünümlü metinler metin hücresi', () => {
    for (const entry of sheets) {
      for (const cell of entry.data.flat()) {
        if (cell !== null && typeof cell.value === 'string') expect(cell.type).toBe(String);
      }
    }
    expect(records('İşler')[1]).toMatchObject({ Not: '=1+1', 'Model No': '-5' });
  });

  it('işler: iskonto, iptal, arşiv; tutarlar orderMoney ile aynı', () => {
    const [first, second, third] = records('İşler');
    const money = orderMoney(ORDERS[1]);
    expect(first).toMatchObject({ 'İş No': 1, Durum: 'Tamamlandı', 'Genel Toplam': money.grandTotal, Kalan: money.remaining, 'Ödenen': 500.1, 'Arşivde mi': 'Hayır' });
    expect(second).toMatchObject({ 'İş No': 2, 'Müşteri': '@Ayşe', 'Arşivde mi': 'Evet', 'Tamamlanma': day(12, 7), 'Teslim': null });
    expect(third).toMatchObject({ 'İş No': 3, Durum: 'İptal' });
  });

  it('ürünler: ek kalem ve aksesuar satır; boş ölçü/fiyat boş hücre', () => {
    const rows = records('Ürünler').filter((row) => row['İş No'] === 1);
    expect(rows.map((row) => row['Tür'])).toEqual(['Tül', 'Tül · Ek kalem', 'Sol Fon', 'Aksesuar']);
    const [tul, addon, fon, item] = rows;
    expect(tul).toMatchObject({ Oda: 'Salon', Pencere: 1, Marka: 'Brillant', Model: '-12', Renk: null, 'En (cm)': 300, 'Boy (cm)': 260, Miktar: 9.71, Birim: 'mt', 'Birim Fiyat': 670, Tutar: 6505.7, 'İşe Dahil': 'Evet', Not: '-kısa olacak' });
    expect(addon).toMatchObject({ Model: 'Motor', Tutar: 1000, 'Sipariş Durumu': 'Sipariş verildi', 'En (cm)': null });
    expect(fon).toMatchObject({ 'En (cm)': null, 'Boy (cm)': null, Miktar: null, 'Birim Fiyat': null, Tutar: null, 'İşe Dahil': 'Hayır' });
    expect(item).toMatchObject({ Oda: null, Model: '+Halka', Miktar: 2, 'Birim Fiyat': null, Tutar: null });
  });

  it('ödemeler: iptal işin parası işaretli', () => {
    expect(records('Ödemeler').map((row) => [row['İş No'], row['Tür'], row.Tutar, row.Tarih])).toEqual([
      [1, 'Kapora', 500, day(12, 5)],
      [3, 'Kapora (iptal iş)', 100, day(12, 5)],
      [1, 'Ödeme', 0.1, day(12, 10)],
    ]);
  });

  it('katalog: bölüm, fiyat, güncelleme, arşiv', () => {
    expect(records('Katalog')).toEqual([
      { 'Bölüm': 'Kumaş', Marka: 'Brillant', Model: '-12', Renk: null, Birim: 'mt', 'Birim Fiyat': 670, 'Güncelleme': day(12, 1), 'Arşivde mi': 'Evet' },
    ]);
  });

  it('toplamlar Muhasebe toplamıyla aynı', () => {
    const report = buildAccountingReport({ orders: ORDERS, customers: CUSTOMERS, shop: state().settings, range: DECEMBER, today: TODAY });
    const cents = (amounts: unknown[]) => amounts.reduce<number>((sum, amount) => sum + Math.round((amount as number) * 100), 0);
    // İptal dışındaki tamamlanmış işler = ciroya giren işler.
    const jobs = records('İşler').filter((row) => row.Durum === 'Tamamlandı');
    expect(cents(jobs.map((row) => row['Genel Toplam']))).toBe(cents([report.completedTotals.grandTotal]));
    expect(cents(jobs.map((row) => row['Ödenen']))).toBe(cents([report.completedTotals.paid]));
    expect(cents(jobs.map((row) => row.Kalan))).toBe(cents([report.completedTotals.remaining]));
    const payments = records('Ödemeler').filter((row) => !String(row['Tür']).includes('iptal'));
    expect(cents(payments.map((row) => row.Tutar))).toBe(cents([report.paymentsTotal]));
  });
});

describe('companyExportFileName', () => {
  it('firma adı ASCII parça', () => {
    expect(companyExportFileName('Çiçek Perde', TODAY)).toBe('Cicek-Perde-Veriler-2026-12-24.xlsx');
    expect(companyExportFileName(null, TODAY)).toBe('Veriler-2026-12-24.xlsx');
  });
});

describe('tedarikçiler sayfası (TD)', () => {
  it('verilirse altıncı sayfa olarak eklenir', () => {
    const supplier = {
      id: 's1', name: 'Örnek Tedarik', contactName: null, phone: null, email: null, address: null,
      taxOffice: 'Örnek VD', taxNumber: '1234567890', note: null, createdAt: '2026-12-30T00:00:00.000Z', archivedAt: null,
    };
    const result = companyExportSheets(state({ customers: [], orders: [], fabrics: [] }), { suppliers: [supplier], brandSupplierIds: new Map() });
    const last = result[result.length - 1];
    expect(last.sheet).toBe('Tedarikçiler');
    expect(last.data).toHaveLength(2);
    for (const row of last.data) expect(row).toHaveLength(last.columns.length);
  });
});
