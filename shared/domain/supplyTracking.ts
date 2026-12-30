/**
 * Ürün Takibi (URUN_TAKIBI_CONTRACT §2): bütün işlerin mağazaya gelmemiş ürünleri, markaya göre. Saf; panel ve tablet
 * aynı fonksiyonu kullanır. Stok takibi değildir, fiyat alanı yoktur. Metinler Türkçe, görüntü biçimi (tarih) ekranın işi.
 */
import { istanbulDayKey } from './accountAccess';
import { daysBetween } from './accounting';
import type { Brand } from './brand';
import type { Fabric, PleatType, ProductVariant } from './catalog';
import { isArchived, type Customer } from './customer';
import { docLine } from './document';
import { isOrderCancelled, isOrderLocked, isOrderOnHold, type Order } from './order';
import type { SupplyTarget } from './orderMoney';
import { summaryLayerGroup } from './orderSummary';
import { formatQuantity } from './pricing';
import { isIncluded, productLayerLabels } from './product';
import { fabricBrandGroup, supplyPlace, supplySizeText } from './supplierSheet';
import type { SupplyStatus } from './supplyStatus';

/** Takipteki durumlar: `in_shop` listeye girmez. */
export type PendingSupplyStatus = Exclude<SupplyStatus, 'in_shop'>;

export type SupplyGroupKind = 'brand' | 'no_product' | 'extra';

export const NO_PRODUCT_GROUP_NAME = 'Ürünü seçilmemiş';
export const EXTRA_GROUP_NAME = 'Ek parça ve aksesuar';
const ACCESSORY_TYPE = 'Aksesuar';
const NONE = '—';

export interface SupplyDeliveryWarning {
  kind: 'overdue' | 'soon';
  label: string;
}

export interface SupplyTrackingRow {
  /** Satır kimliği: katman, ek kalem ya da aksesuar id'si. */
  key: string;
  /** `withSupplyStatus` hedefi. */
  target: SupplyTarget;
  orderId: string;
  orderNumber: number;
  customerId: string;
  customerName: string;
  /** "Salon" / "Salon · Pencere 2"; aksesuarda `null`. */
  place: string | null;
  type: string;
  model: string | null;
  color: string | null;
  size: string;
  quantity: string;
  status: PendingSupplyStatus;
  /** `YYYY-MM-DD` ya da `null`. */
  deliveryDate: string | null;
  /** Siparişten beri gün; `not_ordered`da ya da tarih yoksa `null`. */
  waitingDays: number | null;
  /** "bugün" / "3 gündür"; `waitingDays` yoksa `null`. */
  waitingLabel: string | null;
  delivery: SupplyDeliveryWarning | null;
}

export interface SupplyTrackingGroup {
  key: string;
  kind: SupplyGroupKind;
  /** Marka kaydı (tedarikçi telefonu); kayıt yoksa ve sabit gruplarda `null`. */
  brand: Brand | null;
  name: string;
  rows: SupplyTrackingRow[];
}

export interface SupplyTracking {
  groups: SupplyTrackingGroup[];
  /** Listedeki satır sayısı (durum çipleri). */
  total: number;
  counts: Record<PendingSupplyStatus, number>;
  /** Açık işlerde henüz sipariş edilmemiş satır sayısı; `includeOpenUnordered` açık olsa da aynı sayı. */
  openUnorderedCount: number;
}

export interface SupplyTrackingInput {
  orders: readonly Order[];
  customers: readonly Pick<Customer, 'id' | 'name' | 'archivedAt'>[];
  fabrics: readonly Fabric[];
  pleatTypes: readonly PleatType[];
  variants: readonly ProductVariant[];
  brands: readonly Brand[];
  /** Firmanın teslim hatırlatma günü (ayar); `null` = ayar yok, yaklaşan uyarısı çıkmaz. */
  reminderDays: number | null;
  /** İstanbul takvim günü `YYYY-MM-DD` (`istanbulDayKey`). */
  today: string;
  /** "Açık işleri de göster": açık işlerin `not_ordered` satırları da listeye girer. */
  includeOpenUnordered?: boolean;
}

export function supplyWaitingLabel(days: number): string {
  return days === 0 ? 'bugün' : `${days} gündür`;
}

