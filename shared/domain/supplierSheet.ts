import { findExistingBrand, brandKey, type Brand } from './brand';
import { shopInitials, type Fabric, type PleatType, type ProductVariant, type ShopSettings } from './catalog';
import { docLine, orderNumberLine } from './document';
import { formatOrderDate, type Order } from './order';
import { summaryLayerGroup } from './orderSummary';
import { isIncluded, productLayerLabels } from './product';
import { optionsSummary } from './productOptions';
import { fileNamePart } from '../lib/fileName';
import { DEFAULT_SUPPLY_STATUS, type SupplyStatus } from './supplyStatus';
import type { ProductLayer, Window } from './types';

/**
 * Sipariş Föyü (Teslim Revize BH): kilitli siparişin, TEK markanın tedarikçisine giden satırları. Saf model.
 *
 * Fiyat ve çizim YOKTUR; modelde alanları da yoktur (tip düzeyinde garanti). Müşteriden YALNIZ ad geçer (Teslim
 * Revize BO, perdeci isteği: gelen malı adla eşleştiriyor); telefon ve adres girmez. Satırın markası, satırın bağlı olduğu katalog kaydının markasıdır: `pricing.fabricId` -> `Fabric.brandId`,
 * o yoksa `Fabric.brand` metni `findExistingBrand` ile marka kaydına eşlenir. Ürünü (katalog kaydı) seçilmemiş satır
 * hiçbir markaya girmez, yalnız sayılır. Ek kalemler (motor, ek parça) ve aksesuarların katalog bağı olmadığından föye girmez.
 */

export interface SupplierSheetRow {
  layerId: string;
  /** "Salon" ya da çok pencereli odada "Salon · Pencere 2". */
  place: string;
  /** Ürün tipi etiketi: "Tül 1", "Sol Fon", "Stor 1 · Cam 2". */
  type: string;
  /** Katalog kaydının modeli. */
  model: string;
  color: string | null;
  /** "180 × 250" ya da "—" (tülde ölçü yoksa); rustikte yalnız uzunluk. */
  size: string;
  /** "9,71 mt". */
  quantity: string;
  pile: string | null;
  /** Seçenek özeti (zincir yönü, motor, kasa rengi ...). Toplama yazılmaz (BO): dikiş bilgisi, imalat föyünde kalır. */
  details: string | null;
  note: string | null;
  status: SupplyStatus;
  /** Yalnız Ürün Takibi'nden çok işli föyde (SG): "İş" sütunu. Özet'teki tek işli föyde yoktur. */
  orderNumber?: number;
  /** Çok işli föyde iş numarasının altındaki müşteri adı. */
  customerName?: string | null;
}

export interface SupplierBrandGroup {
  /** Gruplama anahtarı: marka kaydının id'si, kayıt yoksa `text:<brandKey>`. */
  key: string;
  /** Marka kaydı; eşlenemediyse `null` (yalnız metin adı vardır, tedarikçi bilgisi yok). */
  brand: Brand | null;
  name: string;
  rows: SupplierSheetRow[];
  /** `not_ordered` satır sayısı (seçim penceresinde varsayılan sayı). */
  notOrderedCount: number;
}

export interface SupplierBrandSummary {
  groups: SupplierBrandGroup[];
  /** Ürünü (katalog kaydı) seçilmemiş dahil satır sayısı; föye girmez. */
  noProductCount: number;
}

/** "Salon" ya da çok pencereli odada "Salon · Pencere 2" (föy ve Ürün Takibi). */
export function supplyPlace(roomName: string, win: Window, windowCount: number): string {
  return windowCount > 1 ? `${roomName} · Pencere ${win.sortIndex + 1}` : roomName;
}

export function supplySizeText(line: ReturnType<typeof docLine>): string {
  if (line.type === 'rustik') return line.width.text;
  if (line.width.text === '—' && line.height.text === '—') return '—';
  return `${line.width.text} × ${line.height.text}`;
}

function resolveBrand(fabric: Fabric, brands: readonly Brand[]): Brand | null {
  if (fabric.brandId !== null) {
    const linked = brands.find((brand) => brand.id === fabric.brandId);
    if (linked !== undefined) return linked;
  }
  return findExistingBrand(brands, fabric.brand) ?? null;
}

/** Satırın marka grubu: marka kaydı (bağlı ya da metinden eşlenen), yoksa marka metni. Föy ve Ürün Takibi aynı kuralı kullanır. */
export function fabricBrandGroup(fabric: Fabric, brands: readonly Brand[]): { key: string; brand: Brand | null; name: string } {
  const brand = resolveBrand(fabric, brands);
  return brand !== null
    ? { key: brand.id, brand, name: brand.name }
    : { key: `text:${brandKey(fabric.brand)}`, brand: null, name: fabric.brand };
}

/** Föy satırının içeriği: Özet'teki föy ve Ürün Takibi föyü (SG) aynı fonksiyondan alır. */
export function supplierSheetRow(
  layer: ProductLayer,
  label: string,
  place: string,
  win: Window,
  fabric: Fabric,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[],
  variants: readonly ProductVariant[],
): SupplierSheetRow {
  const summary = summaryLayerGroup(layer, label, label, fabrics, pleatTypes, variants);
  const line = docLine(layer, summary.base, win);
  return {
    layerId: layer.id,
    place,
    type: line.label,
    model: fabric.model,
    color: fabric.color,
    size: supplySizeText(line),
    quantity: line.quantity,
    pile: summary.base.pleatName,
    details: optionsSummary(layer, { gather: false }),
    note: layer.note,
    status: layer.supplyStatus,
  };
}

