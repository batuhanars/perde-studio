/**
 * Muhasebe raporu → belge HTML'i (Web Rapor + Muhasebe §4): A4 dikey; başlık satırı her sayfada tekrar eder, satır
 * bölünmez. Saf; kullanıcı metni `escapeHtml`den geçer, yazı tipi CSS'ini çağıran verir.
 */

import { istanbulDayKey } from '../domain/accountAccess';
import { shopInitials } from '../domain/catalog';
import { balanceCell } from '../domain/orderSummary';
import { formatMoney } from '../domain/pricing';
import { RECEIVED_ADVANCE_LABEL, RECEIVED_COMPLETED_LABEL } from '../domain/report';
import { ACCOUNTING_NOTES, formatDayKey, PAYMENT_KIND_LABELS, type AccountingReport } from './accountingExport';
import { DOC_COLORS as C } from './documentColors';
import { escapeHtml } from './escapeHtml';
import { brandHeaderHtml, DOCUMENT_CSS, PAGE_MARGIN } from './renderDocumentHtml';

const ACCOUNTING_CSS = `
@page { size: A4 portrait; margin: ${PAGE_MARGIN}; }
.acc-meta { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 12px; font-size: 11px; color: ${C.muted}; }
.acc-totals { display: flex; gap: 8px; margin-bottom: 14px; break-inside: avoid; page-break-inside: avoid; }
.acc-total { flex: 1; border: 1px solid ${C.line}; border-radius: 6px; padding: 6px 10px; }
.acc-total .t-value { display: block; }
.acc-title { font-size: 12px; font-weight: 700; letter-spacing: .06em; color: ${C.accent}; margin: 14px 0 6px; break-after: avoid; page-break-after: avoid; }
.acc-table { width: 100%; border-collapse: collapse; font-size: 9.5px; }
.acc-table thead { display: table-header-group; }
.acc-table tr { break-inside: avoid; page-break-inside: avoid; }
.acc-table th { background: ${C.headBg}; color: ${C.label}; font-size: 8px; letter-spacing: .05em; text-transform: uppercase; text-align: left; padding: 4px; }
.acc-table td { border-bottom: 1px solid ${C.rowLine}; padding: 3px 4px; vertical-align: top; }
.acc-table .r { text-align: right; white-space: nowrap; }
.acc-table .sum td { border-top: 1px solid ${C.line}; font-weight: 700; }
.acc-empty { font-size: 11px; color: ${C.muted}; }
.acc-notes { margin-top: 14px; font-size: 10px; color: ${C.muted}; break-inside: avoid; page-break-inside: avoid; }
`;

interface Column {
  header: string;
  /** Sağa yaslı (sayı/tarih). */
  end?: boolean;
}

function row(columns: readonly Column[], cells: readonly string[], className = ''): string {
  const tds = cells.map((cell, index) => `<td${columns[index].end ? ' class="r num"' : ''}>${escapeHtml(cell)}</td>`).join('');
  return `<tr${className === '' ? '' : ` class="${className}"`}>${tds}</tr>`;
}