function deliveryWarning(deliveryDate: string | null, today: string, reminderDays: number | null): SupplyDeliveryWarning | null {
  if (deliveryDate === null) return null;
  const left = daysBetween(today, deliveryDate);
  if (Number.isNaN(left)) return null;
  if (left < 0) return { kind: 'overdue', label: 'Teslim günü geçti' };
  if (reminderDays === null || left > reminderDays) return null;
  if (left === 0) return { kind: 'soon', label: 'Teslim bugün' };
  return { kind: 'soon', label: left === 1 ? 'Teslim yarın' : `Teslime ${left} gün` };
}

/** Sipariş gününden bugüne (İstanbul takvimi); saat farkından doğan negatif değer 0 sayılır. */
function waitingDaysOf(status: PendingSupplyStatus, orderedAt: string | null, today: string): number | null {
  if (status === 'not_ordered' || orderedAt === null) return null;
  const at = Date.parse(orderedAt);
  return Number.isNaN(at) ? null : Math.max(0, daysBetween(istanbulDayKey(at), today));
}

type RowContent = Pick<SupplyTrackingRow, 'key' | 'target' | 'place' | 'type' | 'model' | 'color' | 'size' | 'quantity'>;

interface Candidate extends RowContent {
  group: Omit<SupplyTrackingGroup, 'rows'>;
  status: SupplyStatus;
  orderedAt: string | null;
}

const NO_PRODUCT_GROUP = { key: 'no_product', kind: 'no_product' as const, brand: null, name: NO_PRODUCT_GROUP_NAME };
const EXTRA_GROUP = { key: 'extra', kind: 'extra' as const, brand: null, name: EXTRA_GROUP_NAME };

/** Siparişin bütün satırları, işteki sırayla: dahil katman, ek kalemleri; en sonda aksesuarlar. */
function orderCandidates(order: Order, catalog: SupplyTrackingInput): Candidate[] {
  const out: Candidate[] = [];
  for (const room of order.rooms) {
    for (const win of room.windows) {
      const labels = productLayerLabels(win.productLayers);
      const place = supplyPlace(room.name, win, room.windows.length);
      win.productLayers.forEach((layer, index) => {
        if (!isIncluded(layer)) return;
        const summary = summaryLayerGroup(layer, labels[index], labels[index], catalog.fabrics, catalog.pleatTypes, catalog.variants);
        const line = docLine(layer, summary.base, win);
        const fabric = catalog.fabrics.find((candidate) => candidate.id === layer.pricing.fabricId);
        out.push({
          group: fabric === undefined ? NO_PRODUCT_GROUP : { ...fabricBrandGroup(fabric, catalog.brands), kind: 'brand' },
          key: layer.id,
          target: { kind: 'layer', layerId: layer.id },
          place,
          type: line.label,
          model: fabric === undefined ? summary.base.fabricName : fabric.model,
          color: fabric === undefined ? null : fabric.color,
          size: supplySizeText(line),
          quantity: line.quantity,
          status: layer.supplyStatus,
          orderedAt: layer.supplyOrderedAt,
        });
        for (const addon of layer.addons) {
          // Tür farkı kalemi ürün değil fiyat farkıdır: ana katmanı takipteyken (ya da açık işte gizliyken) satır olmaz,
          // sayılmaz; işaretlemede katmanla birlikte hareket eder (`supplyMarking.ts`).
          if (addon.source === 'variant' && layer.supplyStatus !== 'in_shop') continue;
          out.push({
            group: EXTRA_GROUP,
            key: addon.id,
            target: { kind: 'addon', layerId: layer.id, addonId: addon.id },
            place,
            type: line.label,
            model: addon.name,
            color: null,
            size: NONE,
            quantity: formatQuantity(addon.quantity, addon.unit),
            status: addon.supplyStatus,
            orderedAt: addon.supplyOrderedAt,
          });
        }
      });
    }
  }
  for (const item of order.items) {
    out.push({
      group: EXTRA_GROUP,
      key: item.id,
      target: { kind: 'item', itemId: item.id },
      place: null,
      type: ACCESSORY_TYPE,
      model: item.name,
      color: null,
      size: NONE,
      quantity: formatQuantity(item.quantity, item.unit),
      status: item.supplyStatus,
      orderedAt: item.supplyOrderedAt,
    });
  }
  return out;
}

/** Ölçü ve miktar tek metinde, boş parça ("—") yazılmadan; ikisi de boşsa `null` (panel, yazdırma ve tablet). */
export function supplyDetailText(size: string, quantity: string): string | null {
  return [size, quantity].filter((part) => part !== NONE).join(' · ') || null;
}

