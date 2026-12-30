/**
 * Arama Hızı H1: yeni `searchArchive` eski uygulamayla aynı müşteri/sipariş
 * sırasını ve aynı `matchText`i vermeli (kâhin = aşağıdaki eski kopya); dizin
 * önbelleği de test edilir.
 */

import type { ArchiveView, DateRange, FabricLabelMap } from './archiveSearch';
import {
  buildFabricLabelMap,
  compareOrdersNewestFirst,
  isOrderInRange,
  orderMatchText,
  searchArchive,
  warmArchiveSearch,
} from './archiveSearch';
import type { Customer } from './customer';
import * as customerModule from './customer';
import { isArchived, isCreatedThisMonth, matchesPhoneQuery } from './customer';
import type { Order } from './order';
import { productTypeLabel } from './productTypes';
import type { ProductLayer, Room, Window } from './types';

// ---- Eski uygulama (kâhin kopyası) ----
const DIACRITICS: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };
const oldFold = (text: string) => text.toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, (c) => DIACRITICS[c] ?? c);

function oldMatchesCustomer(customer: Pick<Customer, 'name' | 'phone'>, rawQuery: string): boolean {
  const query = rawQuery.trim();
  if (query === '') return true;
  if (oldFold(customer.name).includes(oldFold(query))) return true;
  return matchesPhoneQuery(customer.phone, query);
}

function oldRoomMatches(room: Room, needle: string, labels: FabricLabelMap): boolean {
  if (oldFold(room.name).includes(needle)) return true;
  return room.windows.some((win) =>
    win.productLayers.some((layer) => {
      if (oldFold(productTypeLabel(layer.type)).includes(needle)) return true;
      const fabricId = layer.pricing.fabricId;
      if (fabricId === null) return false;
      const label = labels.get(fabricId);
      return label !== undefined && oldFold(label).includes(needle);
    })
  );
}

function oldOrderLevel(order: Order, rawQuery: string, labels: FabricLabelMap) {
  const query = rawQuery.trim();
  if (query === '') return { matched: false, rooms: [] as Room[] };
  const m = /^#?(\d+)$/.exec(query);
  const numberMatched = m !== null && Number(m[1]) === order.number;
  const needle = oldFold(query);
  const rooms = order.rooms.filter((room) => oldRoomMatches(room, needle, labels));
  return { matched: numberMatched || rooms.length > 0, rooms };
}

interface OldInput {
  customers: Customer[];
  orders: Order[];
  fabricLabels: FabricLabelMap;
  query: string;
  range: DateRange | null;
  view: ArchiveView;
}

function byArchivedFirst(a: Customer, b: Customer): number {
  if (a.archivedAt !== b.archivedAt) return (a.archivedAt ?? '') < (b.archivedAt ?? '') ? 1 : -1;
  return customerModule.compareCustomersNewestFirst(a, b);
}

function oldSearch(input: OldInput, now: Date) {
  const { fabricLabels, range, view } = input;
  const query = input.query.trim();
  const wantArchived = view === 'archived';
  const inSource = (r: { archivedAt: string | null }) => isArchived(r) === wantArchived;
  const sourceCustomers = input.customers.filter(inSource);
  const sourceOrders = input.orders.filter(inSource);
  const customers =
    range === null
      ? sourceCustomers
          .filter((c) => wantArchived || view === 'all' || isCreatedThisMonth(c.createdAt, now))
          .filter((c) => oldMatchesCustomer(c, query))
          // Teslim D-a / D-c: müşteri sırası (en yeni üstte; arşivde en son arşivlenen üstte).
          .sort(wantArchived ? byArchivedFirst : customerModule.compareCustomersNewestFirst)
      : [];
  const customerById = new Map(input.customers.map((c) => [c.id, c]));
  const orderLevel = new Map(sourceOrders.map((o) => [o.id, oldOrderLevel(o, query, fabricLabels)]));
  const any = query !== '' && [...orderLevel.values()].some((x) => x.matched);
  const showOrders = wantArchived || range !== null || any;
  const orders: { order: Order; customer: Customer | null; matchText: string }[] = [];
  if (showOrders) {
    for (const order of sourceOrders) {
      if (range !== null && !isOrderInRange(order.orderDate, range)) continue;
      const customer = customerById.get(order.customerId) ?? null;
      const match = orderLevel.get(order.id) ?? { matched: false, rooms: [] };
      const customerMatched = customer !== null && oldMatchesCustomer(customer, query);
      if (query !== '' && !match.matched && !customerMatched) continue;
      orders.push({ order, customer, matchText: orderMatchText(order, match.rooms) });
    }
    orders.sort((a, b) => {
      if (wantArchived && a.order.archivedAt !== b.order.archivedAt) return (a.order.archivedAt ?? '') < (b.order.archivedAt ?? '') ? 1 : -1;
      return compareOrdersNewestFirst(a.order, b.order);
    });
  }
  return {
    showCustomers: range === null && customers.length > 0,
    customers,
    showOrders,
    orders,
    isEmpty: customers.length === 0 && orders.length === 0,
  };
}

