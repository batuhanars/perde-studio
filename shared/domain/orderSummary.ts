import type { Fabric, PleatType, ProductVariant } from './catalog';
import { layerFabricLines } from './catalog';
import { parseMoney, parseNum } from './measurement';
import { paymentMethodLabel, type Order, type OrderItem } from './order';
import { missingSummaryText, roomMissing } from './missing';
import { addonTotal, formatMoney, layerMissingPriceCount, layerQuantityUnit, layerTotal, lineTotal, roundMoney } from './pricing';
import { chainSuffix, isIncluded, productLayerLabels } from './product';
import { optionsSummary } from './productOptions';
import { roomRustikTally, rustikTallyText } from './rustikTally';
import type { SupplyStatus } from './supplyStatus';
import type { FabricUnit, LayerAddon, ProductLayer, ProductType, QuantityUnit } from './types';

/**
 * Sipariş Özeti saf fonksiyonları (Sipariş Özeti contract Ö1, Ö3, Ö4).
 * Toplamlar SAKLANMAZ, her çağrıda türer; ara yuvarlama yok (yuvarlama
 * yalnız gösterimde, `formatMoney`). Bilinmeyen kural uydurulmaz (kural 4):
 * KDV, yuvarlama, negatif sonuç engeli yok.
 */

/** Aksesuar kaleminin tutarı: miktar × birim fiyat; biri `null` ise `null` (Ö2). */
export function itemTotal(item: Pick<OrderItem, 'quantity' | 'unitPrice'>): number | null {
  return lineTotal({ quantity: item.quantity, unitPrice: item.unitPrice });
}

/** Aksesuar kaleminde birim fiyat 0 ise tutar yerine yazılan etiket (A-g); tek yerde tanımlı. */
export const GIFT_LABEL = 'Hediye 🙂';

/** Hediye kalem: birim fiyat tam olarak 0 (`null` değil, kural 1). */
export function isGift(item: Pick<OrderItem, 'unitPrice'>): boolean {
  return item.unitPrice === 0;
}

/** Özet ekranındaki bir ürün satırı (Ö4). Kumaş seçilmemişse `fabricName` `null`. */
export interface SummaryRow {
  layerId: string;
  layerType: ProductType;
  /** `productLayerLabels` çıktısı: "Tül", "Sol Fon", "Güneşlik 2", "Stor 1" ... */
  label: string;
  fabricName: string | null;
  /** Tür seçiliyse (Revize V2) `fabricName` türün adıdır ve bu kayıt adıdır (altında ikinci satır); yoksa `null`. */
  fabricSub: string | null;
  pleatName: string | null;
  quantity: number | null;
  unit: QuantityUnit;
  unitPrice: number | null;
  /** Miktar ya da birim fiyat `null` ise `null`. */
  total: number | null;
  /**
   * Katmanın seçenek özeti (`optionsSummary`, L7): etikete EKLENMEZ, ayrı alan; ekran kumaş adının altında
   * ikincil metin olarak basar. Seçim yoksa, seçeneği olmayan tipte ve ek kalem satırında `null`.
   */
  options: string | null;
  /** Ek kalem satırında kalemin kimliği (L6), katman satırında `null`. */
  addonId: string | null;
  /** Satırın ürün durumu (Teslim Revize AK). Yalnız özet ekranı okur; belge (`document.ts`) kullanmaz. */
  supplyStatus: SupplyStatus;
}

/**
 * Bir katmanın özet satırları, gruplu (Teslim Revize AO3/18): ekran, teklif ve föy AYNI yapıyı okur, ayrı gruplama yazılmaz.
 * `base` katmanın kendi satırı, `addons` ek kalem satırları (rozet tekrarlanmaz, ekran/belge "+ ad" ve girinti basar).
 * `subtotal`: ek kalemi olan katmanda `layerTotal` (alt toplam satırı basılır), ek kalemsizde `null` (satır yok).
 * `label` alt toplam etiketi için katmanın etiketi ("Jaluzi 1"; zincir eki yok).
 */
export interface SummaryLayerGroup<R extends SummaryRow = SummaryRow> {
  layerId: string;
  label: string;
  base: R;
  addons: R[];
  subtotal: number | null;
}

