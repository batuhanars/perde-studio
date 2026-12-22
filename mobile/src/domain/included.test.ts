import { renderDocumentHtml } from '@shared/documents/renderDocumentHtml';
import { useCatalogStore } from '../store/catalogStore';
import { useMeasurementStore } from '../store/measurementStore';
import { defaultShopSettings, type ShopSettings } from '@shared/domain/catalog';
import { contractProductTypeLabels } from '@shared/domain/contract';
import { buildOrderDocument, type OrderDocumentInput } from '@shared/domain/document';
import { roomMissing, windowMissing } from '@shared/domain/missing';
import { orderBadge, orderSummary, type Order } from '@shared/domain/order';
import { orderMoney, orderSummaryNotIncluded, orderSummaryRows, orderWarningText } from '@shared/domain/orderSummary';
import { createMechanical, createRustik, createTul, emptyPricing, includedLayers } from '@shared/domain/product';
import type { ProductLayer, Room, Window } from '@shared/domain/types';

/**
 * Siparişe dahil (Teslim Revize B-g, B-h): kapalı ürün toplama, eksik sayımına,
 * föye ve sözleşmeye girmez; teklifte bilgi bölümünde, özette ayrı kartta görünür.
 */

const shop: ShopSettings = { ...defaultShopSettings(), shopName: 'Yıldırım Perde' };

function priced(layer: ProductLayer, quantity: number | null, unitPrice: number | null): ProductLayer {
  return { ...layer, pricing: { ...emptyPricing(), quantity, quantityManual: true, unitPrice } } as ProductLayer;
}

function win(id: string, sortIndex: number, layers: ProductLayer[]): Window {
  return {
    id,
    sortIndex,
    widthSegments: [{ id: `${id}-s`, sortIndex: 0, kind: 'glass', width: 100, note: null }],
    leftHeight: 250,
    rightHeight: 250,
    productLayers: layers,
    canvasPosition: { x: 0, y: 0 },
    note: null,
  };
}

// Dahil: tül (100 x 2 = 200 TL) ve ölçülü stor (1,5 x 1000). Dahil değil: ölçüsüz, fiyatı dolu stor (3 x 500) ve fiyatsız stor.
const tul = priced(createTul(), 2, 100);
const storIn = { ...priced({ ...createMechanical('stor', 'w1-s'), width: 100, height: 150 }, 1.5, 1000) };
const storOut = { ...priced(createMechanical('stor', 'w1-s'), 3, 500), included: false } as ProductLayer;
const storOutNoPrice = { ...createMechanical('jaluzi', 'w1-s'), included: false } as ProductLayer;

function rooms(): Room[] {
  return [
    { id: 'r1', sortIndex: 0, name: 'Salon', windows: [win('w1', 0, [tul, storIn, storOut, storOutNoPrice])] },
    // Yalnız dahil olmayan ürünü olan pencere ve oda.
    { id: 'r2', sortIndex: 1, name: 'Mutfak', windows: [win('w2', 0, [{ ...priced(createRustik(), 7, 2850), included: false } as ProductLayer])] },
  ];
}

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    customerId: 'c1',
    number: 1,
    status: 'measuring',
    orderDate: '2026-10-01T10:00:00.000Z',
    deliveryDate: null,
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: null,
    depositMethod: null, payments: [],
    lockedAt: '2026-10-12T10:00:00.000Z',
    cancelledAt: null,
    contract: null,
    items: [],
    rooms: rooms(),
    ...overrides,
  };
}

function input(): OrderDocumentInput {
  return { order: order(), customer: { name: 'Kazım', address: null, phone: null }, shop, fabrics: [], pleatTypes: [] };
}