// ---- Veri üretimi (sabit tohum) ----
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const NAMES = ['Çetin Işık', 'İsmail Kaya', 'Ayşe Yılmaz', 'ŞÜKRÜ ÖZTÜRK', 'Salih Demir', 'Iğdır Tekstil', 'Kazım Yıldırım', 'Burak Işık', 'Emine Çakır', 'Mustafa Aydın'];
const ROOMS = ['Salon', 'Salon 1', 'Mutfak', 'Yatak Odası', 'Çocuk Odası', 'İş Odası', 'Sofa', 'Misafir Odası'];
const FABRICS = [
  { id: 'f1', brand: 'Taç', model: 'Gold', color: 'V2' },
  { id: 'f2', brand: 'İpek', model: 'Eski', color: null },
  { id: 'f3', brand: 'Işıl', model: 'Tül Sade', color: 'Ekru' },
  { id: 'f4', brand: 'Çağ', model: 'Salon Keten', color: 'Gri' },
];
const TYPES = ['tul', 'fon', 'guneslik', 'stor', 'jaluzi', 'plise'] as const;

function layerOf(id: string, type: (typeof TYPES)[number], fabricId: string | null): ProductLayer {
  const pricing = { fabricId, pleatTypeId: null, quantity: null, quantityManual: false, unitPrice: null };
  const base = { id, type, width: null, height: null, pricing, note: null };
  return (type === 'fon' ? { ...base, side: 'left' } : base) as ProductLayer;
}

function windowOf(id: string, layers: ProductLayer[]): Window {
  return {
    id,
    sortIndex: 0,
    widthSegments: [],
    leftHeight: null,
    rightHeight: null,
    canvasPosition: { x: 0, y: 0 },
    note: null,
    productLayers: layers,
  };
}

function orderOf(id: string, customerId: string, number: number, orderDate: string, rooms: Room[], archivedAt: string | null): Order {
  return {
    id,
    customerId,
    number,
    status: 'measuring',
    orderDate,
    deliveryDate: null,
    modelNo: null,
    note: null,
    archivedAt,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: null,
    depositMethod: null, payments: [],
    lockedAt: null,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [],
    rooms,
  } as Order;
}