/** Siparişe dahil olmayan ürün satırı (B-h): etiketi `Oda · etiket`, toplama girmez. */
export interface SummaryNotIncludedRow extends SummaryRow {
  roomName: string;
}

export interface SummaryRoomGroup {
  roomId: string;
  roomName: string;
  /** Yalnız fiyatı tam satırların toplamı. */
  subtotal: number;
  /** Düz satır listesi (katman satırı + ek kalemleri sırayla); `layers` ile aynı satırlar. */
  rows: SummaryRow[];
  /** Aynı satırlar katman başına gruplu (AO3/18). */
  layers: SummaryLayerGroup[];
  /** "Rustik toplamı: 2 adet · 6,40 mt" (I1); dahil rustik yoksa `null`. Tutarı etkilemez. */
  rustikTally: string | null;
}

/**
 * Tek ürün katmanının özet satırı (Özet ekranı ve PDF belge aynı satırı kullanır,
 * PDF Belge B-j DRY). `label` `productLayerLabels` çıktısıdır; kumaş ve pile
 * türü arşivli olsa da bulunur.
 */
export function summaryRow(
  layer: ProductLayer,
  label: string,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[],
  variants: readonly ProductVariant[] = []
): SummaryRow {
  const fabricLines = layerFabricLines(layer.pricing, fabrics, variants);
  const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
  return {
    layerId: layer.id,
    layerType: layer.type,
    label,
    fabricName: fabricLines.name,
    fabricSub: fabricLines.sub,
    pleatName: pleat === undefined ? null : pleat.name,
    quantity: layer.pricing.quantity,
    unit: layerQuantityUnit(layer),
    unitPrice: layer.pricing.unitPrice,
    total: lineTotal(layer.pricing),
    options: optionsSummary(layer),
    addonId: null,
    supplyStatus: layer.supplyStatus,
  };
}

/**
 * Katmanın ek kalem satırı (L6): etiket katmanın etiketi ("Stor 1"), ürün sütunu kalem adı ("Motor · Şarjlı"), pile yok, tutar miktar × birim fiyat.
 * Katman satırının hemen altına dizilir (özet ekranı ve belge aynı satırı kullanır).
 */
export function summaryAddonRow(layer: ProductLayer, layerLabel: string, addon: LayerAddon): SummaryRow {
  return {
    layerId: layer.id,
    layerType: layer.type,
    label: layerLabel,
    fabricName: addon.name,
    fabricSub: null,
    pleatName: null,
    quantity: addon.quantity,
    unit: addon.unit,
    unitPrice: addon.unitPrice,
    total: addonTotal(addon),
    options: null,
    addonId: addon.id,
    supplyStatus: addon.supplyStatus,
  };
}

/**
 * Katmanın gruplu özet satırları (AO3/18): katman satırı (`label`), ek kalemleri (`groupLabel`) ve alt toplam. Özet ekranı,
 * "Siparişe dahil değil" kartı ve belge kurucusu bunu kullanır.
 */
export function summaryLayerGroup(
  layer: ProductLayer,
  label: string,
  groupLabel: string,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[],
  variants: readonly ProductVariant[] = []
): SummaryLayerGroup {
  return {
    layerId: layer.id,
    label: groupLabel,
    base: summaryRow(layer, label, fabrics, pleatTypes, variants),
    addons: layer.addons.map((addon) => summaryAddonRow(layer, groupLabel, addon)),
    subtotal: layer.addons.length === 0 ? null : layerTotal(layer),
  };
}

/**
 * Oda grupları + ürün satırları, ölçü ekranındaki sırayla (odalar → pencereler
 * → katmanlar). Ürünü olmayan oda listelenmez. Kumaş ve pile türü arşivli olsa
 * da bulunur (arşiv kullanan satırı bozmaz).
 */
