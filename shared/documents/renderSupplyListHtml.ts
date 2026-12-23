import { supplyDetailText, type SupplyTrackingGroup, type SupplyTrackingRow } from '../domain/supplyTracking';
import { supplyStatusLabel } from '../domain/supplyStatus';
import { escapeHtml } from './escapeHtml';
import { DOCUMENT_CSS } from './renderDocumentHtml';

/**
 * Ürün Takibi listesinin yazdırma HTML'i (URUN_TAKIBI_CONTRACT §3): süzülmüş liste, markaya göre. Saf. Fiyat ve
 * telefon girdide kullanılmaz. `date` başlıkta `GG.AA.YYYY`, teslim tarihleri de aynı biçimde.
 */

const LIST_CSS = `
.list-title { font-size: 15px; font-weight: 700; margin-bottom: 12px; }
/* Izgara satır başına hesaplanır: sütunlar içerikten bağımsız olmalı (minmax 0 + sabit durum sütunu), yoksa kayar. */
.cols-supply { grid-template-columns: minmax(0, 1.8fr) minmax(0, 2fr) minmax(0, 1.8fr) 108px minmax(0, 1.1fr); }
.cols-supply > :nth-child(4) { padding-left: 14px; white-space: nowrap; }
`;

const trDate = (day: string): string => day.split('-').reverse().join('.');

const sub = (parts: (string | null)[]): string =>
  parts
    .filter((part): part is string => part !== null && part !== '')
    .map((part) => `<span class="opt">${escapeHtml(part)}</span>`)
    .join('');

function rowHtml(row: SupplyTrackingRow): string {
  return (
    `<div class="tr cols-supply">` +
    `<span class="fabric">${escapeHtml(`#${row.orderNumber} ${row.customerName}`)}${sub([row.place])}</span>` +
    `<span class="fabric">${escapeHtml([row.type, row.model].filter((part) => part !== null).join(' · '))}${sub([row.color])}</span>` +
    `<span class="size r">${escapeHtml(supplyDetailText(row.size, row.quantity) ?? '')}</span>` +
    `<span class="fabric">${escapeHtml(supplyStatusLabel(row.status))}${sub([row.waitingLabel])}</span>` +
    `<span class="fabric">${escapeHtml(row.deliveryDate === null ? '—' : trDate(row.deliveryDate))}${sub([row.delivery?.label ?? null])}</span>` +
    `</div>`
  );
}

export function supplyListTitle(today: string): string {
  return `Ürün Takibi · ${trDate(today)}`;
}

export function renderSupplyListHtml(groups: readonly SupplyTrackingGroup[], today: string, fontCss: string): string {
  const title = supplyListTitle(today);
  const head =
    `<div class="tr th cols-supply"><span>İş</span><span>Ürün / Model</span><span class="r">Ölçü / Miktar</span>` +
    `<span>Durum</span><span>Teslim</span></div>`;
  const body = groups
    .map(
      (group) =>
        `<div class="room"><div class="room-head"><span class="room-name">${escapeHtml(group.name)}</span><span class="rule"></span>` +
        `<span class="subtotal">${group.rows.length} ürün</span></div>` +
        `<div class="tbl">${head}${group.rows.map(rowHtml).join('')}</div></div>`,
    )
    .join('');
  return (
    `<!doctype html><html lang="tr"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${escapeHtml(title)}</title><style>${fontCss}${DOCUMENT_CSS}${LIST_CSS}</style></head><body>` +
    `<div class="list-title">${escapeHtml(title)}</div>${body}</body></html>`
  );
}
