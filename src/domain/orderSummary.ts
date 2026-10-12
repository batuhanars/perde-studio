import type { Fabric, PleatType } from './catalog';
import { fabricLabel } from './catalog';
import type { Order, OrderItem } from './order';
import { lineTotal, quantityUnit } from './pricing';
import { productLayerLabels } from './product';
import type { ProductType, QuantityUnit } from './types';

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

/** Özet ekranındaki bir ürün satırı (Ö4). Kumaş seçilmemişse `fabricName` `null`. */
export interface SummaryRow {
  layerId: string;
  layerType: ProductType;
  /** `productLayerLabels` çıktısı: "Tül", "Sol Fon", "Güneşlik 2", "Stor 1" ... */
  label: string;
  fabricName: string | null;
  pleatName: string | null;
  quantity: number | null;
  unit: QuantityUnit;
  unitPrice: number | null;
  /** Miktar ya da birim fiyat `null` ise `null`. */
  total: number | null;
}

export interface SummaryRoomGroup {
  roomId: string;
  roomName: string;
  /** Yalnız fiyatı tam satırların toplamı. */
  subtotal: number;
  rows: SummaryRow[];
}

/**
 * Oda grupları + ürün satırları, ölçü ekranındaki sırayla (odalar → pencereler
 * → katmanlar). Ürünü olmayan oda listelenmez. Kumaş ve pile türü arşivli olsa
 * da bulunur (arşiv kullanan satırı bozmaz).
 */
export function orderSummaryRows(
  order: Pick<Order, 'rooms'>,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[]
): SummaryRoomGroup[] {
  const groups: SummaryRoomGroup[] = [];
  for (const room of order.rooms) {
    const rows: SummaryRow[] = [];
    for (const win of room.windows) {
      const labels = productLayerLabels(win.productLayers);
      win.productLayers.forEach((layer, index) => {
        const fabric = fabrics.find((candidate) => candidate.id === layer.pricing.fabricId);
        const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
        rows.push({
          layerId: layer.id,
          layerType: layer.type,
          label: labels[index],
          fabricName: fabric === undefined ? null : fabricLabel(fabric),
          pleatName: pleat === undefined ? null : pleat.name,
          quantity: layer.pricing.quantity,
          unit: quantityUnit(layer.type),
          unitPrice: layer.pricing.unitPrice,
          total: lineTotal(layer.pricing),
        });
      });
    }
    if (rows.length === 0) continue;
    const subtotal = rows.reduce((sum, row) => sum + (row.total ?? 0), 0);
    groups.push({ roomId: room.id, roomName: room.name, subtotal, rows });
  }
  return groups;
}

export interface OrderMoney {
  /** Σ ürün satırı tutarı (yalnız fiyatı tam satırlar). */
  listTotal: number;
  /** Hesapta kullanılan iskonto: `order.discount ?? 0`. Siparişteki `null` korunur. */
  discount: number;
  /** Liste Toplamı − İskonto (negatif olabilir, engellenmez). */
  agreed: number;
  /** Σ aksesuar kalemi tutarı (iskonto DIŞI). */
  accessories: number;
  /** Anlaşılan Tutar + Aksesuar. */
  grandTotal: number;
  /** Hesapta kullanılan kapora: `order.deposit ?? 0`. */
  deposit: number;
  /** Genel Toplam − Kapora (negatif olabilir). */
  remaining: number;
  /** Fiyatı eksik ÜRÜN satırı sayısı (şerit: "N satırın fiyatı eksik"). */
  missingPriceCount: number;
  /** Fiyatı eksik aksesuar kalemi sayısı; toplama katılmaz. */
  missingItemPriceCount: number;
}

/** Para zinciri (Ö1), tek yerde. */
export function orderMoney(order: Pick<Order, 'rooms' | 'discount' | 'deposit' | 'items'>): OrderMoney {
  let listTotal = 0;
  let missingPriceCount = 0;
  for (const room of order.rooms) {
    for (const win of room.windows) {
      for (const layer of win.productLayers) {
        const total = lineTotal(layer.pricing);
        if (total === null) missingPriceCount += 1;
        else listTotal += total;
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

  const discount = order.discount ?? 0;
  const deposit = order.deposit ?? 0;
  const agreed = listTotal - discount;
  const grandTotal = agreed + accessories;
  return {
    listTotal,
    discount,
    agreed,
    accessories,
    grandTotal,
    deposit,
    remaining: grandTotal - deposit,
    missingPriceCount,
    missingItemPriceCount,
  };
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