export function orderSummaryRows(
  order: Pick<Order, 'rooms'>,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[],
  variants: readonly ProductVariant[] = []
): SummaryRoomGroup[] {
  const groups: SummaryRoomGroup[] = [];
  for (const room of order.rooms) {
    const layers: SummaryLayerGroup[] = [];
    for (const win of room.windows) {
      const labels = productLayerLabels(win.productLayers);
      win.productLayers.forEach((layer, index) => {
        // Siparişe dahil olmayan ürün oda kartına girmez; ayrı kartta (`orderSummaryNotIncluded`).
        if (!isIncluded(layer)) return;
        layers.push(summaryLayerGroup(layer, `${labels[index]}${chainSuffix(layer)}`, labels[index], fabrics, pleatTypes, variants));
      });
    }
    if (layers.length === 0) continue;
    const rows = layers.flatMap((group) => [group.base, ...group.addons]);
    const subtotal = rows.reduce((sum, row) => sum + (row.total ?? 0), 0);
    groups.push({ roomId: room.id, roomName: room.name, subtotal, rows, layers, rustikTally: rustikTallyText(roomRustikTally(room)) });
  }
  return groups;
}

/**
 * "Siparişe dahil değil" kartının satırları (B-h): oda kartındaki satır düzeni,
 * etiket `Oda · etiket`, fiyatıyla; toplamı yok. Hiç yoksa boş dizi (kart çizilmez).
 */
export function orderSummaryNotIncluded(
  order: Pick<Order, 'rooms'>,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[],
  variants: readonly ProductVariant[] = []
): SummaryNotIncludedRow[] {
  return orderSummaryNotIncludedGroups(order, fabrics, pleatTypes, variants).flatMap((group) => [group.base, ...group.addons]);
}

/** Aynı satırlar katman başına gruplu (AO3/17): "Siparişe dahil değil" kartı oda kartıyla aynı gruplamayı kullanır. */
export function orderSummaryNotIncludedGroups(
  order: Pick<Order, 'rooms'>,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[],
  variants: readonly ProductVariant[] = []
): SummaryLayerGroup<SummaryNotIncludedRow>[] {
  const groups: SummaryLayerGroup<SummaryNotIncludedRow>[] = [];
  for (const room of order.rooms) {
    for (const win of room.windows) {
      const labels = productLayerLabels(win.productLayers);
      win.productLayers.forEach((layer, index) => {
        if (isIncluded(layer)) return;
        const group = summaryLayerGroup(layer, `${room.name} · ${labels[index]}${chainSuffix(layer)}`, `${room.name} · ${labels[index]}`, fabrics, pleatTypes, variants);
        const withRoom = (row: SummaryRow): SummaryNotIncludedRow => ({ ...row, roomName: room.name });
        groups.push({ ...group, base: withRoom(group.base), addons: group.addons.map(withRoom) });
      });
    }
  }
  return groups;
}

export interface OrderMoney {
  /** Σ ürün satırı tutarı (yalnız fiyatı tam satırlar). */
  listTotal: number;
  /** Hesapta kullanılan iskonto (TL): yüzde doluysa `listTotal × yüzde / 100` (kuruşa yuvarlı), değilse `order.discount ?? 0`. */
  discount: number;
  /** Liste Toplamı − İskonto (negatif olabilir, engellenmez). */
  agreed: number;
  /** Σ aksesuar kalemi tutarı (iskonto DIŞI). */
  accessories: number;
  /** Anlaşılan Tutar + Aksesuar. */
  grandTotal: number;
  /** Hesapta kullanılan kapora: `order.deposit ?? 0`. */
  deposit: number;
  /** Σ sonraki ödemeler (Teslim Revize AR); ödeme yoksa 0. */
  paymentsTotal: number;
  /** Genel Toplam − Kapora − Σ ödemeler (negatif olabilir). */
  remaining: number;
  /** Fiyatı eksik ÜRÜN satırı sayısı (şerit: "N satırın fiyatı eksik"). */
  missingPriceCount: number;
  /** Fiyatı eksik aksesuar kalemi sayısı; toplama katılmaz. */
  missingItemPriceCount: number;
}

