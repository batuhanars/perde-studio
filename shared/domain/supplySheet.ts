import { fileNamePart } from '../lib/fileName';
import type { Brand } from './brand';
import type { Fabric, PleatType, ProductVariant, ShopSettings } from './catalog';
import { formatOrderDate, isOrderCancelled, isOrderLocked, type Order } from './order';
import { productLayerLabels } from './product';
import { supplierSheetRow, supplierSheetShop, supplierSheetSupplier, supplyPlace, type SupplierSheet, type SupplierSheetRow } from './supplierSheet';
import { planSupplyMarks, type SupplyMark, type SupplyMarkTarget } from './supplyMarking';
import { DEFAULT_SUPPLY_STATUS } from './supplyStatus';
import type { SupplyTrackingGroup } from './supplyTracking';

/**
 * Ürün Takibi'nden Sipariş Geç (URUN_TAKIBI_SIPARIS_GEC_CONTRACT §1): tek markanın birden çok işteki ürünleri tek
 * föyde. Saf; panel ve tablet aynı kuralı kullanır. Fiyat modelde yoktur; müşteriden yalnız ad geçer (Teslim Revize BO).
 */

export interface SupplySheetSelection {
  /** Föye girecek katmanlar. */
  layers: { orderId: string; layerId: string }[];
  /** Seçildiği halde siparişi onaylanmadığı için dışarıda kalan satır sayısı. */
  excludedOpen: number;
}

/**
 * Marka kartından föye girecekler. `group`: kartın GÖRÜNEN (süzgeçten geçen) hâli. Seçili satır varsa onlar, yoksa
 * görünen `not_ordered` satırlar; her durumda yalnız onaylanmış işlerin satırları. Ürünsüz ve ek parça gruplarında
 * föy yoktur.
 */
export function supplySheetSelection(group: SupplyTrackingGroup, selected: ReadonlySet<string>, orders: readonly Order[]): SupplySheetSelection {
  if (group.kind !== 'brand') return { layers: [], excludedOpen: 0 };
  const approved = new Set(orders.filter((order) => isOrderLocked(order) && !isOrderCancelled(order)).map((order) => order.id));
  const chosen = group.rows.filter((row) => selected.has(row.key));
  const wanted = chosen.length > 0 ? chosen : group.rows.filter((row) => row.status === DEFAULT_SUPPLY_STATUS);
  const layers: SupplySheetSelection['layers'] = [];
  let excludedOpen = 0;
  for (const row of wanted) {
    if (row.target.kind !== 'layer') continue;
    if (approved.has(row.orderId)) layers.push({ orderId: row.orderId, layerId: row.target.layerId });
    else if (chosen.length > 0) excludedOpen += 1;
  }
  return { layers, excludedOpen };
}

/** "Sipariş Geç" pasifken nedeni (contract §1, iki uygulamada aynı metin). Düğme açıksa `null`. */
export function supplySheetBlockedReason(group: SupplyTrackingGroup, selected: ReadonlySet<string>, orders: readonly Order[]): string | null {
  if (group.kind !== 'brand') return null;
  const { layers, excludedOpen } = supplySheetSelection(group, selected, orders);
  if (layers.length > 0) return null;
  if (excludedOpen > 0) return 'Seçilen ürünlerin siparişi onaylanmamış';
  if (group.rows.some((row) => row.status === DEFAULT_SUPPLY_STATUS)) return 'Bekleyen ürünlerin siparişi onaylanmamış';
  return 'Hepsinin siparişi verilmiş. Yeniden göndermek için ürün seçin.';
}

/** "2 ürün föye girmedi: siparişi onaylanmamış"; yoksa `null`. */
export function supplySheetExcludedMessage(count: number): string | null {
  return count === 0 ? null : `${count} ürün föye girmedi: siparişi onaylanmamış`;
}

export interface SupplySheetInput {
  orders: readonly Order[];
  customers: readonly { id: string; name: string }[];
  /** Kartın marka adı ve kaydı (kayıt yoksa `brand: null`). */
  group: { name: string; brand: Brand | null };
  layers: SupplySheetSelection['layers'];
  fabrics: readonly Fabric[];
  pleatTypes: readonly PleatType[];
  variants: readonly ProductVariant[];
  shop: ShopSettings;
  /** Föyün tarihi (ISO). */
  at: string;
}

/** Satırlar iş numarasına, iş içinde siparişteki sıraya göre. `layerIds` föydeki katmanlardır. */
export function buildSupplySheet(input: SupplySheetInput): SupplierSheet {
  const { fabrics, pleatTypes, variants } = input;
  const wanted = new Set(input.layers.map((layer) => layer.layerId));
  const rows: SupplierSheetRow[] = [];
  const jobs = new Set<string>();
  const customerNames = new Map(input.customers.map((customer) => [customer.id, customer.name]));
  for (const order of [...input.orders].sort((a, b) => a.number - b.number)) {
    for (const room of order.rooms) {
      for (const win of room.windows) {
        const labels = productLayerLabels(win.productLayers);
        const place = supplyPlace(room.name, win, room.windows.length);
        win.productLayers.forEach((layer, index) => {
          if (!wanted.has(layer.id)) return;
          const fabric = fabrics.find((candidate) => candidate.id === layer.pricing.fabricId);
          if (fabric === undefined) return;
          rows.push({
            ...supplierSheetRow(layer, labels[index], place, win, fabric, fabrics, pleatTypes, variants),
            orderNumber: order.number,
            customerName: customerNames.get(order.customerId) ?? null,
          });
          jobs.add(order.id);
        });
      }
    }
  }
  const date = formatOrderDate(input.at);
  const brandPart = fileNamePart(input.group.name);
  return {
    fileName: `siparis-foyu${brandPart === '' ? '' : `-${brandPart}`}-${date.replace(/\./g, '-')}.pdf`.toLowerCase(),
    supplier: supplierSheetSupplier(input.group.name, input.group.brand),
    shop: supplierSheetShop(input.shop),
    title: 'Sipariş Föyü',
    orderLine: `${date} · ${jobs.size} iş · ${rows.length} ürün`,
    rows,
    empty: rows.length === 0,
    layerIds: rows.map((row) => row.layerId),
  };
}

/**
 * "Evet, sipariş verildi": föydeki katmanlardan GÜNCEL kayıtta hâlâ `not_ordered` olanlar `ordered` olur; tür farkı
 * kalemi katmanıyla gider. İleri durumdaki satıra (yeniden gönderme, arada değişen) dokunulmaz.
 */
export function planSupplySheetMarks(orders: readonly Order[], layers: SupplySheetSelection['layers']): SupplyMark[] {
  const waiting = new Set<string>();
  for (const order of orders) {
    for (const room of order.rooms) {
      for (const win of room.windows) {
        for (const layer of win.productLayers) {
          if (layer.supplyStatus === DEFAULT_SUPPLY_STATUS) waiting.add(layer.id);
        }
      }
    }
  }
  const targets: SupplyMarkTarget[] = layers
    .filter((layer) => waiting.has(layer.layerId))
    .map((layer) => ({ orderId: layer.orderId, target: { kind: 'layer', layerId: layer.layerId } }));
  return planSupplyMarks(orders, targets, 'ordered').filter((mark) => mark.from === DEFAULT_SUPPLY_STATUS);
}