describe('siparişe dahil: hesap', () => {
  it('kapatılan ürün liste toplamını ve fiyatı eksik sayımını düşürür', () => {
    const all = { ...order(), rooms: rooms().map((r) => ({ ...r, windows: r.windows.map((w) => ({ ...w, productLayers: w.productLayers.map((l) => ({ ...l, included: true }) as ProductLayer) })) })) };
    const before = orderMoney(all);
    // Hepsi dahil: 200 + 1500 + 1500 + 19950; jaluzi fiyatsız -> 1 eksik
    expect(before.listTotal).toBe(200 + 1500 + 1500 + 19950);
    expect(before.missingPriceCount).toBe(1);

    const after = orderMoney(order());
    expect(after.listTotal).toBe(1700); // yalnız tül + ölçülü stor
    expect(after.missingPriceCount).toBe(0);
  });

  it('kapatılan ürün eksik ölçü sayımını ve rozeti düşürür', () => {
    const w = order().rooms[0].windows[0];
    expect(windowMissing(w).measurements).toBe(0); // ölçüsüz stor dahil değil
    expect(windowMissing({ ...w, productLayers: w.productLayers.map((l) => ({ ...l, included: true }) as ProductLayer) }).measurements).toBe(4);
    expect(roomMissing(order().rooms[0]).measurements).toBe(0);
    expect(orderWarningText(order())).toBeNull();
    expect(orderBadge({ status: 'measuring', lockedAt: null, cancelledAt: null, rooms: rooms() }).label).toBe('Ölçü alınıyor');
  });

  it('başlık metni ve sözleşme türleri yalnız dahil ürünleri sayar', () => {
    expect(orderSummary(order())).toBe('Tül, Stor · 2 pencere'); // jaluzi ve rustik dahil değil
    expect(contractProductTypeLabels(order())).toEqual(['Tül', 'Stor']);
  });

  it('includedLayers dahil olanları sırayla verir', () => {
    expect(includedLayers(order().rooms[0].windows[0].productLayers)).toEqual([tul, storIn]);
  });
});

describe('siparişe dahil: belgeler', () => {
  it('föyde dahil olmayan ürün, onun penceresi ve odası yok', () => {
    const doc = buildOrderDocument(input(), 'production');
    expect(doc.rooms.map((r) => r.name)).toEqual(['SALON']);
    expect(doc.rooms[0].windows).toHaveLength(1);
    expect(doc.rooms[0].windows[0].lines.map((l) => l.label)).toEqual(['Tül', 'Stor 1']);
    // Föy çizim modeli dahil olmayan katmanı hiç taşımaz (C-e).
    const sketchLayers = doc.rooms[0].windows[0].sketch.layers;
    expect(sketchLayers.map((layer) => layer.type)).toEqual(['tul', 'stor']);
    expect(sketchLayers.every((layer) => layer.included)).toBe(true);
  });

  it('teklif çizim modeli dahil olmayan katmanı included: false ile taşır', () => {
    const doc = buildOrderDocument(input(), 'quote');
    const sketchLayers = doc.rooms[0].windows[0].sketch.layers;
    expect(sketchLayers.map((layer) => [layer.type, layer.included])).toEqual([
      ['tul', true],
      ['stor', true],
      ['stor', false],
      ['jaluzi', false],
    ]);
  });

  it('teklifte ana bölümde yok; bilgi bölümünde Oda · etiket, birim fiyat, tutar; toplamda yok', () => {
    const doc = buildOrderDocument(input(), 'quote');
    expect(doc.rooms.map((r) => r.name)).toEqual(['SALON']);
    expect(doc.rooms[0].windows[0].lines.map((l) => l.label)).toEqual(['Tül', 'Stor 1']);
    expect(doc.informational?.map((l) => l.label)).toEqual(['Salon · Stor 2', 'Salon · Jaluzi 1', 'Mutfak · Rustik · perde seçilmemiş']);
    expect(doc.informational?.[0]).toMatchObject({ unitPrice: '500', total: '1.500 TL' });
    expect(doc.informational?.[2]).toMatchObject({ unitPrice: '2.850', total: '19.950 TL', quantity: '7,00 mt' });
    expect(doc.money.find((m) => m.tone === 'hero')?.value).toBe('1.700 TL');
    expect(doc.rooms[0].subtotal).toBe('1.700 TL');
  });

  it('bilgi bölümü yalnız teklif HTML\'inde; föyde yok; hiç dahil olmayan ürün yoksa bölüm yok', () => {
    const quote = renderDocumentHtml(buildOrderDocument(input(), 'quote'), '');
    expect(quote).toContain('BİLGİ İÇİN FİYAT (SİPARİŞE DAHİL DEĞİL)');
    expect(quote.indexOf('BİLGİ İÇİN FİYAT')).toBeGreaterThan(quote.indexOf('Genel Toplam')); // tutar kutusundan sonra, en altta
    expect(renderDocumentHtml(buildOrderDocument(input(), 'production'), '')).not.toContain('BİLGİ İÇİN FİYAT');

    const allIn = input();
    allIn.order.rooms = [{ id: 'r1', sortIndex: 0, name: 'Salon', windows: [win('w1', 0, [tul])] }];
    expect(buildOrderDocument(allIn, 'quote')).toMatchObject({ informational: null });
    expect(renderDocumentHtml(buildOrderDocument(allIn, 'quote'), '')).not.toContain('BİLGİ İÇİN FİYAT');
  });
});

