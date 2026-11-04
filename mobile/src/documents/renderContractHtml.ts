import { shopInitials } from '../domain/catalog';
import { nationalIdLine, partyTaxLine, PAYMENT_TERMS_TITLE, signatureLabel, type ContractDocument, type ContractParty, type OrderContract } from '../domain/contract';
import { signatureToSvgPath, type Signature } from '../domain/signature';
import { DOC_COLORS as C } from './documentColors';
import { brandHeaderHtml, documentBodyHtml, DOCUMENT_CSS } from './renderDocumentHtml';
import { escapeHtml } from './escapeHtml';

/**
 * Satış sözleşmesi HTML'i (Sözleşme + İmza S-j). Saf fonksiyon. Her şey kayıttaki
 * anlık görüntüden (`contract.snapshot`) çizilir, canlı veriden değil (S-f).
 * Sayfa 1: sözleşme belgesi + iki imza (satır içi SVG, `signatureToSvgPath`,
 * ekrandakiyle aynı yol). Ardından "EK: SİPARİŞ DETAYI": Müşteri Teklifi'nin
 * gövdesi, `documentBodyHtml` (yeni şablon yok). Kullanıcı metninin tamamı
 * (maddeler dahil) `escapeHtml`'den geçer; madde içindeki satır sonu `<br>` olur.
 * Dış URL, `<link` ve Google Fonts yok; yazı tipi çağıranın verdiği `@font-face`.
 * Hukuki dil yok (S-a): imzalar yalnız "Satıcı" / "Alıcı" etiketiyle anılır.
 */

/** İmza çizgisi kalınlığı: imza genişliğinin oranı (kutuya sığdırılınca ~1,5 pt görünür). */
const SIGNATURE_STROKE_RATIO = 0.006;

const CONTRACT_CSS = `
.c-parties { display: flex; gap: 10px; margin-bottom: 12px; }
.c-party { flex: 1; border: 1px solid ${C.line}; border-radius: 6px; padding: 8px 10px; }
.c-party-name { font-size: 13px; font-weight: 700; }
.c-party-sub { font-size: 10.5px; color: ${C.muted}; line-height: 1.35; }
.c-sum { border: 1px solid ${C.line}; border-radius: 6px; overflow: hidden; margin: 4px 0 12px; break-inside: avoid; page-break-inside: avoid; }
.c-sum-row { display: flex; justify-content: space-between; gap: 10px; padding: 6px 10px; border-bottom: 1px solid ${C.rowLine}; }
.c-sum-row:last-child { border-bottom: none; }
.c-sum-label { font-size: 11px; font-weight: 600; color: ${C.secondary}; }
.c-sum-value { font-family: 'Barlow Semi Condensed', 'Barlow', Arial, sans-serif; font-size: 13px; font-weight: 600; text-align: right; }
.c-money { display: flex; gap: 8px; margin-bottom: 12px; break-inside: avoid; page-break-inside: avoid; }
.c-money-box { flex: 1; border: 1px solid ${C.line}; border-radius: 6px; padding: 7px 10px; }
.c-money-hero { border-color: ${C.accent}; background: ${C.accentBg}; }
.c-money-label { font-size: 9px; letter-spacing: .08em; text-transform: uppercase; font-weight: 700; color: ${C.label}; }
.c-money-hero .c-money-label { color: ${C.accent}; }
.c-money-value { font-family: 'Barlow Semi Condensed', 'Barlow', Arial, sans-serif; font-size: 17px; font-weight: 700; }
.c-money-hero .c-money-value { color: ${C.accent}; }
.c-terms { border: 1px solid ${C.line}; border-radius: 6px; padding: 8px 10px; margin-bottom: 12px; break-inside: avoid; page-break-inside: avoid; }
.c-terms-text { margin-top: 3px; font-size: 14px; font-weight: 700; line-height: 1.4; color: ${C.text}; }
.c-clauses { margin-bottom: 12px; }
.c-clause { display: flex; gap: 7px; margin-top: 5px; font-size: 11.5px; line-height: 1.4; color: ${C.secondary}; break-inside: avoid; page-break-inside: avoid; }
.c-clause-no { font-family: 'Barlow Semi Condensed', 'Barlow', Arial, sans-serif; font-weight: 700; color: ${C.accent}; min-width: 14px; }
.c-confirm { margin-top: 6px; padding-top: 10px; border-top: 1px dashed ${C.line}; font-size: 11.5px; font-weight: 700; color: ${C.secondary}; break-after: avoid; page-break-after: avoid; }
.c-signs { display: flex; gap: 16px; margin-top: 8px; break-inside: avoid; page-break-inside: avoid; }
.c-sign { flex: 1; }
.c-sign-box { height: 96px; border: 1px solid ${C.line}; border-radius: 6px; display: flex; align-items: center; justify-content: center; padding: 4px; }
.c-sign-box svg { width: 100%; height: 100%; }
.c-sign-label { margin-top: 4px; font-size: 10px; font-weight: 600; color: ${C.muted}; }
.c-annex { break-before: page; page-break-before: always; }
.c-annex-title { font-size: 13px; font-weight: 700; letter-spacing: .06em; color: ${C.accent}; margin-bottom: 10px; }
.c-foot { position: fixed; left: 0; right: 0; bottom: 0; text-align: center; font-size: 9px; color: ${C.label}; }
body { padding-bottom: 14px; }
`;

