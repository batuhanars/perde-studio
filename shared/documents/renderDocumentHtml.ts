import { isLogoDataUri } from '../domain/catalog';
import type {
  DocAccessoryLine,
  DocLine,
  DocMeasure,
  DocWindow,
  LinePrice,
  OrderDocument,
  QuoteDocument,
} from '../domain/document';
import type { ProductType } from '../domain/types';
import { DOC_COLORS as C } from './documentColors';
import { escapeHtml } from './escapeHtml';
import { windowSketchSvg } from './windowSketch';

/**
 * `OrderDocument` + yazı tipi CSS'i → belge HTML'i (PDF Belge B-d, B-g, B-i).
 * Saf fonksiyon. Kullanıcı metninin tamamı `escapeHtml`'den geçer. Dış URL,
 * `<link` ve Google Fonts YOK; yazı tipi çağıranın verdiği base64 `@font-face`.
 * Föyde (`kind: 'production'`) fiyat alanı modelde yoktur, burada da hiçbir
 * fiyat sütunu ya da kutusu üretilmez (gizli metin bile yok).
 *
 * Sayfa: `@page` kenar boşluğu (değeri cihazda ölçüldü, bkz. `PAGE_MARGIN`);
 * pencere bloğu, oda başlığı ve tutar kutusu sayfa arasında bölünmez.
 */

/** `@page` kenar boşluğu (CSS px; sayfa 595 genişlikte basılır). Contract B-i: Android'de ölçülür. */
export const PAGE_MARGIN = '28px 32px';

const FONT_STACK = "'Barlow', 'Helvetica Neue', Arial, sans-serif";
const NUM_STACK = "'Barlow Semi Condensed', 'Barlow', 'Helvetica Neue', Arial, sans-serif";

