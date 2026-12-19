import { defaultShopSettings } from './catalog';
import { newOrder } from './order';
import { createFon, createMechanical, createTul } from './product';
import type { QuantityCatalog } from './quantity';
import type { Room, Window } from './types';
import { createSegment, createWindow } from './window';
import { orderChangeRows } from '../sync/orderRowsDiff';
import { buildPushPayloadFromRows } from '../sync/pushPayload';
import { REFERENCE_WINDOW_BOX_DP } from '../drawing/windowBox';
import {
  addRoomToRooms,
  addSegmentInRooms,
  addWindowToRoom,
  markMeasuring,
  markOrderMeasuring,
  moveSegmentInRooms,
  nextRoomName,
  normalizeRoomName,
  removeRoomFromRooms,
  removeSegmentInRooms,
  removeWindowFromRooms,
  renameRoomInRooms,
  roomHasContent,
  segmentHasContent,
  windowHasContent,
} from './structureEdits';

const catalog: QuantityCatalog = { pleatTypes: [], settings: defaultShopSettings() };
const room = (id: string, name: string, windows: Window[] = [], sortIndex = 0): Room => ({ id, sortIndex, name, windows });
const emptyWindow = (): Window => createWindow([]);
const win = (rooms: Room[]) => rooms[0].windows[0];

describe('oda adı', () => {
  it('normalizeRoomName kırpar, boşta null, kısaltma noktasını korur', () => {
    expect(normalizeRoomName('  S1 ')).toBe('S1');
    expect(normalizeRoomName('B.Ç.O')).toBe('B.Ç.O');
    expect(normalizeRoomName('   ')).toBeNull();
  });
  it('nextRoomName en büyük numaranın bir fazlası (silme sonrası çakışmaz)', () => {
    expect(nextRoomName([])).toBe('Oda 1');
    expect(nextRoomName(['Oda 1', 'Oda 3', 'Salon'])).toBe('Oda 4');
  });
});

describe('oda ekle / adlandır / sil', () => {
  it('addRoomToRooms sona Oda N ekler, sıra kesintisiz, kimlik döner', () => {
    const first = addRoomToRooms([]);
    expect(first.rooms).toEqual([{ id: first.roomId, sortIndex: 0, name: 'Oda 1', windows: [] }]);
    const second = addRoomToRooms(first.rooms);
    expect(second.rooms.map((r) => [r.sortIndex, r.name])).toEqual([[0, 'Oda 1'], [1, 'Oda 2']]);
    expect(second.rooms[0]).toBe(first.rooms[0]);
  });
  it('removeRoomFromRooms odayı çıkarır ve kalanları yeniden numaralar', () => {
    const rooms = [room('a', 'A', [], 0), room('b', 'B', [], 1), room('c', 'C', [], 2)];
    expect(removeRoomFromRooms(rooms, 'b').map((r) => [r.id, r.sortIndex])).toEqual([['a', 0], ['c', 1]]);
  });
  it('renameRoomInRooms normalize eder, boş adı reddeder, aynı adda referansı korur', () => {
    const rooms = [room('a', 'A')];
    expect(renameRoomInRooms(rooms, 'a', '  Salon ')[0].name).toBe('Salon');
    expect(renameRoomInRooms(rooms, 'a', '   ')).toBe(rooms);
    expect(renameRoomInRooms(rooms, 'a', 'A')).toBe(rooms);
    expect(renameRoomInRooms(rooms, 'yok', 'X')).toBe(rooms);
  });
});

describe('sipariş durumu', () => {
  const draft = newOrder({ id: 'o', customerId: 'c', number: 1, orderDate: '2026-12-01T10:00:00.000Z' });
  it('taslak ölçü alınıyora geçer, geri dönmez, başka durum değişmez', () => {
    expect(markMeasuring(draft).status).toBe('measuring');
    const measuring = { ...draft, status: 'measuring' as const };
    expect(markMeasuring(measuring)).toBe(measuring);
    expect(markOrderMeasuring([draft], 'baska')[0]).toBe(draft);
    expect(markOrderMeasuring([draft], null)).toEqual([draft]);
  });
});