function partyHtml(title: string, party: ContractParty, extraLine: string | null = null): string {
  const sub = [party.address, party.phone].filter((part): part is string => part !== null && part !== '');
  const tax = partyTaxLine(party);
  return (
    `<div class="c-party"><div class="cap">${escapeHtml(title)}</div>` +
    `<div class="c-party-name">${escapeHtml(party.name)}</div>` +
    (sub.length === 0 ? '' : `<div class="c-party-sub">${sub.map((part) => escapeHtml(part).replace(/\n/g, '<br>')).join('<br>')}</div>`) +
    (tax === null ? '' : `<div class="c-party-sub">${escapeHtml(tax)}</div>`) +
    (extraLine === null ? '' : `<div class="c-party-sub">${escapeHtml(extraLine)}</div>`) +
    `</div>`
  );
}

/** Ödeme şartları bölümü (P2): boşsa hiç çizilmez; satır sonları korunur, metin kaçışlıdır. */
function termsHtml(terms: string | null | undefined): string {
  if (terms == null || terms.trim() === '') return '';
  return (
    `<div class="c-terms"><div class="cap">${escapeHtml(PAYMENT_TERMS_TITLE)}</div>` +
    `<div class="c-terms-text">${escapeHtml(terms).replace(/\r?\n/g, '<br>')}</div></div>`
  );
}

/** İmza SVG'si: kayıtlı alan boyutu `viewBox`, oran korunur (`xMidYMid meet`), siyah, yuvarlak uç. */
function signatureSvg(signature: Signature): string {
  const stroke = Math.max(signature.width * SIGNATURE_STROKE_RATIO, 1);
  return (
    `<svg class="sig-svg" viewBox="0 0 ${signature.width} ${signature.height}" preserveAspectRatio="xMidYMid meet">` +
    `<path d="${signatureToSvgPath(signature)}" fill="none" stroke="#000" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" />` +
    `</svg>`
  );
}

function signBoxHtml(signature: Signature | null, label: string): string {
  return (
    `<div class="c-sign"><div class="c-sign-box">${signature === null ? '' : signatureSvg(signature)}</div>` +
    `<div class="c-sign-label">${escapeHtml(label)}</div></div>`
  );
}

function contractPageHtml(doc: ContractDocument, contract: OrderContract): string {
  const summary = doc.summary
    .map(
      (row) =>
        `<div class="c-sum-row"><span class="c-sum-label">${escapeHtml(row.label)}</span><span class="c-sum-value">${escapeHtml(row.value)}</span></div>`,
    )
    .join('');
  const money = doc.money
    .map(
      (box) =>
        `<div class="c-money-box${box.tone === 'hero' ? ' c-money-hero' : ''}"><div class="c-money-label">${escapeHtml(box.label)}</div>` +
        `<div class="c-money-value">${escapeHtml(box.value)}</div></div>`,
    )
    .join('');
  const clauses = doc.clauses
    .map(
      (text, index) =>
        `<div class="c-clause"><span class="c-clause-no">${index + 1}</span><span>${escapeHtml(text).replace(/\r?\n/g, '<br>')}</span></div>`,
    )
    .join('');

  return (
    `<div class="c-parties">${partyHtml('Satıcı', doc.seller)}${partyHtml('Alıcı', doc.buyer, nationalIdLine(contract.customerNationalId))}</div>` +
    `<div class="cap">Sipariş Özeti</div><div class="c-sum">${summary}</div>` +
    `<div class="c-money">${money}</div>` +
    termsHtml(doc.paymentTerms) +
    `<div class="cap">Maddeler</div><div class="c-clauses">${clauses}</div>` +
    `<div class="c-confirm">${escapeHtml(doc.confirmation)}</div>` +
    `<div class="c-signs">` +
    signBoxHtml(contract.sellerSignature, signatureLabel('seller', doc.seller.name, contract.sellerSignedAt)) +
    signBoxHtml(contract.customerSignature, signatureLabel('customer', doc.buyer.name, contract.customerSignedAt)) +
    `</div>`
  );
}

/** Sözleşmenin tam HTML'i (iki imza atılmış kayıt). `fontCss`: `documentFonts` çıktısı. */
export function renderContractHtml(contract: OrderContract, fontCss: string, logo: string | null = null): string {
  const { document: doc, quote } = contract.snapshot;
  const header = {
    initials: shopInitials(doc.seller.name === '' ? null : doc.seller.name),
    shopName: doc.seller.name,
    shopAddress: doc.seller.address,
    shopPhone: doc.seller.phone,
    title: doc.title,
    date: doc.date,
    logo,
  };
  return (
    `<!doctype html><html lang="tr"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${escapeHtml(doc.title)}</title><style>${fontCss}${DOCUMENT_CSS}${CONTRACT_CSS}</style></head><body>` +
    `<div class="c-foot">Satış Sözleşmesi</div>` +
    brandHeaderHtml(header) +
    contractPageHtml(doc, contract) +
    `<div class="c-annex"><div class="c-annex-title">EK: SİPARİŞ DETAYI</div>${documentBodyHtml(quote, { note: false })}</div>` +
    `</body></html>`
  );
}