/** Para zinciri (Ö1), tek yerde. */
export function orderMoney(
  order: Pick<Order, 'rooms' | 'discount' | 'discountPercent' | 'discountDivisor' | 'discountIncludesItems' | 'deposit' | 'payments' | 'items'>,
): OrderMoney {
  let listTotal = 0;
  let missingPriceCount = 0;
  for (const room of order.rooms) {
    for (const win of room.windows) {
      for (const layer of win.productLayers) {
        // Siparişe dahil olmayan ürün liste toplamına ve "fiyatı eksik" sayımına girmez (B-g).
        if (!isIncluded(layer)) continue;
        // Katmanın kendi satırı + ek kalemleri (L6); tutarı `null` satır toplama girmez, "fiyatı eksik" sayılır.
        listTotal += layerTotal(layer);
        missingPriceCount += layerMissingPriceCount(layer);
      }
    }
  }

  let accessories = 0;
  let missingItemPriceCount = 0;
  for (const item of order.items) {
    const total = itemTotal(item);
    if (total === null) missingItemPriceCount += 1;
    else accessories += total;
  }

  // Bölen doluysa o kazanır (Teslim Revize AG): iskonto = taban − taban / bölen (35.000 / 1,2 = 29.166,67); sonra yüzde (A-b).
  // Kuruşa yuvarlama para gösterimidir, sektör kuralı değil.
  // Teslim J5: `discountIncludesItems` ise iskonto tabanı liste + aksesuar, Genel Toplam = Anlaşılan.
  // Eski siparişlerde (`false`) taban yalnız liste, aksesuar iskonto dışı eklenir.
  const base = order.discountIncludesItems ? listTotal + accessories : listTotal;
  const discount =
    order.discountDivisor !== null
      ? Math.round((base - base / order.discountDivisor) * 100) / 100
      : order.discountPercent !== null
        ? Math.round(((base * order.discountPercent) / 100) * 100) / 100
        : (order.discount ?? 0);
  const deposit = order.deposit ?? 0;
  const paymentsTotal = order.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const agreed = base - discount;
  // Genel Toplam ve Kalan kuruşa yuvarlı: tam ödenmiş iş kayan nokta artığıyla "alacak" görünmesin.
  const grandTotal = roundMoney(order.discountIncludesItems ? agreed : agreed + accessories);
  return {
    listTotal,
    discount,
    agreed,
    accessories,
    grandTotal,
    deposit,
    paymentsTotal,
    remaining: roundMoney(grandTotal - deposit - paymentsTotal),
    missingPriceCount,
    missingItemPriceCount,
  };
}

/**
 * Tutar özetinin satır etiketleri (Özet ekranının `MoneyCard`ı ve PDF teklifin
 * tutar kutusu AYNI metni kullanır, sıra da bu sıradır).
 */
export const MONEY_LABELS = {
  listTotal: 'Liste Toplamı',
  discount: 'İskonto',
  agreed: 'Anlaşılan Tutar',
  accessories: 'Aksesuar (iskonto dışı)',
  accessoriesIncluded: 'Aksesuar',
  grandTotal: 'Genel Toplam',
  deposit: 'Alınan Kapora',
  payment: 'Ödeme',
  remaining: 'Kalan',
} as const;

/**
 * Aksesuar satırının etiketi, TEK yerde (Teslim Revize Q4): özet tablosu, aksesuar grubu başlığı, tutar kartı,
 * teklif ve föy buradan okur. Eski siparişte (`discountIncludesItems === false`) iskonto yoksa (tutar da yüzde de
 * `null`) "(iskonto dışı)" bilgisi anlamsızdır, etiket "Aksesuar" olur; iskontosu olan eski siparişte etiket aynen kalır.
 */
export function accessoriesLabel(order: Pick<Order, 'discount' | 'discountPercent' | 'discountDivisor' | 'discountIncludesItems'>): string {
  if (order.discountIncludesItems) return MONEY_LABELS.accessoriesIncluded;
  return order.discount === null && order.discountPercent === null && order.discountDivisor === null
    ? MONEY_LABELS.accessoriesIncluded : MONEY_LABELS.accessories;
}

/** Tutar özeti satırının anahtarı (Teslim J5): ekran ve belge sıraya ve etikete bakar, tonu kendi seçer. */
export type MoneyRowKey = 'listTotal' | 'accessories' | 'discount' | 'agreed' | 'grandTotal' | 'deposit' | 'payment' | 'remaining';

