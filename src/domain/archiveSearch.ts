/**
 * Arşiv arama: saf eşleşme, bölüm, tarih aralığı, eşleşme metni ve sıralama
 * kuralları (Arşiv Arama contract A-a … A-d, A-g). Ekran (A2) bu dosyanın
 * `searchArchive`ini `useMemo` içinde bir kez çağırır; kural ekranda yazılmaz.
 */

import type { Fabric } from './catalog';
import { fabricLabel } from './catalog';
import type { Customer, CustomerFilter } from './customer';
import { foldTurkish, isArchived, isCreatedThisMonth, matchesCustomerSearch } from './customer';
import type { Order } from './order';
import { orderSummary } from './order';
import { deliveryDateFromPicker } from './orderSummary';
import { PRODUCT_TYPES, productTypeLabel } from './product';
import type { Room } from './types';

/** Görünüm: bugünkü iki çip + "Arşivdekiler" (tek seçimli grup, A-e). */
export type ArchiveView = CustomerFilter | 'archived';

/** Tarih aralığı: iki ucu dahil, yerel gün `YYYY-MM-DD` (A-d). */
export interface DateRange {
  from: string;
  to: string;
}

/** Kumaş id → etiket haritası (A-g): arşivli kumaş dahil, bir kez kurulur. */
export type FabricLabelMap = ReadonlyMap<string, string>;

export function buildFabricLabelMap(fabrics: readonly Pick<Fabric, 'id' | 'brand' | 'model' | 'color'>[]): FabricLabelMap {
  return new Map(fabrics.map((fabric) => [fabric.id, fabricLabel(fabric)]));
}

/**
 * İki günü (sırası fark etmez) aralığa çevirir; bitiş başlangıçtan önceyse
 * yer değiştirir (A-d). `YYYY-MM-DD` dizgesi sözlük sırasıyla karşılaştırılır.
 */
export function normalizeDateRange(a: string, b: string): DateRange {
  return a <= b ? { from: a, to: b } : { from: b, to: a };
}

/** Siparişin YEREL günü (`YYYY-MM-DD`): `orderDate` ISO an, seçici ise yerel gün verir (A-d). */
export function orderDay(orderDate: string): string {
  return deliveryDateFromPicker(new Date(orderDate));
}

/** Sipariş tarihi aralıkta mı: gün karşılaştırması, iki uç dahil. */
export function isOrderInRange(orderDate: string, range: DateRange): boolean {
  const day = orderDay(orderDate);
  return day >= range.from && day <= range.to;
}

/** Sıra: sipariş günü yeniden eskiye, aynı günde numara büyükten küçüğe (A-b). */
export function compareOrdersNewestFirst(a: Pick<Order, 'orderDate' | 'number'>, b: Pick<Order, 'orderDate' | 'number'>): number {
  const dayA = orderDay(a.orderDate);
  const dayB = orderDay(b.orderDate);
  if (dayA !== dayB) return dayA < dayB ? 1 : -1;
  return b.number - a.number;
}

/** Sipariş numarası sorgusu: `142` ya da `#142` (yalnız rakam); aksi halde `null`. */
function orderNumberQuery(query: string): number | null {
  const match = /^#?(\d+)$/.exec(query);
  return match === null ? null : Number(match[1]);
}

/** Odadaki ürün tiplerinin tekil listesi, `PRODUCT_TYPES` sırasıyla. */
function roomTypeLabels(room: Room): string[] {
  const present = new Set(room.windows.flatMap((win) => win.productLayers.map((layer) => layer.type)));
  return PRODUCT_TYPES.filter((definition) => present.has(definition.type)).map((definition) => definition.label);
}

/** Oda metinle eşleşiyor mu: oda adı, ürün tipi etiketi ya da kumaş etiketi (A-a). `needle` katlanmış. */
function roomMatches(room: Room, needle: string, fabricLabels: FabricLabelMap): boolean {
  if (foldTurkish(room.name).includes(needle)) return true;
  return room.windows.some((win) =>
    win.productLayers.some((layer) => {
      if (foldTurkish(productTypeLabel(layer.type)).includes(needle)) return true;
      const fabricId = layer.pricing.fabricId;
      if (fabricId === null) return false;
      const label = fabricLabels.get(fabricId);
      return label !== undefined && foldTurkish(label).includes(needle);
    })
  );
}

/**
 * Sipariş DÜZEYİNDE eşleşme (A-a): sipariş no (tam), oda adı, ürün tipi,
 * kumaş. Müşteri adı/telefonu burada yok. Boş sorgu eşleşmez. Notlar aranmaz.
 * `rooms`: eşleşen odalar (eşleşme metni için); no eşleşmesi oda getirmez.
 */
export function matchOrderLevel(
  order: Pick<Order, 'number' | 'rooms'>,
  rawQuery: string,
  fabricLabels: FabricLabelMap
): { matched: boolean; rooms: Room[] } {
  const query = rawQuery.trim();
  if (query === '') return { matched: false, rooms: [] };

  const number = orderNumberQuery(query);
  const numberMatched = number !== null && number === order.number;
  const needle = foldTurkish(query);
  const rooms = order.rooms.filter((room) => roomMatches(room, needle, fabricLabels));
  return { matched: numberMatched || rooms.length > 0, rooms };
}

