import { buildContractSnapshot } from '@shared/domain/contract';
import type { Signature } from '@shared/domain/signature';
import { orderSupplyCounts } from '@shared/domain/supplyStatus';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

// Teslim Revize AK: ürün durumu store eylemleri.

const BOX = 412;
const T0 = '2026-11-05T10:00:00.000Z';
const SIG: Signature = { width: 1000, height: 400, strokes: [[0, 0, 300, 0]] };

const ms = () => useMeasurementStore.getState();
const cat = () => useCatalogStore.getState();
const order = () => ms().orders.find((candidate) => candidate.id === orderId)!;
const win = () => ms().rooms[0].windows[0];

let orderId: string;
let tulId: string;
let gunId: string;
let addonId: string;
let itemId: string;
let giftId: string;

beforeEach(() => {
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
  orderId = ms().createOrder('c1');
  ms().addRoom();
  ms().addWindow(BOX);
  ms().addTul(win().id);
  ms().addGuneslik(win().id);
  tulId = win().productLayers[0].id;
  gunId = win().productLayers[1].id;
  ms().addLayerAddon(win().id, tulId, { name: 'Motor', unit: 'adet', quantity: 1, unitPrice: null });
  addonId = win().productLayers[0].addons[0].id;
  itemId = ms().addOrderItem(orderId, { name: 'Korniş', quantity: 2, unit: 'mt', unitPrice: 50 })!;
  giftId = ms().addOrderItem(orderId, { name: 'Halka', quantity: 10, unit: 'adet', unitPrice: 0 })!;
});

const layer = (id: string) => order().rooms[0].windows[0].productLayers.find((candidate) => candidate.id === id)!;

describe('setSupplyStatus', () => {
  it('yeni satırlar not_ordered doğar: katman, ek kalem, aksesuar, hediye', () => {
    expect(layer(tulId).supplyStatus).toBe('not_ordered');
    expect(layer(tulId).addons[0].supplyStatus).toBe('not_ordered');
    expect(order().items.map((item) => item.supplyStatus)).toEqual(['not_ordered', 'not_ordered']);
  });

  it('üç hedef türü: katman, ek kalem, aksesuar', () => {
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: tulId }, 'ordered');
    ms().setSupplyStatus(orderId, { kind: 'addon', layerId: tulId, addonId }, 'in_production');
    ms().setSupplyStatus(orderId, { kind: 'item', itemId }, 'in_shop');
    expect(layer(tulId).supplyStatus).toBe('ordered');
    expect(layer(tulId).addons[0].supplyStatus).toBe('in_production');
    expect(layer(gunId).supplyStatus).toBe('not_ordered');
    expect(order().items.find((item) => item.id === itemId)!.supplyStatus).toBe('in_shop');
    expect(order().items.find((item) => item.id === giftId)!.supplyStatus).toBe('not_ordered');
  });

  it('seçili siparişin rooms kopyası da güncellenir (ölçü ekranı eski durumu görmez)', () => {
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: gunId }, 'in_shop');
    expect(ms().rooms).toBe(order().rooms);
    expect(win().productLayers[1].supplyStatus).toBe('in_shop');
  });

  it('bulunamayan hedef ve aynı değer no-op: orders referansı değişmez', () => {
    const before = ms().orders;
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: 'yok' }, 'ordered');
    ms().setSupplyStatus(orderId, { kind: 'addon', layerId: tulId, addonId: 'yok' }, 'ordered');
    ms().setSupplyStatus(orderId, { kind: 'addon', layerId: 'yok', addonId }, 'ordered');
    ms().setSupplyStatus(orderId, { kind: 'item', itemId: 'yok' }, 'ordered');
    ms().setSupplyStatus('yok', { kind: 'layer', layerId: tulId }, 'ordered');
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: tulId }, 'not_ordered');
    ms().setSupplyStatus(orderId, { kind: 'item', itemId }, 'not_ordered');
    expect(ms().orders).toBe(before);
  });

  it('değişmeyen satırların referansı korunur', () => {
    const gunBefore = layer(gunId);
    const itemBefore = order().items.find((item) => item.id === giftId);
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: tulId }, 'ordered');
    expect(layer(gunId)).toBe(gunBefore);
    expect(order().items.find((item) => item.id === giftId)).toBe(itemBefore);
  });

  it('aksesuar düzenlemesi durumu korur', () => {
    ms().setSupplyStatus(orderId, { kind: 'item', itemId }, 'ordered');
    ms().updateOrderItem(orderId, itemId, { name: 'Korniş 2', quantity: 3, unit: 'mt', unitPrice: 60 });
    expect(order().items.find((item) => item.id === itemId)).toMatchObject({ name: 'Korniş 2', supplyStatus: 'ordered' });
  });

  it('kilitli ve imzalı siparişte de çalışır; sözleşme nesnesi değişmez; başka düzenleme hâlâ kapalı', () => {
    ms().lockOrder(orderId, T0);
    const snapshot = buildContractSnapshot({
      order: order(),
      customer: { name: 'Kazım', address: null, phone: null },
      shop: cat().settings,
      clauses: [],
      fabrics: [],
      pleatTypes: [],
    });
    expect(ms().signContract(orderId, 'customer', SIG, snapshot, T0)).toBe(true);
    const contract = order().contract;

    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: tulId }, 'in_production');
    ms().setSupplyStatus(orderId, { kind: 'addon', layerId: tulId, addonId }, 'ordered');
    ms().setSupplyStatus(orderId, { kind: 'item', itemId }, 'in_shop');
    expect(layer(tulId).supplyStatus).toBe('in_production');
    expect(layer(tulId).addons[0].supplyStatus).toBe('ordered');
    expect(order().items.find((item) => item.id === itemId)!.supplyStatus).toBe('in_shop');
    expect(order().contract).toBe(contract);
    expect(order().lockedAt).toBe(T0);

    ms().setOrderNote(orderId, 'yeni not');
    expect(order().note).toBeNull();
    expect(ms().addOrderItem(orderId, { name: 'Ray', quantity: 1, unit: 'adet', unitPrice: 1 })).toBeNull();
  });

  it('kilit açılıp kapanınca durum korunur', () => {
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: tulId }, 'ordered');
    ms().lockOrder(orderId, T0);
    ms().unlockOrder(orderId);
    ms().lockOrder(orderId, T0);
    expect(layer(tulId).supplyStatus).toBe('ordered');
  });
});