export const DOCUMENT_CSS = `
@page { margin: ${PAGE_MARGIN}; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: ${FONT_STACK}; color: ${C.text}; font-size: 12px; line-height: 1.3; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.num { font-family: ${NUM_STACK}; }
.head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid ${C.accent}; padding-bottom: 12px; margin-bottom: 14px; }
.brand { display: flex; gap: 11px; align-items: center; }
.logo-img { height: 56px; max-width: 180px; object-fit: contain; flex: none; }
.logo { width: 46px; height: 46px; border-radius: 9px; background: ${C.accent}; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 700; flex: none; }
.shop-name { font-size: 16px; font-weight: 700; }
.shop-info { font-size: 10.5px; color: ${C.muted}; line-height: 1.35; }
.doc-meta { text-align: right; }
.doc-title { font-size: 13.5px; font-weight: 700; letter-spacing: .04em; color: ${C.accent}; }
.doc-date { font-family: ${NUM_STACK}; font-size: 13px; color: ${C.muted}; }
.who { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; }
.cap { font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; color: ${C.label}; font-weight: 700; }
.who-name { font-size: 14px; font-weight: 700; }
.who-sub { font-size: 10.5px; color: ${C.muted}; line-height: 1.35; }
.who-right { text-align: right; }
.delivery { font-family: ${NUM_STACK}; font-size: 16px; font-weight: 700; }
.room { margin-bottom: 12px; }
.room-head { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; break-after: avoid; page-break-after: avoid; }
.room-name { font-size: 12px; font-weight: 700; letter-spacing: .06em; color: ${C.accent}; }
.rule { flex: 1; height: 1px; background: ${C.line}; }
.subtotal { font-family: ${NUM_STACK}; font-size: 14px; font-weight: 700; color: ${C.secondary}; }
.rustik-tally { font-size: 10.5px; font-weight: 600; color: ${C.muted}; margin: 0 0 6px; }
.win { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 9px; break-inside: avoid; page-break-inside: avoid; }
.win-sketch { flex: 0 0 40%; }
/* Teslim F3: teklifte çizim üstte (sola dayalı, ~%50), tablo altta tam genişlikte; imalat föyü de aynı yığılı yerleşimi kullanır (Teslim Revize BJ). */
.win.win-stack { flex-direction: column; align-items: stretch; gap: 6px; }
.win-stack .win-sketch { flex: none; width: 50%; }
.win-stack .win-table { flex: none; width: 100%; }
.win-no { font-size: 10px; font-weight: 700; color: ${C.muted}; letter-spacing: .04em; margin-bottom: 2px; }
.win-table { flex: 1; min-width: 0; }
.tbl { border: 1px solid ${C.line}; border-radius: 6px; overflow: hidden; }
.tr { display: grid; gap: 6px; align-items: center; padding: 6px 8px; border-bottom: 1px solid ${C.rowLine}; }
.tr:last-child { border-bottom: none; }
/* Teslim Revize AO4: perde grubu (satır + ek kalemler + alt toplam) mümkünse sayfa arasında bölünmez. */
.tr.keep { break-after: avoid; page-break-after: avoid; }
.addon-line .fabric { padding-left: 10px; }
.group-total { background: ${C.headBg}; border-top: 1px solid ${C.line}; }
.group-total .fabric { font-weight: 700; color: ${C.muted}; }
.th { background: ${C.headBg}; border-bottom: 1px solid ${C.lineFaint}; font-size: 8.5px; letter-spacing: .08em; text-transform: uppercase; color: ${C.label}; font-weight: 700; padding: 5px 8px; }
.cols-quote { grid-template-columns: 1.5fr 2fr 1.35fr 1.2fr 1fr 1.25fr; }
.cols-prod { grid-template-columns: 1.5fr 3.2fr 1.5fr 1.2fr; }
.acc-quote { grid-template-columns: 3fr 1.2fr 1fr 1.25fr; }
.acc-prod { grid-template-columns: 3fr 1.2fr; }
.r { text-align: right; }
.badge { display: inline-block; font-size: 8.5px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; padding: 2px 5px; border-radius: 4px; }
.fabric { font-size: 10.5px; font-weight: 600; color: ${C.secondary}; }
.opt { display: block; font-size: 9px; font-weight: 600; color: ${C.muted}; margin-top: 1px; }
.size { font-family: ${NUM_STACK}; font-size: 11.5px; font-weight: 600; }
.qty { font-family: ${NUM_STACK}; font-size: 12px; font-weight: 600; }
.unit { font-family: ${NUM_STACK}; font-size: 12px; color: ${C.muted}; }
.amount { font-family: ${NUM_STACK}; font-size: 12.5px; font-weight: 700; }
.miss { display: inline-block; color: ${C.amberText}; background: ${C.amberBg}; border: 1px solid ${C.amberBorder}; border-radius: 3px; padding: 0 4px; font-weight: 700; }
.totals { width: 56%; margin-left: auto; margin-top: 10px; break-inside: avoid; page-break-inside: avoid; }
.t-row { display: flex; justify-content: space-between; align-items: center; padding: 6px 12px; border-bottom: 1px solid ${C.lineFaint}; }
.t-label { font-size: 11px; font-weight: 600; color: ${C.muted}; }
.t-sign { display: inline-block; width: 14px; font-family: ${NUM_STACK}; font-size: 14px; font-weight: 700; color: ${C.label}; }
.t-eq { border-top: 1px solid ${C.line}; }
.t-value { font-family: ${NUM_STACK}; font-size: 15px; font-weight: 700; }
.t-hero { background: ${C.accent}; border-radius: 7px; margin-top: 3px; padding: 9px 12px; border-bottom: none; }
.t-hero .t-label { color: rgba(255,255,255,.88); font-weight: 700; letter-spacing: .05em; }
.t-hero .t-value { color: #fff; font-size: 20px; }
.note-block { margin-top: 10px; break-inside: avoid; page-break-inside: avoid; }
.note-text { margin-top: 3px; font-size: 11.5px; white-space: pre-wrap; }
.note-missing { margin-top: 8px; padding: 6px 10px; border-radius: 6px; background: ${C.amberBg}; border: 1px solid ${C.amberBorder}; color: ${C.amberDark}; font-size: 10.5px; font-weight: 700; }
`;

function measureHtml(measure: DocMeasure): string {
  return measure.missing ? `<span class="miss">${escapeHtml(measure.text)}</span>` : escapeHtml(measure.text);
}

function sizeHtml(line: DocLine): string {
  // Rustik (I3): yüksekliği yok, yalnız uzunluk; boşsa "—".
  if (line.type === 'rustik') return measureHtml(line.width);
  // İsteğe bağlı (tül, güneşlik) ve ikisi de boş: tek "—".
  if (!line.width.missing && !line.height.missing && line.width.text === '—' && line.height.text === '—') return '—';
  return `${measureHtml(line.width)} × ${measureHtml(line.height)}`;
}