describe('pencere ekle / sil', () => {
  it('addWindowToRoom Duvar·Cam·Duvar ekler, ikincisi birincinin yanına yerleşir', () => {
    const one = addWindowToRoom([room('a', 'A')], 'a', REFERENCE_WINDOW_BOX_DP);
    expect(one.windowId).toBe(win(one.rooms).id);
    expect(win(one.rooms).widthSegments.map((s) => s.kind)).toEqual(['wall', 'glass', 'wall']);
    expect(win(one.rooms).canvasPosition).toEqual({ x: 0, y: 0 });
    const two = addWindowToRoom(one.rooms, 'a', REFERENCE_WINDOW_BOX_DP);
    expect(two.rooms[0].windows[1].canvasPosition.x).toBeGreaterThan(0);
    expect(two.rooms[0].windows[1].sortIndex).toBe(1);
  });
  it('olmayan odada aynı referans ve windowId null', () => {
    const rooms = [room('a', 'A')];
    expect(addWindowToRoom(rooms, 'yok', REFERENCE_WINDOW_BOX_DP)).toEqual({ rooms, windowId: null });
  });
  it('removeWindowFromRooms pencereyi çıkarır, kalanları numaralar', () => {
    const w1 = emptyWindow();
    const w2 = { ...emptyWindow(), sortIndex: 1 };
    const next = removeWindowFromRooms([room('a', 'A', [w1, w2])], w1.id);
    expect(next[0].windows.map((w) => [w.id, w.sortIndex])).toEqual([[w2.id, 0]]);
  });
});

describe('parça ekle / sil / taşı', () => {
  const base = () => [room('a', 'A', [emptyWindow()])];
  it('addSegmentInRooms sona parça ekler (genişlik null)', () => {
    const rooms = base();
    const next = addSegmentInRooms(rooms, win(rooms).id, 'wall', catalog);
    expect(win(next).widthSegments).toHaveLength(4);
    expect(win(next).widthSegments[3]).toMatchObject({ kind: 'wall', sortIndex: 3, width: null });
  });
  it('ilk cam gelince camsız mekanik ona bağlanır', () => {
    const w = emptyWindow();
    const noGlass = { ...w, widthSegments: [createSegment('wall', 0)], productLayers: [createMechanical('stor')] };
    const next = addSegmentInRooms([room('a', 'A', [noGlass])], noGlass.id, 'glass', catalog);
    const glass = win(next).widthSegments[1];
    expect(win(next).productLayers[0]).toMatchObject({ segmentId: glass.id });
  });
  it('removeSegmentInRooms bağlı mekaniği komşu cama taşır, fonu kenara döndürür', () => {
    const w = emptyWindow();
    const [wall1, glass, wall2] = w.widthSegments;
    const glass2 = { ...createSegment('glass', 3) };
    const mech = { ...createMechanical('stor'), segmentId: glass2.id };
    const fon = createFon('left', wall2.id);
    const full = { ...w, widthSegments: [wall1, glass, wall2, glass2], productLayers: [mech, fon] };
    const afterGlass = removeSegmentInRooms([room('a', 'A', [full])], full.id, glass2.id, catalog);
    expect(win(afterGlass).widthSegments).toHaveLength(3);
    expect(win(afterGlass).productLayers.find((l) => l.type === 'stor')).toMatchObject({ segmentId: glass.id });
    const afterWall = removeSegmentInRooms(afterGlass, full.id, wall2.id, catalog);
    expect(win(afterWall).productLayers.find((l) => l.type === 'fon')).toMatchObject({ segmentId: null });
    expect(win(afterWall).widthSegments.map((s) => s.sortIndex)).toEqual([0, 1]);
  });
  it('removeSegmentInRooms olmayan parçada aynı referans', () => {
    const rooms = base();
    expect(removeSegmentInRooms(rooms, win(rooms).id, 'yok', catalog)).toBe(rooms);
  });
  it('otomatik miktar: parça silinince toplam değişir, tül miktarı yeniden hesaplanır', () => {
    const pleat = { id: 'p', sortIndex: 0, name: '3 pile', ratio: 3, archivedAt: null };
    const tul = createTul();
    const w = emptyWindow();
    const sized = {
      ...w,
      widthSegments: w.widthSegments.map((s) => ({ ...s, width: 100 })),
      productLayers: [{ ...tul, pricing: { ...tul.pricing, pleatTypeId: 'p' } }],
    };
    const settings = { ...defaultShopSettings(), fabricAllowanceCm: 20 };
    const next = removeSegmentInRooms([room('a', 'A', [sized])], sized.id, sized.widthSegments[0].id, { pleatTypes: [pleat], settings });
    expect(win(next).productLayers[0].pricing.quantity).not.toBeNull(); // 200 cm × 3 + pay
  });
  it('moveSegmentInRooms yukarı/aşağı yer değiştirir, uçlarda no-op', () => {
    const rooms = base();
    const [s0, s1, s2] = win(rooms).widthSegments;
    const up = moveSegmentInRooms(rooms, win(rooms).id, s1.id, 'up');
    expect(win(up).widthSegments.map((s) => s.id)).toEqual([s1.id, s0.id, s2.id]);
    expect(win(up).widthSegments.map((s) => s.sortIndex)).toEqual([0, 1, 2]);
    const down = moveSegmentInRooms(rooms, win(rooms).id, s1.id, 'down');
    expect(win(down).widthSegments.map((s) => s.id)).toEqual([s0.id, s2.id, s1.id]);
    expect(moveSegmentInRooms(rooms, win(rooms).id, s0.id, 'up')).toBe(rooms);
    expect(moveSegmentInRooms(rooms, win(rooms).id, s2.id, 'down')).toBe(rooms);
    expect(moveSegmentInRooms(rooms, win(rooms).id, 'yok', 'down')).toBe(rooms);
  });
});