/** Toplam satırı tbody'nin sonundadır: `tfoot` her sayfada tekrar ederdi. */
function table(title: string, columns: readonly Column[], rows: string[][], totals: string[]): string {
  const heading = `<div class="acc-title">${escapeHtml(title)}</div>`;
  if (rows.length === 0) return `${heading}<div class="acc-empty">Kayıt yok.</div>`;
  const head = columns.map((column) => `<th${column.end ? ' class="r"' : ''}>${escapeHtml(column.header)}</th>`).join('');
  const body = rows.map((cells) => row(columns, cells)).join('') + row(columns, totals, 'sum');
  return `${heading}<table class="acc-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

const day = (iso: string) => formatDayKey(istanbulDayKey(Date.parse(iso)));

export function renderAccountingHtml(report: AccountingReport, fontCss: string, logo: string | null = null): string {
  const { shop, completed, completedTotals, payments, receivables } = report;
  const name = (value: string | null) => value ?? '—';

  const totals = [
    ['Ciro', report.totals.revenue],
    ['Alınan Ödeme', report.totals.received],
    ['Açık Alacak', report.totals.receivable],
  ] as const;

  const completedTable = table(
    'TAMAMLANAN İŞLER',
    [{ header: 'İş No' }, { header: 'Müşteri' }, { header: 'İş Tarihi', end: true }, { header: 'Tamamlanma', end: true }, { header: 'Teslim', end: true }, { header: 'Genel Toplam', end: true }, { header: 'Ödenen', end: true }, { header: 'Kalan', end: true }],
    completed.map((job) => [
      `#${job.number}`,
      `${name(job.customerName)}${job.missingPrice ? ' (fiyatı eksik)' : ''}`,
      formatDayKey(job.orderDay),
      day(job.completedAt),
      job.deliveryDate === null ? '—' : formatDayKey(job.deliveryDate),
      formatMoney(job.grandTotal),
      formatMoney(job.paid),
      balanceCell(job),
    ]),
    ['Toplam', '', '', '', '', formatMoney(completedTotals.grandTotal), formatMoney(completedTotals.paid), formatMoney(completedTotals.remaining)]
  );

  const paymentTable = table(
    'ALINAN ÖDEMELER',
    [{ header: 'Tarih' }, { header: 'Müşteri' }, { header: 'İş No' }, { header: 'Tür' }, { header: 'Ödeme Türü' }, { header: 'Tutar', end: true }],
    payments.map((entry) => [formatDayKey(entry.day), name(entry.customerName), `#${entry.number}`, PAYMENT_KIND_LABELS[entry.kind], entry.methodLabel, formatMoney(entry.amount)]),
    ['Toplam', '', '', '', '', formatMoney(report.paymentsTotal)]
  );

  const receivableTable = table(
    `AÇIK ALACAKLAR (${formatDayKey(report.issueDay)})`,
    [{ header: 'Müşteri' }, { header: 'İş No' }, { header: 'İş Tarihi', end: true }, { header: 'Tamamlanma', end: true }, { header: 'Bekleme', end: true }, { header: 'Kalan', end: true }],
    receivables.customers.flatMap((customer) =>
      customer.jobs.map((job) => [name(customer.customerName), `#${job.number}`, formatDayKey(job.orderDay), day(job.completedAt), `${job.waitingDays} gün`, formatMoney(job.remaining)])
    ),
    ['Toplam', '', '', '', '', formatMoney(receivables.total)]
  );

  return (
    `<!doctype html><html lang="tr"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>Muhasebe Raporu</title><style>${fontCss}${DOCUMENT_CSS}${ACCOUNTING_CSS}</style></head><body>` +
    brandHeaderHtml({
      initials: shopInitials(shop.shopName),
      shopName: shop.shopName ?? '',
      shopAddress: shop.shopAddress,
      shopPhone: shop.shopPhone,
      title: 'MUHASEBE RAPORU',
      date: formatDayKey(report.issueDay),
      logo,
    }) +
    `<div class="acc-meta"><span>Aralık: ${escapeHtml(report.rangeText)}</span>${report.taxLine === null ? '' : `<span>${escapeHtml(report.taxLine)}</span>`}</div>` +
    `<div class="acc-totals">${totals.map(([label, value]) => `<div class="acc-total"><span class="t-label">${escapeHtml(label)}</span><span class="t-value">${escapeHtml(formatMoney(value))}</span></div>`).join('')}</div>` +
    `<div class="acc-meta"><span>Alınan Ödeme: ${escapeHtml(`${RECEIVED_COMPLETED_LABEL} ${formatMoney(report.totals.receivedCompleted)}`)} · ${escapeHtml(`${RECEIVED_ADVANCE_LABEL} ${formatMoney(report.totals.receivedAdvance)}`)}</span></div>` +
    completedTable +
    paymentTable +
    receivableTable +
    `<div class="acc-notes">${ACCOUNTING_NOTES.map((note) => `<div>${escapeHtml(note)}</div>`).join('')}</div>` +
    `</body></html>`
  );
}
