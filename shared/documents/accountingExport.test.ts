import type { Customer } from '../domain/customer';
import type { Order, OrderPayment } from '../domain/order';
import { accountingFileName, accountingSheets, buildAccountingReport, type AccountingCell, type AccountingSheet } from './accountingExport';
import { renderAccountingHtml } from './renderAccountingHtml';

const DECEMBER = { from: '2026-12-01', to: '2026-12-31' };
const TODAY = '2026-12-22';
const SHOP = { shopName: 'Çiçek Perde', shopAddress: 'Merkez', shopPhone: '0555', shopTaxOffice: 'Erciyes', shopTaxNumber: '1234567890' };

function order(number: number, price: number, extra: Partial<Order> = {}, paid: number[] = []): Order {
  return {
    id: `o${number}`,
    customerId: 'c1',
    number,
    status: 'measuring',
    orderDate: '2026-12-05T12:00:00',
    deliveryDate: '2026-12-20',
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    deposit: null,
    depositMethod: null,
    payments: paid.map((amount, index): OrderPayment => ({ id: `p${index}`, paidOn: '2026-12-10', amount, method: 'card' })),
    lockedAt: '2026-12-06T22:00:00.000Z',
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: '2026-12-06T22:00:00.000Z', completionKind: 'installed', onHoldAt: null, onHoldNote: null, depositOn: null,
    items: [{ id: `i${number}`, name: 'Halka', quantity: 1, unit: 'adet', unitPrice: price, supplyStatus: 'in_shop' }],
    rooms: [],
    ...extra,
  } as unknown as Order;
}

const CUSTOMERS = [{ id: 'c1', name: '=HYPERLINK("x")' }] as Customer[];
/** Kuruş artığı üreten tutarlar. */
const ORDERS = [
  order(1, 100.1, { deposit: 0.3, depositMethod: 'cash' }, [0.1, 0.1]),
  order(2, 200.2, {}, [0.2]),
  order(3, 1000.454),
  order(4, 50, { deposit: 80, depositMethod: 'transfer' }),
];

const report = (orders = ORDERS) => buildAccountingReport({ orders, customers: CUSTOMERS, shop: SHOP, range: DECEMBER, today: TODAY });

const sheet = (sheets: AccountingSheet[], name: string) => sheets.find((entry) => entry.sheet === name) as AccountingSheet;
/** Metin hücresi ("Fazla ödeme …", BO §3) toplama girmez. */
const cents = (cell: AccountingCell) => (cell !== null && typeof cell.value === 'number' ? Math.round(cell.value * 100) : 0);
const values = (row: AccountingCell[]) => row.map((cell) => (cell === null ? null : cell.value));

/** Başlık ve son "Toplam" satırı hariç sütun toplamı ile toplam hücresi, kuruş olarak. */
function columnCents(target: AccountingSheet, header: string): [number, number] {
  const index = target.data[0].findIndex((cell) => cell !== null && cell.value === header);
  const body = target.data.slice(1, -1);
  return [body.reduce((total, row) => total + cents(row[index]), 0), cents(target.data[target.data.length - 1][index])];
}

describe('buildAccountingReport', () => {
  it('toplamlar satırların toplamı ve rapor rakamlarıyla aynı', () => {
    const data = report();
    expect(data.totals).toEqual({ revenue: 1350.75, received: 80.7, receivedCompleted: 80.7, receivedAdvance: 0, receivable: 1300.05 });
    expect(data.completedTotals).toEqual({ grandTotal: 1350.75, paid: 80.7, remaining: 1300.05 });
    expect(data.paymentsTotal).toBe(80.7);
    expect(data.rangeText).toBe('1–31 Aralık 2026');
    expect(data.taxLine).toBe('Vergi Dairesi: Erciyes · Vergi No: 1234567890');
  });

  it('vergi bilgisi yoksa satır yok', () => {
    const data = buildAccountingReport({ orders: [], customers: [], shop: { ...SHOP, shopTaxOffice: null, shopTaxNumber: null }, range: DECEMBER, today: TODAY });
    expect(data.taxLine).toBeNull();
    expect(data.totals).toEqual({ revenue: 0, received: 0, receivedCompleted: 0, receivedAdvance: 0, receivable: 0 });
  });
});

