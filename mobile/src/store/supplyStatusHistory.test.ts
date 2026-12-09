import { carrySupplyStatuses } from '@shared/domain/supplyStatus';
import { useMeasurementStore } from './measurementStore';

// Teslim Revize AK4: geri al / ileri al ürün durumunu ezmez.

const BOX = 412;
const ms = () => useMeasurementStore.getState();
const order = () => ms().orders.find((candidate) => candidate.id === orderId)!;
const win = () => ms().rooms[0].windows[0];

let orderId: string;
let tulId: string;
let gunId: string;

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
});

const layer = (id: string) => win().productLayers.find((candidate) => candidate.id === id)!;

describe('geri al / ileri al ve ürün durumu', () => {
  it('durum değişti + undo: durum korunur, ölçü geri döner; redo aynı', () => {
    ms().setProductSize(win().id, tulId, 'height', 250);
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: tulId }, 'in_shop');
    ms().undo();
    expect(layer(tulId)).toMatchObject({ height: null, supplyStatus: 'in_shop' });
    expect(ms().rooms).toBe(order().rooms);
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: tulId }, 'ordered');
    ms().redo();
    expect(layer(tulId)).toMatchObject({ height: 250, supplyStatus: 'ordered' });
  });

  it('ek kalem durumu da korunur', () => {
    ms().addLayerAddon(win().id, tulId, { name: 'Motor', unit: 'adet', quantity: 1, unitPrice: null });
    ms().setProductSize(win().id, tulId, 'height', 250);
    const addonId = layer(tulId).addons[0].id;
    ms().setSupplyStatus(orderId, { kind: 'addon', layerId: tulId, addonId }, 'in_production');
    ms().undo();
    expect((layer(tulId) as { height: number | null }).height).toBeNull();
    expect(layer(tulId).addons[0].supplyStatus).toBe('in_production');
  });

  it('silinmiş katman undo ile geri gelince snapshot durumunu taşır', () => {
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: gunId }, 'ordered');
    ms().removeProductLayer(win().id, gunId);
    expect(win().productLayers.map((candidate) => candidate.id)).toEqual([tulId]);
    ms().undo();
    expect(layer(gunId).supplyStatus).toBe('ordered');
    // Başka katmanın durumu da korunur.
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: tulId }, 'in_shop');
    ms().setProductSize(win().id, tulId, 'height', 200);
    ms().undo();
    expect(layer(tulId).supplyStatus).toBe('in_shop');
  });

  it('aksesuar oda dışında: etkilenmez', () => {
    const itemId = ms().addOrderItem(orderId, { name: 'Korniş', quantity: 1, unit: 'mt', unitPrice: 5 })!;
    ms().setProductSize(win().id, tulId, 'height', 250);
    ms().setSupplyStatus(orderId, { kind: 'item', itemId }, 'in_shop');
    ms().undo();
    expect(order().items[0].supplyStatus).toBe('in_shop');
  });
});

describe('carrySupplyStatuses', () => {
  it('değişiklik yoksa aynı nesne', () => {
    const room = ms().rooms[0];
    expect(carrySupplyStatuses(room, room)).toBe(room);
    ms().setProductSize(win().id, tulId, 'height', 250);
    expect(carrySupplyStatuses(room, ms().rooms[0])).toBe(room);
  });

  it('değişen yalnız ilgili alt ağacı yeniler', () => {
    const before = ms().rooms[0];
    ms().setSupplyStatus(orderId, { kind: 'layer', layerId: gunId }, 'ordered');
    const carried = carrySupplyStatuses(before, ms().rooms[0]);
    expect(carried).not.toBe(before);
    expect(carried.windows[0].productLayers[0]).toBe(before.windows[0].productLayers[0]);
    expect(carried.windows[0].productLayers[1].supplyStatus).toBe('ordered');
  });
});