/** Siparişin dahil katmanlarını markalara böler. Gruplar marka adına göre (Türkçe) sıralanır; satır sırası siparişteki sıradır. */
export function supplierBrandGroups(
  order: Order,
  fabrics: readonly Fabric[],
  brands: readonly Brand[],
  pleatTypes: readonly PleatType[],
  variants: readonly ProductVariant[] = [],
): SupplierBrandSummary {
  const groups = new Map<string, SupplierBrandGroup>();
  let noProductCount = 0;
  for (const room of order.rooms) {
    for (const win of room.windows) {
      const labels = productLayerLabels(win.productLayers);
      const place = supplyPlace(room.name, win, room.windows.length);
      win.productLayers.forEach((layer, index) => {
        if (!isIncluded(layer)) return;
        const fabric = fabrics.find((candidate) => candidate.id === layer.pricing.fabricId);
        if (fabric === undefined) {
          noProductCount += 1;
          return;
        }
        const identity = fabricBrandGroup(fabric, brands);
        const group = groups.get(identity.key) ?? { ...identity, rows: [], notOrderedCount: 0 };
        group.rows.push(supplierSheetRow(layer, labels[index], place, win, fabric, fabrics, pleatTypes, variants));
        if (layer.supplyStatus === DEFAULT_SUPPLY_STATUS) group.notOrderedCount += 1;
        groups.set(identity.key, group);
      });
    }
  }
  return {
    groups: [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    noProductCount,
  };
}

/** Seçim penceresindeki satır metni: "D8 · 3 ürün (2 sipariş edilmedi)". Hepsi gönderilmişse "D8 · 3 ürün". */
export function brandGroupLabel(group: SupplierBrandGroup): string {
  const base = `${group.name} · ${group.rows.length} ürün`;
  return group.notOrderedCount === 0 ? base : `${base} (${group.notOrderedCount} sipariş edilmedi)`;
}

/** Hiçbir satırı `not_ordered` olmayan grup: seçim penceresinde soluk + "Hepsi gönderildi" (yine seçilebilir). */
export function isBrandGroupAllSent(group: SupplierBrandGroup): boolean {
  return group.notOrderedCount === 0;
}

/** Üstteki uyarı: "N satırın ürünü seçilmedi, föye girmez"; yoksa `null`. */
export function noProductWarning(count: number): string | null {
  return count === 0 ? null : `${count} satırın ürünü seçilmedi, föye girmez`;
}

export interface SupplierSheet {
  /** `siparis-foyu-<marka>-<sipariş no>.pdf`. */
  fileName: string;
  /** Sol üst: tedarikçi (marka adı, tedarikçi firma adı, telefon, adres); boş alan `null`. */
  supplier: { brandName: string; supplierName: string | null; phone: string | null; address: string | null };
  /** Sağ üst: kendi firmamız. */
  shop: { initials: string; name: string; address: string | null; phone: string | null };
  title: 'Sipariş Föyü';
  /** "Sipariş #N · Ad Soyad · GG.AA.YYYY"; çok işli föyde "GG.AA.YYYY · 3 iş · 7 ürün". */
  orderLine: string;
  rows: SupplierSheetRow[];
  /** Paylaş açık mı: satır yoksa `false`, ekran "Gönderilecek ürün yok" der. */
  empty: boolean;
  /** Föydeki katmanların id'leri (gönderildi onayında `ordered` olacaklar, `withLayersOrdered` yalnız `not_ordered` olanları ilerletir). */
  layerIds: string[];
}

/** Sağ üstteki firma bloğu (iki föy de aynı). */
export function supplierSheetShop(shop: ShopSettings): SupplierSheet['shop'] {
  return { initials: shopInitials(shop.shopName), name: shop.shopName ?? '', address: shop.shopAddress, phone: shop.shopPhone };
}

/** Sol üstteki tedarikçi bloğu; marka kaydı yoksa yalnız ad. */
export function supplierSheetSupplier(name: string, brand: Brand | null): SupplierSheet['supplier'] {
  return { brandName: name, supplierName: brand?.supplierName ?? null, phone: brand?.phone ?? null, address: brand?.address ?? null };
}

export interface SupplierSheetInput {
  order: Order;
  customerName: string | null;
  group: SupplierBrandGroup;
  shop: ShopSettings;
  /** "Daha önce gönderilenler de olsun": kapalıysa yalnız `not_ordered` satırlar. */
  includeSent: boolean;
  /** Föyün tarihi (ISO); gönderildiği gün. */
  at: string;
}

export function buildSupplierSheet(input: SupplierSheetInput): SupplierSheet {
  const { order, group, shop } = input;
  const rows = input.includeSent ? group.rows : group.rows.filter((row) => row.status === DEFAULT_SUPPLY_STATUS);
  const brandPart = fileNamePart(group.name);
  return {
    fileName: `siparis-foyu${brandPart === '' ? '' : `-${brandPart}`}-${order.number}.pdf`.toLowerCase(),
    supplier: supplierSheetSupplier(group.name, group.brand),
    shop: supplierSheetShop(shop),
    title: 'Sipariş Föyü',
    orderLine: orderNumberLine(order.number, formatOrderDate(input.at), input.customerName),
    rows,
    empty: rows.length === 0,
    layerIds: rows.map((row) => row.layerId),
  };
}
