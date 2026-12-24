import type { Fabric, PleatType, ProductVariant, ShopSettings } from './catalog';
import { fabricUnitLabel, shopInitials } from './catalog';
import { formatMeasurement, segmentDisplayWeights, totalWidth } from './measurement';
import { formatOrderDate, type Order } from './order';
import {
  formatDeliveryDate,
  GIFT_LABEL,
  isGift,
  itemTotal,
  orderMoney,
  orderMoneyRows,
  summaryLayerGroup,
  type MoneySign,
  type SummaryLayerGroup,
  type SummaryRow,
} from './orderSummary';
import { pdfFileName } from '../lib/fileName';
import { roomRustikTally, rustikTallyText } from './rustikTally';
import { formatMoney, formatMoneyAmount, formatQuantity, formatQuantityNumber, layerTotal } from './pricing';
import { layerOptions, type ProductOptions } from './productOptions';
import {
  chainSuffix,
  effectiveChainSide,
  effectiveFonHeight,
  effectiveFonWidth,
  effectiveTulHeight,
  effectiveWidth,
  glassOrdinal,
  hasMultipleGlasses,
  isIncluded,
  isMeasuredProduct,
  isMechanicalLayer,
  productLayerLabels,
} from './product';
import type { CurtainSide, PairPart, ProductLayer, ProductType, SegmentKind, Window } from './types';
import { toTurkishUpperCase } from '../lib/text';
import { layerCanvasNames } from '../drawing/layerNames';
import { productCanvasMeasure } from '../drawing/productLayerGeometry';

/**
 * Müşteri Teklifi ve İmalat Föyü görünüm modeli (PDF Belge contract B-d, B-j).
 * İki belge AYNI siparişten, aynı kurucudan çıkar; fark yalnız fiyat alanlarının
 * varlığı. Bütün metinler hazır biçimli gelir, HTML üretici hesap yapmaz.
 *
 * Föy modeli fiyatı TİP düzeyinde taşımaz: `ProductionDocument` satır, oda ve
 * aksesuar tiplerinde fiyat alanı yoktur (ayrık birleşim, `kind` ayırıcı).
 * Notlar hiçbir belgeye girmez (sahibi kararı 4).
 */

export type DocumentKind = 'quote' | 'production';

/** Ölçü hücresi: `missing` kehribar `?` (eksik ölçü), "—" isteğe bağlı boş ölçü (eksik değil). */
export interface DocMeasure {
  text: string;
  missing: boolean;
}

/** Ürün tablosundaki satır (fiyatsız kısım, iki belgede de var). */
export interface DocLine {
  type: ProductType;
  /** "Tül 1", "Sol Fon", "Rustik", "Stor 1 · Cam 2". */
  label: string;
  /** Kumaş adı ya da "—"; pile varsa sonuna " · <pile>". */
  fabric: string;
  /**
   * Tür seçiliyse (Revize V2) `fabric` türün adıdır ve bu kayıt adıdır: kumaş adının altında ikinci satır.
   * Tür yoksa `null`. Eski sözleşme görüntülerinde alan yoktur (`undefined` = `null`).
   */
  fabricSub?: string | null;
  width: DocMeasure;
  height: DocMeasure;
  /** `formatQuantity` ("9,71 mt"), boş "—". */
  quantity: string;
  /**
   * Seçenek özeti (`optionsSummary`, Teslim Revize L7): iki belgede de basılır (kasa rengi, zıgıl, toplama
   * imalata böyle gider). Seçim yoksa, seçeneği olmayan tipte ve ek kalem satırında `null`.
   */
  options: string | null;
  /**
   * Ek kalem satırı (Teslim Revize AO4): "Tür" sütunu boş (rozet tekrarlanmaz), ad girintili "+ …". Eski sözleşme görüntülerinde
   * alan yoktur (`undefined` = düz satır, bugünkü çizim).
   */
  addon?: boolean;
}

