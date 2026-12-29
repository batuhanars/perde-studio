/**
 * Arşiv arama: saf eşleşme, bölüm, tarih aralığı, eşleşme metni ve sıralama
 * kuralları (Arşiv Arama contract A-a … A-d, A-g). Ekran (A2) bu dosyanın
 * `searchArchive`ini `useMemo` içinde bir kez çağırır; kural ekranda yazılmaz.
 */

import type { Fabric } from './catalog';
import { fabricLabel } from './catalog';
import type { Customer, CustomerFilter } from './customer';
import {
  compareCustomersNewestFirst,
  foldedCustomerName,
  foldTurkish,
  isArchived,
  isCreatedThisMonth,
  matchesFoldedCustomerSearch,
} from './customer';
import { customerStatusSummaries, matchesCustomerStatus, matchesOrderStatus, type CustomerStatusFilter } from './customerStatus';
import type { Order } from './order';
import { activeOrders, isOrderOpen, orderSummary } from './order';
import { deliveryDateFromPicker } from './orderSummary';
import { PRODUCT_TYPES, productTypeLabel } from './productTypes';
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

/** Müşterinin açık işleri (tamamlanmamış, iptal ve arşivli değil), yeniden eskiye. */
export function customerOpenOrders(orders: readonly Order[], customerId: string | null | undefined): Order[] {
  return activeOrders(orders)
    .filter((order) => order.customerId === customerId && isOrderOpen(order))
    .sort(compareOrdersNewestFirst);
}

/**
 * Arşiv ekranı sırası (Teslim D-c): en son arşivlenen üstte, `archivedAt`
 * azalan. Eşitlikte (müşteriyle birlikte arşivlenenler aynı damgayı taşır)
 * müşteride `compareCustomersNewestFirst`, siparişte numara büyükten küçüğe.
 */
