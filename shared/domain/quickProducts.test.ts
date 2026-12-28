import { REFERENCE_WINDOW_BOX_DP as BOX } from '../drawing/windowBox';
import type { LayerEditCatalog } from './layerEdits';
import { setLayerPleatInRooms, setLayerUnitPriceInRooms } from './layerEdits';
import { windowMissing } from './missing';
import { addNamedRoom, AMOUNT_LIMITS, applyQuickKey } from './quickMeasure';
import {
  addQuickProduct,
  applyPricingInJob,
  jobPricingPeerIds,
  nextProductField,
  quickProductChipOf,
  quickProductChips,
  quickSizeSuggestions,
  toggleQuickProduct,
} from './quickProducts';
import type { Room, SegmentKind } from './types';

const catalog = {
  fabrics: [],
  productVariants: [],
  pleatTypes: [{ id: 'p', name: '3', ratio: 3, sortIndex: 0, archivedAt: null }],
  settings: { fabricAllowanceCm: 20 },
} as unknown as LayerEditCatalog;

/** İki oda, birer pencere: parçalar verilen tür ve genişlikte, yükseklik 260. */
function job(parts: [SegmentKind, number][] = [['wall', 30], ['glass', 120], ['wall', 30]]): Room[] {
  const rooms = addNamedRoom(addNamedRoom([], 'Salon', BOX)!.rooms, 'Mutfak', BOX)!.rooms;
  return rooms.map((room, r) => ({
    ...room,
    windows: room.windows.map((win) => ({
      ...win,
      leftHeight: 260,
      rightHeight: 260,
      widthSegments: parts.map(([kind, width], i) => ({ ...win.widthSegments[0], id: `${r}-${i}`, kind, width })),
    })),
  }));
}
const winOf = (rooms: Room[], room = 0) => rooms[room].windows[0];
const add = (rooms: Room[], key: string, room = 0) => addQuickProduct(rooms, winOf(rooms, room).id, key, catalog);
const count = (rooms: Room[], key: string) => quickProductChips(winOf(rooms)).find((chip) => chip.key === key)?.count;

describe('ürün çipleri', () => {
  it('kumaş, mekanik, diğer sırasında; orta fon yalnız iç duvarda', () => {
    expect(quickProductChips(winOf(job())).map((chip) => chip.label).slice(0, 5)).toEqual(['Tül', 'Sol Fon', 'Sağ Fon', 'Güneşlik', 'Stor']);
    const inner = job([['glass', 90], ['wall', 20], ['glass', 90]]);
    expect(quickProductChips(winOf(inner)).map((chip) => chip.label)).toContain('Orta Fon');
  });
  it('dokunuş ekler, ikinci dokunuş kaldırır; çift tek sayılır ve birlikte kalkar', () => {
    const before = job();
    const id = winOf(before).id;
    const added = toggleQuickProduct(before, id, 'tul_stor', catalog);
    expect(added.removed).toBeNull();
    expect(winOf(added.rooms).productLayers).toHaveLength(2);
    expect(count(added.rooms, 'tul_stor')).toBe(1);
    const removed = toggleQuickProduct(added.rooms, id, 'tul_stor', catalog);
    expect(removed.removed).toBe('Tül Stor');
    expect(winOf(removed.rooms).productLayers).toEqual([]);
  });
  it('orta fonun iki kanadı birlikte eklenir ve kalkar', () => {
    const rooms = job([['glass', 90], ['wall', 20], ['glass', 90]]);
    const id = winOf(rooms).id;
    const added = toggleQuickProduct(rooms, id, 'fon:0-1', catalog).rooms;
    expect(count(added, 'fon:0-1')).toBe(1);
    expect(count(added, 'fon:left')).toBe(0);
    expect(quickProductChipOf(winOf(added), winOf(added).productLayers[0])).toBeNull();
    expect(winOf(toggleQuickProduct(added, id, 'fon:0-1', catalog).rooms).productLayers).toEqual([]);
  });
  it('bir tane daha eklenir, dokunuş en sonuncuyu kaldırır; bilinmeyen anahtar değiştirmez', () => {
    const first = add(job(), 'stor');
    const second = add(first.rooms, 'stor');
    expect(count(second.rooms, 'stor')).toBe(2);
    const left = toggleQuickProduct(second.rooms, winOf(second.rooms).id, 'stor', catalog).rooms;
    expect(winOf(left).productLayers.map((l) => l.id)).toEqual([first.layerId]);
    expect(add(left, 'yok')).toEqual({ rooms: left, layerId: null });
  });
});

