import { isLogoDataUri } from '../domain/catalog';
import type { SupplierSheet, SupplierSheetRow } from '../domain/supplierSheet';
import { DOC_COLORS as C } from './documentColors';
import { DOCUMENT_CSS } from './renderDocumentHtml';
import { escapeHtml } from './escapeHtml';

/**
 * `SupplierSheet` + yazı tipi CSS'i -> Sipariş Föyü HTML'i (Teslim Revize BH). Saf. Sol üstte tedarikçi, sağ üstte
 * kendi firmamız (logo dahil); fiyat ve çizim modelde olmadığından burada da yok. Boş alan basılmaz.
 */

const SHEET_CSS = `
.sup-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding-bottom: 12px; margin-bottom: 14px; }
.sup-block { max-width: 48%; }
.sup-right { text-align: right; display: flex; gap: 11px; align-items: center; justify-content: flex-end; }
.sheet-title { font-size: 17px; font-weight: 700; margin: 2px 0 2px; }
.sheet-order { font-family: 'Barlow Semi Condensed', 'Barlow', 'Helvetica Neue', Arial, sans-serif; font-size: 13px; margin-bottom: 12px; }
.cols-sheet { grid-template-columns: 1.4fr 1.1fr 1.9fr 1fr 1fr 1.5fr; }
.cols-sheet > :last-child, .cols-sheet-jobs > :last-child { padding-left: 12px; }
.model { font-size: 13px; font-weight: 700; color: ${C.text}; }
.model-color { display: block; font-size: 12px; font-weight: 700; color: ${C.text}; margin-top: 1px; }
`;

/** Çok işli föy (SG): başta "İş" sütunu. Sütunlar içerikten bağımsız (minmax 0), satırdan satıra kaymaz. */
const JOB_CSS = `
.cols-sheet-jobs { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1.8fr) minmax(0, 1fr) minmax(0, 0.9fr) minmax(0, 1.4fr); }
`;

function lines(parts: (string | null)[]): string {
  const filled = parts.filter((part): part is string => part !== null && part !== '');
  return filled.map((part) => escapeHtml(part).replace(/\n/g, '<br>')).join('<br>');
}

function rowHtml(row: SupplierSheetRow, cols: string): string {
  const model = `${escapeHtml(row.model)}${row.color === null || row.color === '' ? '' : `<span class="model-color">${escapeHtml(row.color)}</span>`}`;
  const detail = [row.pile, row.details, row.note].filter((part): part is string => part !== null && part !== '');
  return (
    `<div class="tr ${cols}">` +
    (row.orderNumber === undefined ? '' : `<span class="fabric">#${row.orderNumber}${row.customerName ? `<span class="opt">${escapeHtml(row.customerName)}</span>` : ''}</span>`) +
    `<span class="fabric">${escapeHtml(row.place)}</span>` +
    `<span class="fabric">${escapeHtml(row.type)}</span>` +
    `<span class="model">${model}</span>` +
    `<span class="size r">${escapeHtml(row.size)}</span>` +
    `<span class="qty r">${escapeHtml(row.quantity)}</span>` +
    `<span class="fabric">${detail.map((part) => `<span class="opt" style="margin:0">${escapeHtml(part)}</span>`).join('')}</span>` +
    `</div>`
  );
}

export function renderSupplierSheetHtml(sheet: SupplierSheet, fontCss: string, logo: string | null = null): string {
  const supplier = lines([sheet.supplier.supplierName, sheet.supplier.phone, sheet.supplier.address]);
  const shopInfo = lines([sheet.shop.address, sheet.shop.phone]);
  const mark = isLogoDataUri(logo) ? `<img class="logo-img" src="${logo}" alt="">` : `<div class="logo">${escapeHtml(sheet.shop.initials)}</div>`;
  const head =
    `<div class="head sup-head"><div class="sup-block"><div class="cap">Tedarikçi</div>` +
    `<div class="shop-name">${escapeHtml(sheet.supplier.brandName)}</div>` +
    (supplier === '' ? '' : `<div class="shop-info">${supplier}</div>`) +
    `</div><div class="sup-right">${mark}<div><div class="shop-name">${escapeHtml(sheet.shop.name)}</div>` +
    (shopInfo === '' ? '' : `<div class="shop-info">${shopInfo}</div>`) +
    `</div></div></div>`;
  const jobs = sheet.rows.some((row) => row.orderNumber !== undefined);
  const cols = jobs ? 'cols-sheet-jobs' : 'cols-sheet';
  const table =
    `<div class="tbl"><div class="tr th ${cols}">${jobs ? '<span>İş</span>' : ''}<span>Yer</span><span>Ürün</span><span>Model / Renk</span><span class="r">Ölçü</span><span class="r">Miktar</span><span>Detay</span></div>` +
    sheet.rows.map((row) => rowHtml(row, cols)).join('') +
    `</div>`;
  return (
    `<!doctype html><html lang="tr"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${escapeHtml(sheet.title)}</title><style>${fontCss}${DOCUMENT_CSS}${SHEET_CSS}${jobs ? JOB_CSS : ''}</style></head><body>` +
    head +
    `<div class="sheet-title">${escapeHtml(sheet.title)}</div><div class="sheet-order">${escapeHtml(sheet.orderLine)}</div>` +
    table +
    `</body></html>`
  );
}