describe('accountingSheets', () => {
  const sheets = accountingSheets(report());

  it('dört sayfa', () => {
    expect(sheets.map((entry) => entry.sheet)).toEqual(['Özet', 'Tamamlanan İşler', 'Alınan Ödemeler', 'Açık Alacaklar']);
  });

  it('satırların toplamı alttaki toplamla kuruşu kuruşuna aynı', () => {
    for (const [name, header] of [
      ['Tamamlanan İşler', 'Genel Toplam'],
      ['Tamamlanan İşler', 'Ödenen'],
      ['Tamamlanan İşler', 'Kalan'],
      ['Alınan Ödemeler', 'Tutar'],
      ['Açık Alacaklar', 'Kalan'],
    ]) {
      const [rows, total] = columnCents(sheet(sheets, name), header);
      expect([name, header, rows]).toEqual([name, header, total]);
    }
  });

  it('tutar sayı hücresi (#,##0.00, kuruşa yuvarlı), tarih gerçek tarih (gün kaymaz), serbest metin metin', () => {
    const [, first] = sheet(sheets, 'Tamamlanan İşler').data;
    expect(first[1]).toEqual({ value: '=HYPERLINK("x")', type: String });
    expect(first[2]).toEqual({ value: new Date(Date.UTC(2026, 11, 5)), type: Date, format: 'dd.mm.yyyy' });
    // 22:00 UTC = İstanbul'da ertesi gün.
    expect(first[3]).toEqual({ value: new Date(Date.UTC(2026, 11, 7)), type: Date, format: 'dd.mm.yyyy' });
    expect(first[5]).toEqual({ value: 100.1, type: Number, format: '#,##0.00' });
    for (const entry of sheets) {
      for (const cell of entry.data.flat()) {
        if (cell !== null && 'format' in cell && cell.format === '#,##0.00') {
          expect(cell.value).toBe(Math.round((cell.value as number) * 100) / 100);
        }
      }
    }
  });

  it('özet sayfasında firma, vergi, aralık, düzenleme tarihi, toplamlar ve üç not', () => {
    const rows = sheet(sheets, 'Özet').data.map(values);
    const flat = rows.flat();
    expect(flat).toEqual(expect.arrayContaining(['Çiçek Perde', 'Erciyes', '1234567890', '1–31 Aralık 2026', 1350.75, 80.7, 1300.05]));
    expect(flat).toEqual(
      expect.arrayContaining(['Fatura yerine geçmez.', 'Tutarlara göre KDV ayrımı yapılmamıştır.', 'Kaporalar alındığı günle, günü kayıtlı olmayanlar iş tarihiyle gösterilir.'])
    );
  });
});

describe('accountingFileName', () => {
  it('firma adı ASCII parça, baş ve son gün', () => {
    expect(accountingFileName('Çiçek Perde', DECEMBER, 'xlsx')).toBe('Muhasebe-Cicek-Perde-2026-12-01-2026-12-31.xlsx');
    expect(accountingFileName(null, DECEMBER, 'pdf')).toBe('Muhasebe-2026-12-01-2026-12-31.pdf');
  });
});

describe('renderAccountingHtml', () => {
  const html = renderAccountingHtml(report(), '@font-face{}');

  it('firma, aralık, toplamlar, notlar; serbest metin kaçışlı', () => {
    for (const text of ['Çiçek Perde', 'Erciyes', '1–31 Aralık 2026', '22.12.2026', '1.350,75 TL', '80,70 TL', '1.300,05 TL', 'Fatura yerine geçmez.', 'Kaporalar alındığı günle, günü kayıtlı olmayanlar iş tarihiyle gösterilir.']) {
      expect(html).toContain(text);
    }
    expect(html).toContain('=HYPERLINK(&quot;x&quot;)');
    expect(html).not.toContain('=HYPERLINK("x")');
  });

  it('A4 dikey, başlık satırı tekrar eder, satır bölünmez', () => {
    expect(html).toContain('size: A4 portrait');
    expect(html).toContain('display: table-header-group');
    expect(html).toContain('break-inside: avoid');
    expect(html.match(/<thead>/g)).toHaveLength(3);
  });

  it('satır yoksa tablo yerine metin', () => {
    const empty = renderAccountingHtml(report([]), '');
    expect(empty).not.toContain('<thead>');
    expect(empty).toContain('Kayıt yok');
  });
});