function makeData(seed: number) {
  const r = rng(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
  const customers: Customer[] = Array.from({ length: 60 }, (_, i) => ({
    id: `c${i}`,
    name: `${pick(NAMES)} ${i}`,
    phone: r() < 0.1 ? null : `05${Math.floor(30 + r() * 9)}${String(Math.floor(r() * 1e7)).padStart(7, '0')}`,
    address: 'x',
    createdAt: new Date(2026, Math.floor(r() * 10), 1 + Math.floor(r() * 27)).toISOString(),
    archivedAt: r() < 0.1 ? new Date(2026, 8, 1).toISOString() : null,
  }));
  const orders: Order[] = Array.from({ length: 200 }, (_, i) => {
    const rooms: Room[] = Array.from({ length: 1 + Math.floor(r() * 4) }, (_unused, j) => {
      const windows = Array.from({ length: Math.floor(r() * 3) }, (_w, k) =>
        windowOf(
          `o${i}r${j}w${k}`,
          Array.from({ length: Math.floor(r() * 3) }, (_l, l) =>
            layerOf(`o${i}r${j}w${k}l${l}`, pick(TYPES), r() < 0.5 ? pick(FABRICS).id : null)
          )
        )
      );
      return { id: `o${i}r${j}`, sortIndex: j, name: pick(ROOMS), windows };
    });
    return orderOf(
      `o${i}`,
      r() < 0.03 ? 'missing' : pick(customers).id,
      100 + i,
      new Date(2026 - Math.floor(r() * 2), Math.floor(r() * 12), 1 + Math.floor(r() * 27), 10).toISOString(),
      rooms,
      r() < 0.08 ? new Date(2026, 8, 5).toISOString() : null
    );
  });
  return { customers, orders };
}

const NOW = new Date(2026, 9, 13, 12, 0, 0);
const QUERIES = ['s', 'salon', 'SALON', 'İ', 'ı', 'tul', 'tül', 'TÜL', '0533', '142', '#142', 'cetin', 'ÇETİN', 'ığdır', 'IĞDIR', 'gold', 'keten', 'güneşlik', 'guneslik', ''];

describe('searchArchive eşdeğerlik (Arama Hızı H1)', () => {
  const { customers, orders } = makeData(20261013);
  const fabricLabels = buildFabricLabelMap(FABRICS);
  const views: ArchiveView[] = ['all', 'thisMonth', 'archived'];
  const ranges: (DateRange | null)[] = [null, { from: '2026-01-01', to: '2026-06-30' }];

  for (const view of views) {
    for (const range of ranges) {
      it.each(QUERIES)(`sorgu %j · ${view} · ${range === null ? 'aralıksız' : 'aralıklı'}`, (query) => {
        const input = { customers, orders, fabricLabels, query, range, view };
        const got = searchArchive(input, NOW);
        const want = oldSearch(input, NOW);
        expect(got.customers.map((c) => c.id)).toEqual(want.customers.map((c) => c.id));
        expect(got.orders.map((o) => [o.order.id, o.customer?.id ?? null, o.matchText])).toEqual(
          want.orders.map((o) => [o.order.id, o.customer?.id ?? null, o.matchText])
        );
        expect([got.showCustomers, got.showOrders, got.isEmpty]).toEqual([want.showCustomers, want.showOrders, want.isEmpty]);
      });
    }
  }

  it('derlem boş değil (sorgular gerçekten sonuç üretiyor)', () => {
    const input = { customers, orders, fabricLabels, query: 'salon', range: null, view: 'all' as ArchiveView };
    expect(searchArchive(input, NOW).orders.length).toBeGreaterThan(5);
  });
});

describe('arama dizini önbelleği (H1-b)', () => {
  const labels = buildFabricLabelMap(FABRICS);
  const room: Room = { id: 'r', sortIndex: 0, name: 'Salon', windows: [] };
  const order = orderOf('x', 'c', 9001, new Date(2026, 5, 1).toISOString(), [room], null);
  const run = (o: Order, map: FabricLabelMap, query: string) =>
    searchArchive({ customers: [], orders: [o], fabricLabels: map, query, range: null, view: 'all' });

  it('aynı sipariş nesnesi ikinci aramada yeniden katlanmaz', () => {
    run(order, labels, 'salon');
    const spy = jest.spyOn(customerModule, 'foldTurkish');
    try {
      run(order, labels, 'salon');
      expect(spy).toHaveBeenCalledTimes(1); // yalnız sorgu
    } finally {
      spy.mockRestore();
    }
  });

  it('düzenlenen sipariş (yeni nesne) yeni sonuç verir', () => {
    expect(run(order, labels, 'mutfak').orders).toHaveLength(0);
    const edited: Order = { ...order, rooms: [{ ...room, name: 'Mutfak' }] };
    expect(run(edited, labels, 'mutfak').orders).toHaveLength(1);
    expect(run(edited, labels, 'salon').orders).toHaveLength(0);
  });

  it('kumaş etiketi değişince sonuç güncellenir', () => {
    const withFabric: Order = {
      ...order,
      rooms: [{ ...room, windows: [windowOf('w', [layerOf('l', 'tul', 'f1')])] }],
    };
    expect(run(withFabric, labels, 'gold').orders).toHaveLength(1);
    const renamed = buildFabricLabelMap([{ id: 'f1', brand: 'Taç', model: 'Silver', color: null }]);
    expect(run(withFabric, renamed, 'gold').orders).toHaveLength(0);
    expect(run(withFabric, renamed, 'silver').orders).toHaveLength(1);
  });
});

describe('önceden ısıtma (H3-c)', () => {
  it('ısıtılan sipariş/müşteri ilk aramada yeniden katlanmaz, sonuç aynı', () => {
    const { customers, orders } = makeData(77);
    const labels = buildFabricLabelMap(FABRICS);
    const input = { customers, orders, fabricLabels: labels };
    let next = 0;
    while (next < orders.length) next = warmArchiveSearch(input, next, 64);
    expect(next).toBe(orders.length);

    const spy = jest.spyOn(customerModule, 'foldTurkish');
    try {
      const warm = searchArchive({ ...input, query: 'salon', range: null, view: 'all' }, NOW);
      expect(spy).toHaveBeenCalledTimes(1); // yalnız sorgu
      const cold = oldSearch({ ...input, query: 'salon', range: null, view: 'all' }, NOW);
      expect(warm.orders.map((o) => o.order.id)).toEqual(cold.orders.map((o) => o.order.id));
    } finally {
      spy.mockRestore();
    }
  });
});