function badgeHtml(type: ProductType, label: string): string {
  const [bg, fg] = C.badge[type];
  return `<span class="badge" style="background:${bg};color:${fg}">${escapeHtml(label)}</span>`;
}

function isPriced(line: DocLine): line is DocLine & LinePrice {
  return 'unitPrice' in line;
}

function lineHtml(line: DocLine, keepWithNext = false): string {
  const priced = isPriced(line);
  const addon = line.addon === true;
  const main =
    `<div class="tr ${priced ? 'cols-quote' : 'cols-prod'}${addon ? ' addon-line' : ''}${keepWithNext ? ' keep' : ''}">` +
    // Ek kalem satırında rozet tekrarlanmaz (AO4); ad "+" ile başlar.
    `<span>${addon ? '' : badgeHtml(line.type, line.label)}</span>` +
    // Kayıt adı (Revize V2: tür seçiliyse türün adının altında) ve seçenek özeti (Teslim Revize L7): kumaş adının altında,
    // iki belgede de; imalat föyü için şart (kasa rengi, zıgıl, toplama). Eski görüntülerde `fabricSub` yoktur.
    `<span class="fabric">${escapeHtml(addon ? `+ ${line.fabric}` : line.fabric)}${line.fabricSub == null ? '' : `<span class="opt">${escapeHtml(line.fabricSub)}</span>`}${line.options === null ? '' : `<span class="opt">${escapeHtml(line.options)}</span>`}</span>` +
    `<span class="size r">${sizeHtml(line)}</span>` +
    `<span class="qty r">${escapeHtml(line.quantity)}</span>` +
    (priced
      ? `<span class="unit r">${escapeHtml(line.unitPrice)}</span><span class="amount r">${escapeHtml(line.total)}</span>`
      : '') +
    `</div>`;
  // Perde alt toplamı (AO4): yalnız tutar sütunu dolu; ek kalemi olmayan perdede ve eski görüntülerde yok.
  const groupTotal = priced ? line.groupTotal : undefined;
  if (groupTotal === undefined) return main;
  return (
    main +
    `<div class="tr cols-quote group-total"><span></span><span class="fabric">${escapeHtml(groupTotal.label)}</span><span></span><span></span><span></span>` +
    `<span class="amount r">${escapeHtml(groupTotal.total)}</span></div>`
  );
}

/** Satırlar; bir perdenin satırı sonraki ek kalem satırıyla (ve alt toplamla) aynı sayfada kalmaya çalışır (AO4/25). */
function linesHtml(lines: DocLine[]): string {
  return lines
    .map((line, index) => {
      const next = lines[index + 1];
      const keep = (next !== undefined && next.addon === true) || (isPriced(line) && line.groupTotal !== undefined);
      return lineHtml(line, keep);
    })
    .join('');
}

function headRow(priced: boolean): string {
  return priced
    ? `<div class="tr th cols-quote"><span>Tür</span><span>Kumaş</span><span class="r">Ölçü</span><span class="r">Miktar</span><span class="r">Birim</span><span class="r">Tutar</span></div>`
    : `<div class="tr th cols-prod"><span>Tür</span><span>Kumaş</span><span class="r">Ölçü</span><span class="r">Miktar</span></div>`;
}

function windowHtml(win: DocWindow<DocLine>, priced: boolean): string {
  return (
    `<div class="win win-stack">` +
    `<div class="win-sketch">${win.label === null ? '' : `<div class="win-no">${escapeHtml(win.label)}</div>`}${windowSketchSvg(win.sketch)}</div>` +
    `<div class="win-table"><div class="tbl">${headRow(priced)}${linesHtml(win.lines)}</div></div>` +
    `</div>`
  );
}

function accessoryLineHtml(line: DocAccessoryLine | (DocAccessoryLine & LinePrice)): string {
  const priced = 'unitPrice' in line;
  return (
    `<div class="tr ${priced ? 'acc-quote' : 'acc-prod'}">` +
    `<span class="fabric">${escapeHtml(line.name)}</span>` +
    `<span class="qty r">${escapeHtml(line.quantity)}</span>` +
    (priced
      ? `<span class="unit r">${escapeHtml(line.unitPrice)}</span><span class="amount r">${escapeHtml(line.total)}</span>`
      : '') +
    `</div>`
  );
}