/** Satırın matematik işareti (Teslim Revize AO1/5): değerin SOLUNDA ayrı sütunda; değer metninde eksi tekrarlanmaz. */
export type MoneySign = '' | '+' | '−' | '=';

export interface MoneyRow {
  key: MoneyRowKey;
  label: string;
  value: string;
  sign: MoneySign;
  /** Yalnız `payment` satırında: ödemenin kimliği (satır anahtarı ve düzenleme hedefi, Teslim Revize AR). */
  paymentId?: string;
  /** Yalnız `remaining` satırında (BO §3). */
  balance?: BalanceKind;
  note?: string;
}

export type BalanceKind = 'remaining' | 'overpaid' | 'unpriced';

export interface BalanceView {
  kind: BalanceKind;
  /** `unpriced`ta boş: tutar metni kendini anlatır. */
  label: string;
  value: string;
  note: string | null;
}

export const OVERPAID_LABEL = 'Fazla ödeme';
export const UNPRICED_NOTE = 'Fiyat henüz girilmedi';

/**
 * Kalan'ın gösterimi (BO §3), tek yerde: fiyatı hiç girilmemiş işte alınan tutar, fazla ödemede "Fazla ödeme";
 * eksi işaretli Kalan hiçbir yerde yazılmaz. Hesap (`money.remaining`) değişmez.
 */
export function balanceView({ grandTotal, remaining }: Pick<OrderMoney, 'grandTotal' | 'remaining'>): BalanceView {
  const paid = roundMoney(grandTotal - remaining);
  if (grandTotal <= 0 && paid > 0) return { kind: 'unpriced', label: '', value: `${formatMoney(paid)} alındı`, note: UNPRICED_NOTE };
  if (remaining < 0) return { kind: 'overpaid', label: OVERPAID_LABEL, value: formatMoney(-remaining), note: null };
  return { kind: 'remaining', label: MONEY_LABELS.remaining, value: formatMoney(remaining), note: null };
}

/** "Kalan" sütunu olan tablo ve belge hücresi: fazla ödemede etiketiyle, fiyatsız işte "—". */
export function balanceCell(money: Pick<OrderMoney, 'grandTotal' | 'remaining'>): string {
  const view = balanceView(money);
  if (view.kind === 'unpriced') return '—';
  return view.kind === 'overpaid' ? `${view.label} ${view.value}` : view.value;
}

/**
 * Tutar özeti satırları, TEK yerde (Teslim J5). `MoneyCard` ve teklif belgesi bunu okur.
 * - `discountIncludesItems`: Liste Toplamı · Aksesuar · İskonto · Genel Toplam · Alınan Kapora · Kalan
 *   ("Anlaşılan Tutar" satırı yok, Genel Toplam zaten odur).
 * - eski sipariş: Liste Toplamı · İskonto · Anlaşılan Tutar · Aksesuar (iskonto dışı) · Genel Toplam · Alınan Kapora · Kalan.
 * - Teslim Revize AR: Alınan Kapora'dan sonra her ödeme için bir `payment` satırı (`Ödeme · GG.AA.YYYY`), sonra Kalan.
 */
