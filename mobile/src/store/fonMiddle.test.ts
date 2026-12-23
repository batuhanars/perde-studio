import { defaultShopSettings } from '@shared/domain/catalog';
import { innerWalls, productLayerLabels } from '@shared/domain/product';
import type { FonLayer, ProductLayer, WidthSegment } from '@shared/domain/types';
import { FON_STACK_OFFSET_DP, fonOutline, productLayerPlacements, type SegmentRange } from '@shared/drawing/productLayerGeometry';
import { layersAtPoint } from '../drawing/productLayerHit';
import { loadAll } from '../persistence/loadAll';
import { migrate } from '../persistence/migrations';
import { createPersister } from '../persistence/persister';
import { openNodeDb } from '../persistence/testing/nodeDb';
import { useCatalogStore } from './catalogStore';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

/** Teslim Revize M6: fon sınırı ve orta fon. */
const BOX = 412;
const ms = () => useMeasurementStore.getState();

function resetStores() {
  useMeasurementStore.setState({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
  });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], settings: defaultShopSettings() });
  ms().createOrder('test-customer');
  ms().addRoom();
}

function win() {
  const room = ms().rooms.find((r) => r.id === ms().selectedRoomId)!;
  return room.windows[room.windows.length - 1];
}

const layers = () => win().productLayers;
const fons = () => layers().filter((layer): layer is FonLayer => layer.type === 'fon');

/** D · C · D · C · D pencere: tek iç duvar (üçüncü parça). */
function fiveSegmentWindow(): { windowId: string; wallId: string } {
  ms().addWindow(BOX);
  const windowId = win().id;
  ms().addSegment(windowId, 'glass');
  ms().addSegment(windowId, 'wall');
  return { windowId, wallId: win().widthSegments[2].id };
}

beforeEach(resetStores);

describe('addFonPair ile Orta (M6/3)', () => {
  it('iç duvarda tek eylemde iki fon: right sola, left sağa açılır, ikisi o duvara bağlı; geri al tek adım', () => {
    const { windowId, wallId } = fiveSegmentWindow();
    expect(innerWalls(win().widthSegments).map((s) => s.id)).toEqual([wallId]);
    const depth = ms().historyByRoom[ms().selectedRoomId!].past.length;

    ms().addFonPair(windowId, wallId);
    expect(fons().map((fon) => [fon.side, fon.segmentId])).toEqual([
      ['right', wallId],
      ['left', wallId],
    ]);
    expect(ms().historyByRoom[ms().selectedRoomId!].past.length).toBe(depth + 1);
    expect(productLayerLabels(layers())).toEqual(['Orta Fon · Sol', 'Orta Fon · Sağ']);

    ms().undo();
    expect(layers()).toHaveLength(0);
  });

  it('iç duvar olmayan parça (ilk/son duvar, cam, bilinmeyen id) yok sayılır, geçmişe girmez', () => {
    const { windowId } = fiveSegmentWindow();
    const depth = ms().historyByRoom[ms().selectedRoomId!].past.length;
    const segments = win().widthSegments;
    for (const id of [segments[0].id, segments[1].id, segments[4].id, 'yok']) ms().addFonPair(windowId, id);
    expect(layers()).toHaveLength(0);
    expect(ms().historyByRoom[ms().selectedRoomId!].past.length).toBe(depth);
  });

  it('Sol + Sağ (segmentId yok) iki kenar fonu ekler', () => {
    ms().addWindow(BOX);
    ms().addFonPair(win().id);
    expect(fons().map((fon) => [fon.side, fon.segmentId])).toEqual([
      ['left', null],
      ['right', null],
    ]);
  });
});