function accessoriesHtml(doc: OrderDocument): string {
  if (doc.accessories === null) return '';
  const quote = doc.kind === 'quote';
  const head = quote
    ? `<div class="tr th acc-quote"><span>Ürün</span><span class="r">Miktar</span><span class="r">Birim</span><span class="r">Tutar</span></div>`
    : `<div class="tr th acc-prod"><span>Ürün</span><span class="r">Miktar</span></div>`;
  const subtotal = doc.kind === 'quote' && doc.accessories !== null && 'subtotal' in doc.accessories
    ? `<span class="subtotal">${escapeHtml(doc.accessories.subtotal)}</span>`
    : '';
  const lines: (DocAccessoryLine | (DocAccessoryLine & LinePrice))[] = doc.accessories.lines;
  return (
    `<div class="room" style="break-inside:avoid;page-break-inside:avoid">` +
    `<div class="room-head"><span class="room-name">AKSESUAR</span><span class="rule"></span>${subtotal}</div>` +
    `<div class="tbl">${head}${lines.map(accessoryLineHtml).join('')}</div></div>`
  );
}

/** Sipariş notu bloğu (A-e): satırlar korunur, kaçışlanır, kısaltılmaz. Boşsa hiç basılmaz. */
function noteHtml(doc: OrderDocument): string {
  if (doc.note === null || doc.note === undefined || doc.note === '') return '';
  // Teklif ve sözleşmede "SİPARİŞ NOTU", imalat föyünde "İŞ NOTU" (Teslim Revize BJ).
  const caption = doc.kind === 'production' ? 'İŞ NOTU' : 'SİPARİŞ NOTU';
  return `<div class="note-block"><div class="cap">${caption}</div><div class="note-text">${escapeHtml(doc.note)}</div></div>`;
}

function totalsHtml(doc: QuoteDocument): string {
  const rows = doc.money
    .map(
      (line) => {
        // İşaret ayrı sütunda (AO4); eski görüntülerde `sign` yok, satır bugünkü gibi. Toplam satırının (`=`) üstünde ince çizgi (hero hariç).
        const sign = line.sign === undefined ? '' : `<span class="t-sign">${escapeHtml(line.sign)}</span>`;
        const eq = line.sign === '=' && line.tone !== 'hero' ? ' t-eq' : '';
        return `<div class="t-row${line.tone === 'hero' ? ' t-hero' : ''}${eq}"><span class="t-label">${sign}${escapeHtml(line.label)}</span><span class="t-value">${escapeHtml(line.value)}</span></div>`;
      }
    )
    .join('');
  const note = doc.missingPriceNote === null ? '' : `<div class="note-missing">${escapeHtml(doc.missingPriceNote)}</div>`;
  return `<div class="totals">${rows}${note}</div>`;
}

/**
 * Siparişe dahil olmayan ürünlerin bilgi bölümü (B-h), yalnız önceden imzalanmış sözleşme kayıtlarında dolu gelir: tutar kutusundan ve sipariş
 * notundan sonra en altta; satırlar ana bölümdeki biçimde (`Oda · etiket`, birim, tutar),
 * toplam satırı yok. Boşsa hiç basılmaz.
 */
function informationalHtml(doc: QuoteDocument): string {
  if (doc.informational === null || doc.informational.length === 0) return '';
  return (
    `<div class="room" style="break-inside:avoid;page-break-inside:avoid">` +
    `<div class="room-head"><span class="room-name">BİLGİ İÇİN FİYAT (SİPARİŞE DAHİL DEĞİL)</span><span class="rule"></span></div>` +
    `<div class="tbl">${headRow(true)}${linesHtml(doc.informational)}</div></div>`
  );
}

/** Başlık şeridinin girdisi: teklif/föy (`DocHeader`) ve sözleşme aynı şeridi kullanır. */
export interface BrandHeader {
  initials: string;
  shopName: string;
  shopAddress: string | null;
  shopPhone: string | null;
  title: string;
  date: string;
  /** Firma logosu (PNG data URI); `null` ya da PNG değilse baş harf kutusu. Anlık görüntüye girmez, basım anında ayardan gelir. */
  logo: string | null;
}