describe('siparişe dahil: özet', () => {
  it('oda kartlarında yalnız dahil ürünler; ayrı kartta Oda · etiket, fiyatıyla', () => {
    const groups = orderSummaryRows(order(), [], []);
    expect(groups.map((g) => g.roomName)).toEqual(['Salon']);
    expect(groups[0].rows.map((r) => r.label)).toEqual(['Tül', 'Stor 1']);
    expect(groups[0].subtotal).toBe(1700);

    const rows = orderSummaryNotIncluded(order(), [], []);
    expect(rows.map((r) => r.label)).toEqual(['Salon · Stor 2', 'Salon · Jaluzi 1', 'Mutfak · Rustik · perde seçilmemiş']);
    expect(rows.map((r) => r.total)).toEqual([1500, null, 19950]);
  });

  it('hiç dahil olmayan ürün yoksa kart satırı yok', () => {
    const only = order({ rooms: [{ id: 'r1', sortIndex: 0, name: 'Salon', windows: [win('w1', 0, [tul])] }] });
    expect(orderSummaryNotIncluded(only, [], [])).toEqual([]);
  });
});

describe('siparişe dahil: store eylemi', () => {
  const ms = () => useMeasurementStore.getState();

  beforeEach(() => {
    useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [] });
    useMeasurementStore.setState({
      orders: [],
      orderNumberFloor: 0,
      selectedOrderId: null,
      rooms: [],
      selectedRoomId: null,
      selectedWindowId: null,
      historyByRoom: {},
      editingNote: null,
      editingRoomId: null,
      editingRoomDraft: '',
      editingRoomSelectAll: false,
    });
  });

  it('yazar, aynı değer no-op, geri alınır; kilitliyken yazmaz', () => {
    const orderId = ms().createOrder('c1');
    const roomId = ms().addRoom()!;
    ms().addWindow(412);
    const windowId = ms().rooms[0].windows[0].id;
    ms().addMechanical(windowId, 'stor');
    const layer = () => ms().rooms[0].windows[0].productLayers[0];
    expect(layer().included).toBe(true);

    ms().setLayerIncluded(windowId, layer().id, false);
    expect(layer().included).toBe(false);
    const depth = ms().historyByRoom[roomId].past.length;
    ms().setLayerIncluded(windowId, layer().id, false); // aynı değer
    expect(ms().historyByRoom[roomId].past.length).toBe(depth);

    ms().undo();
    expect(layer().included).toBe(true);

    ms().lockOrder(orderId, '2026-10-12T10:00:00.000Z');
    ms().setLayerIncluded(windowId, layer().id, false);
    expect(layer().included).toBe(true);
  });
});