function compareArchivedFirst(a: Customer, b: Customer): number {
  if (a.archivedAt !== b.archivedAt) return (a.archivedAt ?? '') < (b.archivedAt ?? '') ? 1 : -1;
  return compareCustomersNewestFirst(a, b);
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

/** Bir odanın katlanmış arama metinleri: oda adı, ürün tipi etiketleri, kumaş etiketleri (A-a). */
type RoomSearchIndex = readonly string[];

interface OrderSearchIndex {
  rooms: readonly Room[];
  roomTexts: readonly RoomSearchIndex[];
}

function buildRoomIndex(room: Room, fabricLabels: FabricLabelMap): RoomSearchIndex {
  const texts = [foldTurkish(room.name)];
  for (const win of room.windows) {
    for (const layer of win.productLayers) {
      texts.push(foldTurkish(productTypeLabel(layer.type)));
      const fabricId = layer.pricing.fabricId;
      if (fabricId === null) continue;
      const label = fabricLabels.get(fabricId);
      if (label !== undefined) texts.push(foldTurkish(label));
    }
  }
  return texts;
}

/**
 * Arama dizini önbelleği (Arama Hızı H1-b): kumaş etiket haritası → sipariş
 * nesnesi → katlanmış oda metinleri. Store değişmez veri tuttuğu için
 * düzenlenen sipariş yeni nesnedir ve kendiliğinden yeniden kurulur; harita
 * değişince dış anahtar da değişir. `rooms` karşılaştırması mutasyona karşı ucuz sigorta.
 */
const searchIndexCache = new WeakMap<FabricLabelMap, WeakMap<object, OrderSearchIndex>>();

function orderSearchIndex(order: Pick<Order, 'rooms'>, fabricLabels: FabricLabelMap): OrderSearchIndex {
  let perOrder = searchIndexCache.get(fabricLabels);
  if (perOrder === undefined) {
    perOrder = new WeakMap();
    searchIndexCache.set(fabricLabels, perOrder);
  }
  const cached = perOrder.get(order);
  if (cached !== undefined && cached.rooms === order.rooms) return cached;
  const index: OrderSearchIndex = {
    rooms: order.rooms,
    roomTexts: order.rooms.map((room) => buildRoomIndex(room, fabricLabels)),
  };
  perOrder.set(order, index);
  return index;
}

/** `matchOrderLevel`in içe dönük hâli: `query` kırpılmış ve boş değil, `needle` katlanmış. */
function matchOrderLevelFolded(
  order: Pick<Order, 'number' | 'rooms'>,
  query: string,
  needle: string,
  fabricLabels: FabricLabelMap
): { matched: boolean; rooms: Room[] } {
  const number = orderNumberQuery(query);
  const numberMatched = number !== null && number === order.number;
  const { roomTexts } = orderSearchIndex(order, fabricLabels);
  const rooms = order.rooms.filter((_room, i) => roomTexts[i].some((text) => text.includes(needle)));
  return { matched: numberMatched || rooms.length > 0, rooms };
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

  return matchOrderLevelFolded(order, query, foldTurkish(query), fabricLabels);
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
  /** Durum çipi (Teslim Revize BE); verilmezse "Tümü". Bu ay / tarih ile KESİŞİR. */
  status?: CustomerStatusFilter;
}

/** Boş sorguda paylaşılan 'eşleşmedi' sonucu (salt okunur kullanılır). */
const EMPTY_MATCH: { matched: boolean; rooms: Room[] } = { matched: false, rooms: [] };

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

  // H1-c: sorgu bir kez katlanır; aşağıdaki hiçbir eşleştirme yeniden katlamaz.
  const foldedQuery = query === '' ? '' : foldTurkish(query);
  const customerMatches = (customer: Customer) =>
    query === '' || matchesFoldedCustomerSearch(customer, query, foldedQuery);

  const status = input.status ?? 'all';
  // Durum çipi (BE): müşteri, kartındaki rozetle aynı siparişlerin özetinden süzülür (arşivde hepsi, aktif görünümde arşivlenmemişler).
  // Sipariş satırı aktif görünümde müşterisiyle, arşivde kendi durumuyla süzülür (arşivde satırlar hep listelenir, rozeti çiple aynı olmalı).
  const statusSummaries =
    status === 'all' ? null : customerStatusSummaries(wantArchived ? input.orders : input.orders.filter((order) => !isArchived(order)));
  const passesStatus = (customerId: string) => statusSummaries === null || matchesCustomerStatus(statusSummaries.get(customerId), status);

  const sourceCustomers = input.customers.filter(inSource).filter((customer) => passesStatus(customer.id));
  const sourceOrders = input.orders.filter(inSource).filter((order) => (wantArchived ? matchesOrderStatus(order, status) : passesStatus(order.customerId)));

  const customerSectionAllowed = range === null;
  const customers = customerSectionAllowed
    ? sourceCustomers
        .filter((customer) => wantArchived || view === 'all' || isCreatedThisMonth(customer.createdAt, now))
        .filter(customerMatches)
        .sort(wantArchived ? compareArchivedFirst : compareCustomersNewestFirst) // D-a / D-c
    : [];

  const customerById = new Map(input.customers.map((customer) => [customer.id, customer]));
  const orderLevel = new Map(
    sourceOrders.map((order) => [
      order.id,
      query === '' ? EMPTY_MATCH : matchOrderLevelFolded(order, query, foldedQuery, fabricLabels),
    ])
  );
  const anyOrderLevelMatch = query !== '' && [...orderLevel.values()].some((match) => match.matched);
  // A2c: arşiv görünümünde metin/tarih boşken de bütün arşivli siparişler listelenir.
  const showOrders = wantArchived || range !== null || anyOrderLevelMatch;

  const orders: OrderResult[] = [];
  if (showOrders) {
    for (const order of sourceOrders) {
      if (range !== null && !isOrderInRange(order.orderDate, range)) continue;
      const customer = customerById.get(order.customerId) ?? null;
      const match = orderLevel.get(order.id) ?? EMPTY_MATCH;
      const customerMatched = customer !== null && customerMatches(customer);
      if (query !== '' && !match.matched && !customerMatched) continue;
      orders.push({ order, customer, matchText: orderMatchText(order, match.rooms) });
    }
    // H3-a: gün her sipariş için BİR kez hesaplanır (karşılaştırıcı her seferinde `new Date` üretirdi).
    // Sıra `compareOrdersNewestFirst` ile aynı: gün yeniden eskiye, aynı günde numara büyükten küçüğe.
    const days = new Map(orders.map((entry) => [entry, orderDay(entry.order.orderDate)]));
    orders.sort((a, b) => {
      if (wantArchived && a.order.archivedAt !== b.order.archivedAt) {
        return (a.order.archivedAt ?? '') < (b.order.archivedAt ?? '') ? 1 : -1; // D-c: en son arşivlenen üstte
      }
      const dayA = days.get(a) as string;
      const dayB = days.get(b) as string;
      if (dayA !== dayB) return dayA < dayB ? 1 : -1;
      return b.order.number - a.order.number;
    });
  }

  // Boş "Müşteriler · 0" bölümü çizilmez (A2b): bölüm yalnız dolu müşteri listesi varken görünür.
  const showCustomers = customerSectionAllowed && customers.length > 0;
  return { showCustomers, customers, showOrders, orders, isEmpty: customers.length === 0 && orders.length === 0 };
}

/**
 * Arama dizinini önceden ısıtır (H3-c): `orders[from, from + count)` aralığının
 * oda dizinini ve (ilk çağrıda `from === 0`) müşteri adlarının katlanmış
 * hâlini kurar, böylece ilk tuş kurulum bedeli ödemez. Sonraki başlangıç
 * indeksini döndürür; `orders.length`e ulaşınca bitmiştir. Çağıran parçaları
 * boşta aralıklarla çalıştırır (UI'ı bloklamasın diye). Sonucu etkilemez:
 * yalnız `searchArchive`in zaten kuracağı önbelleği doldurur.
 */
export function warmArchiveSearch(
  input: { customers: readonly Customer[]; orders: readonly Order[]; fabricLabels: FabricLabelMap },
  from: number,
  count: number
): number {
  if (from === 0) for (const customer of input.customers) foldedCustomerName(customer);
  const end = Math.min(from + count, input.orders.length);
  for (let i = from; i < end; i++) orderSearchIndex(input.orders[i], input.fabricLabels);
  return end;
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