/** Yalnız teklifte: satır fiyatı. */
export interface LinePrice {
  unitPrice: string;
  total: string;
  /**
   * Perdenin alt toplam satırı (AO4): ek kalemi olan perdenin SON satırında; satırdan sonra "Jaluzi 1 toplamı … 11.000 TL"
   * basılır. Ek kalemsiz perdede ve eski görüntülerde yok. Fiyat olduğu için föy modeline girmez.
   */
  groupTotal?: { label: string; total: string };
}

export interface DocAccessoryLine {
  name: string;
  /** Sayı + birim ("2,00 adet"), boş "—". */
  quantity: string;
}

export interface SketchPiece {
  /** Genişlik parçasının id'si; mekaniğin `segmentId`i buna bağlanır. */
  id: string;
  kind: SegmentKind;
  width: DocMeasure;
  /** `segmentDisplayWeights` değeri (boş ölçü ortalama ağırlık alır). */
  weight: number;
}

/**
 * Pencerenin çizilecek bir ürün katmanı (Teslim C1): tuvaldeki şekil ve etiketin
 * belge karşılığı. Yerleşim ve desen geometrisi `src/drawing/`den gelir; burada
 * yalnız neyin çizileceği var.
 */
export interface SketchLayer {
  id: string;
  type: ProductType;
  /** Yalnız fonda: hangi kenara yaslı. */
  side?: CurtainSide;
  /**
   * Mekanikte: bağlı olduğu cam parçasının id'si; `null` = camsız (gövdeye). Fonda (M6): yaslandığı duvar
   * parçasının id'si; `null` = pencere kenarı. Diğer tiplerde `null`.
   */
  segmentId: string | null;
  /** Yalnız mekanikte: zincir yönü; `null` = seçilmemiş. */
  chainSide: CurtainSide | null;
  /** `false` = siparişe dahil değil (yalnız teklif modeli taşır; föy modeli bu katmanı hiç koymaz). */
  included: boolean;
  /** Tuval etiketinin adı (`layerCanvasNames`; 'Dahil değil' eki yok). */
  name: string;
  /** Katmanın kendi genişliği (cm); fonda panel genişliği oranını belirler. */
  width: number | null;
  /** Tuval etiketinin ölçüsü (`productCanvasMeasure`); yoksa `null`. */
  measure: string | null;
  /** Yalnız mekanikte (Teslim Z): katmanın kendi yüksekliği (cm); kutu boyu buradan türer. Yoksa/boşsa `null`. */
  height?: number | null;
  /** Yalnız rustikte (H7): asıldığı tül/fon/güneşlik idleri; çizim iki ucunu bunlardan alır. */
  attachedLayerIds?: string[];
  /** Yalnız mekanikte: bitişik bölme çifti (L3); çiftli plise iki yarı, tül stor üst (tül) ve alt (stor) yarı kutu çizer. */
  pairId?: string | null;
  pairPart?: PairPart | null;
  /** Katmanın seçenekleri (Teslim Revize M1): çizim detayları (renk, çıta, motor, süs ...) buradan okunur. Seçeneksiz tipte yok. */
  options?: ProductOptions;
}

/** Pencere çiziminin girdisi (B-e, C1). */
export interface WindowSketch {
  pieces: SketchPiece[];
  /** Çizilecek katmanlar, pencerenin ürün sırasıyla. */
  layers: SketchLayer[];
  /** Pencere toplam genişliği (cm, sayı); fon oranı için. Parçasızda `null`. */
  totalCm: number | null;
  leftHeight: DocMeasure;
  rightHeight: DocMeasure;
  /** Pencere yükseklikleri (cm, sayı; Teslim Z): mekanik kutu boyu oranı için. Boş `null`. */
  leftHeightCm?: number | null;
  rightHeightCm?: number | null;
  /** Jaluzi kurdele aralığı ayarı (cm, Teslim Revize AI): belgeyi kuran yerdeki ayardan; `null` = girilmedi. */
  ribbonSpacingCm?: number | null;
  /** Pencere toplam genişliği (cm, birimsiz); boş `?` + `missing`. */
  overall: DocMeasure;
}