export function orderMoneyRows(
  order: Pick<Order, 'discount' | 'discountPercent' | 'discountDivisor' | 'discountIncludesItems' | 'deposit' | 'depositMethod' | 'depositOn' | 'payments'>,
  money: OrderMoney,
): MoneyRow[] {
  const listTotal: MoneyRow = { key: 'listTotal', label: MONEY_LABELS.listTotal, value: formatMoney(money.listTotal), sign: '' };
  // İşaret ayrı sütunda (AO1/5): iskonto değeri "−" öneksiz.
  const discount: MoneyRow = { key: 'discount', ...discountDisplay(order, money, false), sign: '−' };
  const grandTotal: MoneyRow = { key: 'grandTotal', label: MONEY_LABELS.grandTotal, value: formatMoney(money.grandTotal), sign: '=' };
  const deposit: MoneyRow = {
    key: 'deposit',
    label:
      order.deposit === null
        ? MONEY_LABELS.deposit
        : MONEY_LABELS.deposit +
          (order.depositOn === null ? '' : ` · ${formatDeliveryDate(order.depositOn)}`) +
          (order.depositMethod === null ? '' : ` · ${paymentMethodLabel(order.depositMethod)}`),
    value: order.deposit === null ? '—' : formatMoney(order.deposit),
    sign: '−',
  };
  // Kaporadan sonra her ödeme için bir satır (Teslim Revize AR); ödeme yoksa liste bugünkü gibi.
  const payments: MoneyRow[] = order.payments.map((payment) => ({
    key: 'payment',
    label:
      `${MONEY_LABELS.payment} · ${formatDeliveryDate(payment.paidOn)}` +
      (payment.method === null ? '' : ` · ${paymentMethodLabel(payment.method)}`),
    value: formatMoney(payment.amount),
    sign: '−',
    paymentId: payment.id,
  }));
  const view = balanceView(money);
  const remaining: MoneyRow = {
    key: 'remaining',
    label: view.label,
    value: view.value,
    sign: view.kind === 'remaining' ? '=' : '',
    balance: view.kind,
    ...(view.note === null ? {} : { note: view.note }),
  };
  if (order.discountIncludesItems) {
    const accessories: MoneyRow = {
      key: 'accessories',
      label: accessoriesLabel(order),
      value: formatMoney(money.accessories),
      sign: '+',
    };
    return [listTotal, accessories, discount, grandTotal, deposit, ...payments, remaining];
  }
  const agreed: MoneyRow = { key: 'agreed', label: MONEY_LABELS.agreed, value: formatMoney(money.agreed), sign: '=' };
  const accessories: MoneyRow = { key: 'accessories', label: accessoriesLabel(order), value: formatMoney(money.accessories), sign: '+' };
  return [listTotal, discount, agreed, accessories, grandTotal, deposit, ...payments, remaining];
}

/** İskonto pozitif saklanır, gösterimde "−" ile (Ö1). `null` → "—". */
export function formatDiscount(discount: number | null, withSign = true): string {
  if (discount === null) return '—';
  return discount > 0 && withSign ? `−${formatMoney(discount)}` : formatMoney(discount);
}

/** Yüzdeyi Türkçe yazar: `10` → `10`, `7.5` → `7,5`. */
function formatPercent(percent: number): string {
  return String(percent).replace('.', ',');
}

/**
 * İskonto satırının etiketi ve değeri (A-c) — özet ekranı ve teklif PDF'i aynı
 * yardımcıyı kullanır. Bölenli (AG): `İskonto` / `−5.833,33 ₺` (bölen belgeye yazılmaz). Yüzdeli: `İskonto %10` / `−1.250,00 ₺`; eski tutarlı:
 * `İskonto` / bugünkü gösterim; ikisi de boş: `İskonto` / `—`.
 */
export function discountDisplay(
  order: Pick<Order, 'discount' | 'discountPercent' | 'discountDivisor'>,
  money: Pick<OrderMoney, 'discount'>,
  withSign = true,
): { label: string; value: string } {
  if (order.discountDivisor !== null) return { label: MONEY_LABELS.discount, value: formatDiscount(money.discount, withSign) };
  if (order.discountPercent !== null) {
    return {
      label: `${MONEY_LABELS.discount} %${formatPercent(order.discountPercent)}`,
      value: formatDiscount(money.discount, withSign),
    };
  }
  return { label: MONEY_LABELS.discount, value: formatDiscount(order.discount, withSign) };
}

const STORED_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Teslim tarihinin gösterimi (Ö3): saklanan `YYYY-MM-DD` → `GG.AA.YYYY`.
 * `Date` ayrıştırması YOK (saat dilimi günü kaydırmasın), dizge bölünür.
 * `null` ya da biçimi bozuk değer `—`.
 */
export function formatDeliveryDate(stored: string | null): string {
  if (stored === null) return '—';
  const match = STORED_DATE.exec(stored);
  if (match === null) return '—';
  return `${match[3]}.${match[2]}.${match[1]}`;
}