describe('ölçü önerisi', () => {
  const suggest = (rooms: Room[], key: string) => {
    const { rooms: next, layerId } = add(rooms, key);
    const win = winOf(next);
    return quickSizeSuggestions(win, win.productLayers.find((l) => l.id === layerId)!);
  };
  it('mekanikte cam ve toplam, fonda yükseklik, duvar kağıdında toplam, tülde yok', () => {
    expect(suggest(job(), 'stor')).toEqual([
      { kind: 'glass', width: 120, height: 260 },
      { kind: 'total', width: 180, height: 260 },
    ]);
    expect(suggest(job(), 'fon:left')).toEqual([{ kind: 'height', width: null, height: 260 }]);
    expect(suggest(job(), 'duvar_kagidi')).toEqual([{ kind: 'total', width: 180, height: 260 }]);
    expect(suggest(job(), 'tul')).toEqual([]);
  });
  it('ikinci stor kendi camını önerir; öneri kendiliğinden yazılmaz', () => {
    const rooms = add(job([['glass', 90], ['glass', 70]]), 'stor').rooms;
    expect(suggest(rooms, 'stor').map((s) => s.width)).toEqual([70, 160]);
    expect(windowMissing(winOf(rooms)).measurements).toBe(2);
  });
});

describe('işteki aynı türlere uygula', () => {
  it('başka odadaki tüle fiyat ve pile yazar, miktarı onun ölçüsünden hesaplar', () => {
    const a = add(job(), 'tul');
    const b = add(add(a.rooms, 'tul', 1).rooms, 'stor', 1);
    const id = winOf(b.rooms).id;
    const priced = setLayerUnitPriceInRooms(setLayerPleatInRooms(b.rooms, id, a.layerId!, 'p', catalog), id, a.layerId!, 100, catalog);
    const before = JSON.stringify(priced);
    const result = applyPricingInJob(priced, a.layerId!, catalog);
    expect(JSON.stringify(priced)).toBe(before);
    expect(result.count).toBe(1);
    const [tul, stor] = winOf(result.rooms, 1).productLayers;
    expect([tul.pricing.unitPrice, tul.pricing.pleatTypeId, tul.pricing.quantity]).toEqual([100, 'p', 5.6]);
    expect(stor.pricing.unitPrice).toBeNull();
    expect(result.rooms[0]).toBe(priced[0]);
  });
  it('kopyalanacak fiyat ya da eş yoksa değişmez', () => {
    const { rooms, layerId } = add(job(), 'tul');
    expect(applyPricingInJob(rooms, layerId!, catalog)).toEqual({ rooms, count: 0 });
    expect(jobPricingPeerIds(rooms, 'yok').size).toBe(0);
  });
});

it('alan sırası ve miktar/fiyat yazımı', () => {
  expect([nextProductField('stor', 'width'), nextProductField('rustik', 'width'), nextProductField('tul', 'height')]).toEqual(['height', null, null]);
  expect([nextProductField('tul', 'quantity'), nextProductField('tul', 'price')]).toEqual(['price', null]);
  const type = (keys: string[]) => keys.reduce((text, key) => applyQuickKey(text, key, AMOUNT_LIMITS), '');
  expect([type(['0', ',', '5', '5', '5']), type(['0', '7']), type(['00', '1']), type([...'1234567'])]).toEqual(['0,55', '7', '1', '123456']);
});