export interface DocWindow<L> {
  /**
   * "<Oda adı> · Pencere N" (PDF Belge D2b); odada birden çok basılan pencere
   * yoksa `null`. Oda adı sayfa başında bağlamı taşır (oda sayfa arasında bölünebilir).
   */
  label: string | null;
  sketch: WindowSketch;
  lines: L[];
}

export interface DocRoom<L> {
  /** Büyük harf. */
  name: string;
  windows: DocWindow<L>[];
  /** "Rustik toplamı: 2 adet · 6,40 mt" (I1); dahil rustik yoksa `null`. Odanın sonunda, ara toplamdan önce. */
  rustikTally?: string | null;
}

export interface DocHeader {
  initials: string;
  shopName: string;
  shopAddress: string | null;
  shopPhone: string | null;
  /** "MÜŞTERİ TEKLİFİ" / "İMALAT FÖYÜ". */
  title: string;
  /** Kilit tarihi `GG.AA.YYYY`. */
  date: string;
}

export interface DocCustomer {
  name: string;
  address: string | null;
  phone: string | null;
}

export interface MoneyLine {
  label: string;
  value: string;
  tone: 'plain' | 'hero';
  /** Matematik işareti (`MoneyRow.sign`, AO4); eski görüntülerde yok (işaretsiz çizilir). */
  sign?: MoneySign;
}

interface DocumentCommon {
  /** Paylaşılan dosyanın adı (`documentFileName`). */
  fileName: string;
  header: DocHeader;
  /** `GG.AA.YYYY` ya da "—". */
  delivery: string;
  /** "N oda · N pencere" (siparişin tamamı). */
  counts: string;
  /** Sipariş notu (A-e); boşsa `null` ve blok basılmaz. Model no basılmaz. */
  note: string | null;
}

export interface QuoteDocument extends DocumentCommon {
  kind: 'quote';
  customer: DocCustomer;
  rooms: (DocRoom<DocLine & LinePrice> & { subtotal: string })[];
  accessories: { lines: (DocAccessoryLine & LinePrice)[]; subtotal: string } | null;
  money: MoneyLine[];
  /** "N satırın fiyatı eksik; toplama dahil değil." ya da `null`. */
  missingPriceNote: string | null;
  /**
   * "BİLGİ İÇİN FİYAT (SİPARİŞE DAHİL DEĞİL)" bölümünün satırları (B-h): etiket
   * `Oda · etiket`, birim fiyat, tutar; toplamı yok. Hiç yoksa `null` (bölüm basılmaz).
   * Föyde ve sözleşmede hiç yer almaz.
   */
  informational: (DocLine & LinePrice)[] | null;
}

export interface ProductionDocument extends DocumentCommon {
  kind: 'production';
  /**
   * "İş #N · Ad Soyad · GG.AA.YYYY". Müşteriden YALNIZ ad basılır (Teslim Revize BO, perdeci isteği); adres ve telefon
   * modelde hiç taşınmaz. Tarih kilit tarihidir.
   */
  orderLine: string;
  rooms: DocRoom<DocLine>[];
  accessories: { lines: DocAccessoryLine[] } | null;
}

export type OrderDocument = QuoteDocument | ProductionDocument;

export interface OrderDocumentInput {
  order: Order;
  customer: { name: string; address: string | null; phone: string | null } | null;
  shop: ShopSettings;
  fabrics: readonly Fabric[];
  pleatTypes: readonly PleatType[];
  /** Perde türleri (Revize V2); verilmezse tür adı çözülmez (eski çağrılar). */
  variants?: readonly ProductVariant[];
  /** Müşterinin kaçıncı siparişi (`customerOrderSequence`), dosya adı soneki için; yoksa 1. */
  sequence?: number;
}