/** Logo (yoksa harfler) + firma adı/adres/telefon solda, belge adı + tarih sağda (belgede sipariş no yok, Teslim Revize P1) (teklif, föy, sözleşme). */
export function brandHeaderHtml(header: BrandHeader): string {
  const info = [header.shopAddress, header.shopPhone].filter((part): part is string => part !== null && part !== '');
  return (
    `<div class="head"><div class="brand">` +
    (isLogoDataUri(header.logo)
      ? `<img class="logo-img" src="${header.logo}" alt="">`
      : `<div class="logo">${escapeHtml(header.initials)}</div>`) +
    `<div><div class="shop-name">${escapeHtml(header.shopName)}</div>` +
    (info.length === 0 ? '' : `<div class="shop-info">${info.map((part) => escapeHtml(part).replace(/\n/g, '<br>')).join('<br>')}</div>`) +
    `</div></div>` +
    `<div class="doc-meta"><div class="doc-title">${escapeHtml(header.title)}</div>` +
    `<div class="doc-date">${escapeHtml(header.date)}</div></div></div>`
  );
}

function customerHtml(doc: OrderDocument): string {
  // İmalat föyünde müşteri bloğu yok (Teslim Revize BH): yerinde "Sipariş #N · tarih".
  if (doc.kind === 'production') {
    return (
      `<div class="who"><div><div class="who-name">${escapeHtml(doc.orderLine)}</div></div>` +
      `<div class="who-right"><div class="cap">Teslim</div><div class="delivery">${escapeHtml(doc.delivery)}</div>` +
      `<div class="who-sub">${escapeHtml(doc.counts)}</div></div></div>`
    );
  }
  const { customer } = doc;
  const sub = [customer.address, customer.phone].filter((part): part is string => part !== null && part !== '');
  return (
    `<div class="who"><div><div class="cap">Müşteri</div><div class="who-name">${escapeHtml(customer.name)}</div>` +
    (sub.length === 0 ? '' : `<div class="who-sub">${sub.map((part) => escapeHtml(part).replace(/\n/g, '<br>')).join('<br>')}</div>`) +
    `</div><div class="who-right"><div class="cap">Teslim</div><div class="delivery">${escapeHtml(doc.delivery)}</div>` +
    `<div class="who-sub">${escapeHtml(doc.counts)}</div></div></div>`
  );
}

/**
 * Belgenin gövdesi (başlık şeridi hariç): müşteri/teslim, odalar, aksesuar, teklifte
 * tutar kutusu. Sözleşme PDF'inin "EK: SİPARİŞ DETAYI" bölümü teklif modelinden bunu
 * yeniden kullanır (S-j: yeni şablon yazılmaz).
 */
export function documentBodyHtml(doc: OrderDocument, options: { note?: boolean } = {}): string {
  const priced = doc.kind === 'quote';
  const rooms = doc.rooms
    .map((room) => {
      const subtotal = 'subtotal' in room ? `<span class="subtotal">${escapeHtml(room.subtotal)}</span>` : '';
      return (
        `<div class="room"><div class="room-head"><span class="room-name">${escapeHtml(room.name)}</span><span class="rule"></span>${subtotal}</div>` +
        room.windows.map((win) => windowHtml(win, priced)).join('') +
        (room.rustikTally ? `<div class="rustik-tally">${escapeHtml(room.rustikTally)}</div>` : '') +
        `</div>`
      );
    })
    .join('');
  const note = options.note === false ? '' : noteHtml(doc);
  return (
    customerHtml(doc) +
    rooms +
    accessoriesHtml(doc) +
    note +
    (doc.kind === 'quote' ? totalsHtml(doc) + informationalHtml(doc) : '')
  );
}

/** Belgenin tam HTML'i. `fontCss`: `documentFonts` çıktısı (yüklenemediyse boş, sistem yazı tipi). `logo`: firma logosu, yoksa `null`. */
export function renderDocumentHtml(doc: OrderDocument, fontCss: string, logo: string | null = null): string {
  return (
    `<!doctype html><html lang="tr"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${escapeHtml(doc.header.title)}</title><style>${fontCss}${DOCUMENT_CSS}</style></head><body>` +
    brandHeaderHtml({ ...doc.header, logo }) +
    documentBodyHtml(doc) +
    `</body></html>`
  );
}