/** Teslim tarihi yakından uzağa (boşlar sonda), sonra iş numarası; işteki sıra kararlı sıralamayla korunur. */
function compareRows(a: SupplyTrackingRow, b: SupplyTrackingRow): number {
  if (a.deliveryDate !== b.deliveryDate) {
    if (a.deliveryDate === null) return 1;
    if (b.deliveryDate === null) return -1;
    return a.deliveryDate < b.deliveryDate ? -1 : 1;
  }
  return a.orderNumber - b.orderNumber;
}

const KIND_ORDER: Record<SupplyGroupKind, number> = { brand: 0, no_product: 1, extra: 2 };

/**
 * Giren işler: arşivlenmemiş, iptal olmayan, müşterisi arşivde olmayan (silinmiş kayıtlar girdide yoktur).
 * Tamamlanan işte mağazada olmayan her satır; açık işte yalnız siparişi verilmiş olanlar, `includeOpenUnordered`
 * ile edilmemişler de.
 */
export function supplyTracking(input: SupplyTrackingInput): SupplyTracking {
  const customers = new Map(input.customers.filter((customer) => !isArchived(customer)).map((customer) => [customer.id, customer.name]));
  const groups = new Map<string, SupplyTrackingGroup>();
  const counts: Record<PendingSupplyStatus, number> = { not_ordered: 0, ordered: 0, in_production: 0 };
  let openUnorderedCount = 0;
  let total = 0;

  for (const order of input.orders) {
    const customerName = customers.get(order.customerId);
    if (customerName === undefined || isArchived(order) || isOrderCancelled(order)) continue;
    const open = !isOrderLocked(order);
    // Bekleyen iş (BO §1): sipariş edilmemiş ürünü sayılmaz, teslim uyarısı çıkmaz; verilmiş siparişi izlenir.
    const onHold = isOrderOnHold(order);
    for (const { group, status, orderedAt, ...content } of orderCandidates(order, input)) {
      if (status === 'in_shop') continue;
      if (onHold && status === 'not_ordered') continue;
      if (open && status === 'not_ordered') {
        openUnorderedCount += 1;
        if (input.includeOpenUnordered !== true) continue;
      }
      const waitingDays = waitingDaysOf(status, orderedAt, input.today);
      const entry = groups.get(group.key) ?? { ...group, rows: [] };
      entry.rows.push({
        ...content,
        orderId: order.id,
        orderNumber: order.number,
        customerId: order.customerId,
        customerName,
        status,
        deliveryDate: order.deliveryDate,
        waitingDays,
        waitingLabel: waitingDays === null ? null : supplyWaitingLabel(waitingDays),
        delivery: onHold ? null : deliveryWarning(order.deliveryDate, input.today, input.reminderDays),
      });
      groups.set(group.key, entry);
      counts[status] += 1;
      total += 1;
    }
  }

  return {
    groups: [...groups.values()]
      .map((group) => ({ ...group, rows: [...group.rows].sort(compareRows) }))
      .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.name.localeCompare(b.name, 'tr')),
    total,
    counts,
    openUnorderedCount,
  };
}

export interface SupplyOrderDay {
  /** Grup anahtarı (`SupplyTrackingGroup.key`). */
  key: string;
  name: string;
  /** O gün siparişi verilen ürün sayısı; sonradan mağazaya gelenler de sayılır. */
  count: number;
}

/** Takvim: İstanbul günü → o gün sipariş edilen ürünler, marka başına tek satır. Giren işler `supplyTracking` ile aynı. */
export function supplyOrdersByDay(input: SupplyTrackingInput): Record<string, SupplyOrderDay[]> {
  const customers = new Set(input.customers.filter((customer) => !isArchived(customer)).map((customer) => customer.id));
  const days = new Map<string, Map<string, SupplyOrderDay>>();
  for (const order of input.orders) {
    if (!customers.has(order.customerId) || isArchived(order) || isOrderCancelled(order)) continue;
    for (const { group, status, orderedAt } of orderCandidates(order, input)) {
      const at = status === 'not_ordered' || orderedAt === null ? Number.NaN : Date.parse(orderedAt);
      if (Number.isNaN(at)) continue;
      const day = istanbulDayKey(at);
      const groups = days.get(day) ?? new Map<string, SupplyOrderDay>();
      groups.set(group.key, { key: group.key, name: group.name, count: (groups.get(group.key)?.count ?? 0) + 1 });
      days.set(day, groups);
    }
  }
  return Object.fromEntries(
    [...days].map(([day, groups]) => [day, [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr'))])
  );
}