/**
 * Paylaşılan dosyanın adı (B-c, Teslim Revize A-f): ASCII, teklif `teklif-ahmet-yilmaz.pdf` (ad yoksa `teklif.pdf`).
 * İmalat föyü (Teslim Revize BH) müşteri adını taşımaz: `imalat-foyu-<sipariş no>.pdf` (numara yoksa `imalat-foyu.pdf`).
 */
export function documentFileName(
  kind: DocumentKind,
  customerName: string | null = null,
  sequence = 1,
  orderNumber: number | null = null,
): string {
  if (kind === 'production') return orderNumber === null ? 'imalat-foyu.pdf' : `imalat-foyu-${orderNumber}.pdf`;
  return pdfFileName('teklif', customerName, sequence);
}

/** Paylaşım penceresi başlığı. */
export function documentTitle(kind: DocumentKind): string {
  return kind === 'quote' ? 'Müşteri Teklifi' : 'İmalat Föyü';
}

const NONE = '—';

/** "Sipariş #142 · Ayşe Yılmaz · 14.12.2026" (föylerin başlık altı satırı; ad yoksa atlanır); imalat föyünde etiket "İş" (Teslim Revize BI). */
export function orderNumberLine(number: number, date: string, customerName: string | null, label = 'Sipariş'): string {
  const name = customerName?.trim() ?? '';
  return [`${label} #${number}`, ...(name === '' ? [] : [name]), date].join(' · ');
}

function measure(value: number | null, optional: boolean): DocMeasure {
  if (value === null) return optional ? { text: NONE, missing: false } : { text: '?', missing: true };
  return { text: formatMeasurement(value), missing: false };
}

/** Satırın "Tür" etiketi: (çok camlı pencerede) mekaniğin camı, sonra zincir yönü eklenir ("Stor 1 · Cam 2 · Zincir Sağ", B-f). */
function lineLabel(layer: ProductLayer, base: string, win: Pick<Window, 'widthSegments' | 'productLayers'>): string {
  let label = base;
  if (isMechanicalLayer(layer) && layer.segmentId !== null && hasMultipleGlasses(win.widthSegments)) {
    const ordinal = glassOrdinal(win.widthSegments, layer.segmentId);
    if (ordinal !== null) label = `${label} · Cam ${ordinal}`;
  }
  return `${label}${chainSuffix(layer)}`;
}

/**
 * Katmanın geçerli ölçüsü, cm (belge satırı ve veri dışa aktarımı aynı sayıyı kullanır). `null` = girilmedi.
 */
export function layerSize(
  layer: ProductLayer,
  win: Pick<Window, 'widthSegments' | 'leftHeight' | 'rightHeight' | 'productLayers'>
): { width: number | null; height: number | null } {
  // Tül/güneşlik/rustik: geçerli genişlik (rustikte uzunluk). Tülün yüksekliği pencereden gelebilir (B-c); rustikte yükseklik yok (B-d).
  const widthValue =
    layer.type === 'tul' || layer.type === 'guneslik' || layer.type === 'rustik'
      ? effectiveWidth(layer, win)
      : layer.type === 'fon'
        ? effectiveFonWidth(layer, win.productLayers)
        : layer.width;
  const heightValue =
    layer.type === 'rustik'
      ? null
      : layer.type === 'tul'
        ? effectiveTulHeight(layer, win)
        : layer.type === 'fon'
          ? effectiveFonHeight(layer, win.productLayers)
          : layer.height;
  return { width: widthValue, height: heightValue };
}