/**
 * Sonuç satırındaki "Eşleşme" metni (A-c): sipariş düzeyinde oda eşleştiyse her
 * eşleşen oda için "<Oda adı>: <tipler>" (odada ürün yoksa yalnız oda adı),
 * " · " ile; aksi halde siparişin özet metni (`orderSummary`).
 */
export function orderMatchText(order: Pick<Order, 'rooms'>, matchedRooms: readonly Room[]): string {
  if (matchedRooms.length === 0) return orderSummary(order);
  return matchedRooms
    .map((room) => {
      const types = roomTypeLabels(room);
      return types.length === 0 ? room.name : `${room.name}: ${types.join(', ')}`;
    })
    .join(' · ');
}

export interface OrderResult {
  order: Order;
  /** Müşteri kaydı yoksa (yetim sipariş) `null`. */
  customer: Customer | null;
  matchText: string;
}

export interface ArchiveSearchResult {
  /** Müşteriler bölümü görünür mü: tarih aralığı yokken VE en az bir müşteri varken (boş bölüm çizilmez). */
  showCustomers: boolean;
  customers: Customer[];
  /** Siparişler bölümü görünür mü (tarih aralığı var, ya da metin sipariş düzeyinde eşleşti). */
  showOrders: boolean;
  orders: OrderResult[];
  /** İki bölüm de boş (ekran "Bu aramayla eşleşen kayıt yok." yazar). */
  isEmpty: boolean;
}

export interface ArchiveSearchInput {
  customers: readonly Customer[];
  orders: readonly Order[];
  fabricLabels: FabricLabelMap;
  query: string;
  range: DateRange | null;
  view: ArchiveView;
}

/**
 * Bölüm kuralı (A-b): kaynak `view`e göre aktif ya da yalnız arşivli kayıtlar.
 * Müşteriler bölümü tarih aralığı yokken görünür (ad/telefon, "Bu ay" çipi);
 * Siparişler bölümü aralık varsa, arşiv görünümündeyse (A2c) ya da en az bir
 * sipariş sipariş düzeyinde eşleştiyse görünür. `now` yalnız "Bu ay" için.
 */
export function searchArchive(input: ArchiveSearchInput, now: Date = new Date()): ArchiveSearchResult {
  const { fabricLabels, range, view } = input;
  const query = input.query.trim();
  const wantArchived = view === 'archived';
  const inSource = (record: { archivedAt: string | null }) => isArchived(record) === wantArchived;

  const sourceCustomers = input.customers.filter(inSource);
  const sourceOrders = input.orders.filter(inSource);

  const customerSectionAllowed = range === null;
  const customers = customerSectionAllowed
    ? sourceCustomers
        .filter((customer) => wantArchived || view === 'all' || isCreatedThisMonth(customer.createdAt, now))
        .filter((customer) => matchesCustomerSearch(customer, query))
    : [];

  const customerById = new Map(input.customers.map((customer) => [customer.id, customer]));
  const orderLevel = new Map(sourceOrders.map((order) => [order.id, matchOrderLevel(order, query, fabricLabels)]));
  const anyOrderLevelMatch = query !== '' && [...orderLevel.values()].some((match) => match.matched);
  // A2c: arşiv görünümünde metin/tarih boşken de bütün arşivli siparişler listelenir.
  const showOrders = wantArchived || range !== null || anyOrderLevelMatch;

  const orders: OrderResult[] = [];
  if (showOrders) {
    for (const order of sourceOrders) {
      if (range !== null && !isOrderInRange(order.orderDate, range)) continue;
      const customer = customerById.get(order.customerId) ?? null;
      const match = orderLevel.get(order.id) ?? { matched: false, rooms: [] };
      const customerMatched = customer !== null && matchesCustomerSearch(customer, query);
      if (query !== '' && !match.matched && !customerMatched) continue;
      orders.push({ order, customer, matchText: orderMatchText(order, match.rooms) });
    }
    orders.sort((a, b) => compareOrdersNewestFirst(a.order, b.order));
  }

  // Boş "Müşteriler · 0" bölümü çizilmez (A2b): bölüm yalnız dolu müşteri listesi varken görünür.
  const showCustomers = customerSectionAllowed && customers.length > 0;
  return { showCustomers, customers, showOrders, orders, isEmpty: customers.length === 0 && orders.length === 0 };
}

/**
 * Tarih çipinin metni (A-d): "GG.AA – GG.AA"; uçlar farklı yıldaysa yıl da
 * yazılır ("GG.AA.YYYY – GG.AA.YYYY"). Girdi `YYYY-MM-DD`.
 */
export function formatDateRangeLabel(range: DateRange): string {
  const [fromYear, fromMonth, fromDay] = range.from.split('-');
  const [toYear, toMonth, toDay] = range.to.split('-');
  if (fromYear === toYear) return `${fromDay}.${fromMonth} – ${toDay}.${toMonth}`;
  return `${fromDay}.${fromMonth}.${fromYear} – ${toDay}.${toMonth}.${toYear}`;
}
