/**
 * Ürün Takibi'nden işaretleme (URUN_TAKIBI_CONTRACT §2): seçilen satırlardan yazılacak durum değişikliklerini
 * hesaplar (panel ve tablet). Tür farkı kalemi (`source: 'variant'`) ana katmanıyla birlikte aynı duruma geçer.
 * Saf: tutuş, yazım ve mesaj penceresi ekranın işi. Özet'teki tek satır işaretlemesi bu dosyadan geçmez.
 */
import { isOrderCancelled, type Order } from './order';
import { withSupplyStatus, type SupplyTarget } from './orderMoney';
import type { SupplyStatus } from './supplyStatus';
import type { ProductLayer } from './types';

export interface SupplyMarkTarget {
  orderId: string;
  target: SupplyTarget;
}

export interface SupplyMark extends SupplyMarkTarget {
  /** Değişikliği doğuran seçili satırın kimliği (`SupplyTrackingRow.key`): tür farkı kalemi ana katmanınkini taşır. */
  row: string;
  from: SupplyStatus;
  to: SupplyStatus;
}

const targetId = (target: SupplyTarget): string =>
  target.kind === 'item' ? target.itemId : target.kind === 'layer' ? target.layerId : target.addonId;

/** Satır kimliği (seçim kümesi ve tekilleştirme). */
export function supplyMarkKey(mark: SupplyMarkTarget): string {
  return `${mark.orderId}:${targetId(mark.target)}`;
}

function layerOf(order: Order, layerId: string): ProductLayer | undefined {
  for (const room of order.rooms) {
    for (const win of room.windows) {
      const layer = win.productLayers.find((candidate) => candidate.id === layerId);
      if (layer !== undefined) return layer;
    }
  }
  return undefined;
}

function statusOf(order: Order, target: SupplyTarget): SupplyStatus | undefined {
  if (target.kind === 'item') return order.items.find((item) => item.id === target.itemId)?.supplyStatus;
  const layer = layerOf(order, target.layerId);
  if (target.kind === 'layer') return layer?.supplyStatus;
  return layer?.addons.find((addon) => addon.id === target.addonId)?.supplyStatus;
}

/** Katmanın tür farkı kalemlerinin hedefleri. */
function variantTargets(order: Order, layerId: string): SupplyTarget[] {
  return (layerOf(order, layerId)?.addons ?? [])
    .filter((addon) => addon.source === 'variant')
    .map((addon) => ({ kind: 'addon', layerId, addonId: addon.id }));
}

const writableOrders = (orders: readonly Order[]): Map<string, Order> =>
  new Map(orders.filter((order) => !isOrderCancelled(order)).map((order) => [order.id, order]));

/**
 * Seçimi `status`e götüren değişiklikler. Zaten o durumdaki, bulunamayan ve iptal işteki satır listeye girmez.
 * Katman seçildiyse tür farkı kalemi de eklenir (katmanın durumu zaten aynı olsa bile).
 */
export function planSupplyMarks(orders: readonly Order[], selection: readonly SupplyMarkTarget[], status: SupplyStatus): SupplyMark[] {
  const byId = writableOrders(orders);
  const marks = new Map<string, SupplyMark>();
  for (const { orderId, target } of selection) {
    const order = byId.get(orderId);
    if (order === undefined || statusOf(order, target) === undefined) continue;
    const targets = target.kind === 'layer' ? [target, ...variantTargets(order, target.layerId)] : [target];
    for (const next of targets) {
      const from = statusOf(order, next) as SupplyStatus;
      if (from !== status) marks.set(supplyMarkKey({ orderId, target: next }), { orderId, row: targetId(target), target: next, from, to: status });
    }
  }
  return [...marks.values()];
}

/**
 * Geri Al: yazılmış değişiklikleri güncel kayıtlara göre tersine çevirir. Arada başkasının değiştirdiği satıra
 * dokunulmaz. Geri dönen katmanın tür farkı kalemi katmanla aynı eski duruma döner; katman değiştirilmişse kalemi de kalır.
 */
export function planSupplyUndo(orders: readonly Order[], written: readonly SupplyMark[]): SupplyMark[] {
  const byId = writableOrders(orders);
  const marks = new Map<string, SupplyMark>();
  /** Bu işlemde katmanı da yazılmış tür farkı kalemleri: kaderleri katmana bağlıdır. */
  const tied = new Set<string>();
  const untouched = (mark: SupplyMarkTarget, expected: SupplyStatus): Order | undefined => {
    const order = byId.get(mark.orderId);
    return order !== undefined && statusOf(order, mark.target) === expected ? order : undefined;
  };

  for (const mark of written) {
    if (mark.target.kind !== 'layer') continue;
    const order = byId.get(mark.orderId);
    if (order === undefined) continue;
    const variants = variantTargets(order, mark.target.layerId);
    for (const target of variants) tied.add(supplyMarkKey({ orderId: mark.orderId, target }));
    if (untouched(mark, mark.to) === undefined) continue;
    marks.set(supplyMarkKey(mark), { orderId: mark.orderId, row: mark.row, target: mark.target, from: mark.to, to: mark.from });
    for (const target of variants) {
      const next = { orderId: mark.orderId, target };
      if (untouched(next, mark.to) !== undefined) marks.set(supplyMarkKey(next), { ...next, row: mark.row, from: mark.to, to: mark.from });
    }
  }
  for (const mark of written) {
    const key = supplyMarkKey(mark);
    if (mark.target.kind === 'layer' || tied.has(key) || untouched(mark, mark.to) === undefined) continue;
    marks.set(key, { orderId: mark.orderId, row: mark.row, target: mark.target, from: mark.to, to: mark.from });
  }
  return [...marks.values()];
}

/** Siparişe kendi değişikliklerini uygular; başka siparişin satırları yok sayılır. */
export function applySupplyMarks(order: Order, marks: readonly SupplyMark[]): Order {
  return marks.reduce((next, mark) => (mark.orderId === order.id ? withSupplyStatus(next, mark.target, mark.to) : next), order);
}