/** Katmanın belge satırı (föy ve sipariş föyü aynı kaynağı kullanır, Teslim Revize BH). */
export function docLine(layer: ProductLayer, row: SummaryRow, win: Pick<Window, 'widthSegments' | 'leftHeight' | 'rightHeight' | 'productLayers'>): DocLine {
  const optional = !isMeasuredProduct(layer);
  const size = layerSize(layer, win);
  const fabric = row.fabricName ?? NONE;
  return {
    type: layer.type,
    label: lineLabel(layer, row.label, win),
    fabric: row.pleatName === null ? fabric : `${fabric} · ${row.pleatName}`,
    fabricSub: row.fabricSub,
    width: measure(size.width, optional),
    height: measure(size.height, optional),
    quantity: formatQuantity(row.quantity, row.unit),
    options: row.options,
  };
}

/**
 * Tür farkı kalemleri (Revize AN) teklifte ayrı satırdır ama föyde BASILMAZ: föyde fiyat yok, tür adı zaten
 * ürün satırının kumaş alanındadır. Satırlar belge modelinde tür taşımadığı için bu satırlar burada işaretlenir.
 */
const VARIANT_FEE_LINES = new WeakSet<object>();

/**
 * Katmanın ek kalem satırları (L6/L7, AO4): katman satırının altında AYRI satır (`addon: true`), ölçü "—" (isteğe bağlı boş,
 * eksik değil), kumaş alanı kalem adı. Gruplama `summaryLayerGroup`tan (özet ekranıyla aynı yapı); ek kalemi olan perdenin
 * son satırı alt toplamı taşır. Fiyat alanları `priceOf` ile gelir; föy modeli bunları `withoutPrice` ile ayıklar.
 */
function addonLines(layer: ProductLayer, group: SummaryLayerGroup): (DocLine & LinePrice)[] {
  return group.addons.map((row, index) => {
    const addon = layer.addons[index];
    const line: DocLine & LinePrice = {
      type: layer.type,
      label: row.label,
      fabric: row.fabricName ?? NONE,
      fabricSub: null,
      width: measure(null, true),
      height: measure(null, true),
      quantity: formatQuantity(row.quantity, row.unit),
      options: null,
      addon: true,
      ...priceOf(row),
      ...(index === group.addons.length - 1 && group.subtotal !== null
        ? { groupTotal: { label: `${group.label} toplamı`, total: formatMoney(group.subtotal) } }
        : {}),
    };
    if (addon.source === 'variant') VARIANT_FEE_LINES.add(line);
    return line;
  });
}

/** Seçenekli tipte katmanın seçenekleri (kopya değil, aynı nesne: belge modeli salt okunur). */
function optionsField(layer: ProductLayer): { options: ProductOptions } | Record<string, never> {
  const options = layerOptions(layer);
  return options === null ? {} : { options };
}

/**
 * Çizim modeli. Dahil olmayan katman `included: false` ile modele girer (teklifte
 * soluk çizilir); föy için `withoutExcludedLayers` onu modelden çıkarır. Dahil
 * olma kararı tek yerde, `isIncluded`.
 */
export function windowSketch(win: Window, ribbonSpacingCm: number | null): WindowSketch {
  const weights = segmentDisplayWeights(win.widthSegments);
  const pieces: SketchPiece[] = win.widthSegments.map((segment, index) => ({
    id: segment.id,
    kind: segment.kind,
    width: measure(segment.width, false),
    weight: weights[index],
  }));
  const names = layerCanvasNames(win.productLayers);
  const layers = win.productLayers.map((layer, index): SketchLayer => {
    const mechanical = isMechanicalLayer(layer);
    return {
      id: layer.id,
      type: layer.type,
      ...(layer.type === 'fon' ? { side: layer.side } : {}),
      segmentId: mechanical || layer.type === 'fon' ? layer.segmentId : null,
      chainSide: effectiveChainSide(layer),
      included: isIncluded(layer),
      width: layer.width,
      name: names[index],
      measure: productCanvasMeasure(layer, win),
      ...(mechanical ? { height: layer.height } : {}),
      ...(layer.type === 'rustik' ? { attachedLayerIds: [...layer.attachedLayerIds] } : {}),
      ...(mechanical ? { pairId: layer.pairId, pairPart: layer.pairPart } : {}),
      ...optionsField(layer),
    };
  });
  return {
    pieces,
    layers,
    totalCm: totalWidth(win.widthSegments),
    leftHeight: measure(win.leftHeight, false),
    rightHeight: measure(win.rightHeight, false),
    leftHeightCm: win.leftHeight,
    rightHeightCm: win.rightHeight,
    ribbonSpacingCm,
    overall: measure(totalWidth(win.widthSegments), false),
  };
}