describe('parça değişimi (M6/8)', () => {
  it('duvar silinince fonlar kenara döner, silinmez; geri al duvarı ve bağı geri getirir', () => {
    const { windowId, wallId } = fiveSegmentWindow();
    ms().addFonPair(windowId, wallId);
    ms().removeSegment(windowId, wallId);
    expect(fons().map((fon) => fon.segmentId)).toEqual([null, null]);
    expect(productLayerLabels(layers())).toEqual(['Sağ Fon', 'Sol Fon']);

    ms().undo();
    expect(fons().map((fon) => fon.segmentId)).toEqual([wallId, wallId]);
    expect(win().widthSegments.some((s) => s.id === wallId)).toBe(true);
  });

  it('duvar cama çevrilince fonlar kenara döner', () => {
    const { windowId, wallId } = fiveSegmentWindow();
    ms().addFonPair(windowId, wallId);
    ms().setSegmentKind(windowId, wallId, 'glass');
    expect(fons().map((fon) => fon.segmentId)).toEqual([null, null]);
  });

  it('başka bir parçanın silinmesi ya da sırası fonu etkilemez: fon duvarı izler', () => {
    const { windowId, wallId } = fiveSegmentWindow();
    ms().addFonPair(windowId, wallId);
    ms().moveSegmentDown(windowId, wallId); // duvar dördüncü sıraya geçer, hâlâ iç değil: son parça cam değil
    expect(fons().map((fon) => fon.segmentId)).toEqual([wallId, wallId]);
    ms().removeSegment(windowId, win().widthSegments[0].id);
    expect(fons().map((fon) => fon.segmentId)).toEqual([wallId, wallId]);
  });
});

describe('yerleşim: kök, kaydırma, kırpma, isabet (M6/4, 5, 10)', () => {
  const body = { left: 0, top: 0, right: 400, bottom: 200 };
  const segments: WidthSegment[] = [
    { id: 'a', sortIndex: 0, kind: 'wall', width: 100, note: null },
    { id: 'b', sortIndex: 1, kind: 'glass', width: 100, note: null },
    { id: 'c', sortIndex: 2, kind: 'wall', width: 100, note: null },
    { id: 'd', sortIndex: 3, kind: 'glass', width: 100, note: null },
    { id: 'e', sortIndex: 4, kind: 'wall', width: 100, note: null },
  ];
  const ranges: SegmentRange[] = [0, 1, 2, 3, 4].map((i) => ({ left: i * 80, width: 80 }));
  const fon = (id: string, side: 'left' | 'right', segmentId: string | null): ProductLayer => ({
    id,
    type: 'fon',
    segmentId,
    side,
    included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null,
    addons: [],
    options: { color: null, gather: false, border: null, fringe: null, pompom: null },
    pricing: { fabricId: null, variantId: null, pleatTypeId: null, quantity: null, quantityManual: false, unitPrice: null },
    width: null,
    height: null,
    note: null,
  });
  const place = (list: ProductLayer[]) => productLayerPlacements(list, segments, ranges, body, null);
  const by = (placements: ReturnType<typeof place>, id: string) => placements.find((p) => p.id === id)!;

  it('kök: segmentId yoksa gövde kenarı (bugünkü), varsa duvar parçasının çizilen orta x i', () => {
    const placements = place([fon('l', 'left', null), fon('r', 'right', null), fon('ml', 'left', 'c'), fon('mr', 'right', 'c')]);
    const width = 400 * 0.25; // genişlik bilinmiyor
    expect(by(placements, 'l').x).toBe(0);
    expect(by(placements, 'r').x).toBe(400 - width);
    // c parçası 160..240, orta 200: sağa açılan fon 200'de başlar, sola açılan 200'de biter.
    expect(by(placements, 'ml').x).toBe(200);
    expect(by(placements, 'mr').x).toBe(200 - width);
    expect(by(placements, 'ml').width).toBe(width);
  });

  it('aynı yerde k. fon içe doğru k × 10 dp kayar; farklı yer ya da taraf birbirini etkilemez', () => {
    const placements = place([fon('l1', 'left', null), fon('l2', 'left', null), fon('l3', 'left', null), fon('r1', 'right', null), fon('r2', 'right', null), fon('m1', 'left', 'c'), fon('m2', 'left', 'c')]);
    expect(FON_STACK_OFFSET_DP).toBe(10);
    expect([by(placements, 'l1').x, by(placements, 'l2').x, by(placements, 'l3').x]).toEqual([0, 10, 20]);
    expect(by(placements, 'r1').x).toBe(300);
    expect(by(placements, 'r2').x).toBe(290);
    expect([by(placements, 'm1').x, by(placements, 'm2').x]).toEqual([200, 210]);
  });

  it('silinmiş (bilinmeyen) duvar kimliği kenara düşer', () => {
    const placements = place([fon('x', 'left', 'yok')]);
    expect(by(placements, 'x').x).toBe(0);
  });

  it('isabet: orta ve kaydırılmış fonda fonOutline üzerinden çalışır', () => {
    const tiedMr = fon('mr', 'right', 'c');
    if (tiedMr.type === 'fon') tiedMr.options = { ...tiedMr.options, gather: true };
    const list = [fon('l1', 'left', null), fon('l2', 'left', null), tiedMr];
    const placements = place(list);
    // mr (toplama açık): x 100..200, sağ fon sol fonun aynası: dış kenar sağda (x=200), iç kenar yukarıda 100, bağda 166, altta 128.
    expect(layersAtPoint(placements, { x: 190, y: 50 })).toContain('mr');
    expect(layersAtPoint(placements, { x: 105, y: 20 })).toContain('mr');
    expect(layersAtPoint(placements, { x: 105, y: 190 })).not.toContain('mr'); // aşağıda iç kenar daraldı
    // l2 10 dp içeride: x=5 yalnız l1'de, x=15 ikisinde, üstte l2.
    expect(layersAtPoint(placements, { x: 5, y: 50 })).toEqual(['l1']);
    expect(layersAtPoint(placements, { x: 15, y: 50 })[0]).toBe('l2');
    const outline = fonOutline(by(placements, 'mr'));
    expect(outline.topOuter.x).toBe(200);
  });

  it('rustik ucu fonun gövdeyle kırpılmış alanından alınır', () => {
    const mid = fon('mr', 'right', 'a'); // a parçası 0..80, orta 40: sola açılan fon x = 40 − 100 < 0
    const rustik: ProductLayer = {
      id: 'ru', type: 'rustik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], width: null, attachedLayerIds: ['mr'], note: null,
      pricing: { fabricId: null, variantId: null, pleatTypeId: null, quantity: null, quantityManual: false, unitPrice: null, unit: 'mt' },
    };
    const placements = place([mid, rustik]);
    expect(by(placements, 'mr').x).toBeLessThan(0);
    expect(by(placements, 'ru').x).toBe(0);
  });
});

