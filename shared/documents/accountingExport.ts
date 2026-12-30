/**
 * Muhasebe çıktısının modeli (Web Rapor + Muhasebe §4): ekran, Excel ve PDF aynı rakamları buradan alır. Saf;
 * Excel kütüphanesinden habersiz (hücre biçimi `write-excel-file`ınkiyle yapısal olarak uyumlu).
 * Toplamlar satırların (kuruşa yuvarlı) toplamıdır.
 */

import { istanbulDayKey } from '../domain/accountAccess';
import { completedJobs, receivables, receivedPayments, type CompletedJob, type ReceivedPayment, type Receivables } from '../domain/accounting';
import type { DateRange } from '../domain/archiveSearch';
import type { ShopSettings } from '../domain/catalog';
import type { Customer } from '../domain/customer';
import type { Order } from '../domain/order';
import { roundMoney } from '../domain/pricing';
import { balanceCell, balanceView } from '../domain/orderSummary';
import { formatReportRange, RECEIVED_ADVANCE_LABEL, RECEIVED_COMPLETED_LABEL } from '../domain/report';
import { fileNamePart } from '../lib/fileName';

export const ACCOUNTING_NOTES: readonly string[] = [
  'Fatura yerine geçmez.',
  'Tutarlara göre KDV ayrımı yapılmamıştır.',
  'Kaporalar alındığı günle, günü kayıtlı olmayanlar iş tarihiyle gösterilir.',
];

export const PAYMENT_KIND_LABELS: Readonly<Record<ReceivedPayment['kind'], string>> = { deposit: 'Kapora', payment: 'Ödeme' };

export type AccountingShop = Pick<ShopSettings, 'shopName' | 'shopAddress' | 'shopPhone' | 'shopTaxOffice' | 'shopTaxNumber'>;

export interface AccountingReport {
  shop: AccountingShop;
  /** "Vergi Dairesi: … · Vergi No: …"; ikisi de boşsa `null`. */
  taxLine: string | null;
  range: DateRange;
  rangeText: string;
  /** Düzenleme tarihi (`YYYY-MM-DD`); açık alacak bu güne göredir. */
  issueDay: string;
  /** `receivedCompleted + receivedAdvance = received` (BO §4). */
  totals: { revenue: number; received: number; receivedCompleted: number; receivedAdvance: number; receivable: number };
  completed: CompletedJob[];
  completedTotals: { grandTotal: number; paid: number; remaining: number };
  payments: ReceivedPayment[];
  paymentsTotal: number;
  receivables: Receivables;
}

function sum<T>(rows: readonly T[], pick: (row: T) => number): number {
  return roundMoney(rows.reduce((total, row) => total + pick(row), 0));
}

export function buildAccountingReport(input: {
  orders: readonly Order[];
  customers: readonly Pick<Customer, 'id' | 'name'>[];
  shop: AccountingShop;
  range: DateRange;
  today: string;
}): AccountingReport {
  const { orders, customers, shop, range, today } = input;
  const completed = completedJobs(orders, customers, range);
  const payments = receivedPayments(orders, customers, range);
  const open = receivables(orders, customers, today);
  const completedTotals = {
    grandTotal: sum(completed, (job) => job.grandTotal),
    paid: sum(completed, (job) => job.paid),
    remaining: sum(completed, (job) => Math.max(0, job.remaining)),
  };
  const paymentsTotal = sum(payments, (row) => row.amount);
  const receivedCompleted = sum(payments.filter((row) => row.completed), (row) => row.amount);
  const tax = [
    shop.shopTaxOffice === null ? null : `Vergi Dairesi: ${shop.shopTaxOffice}`,
    shop.shopTaxNumber === null ? null : `Vergi No: ${shop.shopTaxNumber}`,
  ].filter((part): part is string => part !== null);
  return {
    shop,
    taxLine: tax.length === 0 ? null : tax.join(' · '),
    range,
    rangeText: formatReportRange(range),
    issueDay: today,
    totals: {
      revenue: completedTotals.grandTotal,
      received: paymentsTotal,
      receivedCompleted,
      receivedAdvance: roundMoney(paymentsTotal - receivedCompleted),
      receivable: open.total,
    },
    completed,
    completedTotals,
    payments,
    paymentsTotal,
    receivables: open,
  };
}

/** `Muhasebe-<firma>-<baş>-<son>.<uzantı>`; firma adı boşsa o parça düşer. */
export function accountingFileName(company: string | null, range: DateRange, extension: 'xlsx' | 'pdf'): string {
  return `${['Muhasebe', fileNamePart(company), range.from, range.to].filter((part) => part !== '').join('-')}.${extension}`;
}

/** `YYYY-MM-DD` → `GG.AA.YYYY`. */
export function formatDayKey(day: string): string {
  const [year, month, date] = day.split('-');
  return `${date}.${month}.${year}`;
}

export type AccountingCell =
  | { value: string; type: StringConstructor; fontWeight?: 'bold' }
  | { value: number; type: NumberConstructor; format?: string; fontWeight?: 'bold' }
  | { value: Date; type: DateConstructor; format: string }
  | null;

export interface AccountingSheet {
  sheet: string;
  columns: { width: number }[];
  data: AccountingCell[][];
  stickyRowsCount?: number;
}