/** Föy: dahil olmayan katmanı modele hiç koymaz (föy imalat içindir, C-e). */
function withoutExcludedLayers(sketch: WindowSketch): WindowSketch {
  return { ...sketch, layers: sketch.layers.filter((layer) => layer.included) };
}

function priceOf(row: SummaryRow): LinePrice {
  return {
    unitPrice: row.unitPrice === null ? NONE : formatMoneyAmount(row.unitPrice),
    total: row.total === null ? NONE : formatMoney(row.total),
  };
}

function withoutPrice<T extends LinePrice>(line: T): Omit<T, keyof LinePrice> {
  const { unitPrice: _unitPrice, total: _total, groupTotal: _groupTotal, ...rest } = line;
  return rest;
}

/**
 * Siparişten belge modeli. Ürünü olmayan pencere ve oda düşer (özet ekranıyla
 * aynı kural). Föy, fiyatlı modelden fiyat alanları ayıklanarak türer: satır
 * sayısı teklifle aynı olmak zorunda (isterler F1-9), fiyat modelde kalmaz. İstisna: tür farkı kalemi (`source: 'variant'`)
 * teklifte ayrı satır, föyde basılmaz (Revize AN/17).
 */
export function buildOrderDocument(input: OrderDocumentInput, kind: 'quote'): QuoteDocument;
export function buildOrderDocument(input: OrderDocumentInput, kind: 'production'): ProductionDocument;
export function buildOrderDocument(input: OrderDocumentInput, kind: DocumentKind): OrderDocument;
export function buildOrderDocument(input: OrderDocumentInput, kind: DocumentKind): OrderDocument {
  const { order, shop, fabrics, pleatTypes } = input;
  const variants = input.variants ?? [];

  // Önce fiyatlı model; föy bundan fiyat alanları ayıklanarak türer (aynı satır sayısı garantisi; tek istisna föyde basılmayan tür farkı kalemi).
  const pricedRooms: (DocRoom<DocLine & LinePrice> & { subtotal: string })[] = [];
  const informational: (DocLine & LinePrice)[] = [];
  for (const room of order.rooms) {
    // Siparişe dahil olmayan ürünler ana bölümden çıkar, teklifin bilgi bölümüne gider (B-g/B-h).
    for (const win of room.windows) {
      const labels = productLayerLabels(win.productLayers);
      win.productLayers.forEach((layer, index) => {
        if (isIncluded(layer)) return;
        const group = summaryLayerGroup(layer, labels[index], `${room.name} · ${labels[index]}`, fabrics, pleatTypes, variants);
        const line = docLine(layer, group.base, win);
        informational.push({ ...line, label: `${room.name} · ${line.label}`, ...priceOf(group.base) });
        for (const addon of addonLines(layer, group)) informational.push(addon);
      });
    }
    // Hiç dahil ürünü olmayan pencere ve (hiç dahil ürünü kalmayan) oda belgeden düşer.
    const printed = room.windows.filter((win) => win.productLayers.some(isIncluded));
    if (printed.length === 0) continue;
    let subtotal = 0;
    const windows = printed.map((win): DocWindow<DocLine & LinePrice> => {
      // Etiket numaraları pencerenin TÜM katmanları üzerinden (panelle aynı: Stor 2, dahil olmasa da numara kayar).
      const labels = productLayerLabels(win.productLayers);
      const lines = win.productLayers.flatMap((layer, index) => {
        if (!isIncluded(layer)) return [];
        const group = summaryLayerGroup(layer, labels[index], labels[index], fabrics, pleatTypes, variants);
        subtotal += layerTotal(layer);
        return [{ ...docLine(layer, group.base, win), ...priceOf(group.base) }, ...addonLines(layer, group)];
      });
      return { label: printed.length > 1 ? `${room.name} · Pencere ${win.sortIndex + 1}` : null, sketch: windowSketch(win, shop.ribbonSpacingCm), lines };
    });
    pricedRooms.push({ name: toTurkishUpperCase(room.name), windows, subtotal: formatMoney(subtotal), rustikTally: rustikTallyText(roomRustikTally(room)) });
  }

  const pricedAccessories = order.items.map((item) => {
    const total = itemTotal(item);
    return {
      name: item.name,
      quantity: item.quantity === null ? NONE : `${formatQuantityNumber(item.quantity)} ${fabricUnitLabel(item.unit)}`,
      // Birim fiyat 0 (null değil) = Hediye (A-g); toplama 0 girer.
      unitPrice: item.unitPrice === null ? NONE : isGift(item) ? GIFT_LABEL : formatMoneyAmount(item.unitPrice),
      total: total === null ? NONE : isGift(item) ? GIFT_LABEL : formatMoney(total),
    };
  });

  const windowCount = order.rooms.reduce((sum, room) => sum + room.windows.length, 0);
  const common: DocumentCommon = {
    fileName: documentFileName(kind, input.customer?.name ?? null, input.sequence ?? 1, order.number),
    header: {
      initials: shopInitials(shop.shopName),
      shopName: shop.shopName ?? '',
      shopAddress: shop.shopAddress,
      shopPhone: shop.shopPhone,
      title: kind === 'quote' ? 'MÜŞTERİ TEKLİFİ' : 'İMALAT FÖYÜ',
      date: order.lockedAt === null ? NONE : formatOrderDate(order.lockedAt),
    },
    delivery: formatDeliveryDate(order.deliveryDate),
    counts: `${order.rooms.length} oda · ${windowCount} pencere`,
    note: order.note,
  };

  if (kind === 'production') {
    return {
      kind: 'production',
      ...common,
      orderLine: orderNumberLine(order.number, common.header.date, input.customer?.name ?? null, 'İş'),
      rooms: pricedRooms.map((room) => ({
        name: room.name,
        rustikTally: room.rustikTally,
        windows: room.windows.map((win) => ({
          ...win,
          sketch: withoutExcludedLayers(win.sketch),
          lines: win.lines.filter((line) => !VARIANT_FEE_LINES.has(line)).map((line) => withoutPrice(line)),
        })),
      })),
      accessories:
        pricedAccessories.length === 0 ? null : { lines: pricedAccessories.map((line) => withoutPrice(line)) },
    };
  }

  const money = orderMoney(order);
  const missingPrices = money.missingPriceCount + money.missingItemPriceCount;
  return {
    kind: 'quote',
    ...common,
    customer: input.customer ?? { name: NONE, address: null, phone: null },
    rooms: pricedRooms,
    accessories:
      pricedAccessories.length === 0 ? null : { lines: pricedAccessories, subtotal: formatMoney(money.accessories) },
    money: orderMoneyRows(order, money).map(({ key, label, value, sign }) => ({
      label,
      value,
      sign,
      tone: key === 'grandTotal' || key === 'remaining' ? ('hero' as const) : ('plain' as const),
    })),
    missingPriceNote: missingPrices === 0 ? null : `${missingPrices} satırın fiyatı eksik; toplama dahil değil.`,
    informational: informational.length === 0 ? null : informational,
  };
}
