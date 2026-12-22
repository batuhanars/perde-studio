import { defaultShopSettings } from '@shared/domain/catalog';
import type { Room } from '@shared/domain/types';
import { recomputeWindowQuantities } from '@shared/domain/quantity';
import { updateOrderRooms, withUpdatedRooms } from '@shared/domain/roomTree';
import { setSegmentKindInRooms, setSegmentWidthInRooms, setWindowHeightInRooms } from '@shared/domain/windowEdits';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

/**
 * Web D4a1: pencere sayı eylemleri shared'a taşındı. Her eylem için tablet store sonucu, aynı başlangıç
 * odalarına uygulanan saf fonksiyonla birebir aynı olmalı (tablet davranışı değişmez).
 */
const BOX = 412;
const ms = () => useMeasurementStore.getState();
const catalog = () => ({ pleatTypes: useCatalogStore.getState().pleatTypes, settings: useCatalogStore.getState().settings });
const win = () => ms().rooms.find((r) => r.id === ms().selectedRoomId)!.windows[0];

let orderId: string;

beforeEach(() => {
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], settings: defaultShopSettings() });
  useMeasurementStore.setState({
    orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null,
    selectedWindowId: null, historyByRoom: {}, editingNote: null, editingRoomId: null,
    editingRoomDraft: '', editingRoomSelectAll: false,
  });
  useCatalogStore.getState().addPleatType("3'lü", '3');
  useCatalogStore.getState().setFabricAllowance(20);
  orderId = ms().createOrder('c1');
  ms().addRoom();
  ms().addWindow(BOX);
});

/** Başlangıç odalarını alır, store eylemini çalıştırır, sonucu saf fonksiyonla karşılaştırır. */
function expectSame(act: () => void, pure: (rooms: Room[]) => Room[]) {
  const before = ms().rooms;
  act();
  expect(ms().rooms).toEqual(pure(before));
}

describe('pencere sayı eylemleri: store ↔ shared eşdeğerliği', () => {
  it('setWindowHeight sol ve sağ, değer ve null', () => {
    const id = win().id;
    expectSame(() => ms().setWindowHeight(id, 'left', 210), (r) => setWindowHeightInRooms(r, id, 'left', 210));
    expectSame(() => ms().setWindowHeight(id, 'right', 195.5), (r) => setWindowHeightInRooms(r, id, 'right', 195.5));
    expectSame(() => ms().setWindowHeight(id, 'left', null), (r) => setWindowHeightInRooms(r, id, 'left', null));
  });

  it('setWindowHeight aynı değer no-op: aynı rooms referansı', () => {
    const id = win().id;
    const before = ms().rooms;
    expect(setWindowHeightInRooms(before, id, 'left', win().leftHeight)).toBe(before);
  });

  it('setSegmentWidth otomatik miktarı yeniler (tül + pile)', () => {
    const id = win().id;
    ms().addTul(id);
    ms().setLayerPleat(id, win().productLayers[0].id, useCatalogStore.getState().pleatTypes[0].id);
    for (const other of win().widthSegments.slice(1)) ms().setSegmentWidth(id, other.id, 50);
    const segment = win().widthSegments[0].id;
    expectSame(() => ms().setSegmentWidth(id, segment, 317), (r) => setSegmentWidthInRooms(r, id, segment, 317, catalog()));
    expect(win().productLayers[0].pricing.quantity).not.toBeNull();
    expectSame(() => ms().setSegmentWidth(id, segment, null), (r) => setSegmentWidthInRooms(r, id, segment, null, catalog()));
  });

  it('setSegmentWidth elle girilmiş miktara dokunmaz', () => {
    const id = win().id;
    ms().addTul(id);
    ms().setLayerQuantity(id, win().productLayers[0].id, 7);
    const segment = win().widthSegments[0].id;
    expectSame(() => ms().setSegmentWidth(id, segment, 200), (r) => setSegmentWidthInRooms(r, id, segment, 200, catalog()));
    expect(win().productLayers[0].pricing.quantity).toBe(7);
  });

  it('setSegmentKind cam → duvar ve duvar → cam (mekanik ve fon taşıması dahil)', () => {
    const id = win().id;
    const glass = win().widthSegments.find((s) => s.kind === 'glass')!;
    ms().addMechanical(id, 'stor');
    ms().addFon(id, 'left');
    expectSame(() => ms().setSegmentKind(id, glass.id, 'wall'), (r) => setSegmentKindInRooms(r, id, glass.id, 'wall'));
    expectSame(() => ms().setSegmentKind(id, glass.id, 'glass'), (r) => setSegmentKindInRooms(r, id, glass.id, 'glass'));
  });

  it('setSegmentKind aynı tip no-op: aynı rooms referansı', () => {
    const id = win().id;
    const seg = win().widthSegments[0];
    const before = ms().rooms;
    expect(setSegmentKindInRooms(before, id, seg.id, seg.kind)).toBe(before);
  });

  it('kilitli siparişte store yazmaz', () => {
    const id = win().id;
    ms().lockOrder(orderId, '2026-12-19T10:00:00.000Z');
    const before = ms().rooms;
    ms().setWindowHeight(id, 'left', 150);
    ms().setSegmentWidth(id, win().widthSegments[0].id, 100);
    ms().setSegmentKind(id, win().widthSegments[0].id, 'glass');
    expect(ms().rooms).toBe(before);
  });
});

describe('roomTree ve quantity (shared)', () => {
  it('withUpdatedRooms updateOrderRooms ile aynı sonucu verir', () => {
    const order = ms().orders[0];
    const id = win().id;
    const updater = (rooms: Room[]) => setWindowHeightInRooms(rooms, id, 'left', 123);
    expect(withUpdatedRooms(order, updater)).toEqual(updateOrderRooms([order], order.id, updater)[0]);
  });

  it('withUpdatedRooms no-op ise aynı sipariş referansını döner', () => {
    const order = ms().orders[0];
    expect(withUpdatedRooms(order, (rooms) => rooms)).toBe(order);
  });

  it('recomputeWindowQuantities bilinmeyen pencerede after döner', () => {
    const rooms = ms().rooms;
    expect(recomputeWindowQuantities(rooms, rooms, 'yok', catalog())).toBe(rooms);
  });
});