export const text = (value: string | null): AccountingCell => (value === null || value === '' ? null : { value, type: String });
export const bold = (value: string): AccountingCell => ({ value, type: String, fontWeight: 'bold' });
export const integer = (value: number): AccountingCell => ({ value, type: Number, format: '0' });
export const money = (value: number): AccountingCell => ({ value, type: Number, format: '#,##0.00' });
const moneyTotal = (value: number): AccountingCell => ({ value, type: Number, format: '#,##0.00', fontWeight: 'bold' });

/** "Kalan" hücresi (BO §3): sayı; fazla ödeme ve fiyatsız işte `balanceCell` metni. */
export function balanceMoney(job: { grandTotal: number; remaining: number }): AccountingCell {
  return balanceView(job).kind === 'remaining' ? money(job.remaining) : text(balanceCell(job));
}

/** Gün anahtarı → gerçek tarih hücresi. Excel seri numarası UTC'den hesaplanır: UTC gece yarısı gün kaydırmaz. */
export function date(day: string | null): AccountingCell {
  if (day === null) return null;
  const [year, month, dayOfMonth] = day.split('-').map(Number);
  if (!year || !month || !dayOfMonth) return null;
  return { value: new Date(Date.UTC(year, month - 1, dayOfMonth)), type: Date, format: 'dd.mm.yyyy' };
}

/** Tablo sayfası: kalın başlık, satırlar, "Toplam" satırı (`totals`: sütun sırası → tutar). */
function tableSheet(name: string, columns: [string, number][], rows: AccountingCell[][], totals: Record<number, number>): AccountingSheet {
  return {
    sheet: name,
    columns: columns.map(([, width]) => ({ width })),
    stickyRowsCount: 1,
    data: [
      columns.map(([header]) => bold(header)),
      ...rows,
      columns.map((_, index) => (index === 0 ? bold('Toplam') : index in totals ? moneyTotal(totals[index]) : null)),
    ],
  };
}

export function accountingSheets(report: AccountingReport): AccountingSheet[] {
  const { shop, completed, completedTotals, payments } = report;
  const summary: AccountingCell[][] = [
    [bold('Firma'), text(shop.shopName)],
    ...(shop.shopTaxOffice === null ? [] : [[bold('Vergi Dairesi'), text(shop.shopTaxOffice)]]),
    ...(shop.shopTaxNumber === null ? [] : [[bold('Vergi No'), text(shop.shopTaxNumber)]]),
    [bold('Aralık'), text(report.rangeText)],
    [bold('Düzenleme Tarihi'), date(report.issueDay)],
    [],
    [bold('Ciro'), money(report.totals.revenue)],
    [bold('Tamamlanan İş Sayısı'), integer(completed.length)],
    [bold('Alınan Ödeme'), money(report.totals.received)],
    [text(RECEIVED_COMPLETED_LABEL), money(report.totals.receivedCompleted)],
    [text(RECEIVED_ADVANCE_LABEL), money(report.totals.receivedAdvance)],
    [bold('Açık Alacak (düzenleme tarihinde)'), money(report.totals.receivable)],
    [],
    ...ACCOUNTING_NOTES.map((note) => [text(note)]),
  ];

  return [
    { sheet: 'Özet', columns: [{ width: 34 }, { width: 28 }], data: summary },
    tableSheet(
      'Tamamlanan İşler',
      [['İş No', 9], ['Müşteri', 28], ['İş Tarihi', 13], ['Tamamlanma', 13], ['Teslim', 13], ['Genel Toplam', 15], ['Ödenen', 15], ['Kalan', 15], ['Fiyatı Eksik', 12]],
      completed.map((job) => [
        integer(job.number),
        text(job.customerName),
        date(job.orderDay),
        date(istanbulDayKey(Date.parse(job.completedAt))),
        date(job.deliveryDate),
        money(job.grandTotal),
        money(job.paid),
        balanceMoney(job),
        text(job.missingPrice ? 'Evet' : null),
      ]),
      { 5: completedTotals.grandTotal, 6: completedTotals.paid, 7: completedTotals.remaining }
    ),
    tableSheet(
      'Alınan Ödemeler',
      [['Tarih', 13], ['Müşteri', 28], ['İş No', 9], ['Tür', 10], ['Ödeme Türü', 15], ['Tutar', 15]],
      payments.map((row) => [date(row.day), text(row.customerName), integer(row.number), text(PAYMENT_KIND_LABELS[row.kind]), text(row.methodLabel), money(row.amount)]),
      { 5: report.paymentsTotal }
    ),
    tableSheet(
      'Açık Alacaklar',
      [['Müşteri', 28], ['İş No', 9], ['İş Tarihi', 13], ['Tamamlanma', 13], ['Bekleme (gün)', 14], ['Kalan', 15]],
      report.receivables.customers.flatMap((customer) =>
        customer.jobs.map((job) => [
          text(customer.customerName),
          integer(job.number),
          date(job.orderDay),
          date(istanbulDayKey(Date.parse(job.completedAt))),
          integer(job.waitingDays),
          money(job.remaining),
        ])
      ),
      { 5: report.receivables.total }
    ),
  ];
}
