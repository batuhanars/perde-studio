import { REFERENCE_WINDOW_BOX_DP as BOX } from '../drawing/windowBox';
import { createMechanical, createTul } from './product';
import { addNamedRoom, applyQuickKey, copyWindowInRoom, nextQuickField, uniqueRoomName, type QuickField } from './quickMeasure';
import { parseNum } from './measurement';
import type { Room, StorLayer } from './types';

const salon = (): Room[] => addNamedRoom([], 'Salon', BOX)!.rooms;
const type = (keys: string[]) => keys.reduce((text, key) => applyQuickKey(text, key), '');

describe('oda', () => {
  it('adıyla ve Duvar · Cam · Duvar bir boş pencereyle doğar', () => {
    const added = addNamedRoom([], ' Salon ', BOX)!;
    expect(added.rooms.map((r) => r.name)).toEqual(['Salon']);
    expect(added.rooms[0].windows.map((w) => w.id)).toEqual([added.windowId]);
    expect(added.rooms[0].windows[0].widthSegments.map((s) => [s.kind, s.width])).toEqual([['wall', null], ['glass', null], ['wall', null]]);
  });
  it('aynı ad sıra alır, boş ad eklenmez', () => {
    expect(uniqueRoomName('Salon', ['Salon', 'Salon 2'])).toBe('Salon 3');
    expect(addNamedRoom([], '  ', BOX)).toBeNull();
    expect(addNamedRoom(salon(), 'Mutfak', BOX)!.rooms.map((r) => r.sortIndex)).toEqual([0, 1]);
  });
});

describe('aynısından', () => {
  function source(): Room[] {
    const rooms = salon();
    const win = rooms[0].windows[0];
    const glass = win.widthSegments[1];
    const stor: StorLayer = { ...(createMechanical('stor', glass.id) as StorLayer), supplyStatus: 'ordered', note: 'ürün notu' };
    const filled = {
      ...win,
      leftHeight: 260,
      note: 'pencere notu',
      widthSegments: win.widthSegments.map((s) => ({ ...s, width: 50, note: 'x' })),
      productLayers: [createTul(), stor],
    };
    return [{ ...rooms[0], windows: [filled] }];
  }
  it('ölçü ve perdeleri yeni kimliklerle sona kopyalar, kaynağa dokunmaz', () => {
    const rooms = source();
    const before = JSON.stringify(rooms);
    const result = copyWindowInRoom(rooms, rooms[0].windows[0].id, BOX);
    const [from, copy] = result.rooms[0].windows;
    expect(JSON.stringify(rooms)).toBe(before);
    expect(copy.id).toBe(result.windowId);
    expect(copy.sortIndex).toBe(1);
    expect(copy.canvasPosition).not.toEqual(from.canvasPosition);
    expect(copy.widthSegments.map((s) => s.width)).toEqual([50, 50, 50]);
    expect([copy.leftHeight, copy.rightHeight]).toEqual([260, null]);
    const ids = (w: typeof from) => [w.id, ...w.widthSegments.map((s) => s.id), ...w.productLayers.map((l) => l.id)];
    expect(ids(copy).some((id) => ids(from).includes(id))).toBe(false);
  });
  it('mekanik kendi camına bağlanır; not ve ürün durumu taşınmaz', () => {
    const rooms = source();
    const copy = copyWindowInRoom(rooms, rooms[0].windows[0].id, BOX).rooms[0].windows[1];
    const stor = copy.productLayers[1] as StorLayer;
    expect(stor.segmentId).toBe(copy.widthSegments[1].id);
    expect([stor.supplyStatus, stor.note, copy.note, copy.widthSegments[0].note]).toEqual(['not_ordered', null, null, null]);
  });
  it('pencere yoksa değişiklik yok', () => {
    const rooms = salon();
    expect(copyWindowInRoom(rooms, 'yok', BOX)).toEqual({ rooms, windowId: null });
  });
});

it('alan sırası: parçalar, sol, sağ, bitti', () => {
  const win = salon()[0].windows[0];
  let field: QuickField = { kind: 'width', segmentId: win.widthSegments[0].id };
  const seen: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    field = nextQuickField(win, field);
    seen.push(field.kind === 'height' ? field.side : field.kind);
  }
  expect(seen).toEqual(['width', 'width', 'left', 'right', 'done', 'done']);
});

describe('tuş takımı', () => {
  it('rakam, 00, virgül, sil', () => {
    expect(type(['1', '2', '0', ',', '5'])).toBe('120,5');
    expect(parseNum(type(['1', '2', '0', ',', '5']))).toBe(120.5);
    expect(type(['3', '00', 'back'])).toBe('30');
  });
  it('baştaki sıfır, baştaki ve ikinci virgül, fazla hane yazılmaz', () => {
    expect(type(['0', ',', '4', '5', ',', '5', '5', ','])).toBe('45,5');
    expect(type(['1', '2', '3', '4', '5'])).toBe('1234');
  });
});