/**
 * Tarih seçicinin döndürdüğü `Date` → saklanan `YYYY-MM-DD` (Ö3). Seçici yerel
 * saatte gün verir; `toISOString()` UTC'ye çevirip günü kaydırırdı, bu yüzden
 * YEREL yıl/ay/gün okunur.
 */
export function deliveryDateFromPicker(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Seçilen yerel gün (`YYYY-MM-DD`) → saklanan sipariş anı (Teslim J4): o günün
 * YEREL öğlen 12:00'si, ISO. Öğlen seçildi ki saat dilimi farkı günü kaydırmasın
 * (`orderDay` aynı günü geri verir). Biçimi/günü bozuk girdi `null`.
 */
export function orderDateFromDay(day: string): string | null {
  const picked = deliveryDateToPickerValue(day);
  if (picked === null) return null;
  return new Date(picked.getFullYear(), picked.getMonth(), picked.getDate(), 12).toISOString();
}

/**
 * Saklanan `YYYY-MM-DD` → seçicinin başlangıç `Date`i (YEREL gün, Ö3). `null`
 * ya da biçimi/günü bozuk değer (ör. `2026-02-31`) `null`: çağıran bugünü verir.
 */
export function deliveryDateToPickerValue(stored: string | null): Date | null {
  if (stored === null) return null;
  const match = STORED_DATE.exec(stored);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

/**
 * Özet ekranı uyarı şeridinin metni (Ö5 + PM kararı, O1 sonucu): "N ölçü eksik"
 * (bütün odalar, mevcut `roomMissing`) ve "N satırın fiyatı eksik" (ürün
 * satırı + aksesuar kalemi), " · " ile. İkisi de yoksa `null` (şerit yok).
 */
export function orderWarningText(
  order: Pick<Order, 'rooms' | 'discount' | 'discountPercent' | 'discountDivisor' | 'discountIncludesItems' | 'deposit' | 'payments' | 'items'>,
): string | null {
  const measurements = order.rooms.reduce((sum, room) => sum + roomMissing(room).measurements, 0);
  const money = orderMoney(order);
  const missingPrices = money.missingPriceCount + money.missingItemPriceCount;
  const parts: string[] = [];
  const measurementText = missingSummaryText({ measurements });
  if (measurementText !== null) parts.push(measurementText);
  if (missingPrices > 0) parts.push(`${missingPrices} satırın fiyatı eksik`);
  return parts.length === 0 ? null : parts.join(' · ');
}

/** Başlığın alt satırı: "<müşteri> · N oda · N pencere" (Ö7). Müşteri adı yoksa o parça düşer. */
export function summarySubtitle(customerName: string | null, order: Pick<Order, 'rooms'>): string {
  const windowCount = order.rooms.reduce((sum, room) => sum + room.windows.length, 0);
  const parts = [`${order.rooms.length} oda`, `${windowCount} pencere`];
  return customerName === null || customerName === '' ? parts.join(' · ') : [customerName, ...parts].join(' · ');
}

export interface OrderItemFormValues {
  name: string;
  unit: FabricUnit;
  quantityText: string;
  priceText: string;
}

/**
 * Aksesuar formunu kalem girdisine çevirir (Ö2). Ad zorunlu (kırpılmış).
 * Miktar ve birim fiyat boş olabilir (`null`, `0` değil); doluysa `parseNum`dan
 * geçmek zorunda, ayrıştırılamayan metin sessizce `null`a düşmez, form geçersiz
 * sayılır (kumaş formuyla aynı kural).
 */
export function buildOrderItemInput(
  values: OrderItemFormValues
): { ok: true; input: Omit<OrderItem, 'id' | 'supplyStatus' | 'supplyOrderedAt'> } | { ok: false } {
  const name = values.name.trim();
  if (name === '') return { ok: false };
  const quantityBlank = values.quantityText.trim() === '';
  const priceBlank = values.priceText.trim() === '';
  const quantity = quantityBlank ? null : parseNum(values.quantityText);
  const unitPrice = priceBlank ? null : parseMoney(values.priceText);
  if ((!quantityBlank && quantity === null) || (!priceBlank && unitPrice === null)) return { ok: false };
  return { ok: true, input: { name, quantity, unit: values.unit, unitPrice } };
}