describe('markAllOrdered', () => {
  it('yalnız not_ordered olanları ordered yapar; ileri durumlar geri alınmaz', () => {
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: gunId }, 'in_production');
    ms().setSupplyStatus(orderId, { kind: 'item', itemId }, 'in_shop');
    ms().markAllOrdered(orderId);
    expect(layer(tulId).supplyStatus).toBe('ordered');
    expect(layer(tulId).addons[0].supplyStatus).toBe('ordered');
    expect(layer(gunId).supplyStatus).toBe('in_production');
    expect(order().items.find((item) => item.id === itemId)!.supplyStatus).toBe('in_shop');
    expect(order().items.find((item) => item.id === giftId)!.supplyStatus).toBe('ordered');
    expect(orderSupplyCounts(order())).toMatchObject({ not_ordered: 0, ordered: 3, in_production: 1, in_shop: 1 });
  });

  it('dahil olmayan katmana ve ek kalemine dokunmaz', () => {
    ms().setLayerIncluded(win().id, tulId, false);
    ms().markAllOrdered(orderId);
    expect(layer(tulId).supplyStatus).toBe('not_ordered');
    expect(layer(tulId).addons[0].supplyStatus).toBe('not_ordered');
    expect(layer(gunId).supplyStatus).toBe('ordered');
  });

  it('yapılacak bir şey yoksa no-op; kilitli siparişte de çalışır', () => {
    ms().markAllOrdered(orderId);
    const before = ms().orders;
    ms().markAllOrdered(orderId);
    expect(ms().orders).toBe(before);

    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: gunId }, 'not_ordered');
    ms().lockOrder(orderId, T0);
    ms().markAllOrdered(orderId);
    expect(layer(gunId).supplyStatus).toBe('ordered');
  });
});