describe('dolu mu', () => {
  it('oda: penceresi varsa dolu', () => {
    expect(roomHasContent(room('a', 'A'))).toBe(false);
    expect(roomHasContent(room('a', 'A', [emptyWindow()]))).toBe(true);
  });
  it('pencere: boş doğan pencere boş; ölçü, ürün ya da not (parça notu dahil) doluluk sayılır', () => {
    const w = emptyWindow();
    expect(windowHasContent(w)).toBe(false);
    expect(windowHasContent({ ...w, leftHeight: 200 })).toBe(true);
    expect(windowHasContent({ ...w, rightHeight: 200 })).toBe(true);
    expect(windowHasContent({ ...w, widthSegments: [{ ...w.widthSegments[0], width: 80 }, ...w.widthSegments.slice(1)] })).toBe(true);
    expect(windowHasContent({ ...w, productLayers: [createTul()] })).toBe(true);
    expect(windowHasContent({ ...w, note: 'x' })).toBe(true);
    expect(windowHasContent({ ...w, note: '  ' })).toBe(false);
    expect(windowHasContent({ ...w, widthSegments: [{ ...w.widthSegments[0], note: 'not' }, ...w.widthSegments.slice(1)] })).toBe(true);
  });
  it('parça: genişlik, not, bağlı mekanik ya da fon doluluk sayılır', () => {
    const w = emptyWindow();
    const [wall, glass] = w.widthSegments;
    expect(segmentHasContent(w, wall.id)).toBe(false);
    expect(segmentHasContent(w, 'yok')).toBe(false);
    expect(segmentHasContent({ ...w, widthSegments: [{ ...wall, width: 10 }, glass] }, wall.id)).toBe(true);
    expect(segmentHasContent({ ...w, widthSegments: [{ ...wall, note: 'n' }, glass] }, wall.id)).toBe(true);
    expect(segmentHasContent({ ...w, productLayers: [{ ...createMechanical('stor'), segmentId: glass.id }] }, glass.id)).toBe(true);
    expect(segmentHasContent({ ...w, productLayers: [createFon('left', wall.id)] }, wall.id)).toBe(true);
    expect(segmentHasContent({ ...w, productLayers: [createFon('left', wall.id)] }, glass.id)).toBe(false);
  });
});

describe('yazma yolu: yapı değişikliği orderChangeRows ile gider', () => {
  const base = newOrder({ id: 'o1', customerId: 'c1', number: 1, orderDate: '2026-12-01T10:00:00.000Z' });
  it('yeni oda + pencere insert, silinince tombstone (oda adı boşaltılır)', () => {
    const added = addWindowToRoom(addRoomToRooms([]).rooms, 'x', 1);
    expect(added.windowId).toBeNull();
    const r = addRoomToRooms([]);
    const w = addWindowToRoom(r.rooms, r.roomId, REFERENCE_WINDOW_BOX_DP);
    const withStructure = { ...base, rooms: w.rooms };
    const insert = buildPushPayloadFromRows(orderChangeRows(base, withStructure));
    expect(insert.ok && insert.payload.tables.rooms).toHaveLength(1);
    expect(insert.ok && insert.payload.tables.windows).toHaveLength(1);
    expect(insert.ok && insert.payload.tables.width_segments).toHaveLength(3);
    const removed = buildPushPayloadFromRows(orderChangeRows(withStructure, { ...base, rooms: removeWindowFromRooms(w.rooms, w.windowId!) }));
    expect(removed.ok && removed.payload.tables.windows).toEqual([expect.objectContaining({ id: w.windowId, deleted: true })]);
    expect(removed.ok && removed.payload.tables.width_segments).toHaveLength(3);
    const roomGone = buildPushPayloadFromRows(orderChangeRows(withStructure, { ...base, rooms: removeRoomFromRooms(w.rooms, r.roomId) }));
    expect(roomGone.ok && roomGone.payload.tables.rooms).toEqual([{ id: r.roomId, name: '', deleted: true }]);
  });
});
