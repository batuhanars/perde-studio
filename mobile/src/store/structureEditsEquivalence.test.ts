import { defaultShopSettings } from '@shared/domain/catalog';
import {
  addRoomToRooms, addSegmentInRooms, addWindowToRoom, moveSegmentInRooms, removeRoomFromRooms,
  removeSegmentInRooms, renameRoomInRooms,
} from '@shared/domain/structureEdits';
import type { Room } from '@shared/domain/types';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

/**
 * Web D4b1: yapı eylemleri shared'a taşındı. Her eylem için tablet store sonucu, aynı başlangıç odalarına uygulanan
 * saf fonksiyonla birebir aynı olmalı; kilitli sipariş yazmaz; ilk odada sipariş 'measuring' olur.
 */
const BOX = 412;
const ms = () => useMeasurementStore.getState();
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

function normalized(rooms: Room[], known: Set<string>): unknown {
  const seen = new Map<string, string>();
  const text = JSON.stringify(rooms).replace(UUID, (id) => {
    if (known.has(id)) return id;
    if (!seen.has(id)) seen.set(id, `<yeni-${seen.size + 1}>`);
    return seen.get(id)!;
  });
  return JSON.parse(text);
}

function expectSame(act: () => void, pure: (rooms: Room[]) => Room[]) {
  const before = ms().rooms;
  const known = new Set(JSON.stringify(before).match(UUID) ?? []);
  const expected = pure(before);
  act();
  expect(normalized(ms().rooms, known)).toEqual(normalized(expected, known));
}

let orderId: string;
const catalog = () => ({ pleatTypes: useCatalogStore.getState().pleatTypes, settings: useCatalogStore.getState().settings });

beforeEach(() => {
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], settings: defaultShopSettings() });
  useMeasurementStore.setState({
    orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null,
    selectedWindowId: null, historyByRoom: {}, editingNote: null, editingRoomId: null,
    editingRoomDraft: '', editingRoomSelectAll: false,
  });
  orderId = ms().createOrder('c1');
});

describe('oda: store ↔ shared', () => {
  it('addRoom, renameRoom, removeRoom aynı sonuç; ilk odada sipariş ölçü alınıyora geçer', () => {
    expect(ms().orders[0].status).toBe('draft');
    expectSame(() => ms().addRoom(), (r) => addRoomToRooms(r).rooms);
    expect(ms().orders.find((o) => o.id === orderId)!.status).toBe('measuring');
    expectSame(() => ms().addRoom(), (r) => addRoomToRooms(r).rooms);
    const [first, second] = ms().rooms;
    expectSame(() => ms().renameRoom(first.id, '  Salon '), (r) => renameRoomInRooms(r, first.id, '  Salon '));
    expectSame(() => ms().renameRoom(first.id, '   '), (r) => renameRoomInRooms(r, first.id, '   '));
    expectSame(() => ms().removeRoom(second.id), (r) => removeRoomFromRooms(r, second.id));
  });
  it('kilitli siparişte oda eklenmez/silinmez/adlandırılmaz', () => {
    ms().addRoom();
    const id = ms().rooms[0].id;
    ms().lockOrder(orderId, '2026-12-19T10:00:00.000Z');
    const before = ms().rooms;
    ms().addRoom();
    ms().renameRoom(id, 'Başka');
    ms().removeRoom(id);
    expect(ms().rooms).toBe(before);
  });
});

describe('pencere ve parça: store ↔ shared', () => {
  beforeEach(() => {
    ms().addRoom();
  });
  it('addWindow', () => {
    const roomId = ms().selectedRoomId!;
    expectSame(() => ms().addWindow(BOX), (r) => addWindowToRoom(r, roomId, BOX).rooms);
    expectSame(() => ms().addWindow(BOX), (r) => addWindowToRoom(r, roomId, BOX).rooms);
    expect(ms().selectedWindowId).toBe(ms().rooms[0].windows[1].id);
  });
  it('addSegment, moveSegmentUp/Down, removeSegment (mekanik bağlı camla)', () => {
    ms().addWindow(BOX);
    const winId = ms().rooms[0].windows[0].id;
    expectSame(() => ms().addSegment(winId, 'glass'), (r) => addSegmentInRooms(r, winId, 'glass', catalog()));
    ms().addMechanical(winId, 'stor');
    const segments = () => ms().rooms[0].windows[0].widthSegments;
    const mid = segments()[1].id;
    expectSame(() => ms().moveSegmentUp(winId, mid), (r) => moveSegmentInRooms(r, winId, mid, 'up'));
    expectSame(() => ms().moveSegmentDown(winId, mid), (r) => moveSegmentInRooms(r, winId, mid, 'down'));
    const glassWithMechanical = ms().rooms[0].windows[0].productLayers[0].type === 'stor'
      ? (ms().rooms[0].windows[0].productLayers[0] as { segmentId: string | null }).segmentId!
      : mid;
    expectSame(() => ms().removeSegment(winId, glassWithMechanical), (r) => removeSegmentInRooms(r, winId, glassWithMechanical, catalog()));
  });
  it('kilitli siparişte parça eklenmez (geçmiş de yazılmaz)', () => {
    ms().addWindow(BOX);
    const winId = ms().rooms[0].windows[0].id;
    ms().lockOrder(orderId, '2026-12-19T10:00:00.000Z');
    const before = ms().rooms;
    ms().addSegment(winId, 'wall');
    ms().removeWindow(winId);
    expect(ms().rooms).toBe(before);
  });
});