describe('kalıcılık gidiş-dönüşü (M6/1)', () => {
  it('segment_id fonda yazılır ve okunur; duvar silme ve geri al sonrası da loadAll === store', () => {
    const db = openNodeDb();
    migrate(db);
    const catalog = { brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() };
    const persister = createPersister(db, { customers: [], orders: [], ...catalog });
    const customerId = useCustomerStore.getState().addCustomer({ name: 'Ayşe', phone: '0532', address: 'Kadıköy' })!;
    const flush = () => persister.flush({ customers: useCustomerStore.getState().customers, orders: ms().orders, ...catalog });
    useMeasurementStore.setState({ orders: [], selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
    flush();

    ms().createOrder(customerId);
    ms().addRoom();
    ms().addWindow(BOX);
    const windowId = win().id;
    ms().addSegment(windowId, 'glass');
    ms().addSegment(windowId, 'wall');
    const wallId = win().widthSegments[2].id;
    const steps: (() => void)[] = [
      () => ms().addFonPair(windowId, wallId),
      () => ms().addFon(windowId, 'left'),
      () => ms().removeSegment(windowId, wallId),
      () => ms().undo(),
    ];
    flush();
    expect(loadAll(db).orders).toStrictEqual(ms().orders);
    for (const step of steps) {
      step();
      flush();
      expect(loadAll(db).orders).toStrictEqual(ms().orders);
    }
    const restored = loadAll(db).orders[0].rooms[0].windows[0].productLayers.filter((layer): layer is FonLayer => layer.type === 'fon');
    expect(restored.map((fon) => fon.segmentId)).toEqual([wallId, wallId, null]);
  });
});
