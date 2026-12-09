import { defaultShopSettings } from '@shared/domain/catalog';
import { layerCanvasNames } from '@shared/drawing/layerNames';
import { roomMissing } from '@shared/domain/missing';
import {
  createMechanical,
  createMechanicalPair,
  emptyGlassIds,
  isPairFollower,
  isPairStart,
  nextMechanicalSegmentId,
  pairedLayer,
  productLayerLabels,
  productPanelOrder,
  relocateMechanicals,
  showsSizeChips,
  sizeEntryLayer,
} from '@shared/domain/product';
import type { MechanicalLayer, PliseLayer, ProductLayer, WidthSegment } from '@shared/domain/types';
import { layersAtPoint } from '../drawing/productLayerHit';
import { productLayerPlacements } from '@shared/drawing/productLayerGeometry';
import { productNoteMarkerCenter } from '../screens/measurement/components/noteMarkerGeometry';
import { bodyHeightFactor, mechanicalRows, mechanicalSlotNeeds } from '@shared/drawing/mechanicalRows';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

/** Teslim Revize L3: bitişik bölmeler (çiftli plise, tül stor). */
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
  useCatalogStore.setState({ fabrics: [], pleatTypes: [], settings: defaultShopSettings() });
  ms().createOrder('test-customer');
  ms().addRoom();
}

function win() {
  const room = ms().rooms.find((r) => r.id === ms().selectedRoomId)!;
  return room.windows[room.windows.length - 1];
}

const layers = () => win().productLayers;
const mech = (index: number) => layers()[index] as MechanicalLayer;

/** Duvar · Cam · Duvar bir pencere (yeni pencere zaten bu biçimde doğar). */
function newWindow() {
  ms().addWindow(BOX);
  return win().id;
}

/** Üç camlı pencere: C W C W C gibi, cam kimlikleri soldan sağa. */
function glasses(windowId: string): string[] {
  ms().addSegment(windowId, 'glass');
  ms().addSegment(windowId, 'glass');
  return win().widthSegments.filter((segment) => segment.kind === 'glass').map((segment) => segment.id);
}

beforeEach(resetStores);

describe('ekleme: tül stor çift doğar (L3/2)', () => {
  it('tek eylemde iki bitişik katman: tul + stor, aynı cam, aynı pairId; tek geri alma adımı', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'tul_stor');
    expect(layers()).toHaveLength(2);
    const [tul, stor] = [mech(0), mech(1)];
    expect(tul).toMatchObject({ type: 'tul_stor', pairPart: 'tul' });
    expect(stor).toMatchObject({ type: 'tul_stor', pairPart: 'stor' });
    expect(tul.pairId).not.toBeNull();
    expect(tul.pairId).toBe(stor.pairId);
    expect(tul.segmentId).toBe(stor.segmentId);
    expect(tul.id).not.toBe(stor.id);

    ms().undo();
    expect(layers()).toHaveLength(0);
    ms().redo();
    expect(layers()).toHaveLength(2);
  });

  it('etiketler: "Tül Stor 1 · Tül", "Tül Stor 1 · Stor"; numara çift başına bir kez artar', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'tul_stor');
    ms().addMechanical(wid, 'tul_stor');
    ms().addMechanical(wid, 'stor');
    expect(productLayerLabels(layers())).toEqual([
      'Tül Stor 1 · Tül',
      'Tül Stor 1 · Stor',
      'Tül Stor 2 · Tül',
      'Tül Stor 2 · Stor',
      'Stor 1',
    ]);
  });

  it('plise çifti: "Plise 1 · Üst", "Plise 1 · Alt", sonra tekil "Plise 2"', () => {
    const pair = createMechanicalPair('plise', null);
    const single = createMechanical('plise');
    expect(productLayerLabels([...pair, single])).toEqual(['Plise 1 · Üst', 'Plise 1 · Alt', 'Plise 2']);
    expect(isPairStart(pair[0])).toBe(true);
    expect(isPairFollower(pair[1])).toBe(true);
    expect(isPairStart(single) || isPairFollower(single)).toBe(false);
    expect(pairedLayer([...pair, single], pair[0])?.id).toBe(pair[1].id);
    expect(pairedLayer([...pair, single], single)).toBeNull();
  });

  it('"Boş camların hepsine": her boş cama bir tül stor çifti', () => {
    const wid = newWindow();
    const glassIds = glasses(wid);
    expect(glassIds.length).toBe(3);
    ms().addMechanicalToEmptyGlasses(wid, 'tul_stor');
    expect(layers()).toHaveLength(6);
    expect(layers().map((layer) => (layer as MechanicalLayer).segmentId)).toEqual([
      glassIds[0], glassIds[0], glassIds[1], glassIds[1], glassIds[2], glassIds[2],
    ]);
    expect(emptyGlassIds(win().widthSegments, layers(), 'tul_stor')).toEqual([]);
    ms().undo();
    expect(layers()).toHaveLength(0);
  });

  it('sıradaki cam seçimi çifti tek sayar (en az bağlı olan cam)', () => {
    const wid = newWindow();
    const glassIds = glasses(wid);
    ms().addMechanical(wid, 'tul_stor'); // cam 0
    ms().addMechanical(wid, 'tul_stor'); // cam 1
    expect(nextMechanicalSegmentId(win().widthSegments, layers(), 'tul_stor')).toBe(glassIds[2]);
    ms().addMechanical(wid, 'tul_stor'); // cam 2
    expect(nextMechanicalSegmentId(win().widthSegments, layers(), 'tul_stor')).toBe(glassIds[0]);
  });
});

describe('silme, cam değiştirme, ölçü: çift birlikte, bölmeler bağımsız (L3/3)', () => {
  it('bir bölmeyi silmek ikisini (ek kalemleriyle) götürür; geri al ikisini birlikte döndürür', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'tul_stor');
    ms().addMechanical(wid, 'stor');
    const tulId = mech(0).id;
    ms().removeProductLayer(wid, mech(1).id); // izleyici bölmeyi silmek de çifti götürür
    expect(layers().map((layer) => layer.type)).toEqual(['stor']);
    ms().undo();
    expect(layers().map((layer) => layer.id)).toContain(tulId);
    expect(layers()).toHaveLength(3);
  });

  it('cam değiştirme çifte birlikte uygulanır', () => {
    const wid = newWindow();
    const glassIds = glasses(wid);
    ms().addMechanical(wid, 'tul_stor');
    expect(mech(0).segmentId).toBe(glassIds[0]);
    ms().setMechanicalSegment(wid, mech(1).id, glassIds[2]);
    expect(mech(0).segmentId).toBe(glassIds[2]);
    expect(mech(1).segmentId).toBe(glassIds[2]);
    ms().undo();
    expect(mech(0).segmentId).toBe(glassIds[0]);
    expect(mech(1).segmentId).toBe(glassIds[0]);
  });

  it('ölçü çiftte tek (Revize AM); not ve siparişe dahil anahtarı bölme başına ayrı; eksik sayımı iki bölmeyi ayrı sayar', () => {
    const wid = newWindow();
    const before = roomMissing(ms().rooms[0]).measurements;
    ms().addMechanical(wid, 'tul_stor');
    expect(roomMissing(ms().rooms[0]).measurements).toBe(before + 4);
    ms().setProductSize(wid, mech(0).id, 'width', 120);
    ms().setProductSize(wid, mech(1).id, 'width', 130); // ikisine birden yazılır
    ms().setLayerIncluded(wid, mech(1).id, false);
    ms().setNote(wid, { kind: 'product', layerId: mech(0).id }, 'tül notu');
    expect([mech(0).width, mech(1).width]).toEqual([130, 130]);
    expect([mech(0).included, mech(1).included]).toEqual([true, false]);
    expect([mech(0).note, mech(1).note]).toEqual(['tül notu', null]);
    // Dahil olmayan bölmenin (stor) ölçüsü eksik sayımından düşer (B-g); tülün yalnız yüksekliği eksik kalır.
    expect(roomMissing(ms().rooms[0]).measurements).toBe(before + 1);
  });
});

describe('cam silinince çift birlikte taşınır / silinir (relocateMechanicals)', () => {
  const seg = (id: string, kind: 'wall' | 'glass'): WidthSegment => ({ id, sortIndex: 0, kind, width: 100, note: null });
  const segments = [seg('g1', 'glass'), seg('w', 'wall'), seg('g2', 'glass')];

  it('silinen camdaki çift, hedefte aynı tür yoksa birlikte hedef cama taşınır', () => {
    const [tul, stor] = createMechanicalPair('tul_stor', 'g2');
    const result = relocateMechanicals(segments, [tul, stor], 'g2') as MechanicalLayer[];
    expect(result.map((layer) => layer.segmentId)).toEqual(['g1', 'g1']);
    expect(result.map((layer) => layer.pairPart)).toEqual(['tul', 'stor']);
  });

  it('hedefte aynı tür varsa çift birlikte silinir (ölçüsüyle)', () => {
    const [tul, stor] = createMechanicalPair('tul_stor', 'g2');
    const [tul2, stor2] = createMechanicalPair('tul_stor', 'g1');
    const result = relocateMechanicals(segments, [tul, stor, tul2, stor2], 'g2');
    expect(result.map((layer) => layer.id)).toEqual([tul2.id, stor2.id]);
  });

  it('hiç cam kalmazsa çift silinmez, ikisi de camsız olur', () => {
    const [upper, lower] = createMechanicalPair('plise', 'g1');
    const result = relocateMechanicals([seg('g1', 'glass')], [upper, lower], 'g1') as MechanicalLayer[];
    expect(result.map((layer) => layer.segmentId)).toEqual([null, null]);
  });

  it('mağaza düzeyinde: cam silinince çift taşınır, geri al ikisini eski camına döndürür', () => {
    const wid = newWindow();
    const [first, , third] = glasses(wid);
    ms().addMechanical(wid, 'tul_stor');
    ms().setMechanicalSegment(wid, mech(0).id, third);
    ms().removeSegment(wid, third);
    expect(mech(0).segmentId).not.toBe(third);
    expect(mech(0).segmentId).toBe(mech(1).segmentId);
    expect(layers()).toHaveLength(2);
    ms().undo();
    expect(mech(0).segmentId).toBe(third);
    expect(mech(1).segmentId).toBe(third);
    expect(first).not.toBe(third);
  });
});

describe('tuval adları: çift bölmeleri (Revize T3)', () => {
  it('tül stor Tül / Stor, çiftli plise Plise Üst / Plise Alt, çiftsiz plise Plise', () => {
    expect(layerCanvasNames(createMechanicalPair('tul_stor', null))).toEqual(['Tül', 'Stor']);
    expect(layerCanvasNames(createMechanicalPair('plise', null))).toEqual(['Plise Üst', 'Plise Alt']);
    expect(layerCanvasNames([createMechanical('plise', null)])).toEqual(['Plise']);
  });
});

describe('yerleşim: çift tek dilim (L3/4)', () => {
  const body = { left: 0, top: 0, right: 300, bottom: 200 };
  const glass = [{ id: 'g', kind: 'glass' as const, sortIndex: 0, width: 100, note: null }];
  const range = [{ left: 0, width: 300 }];

  it('mechanicalRows ve mechanicalSlotNeeds çifti tek sayar; satır sayısı değişmez', () => {
    const [upper, lower] = createMechanicalPair('plise', 'g');
    const single = createMechanical('stor', 'g');
    expect(mechanicalRows([upper, lower, single]).map((row) => row.length)).toEqual([1, 1]);
    expect(mechanicalSlotNeeds([upper, lower, single])).toEqual({ perGlass: { g: 1 }, all: 0 });
    // Yan yana iki çiftli plise iki dilim ister.
    const second = createMechanicalPair('plise', 'g');
    expect(mechanicalSlotNeeds([upper, lower, ...second])).toEqual({ perGlass: { g: 2 }, all: 0 });
  });

  it('çiftli plise: aynı dilimde üst yarı ve alt yarı kutu; ikisinin de kendi etiketi var (Revize T3)', () => {
    const [upper, lower] = createMechanicalPair('plise', 'g');
    const [pu, pl] = productLayerPlacements([upper, lower], glass, range, body, null);
    expect(pu.id).toBe(upper.id);
    expect(pl.id).toBe(lower.id);
    expect(pu.x).toBe(pl.x);
    expect(pu.width).toBe(pl.width);
    expect(pu.height).toBeCloseTo(pl.height, 10);
    expect(pl.y).toBeCloseTo(pu.y + pu.height, 10);
    expect(pu.labelHidden).toBeUndefined();
    expect(pl.labelHidden).toBeUndefined();
    // Tek satır: tam kutu 0,60 H0, iki yarı toplamı ona eşit.
    expect(pu.height + pl.height).toBeCloseTo(0.6 * 200, 10);
  });

  it('tül stor (N1): iki ayrı bölme, üst yarı tül, alt yarı stor, aralarında boşluk yok; her bölmenin kendi etiketi var (Revize T3)', () => {
    const [tul, stor] = createMechanicalPair('tul_stor', 'g');
    const [pt, ps] = productLayerPlacements([tul, stor], glass, range, body, null);
    expect([pt.id, ps.id]).toEqual([tul.id, stor.id]);
    expect({ x: pt.x, width: pt.width, height: pt.height }).toEqual({ x: ps.x, width: ps.width, height: ps.height });
    expect(pt.y + pt.height).toBeCloseTo(ps.y, 10);
    expect(pt.height + ps.height).toBeCloseTo(0.6 * 200, 10);
    expect(ps.labelHidden).toBeUndefined();
    expect(pt.labelHidden).toBeUndefined();
  });

  it('çift yan yana başka mekanikle dilimi böler, çift tek pay alır', () => {
    const [tul, stor] = createMechanicalPair('tul_stor', 'g');
    const other = createMechanical('tul_stor', 'g');
    const placements = productLayerPlacements([tul, stor, other], glass, range, body, null);
    const byId = Object.fromEntries(placements.map((placement) => [placement.id, placement]));
    expect(byId[tul.id].x).toBe(byId[stor.id].x);
    expect(byId[other.id].x).toBeGreaterThan(byId[tul.id].x);
    expect(byId[tul.id].width).toBeCloseTo(byId[other.id].width, 10);
  });

  it('çifti olan pencere satır sayısını artırmaz: gövde yüksekliği aynı', () => {
    expect(bodyHeightFactor(mechanicalRows(createMechanicalPair('plise', 'g')).length)).toBe(bodyHeightFactor(1));
  });

  it('J7 isabet: plise yarılarında dokunulan yarı doğrudan; tül storda her bölme kendi yarısında isabet eder (N1)', () => {
    const [upper, lower] = createMechanicalPair('plise', 'g');
    const plise = productLayerPlacements([upper, lower], glass, range, body, null);
    const [pu, pl] = plise;
    expect(layersAtPoint(plise, { x: pu.x + 5, y: pu.y + 5 })).toEqual([upper.id]);
    expect(layersAtPoint(plise, { x: pl.x + 5, y: pl.y + pl.height - 5 })).toEqual([lower.id]);

    const [tul, stor] = createMechanicalPair('tul_stor', 'g');
    const both = productLayerPlacements([tul, stor], glass, range, body, null);
    expect(layersAtPoint(both, { x: both[0].x + 5, y: both[0].y + 5 })).toEqual([tul.id]);
    expect(layersAtPoint(both, { x: both[1].x + 5, y: both[1].y + 5 })).toEqual([stor.id]);
  });

  it('izleyici bölmenin not işareti başlangıcınkiyle çakışmaz', () => {
    const [tul, stor] = createMechanicalPair('tul_stor', 'g');
    const [pt, ps] = productLayerPlacements([tul, stor], glass, range, body, null);
    const start = productNoteMarkerCenter(pt, 'TÜL STOR');
    const follower = productNoteMarkerCenter(ps, '');
    expect(follower.cy).not.toBeCloseTo(start.cy, 0);
  });
});

describe('panel sırası: en yeni üstte, çift birlikte ve kendi içinde sıralı', () => {
  it('çift tek birim olarak tersine döner, içinde ilk bölme önce', () => {
    const first = createMechanical('stor');
    const pair = createMechanicalPair('tul_stor', null);
    const last = createMechanical('jaluzi');
    const all: ProductLayer[] = [first, ...pair, last];
    const order = productPanelOrder(all).map((entry) => entry.layer.id);
    expect(order).toEqual([last.id, pair[0].id, pair[1].id, first.id]);
    expect(productPanelOrder(all).map((entry) => entry.index)).toEqual([3, 1, 2, 0]);
  });
});

describe('Revize AM: çiftte tek ölçü (plise + tül stor)', () => {
  function doublePlise() {
    const wid = newWindow();
    ms().addMechanical(wid, 'plise');
    ms().setLayerOptions(wid, mech(0).id, { kind: 'double' });
    return wid;
  }
  function tulStor() {
    const wid = newWindow();
    ms().addMechanical(wid, 'tul_stor');
    return wid;
  }

  it('plise: üstten yazılan en ve boy alta da yazılır; tek geri al ikisini geri alır; otomatik miktar ikisinde de', () => {
    const wid = doublePlise();
    ms().setProductSize(wid, mech(0).id, 'width', 60);
    expect([mech(0).width, mech(1).width]).toEqual([60, 60]);
    ms().setProductSize(wid, mech(0).id, 'height', 140);
    expect([mech(0).height, mech(1).height]).toEqual([140, 140]);
    expect(mech(0).pricing.quantity).not.toBeNull();
    expect(mech(1).pricing.quantity).toBe(mech(0).pricing.quantity);
    ms().undo();
    expect([mech(0).height, mech(1).height]).toEqual([null, null]);
    expect([mech(0).width, mech(1).width]).toEqual([60, 60]);
  });

  it('plise: alt doluysa da ezilir; alttan yazınca üst değişir', () => {
    const wid = doublePlise();
    ms().setProductSize(wid, mech(1).id, 'width', 90);
    ms().setProductSize(wid, mech(0).id, 'width', 60);
    expect([mech(0).width, mech(1).width]).toEqual([60, 60]);
    ms().setProductSize(wid, mech(1).id, 'width', 95);
    expect([mech(0).width, mech(1).width]).toEqual([95, 95]);
    ms().undo();
    expect([mech(0).width, mech(1).width]).toEqual([60, 60]);
  });

  it('plise: Sil (null) ikisini birden boşaltır; tek geri al ikisini geri alır', () => {
    const wid = doublePlise();
    ms().setProductSize(wid, mech(0).id, 'width', 60);
    ms().setProductSize(wid, mech(1).id, 'width', null);
    expect([mech(0).width, mech(1).width]).toEqual([null, null]);
    ms().undo();
    expect([mech(0).width, mech(1).width]).toEqual([60, 60]);
  });

  it('tül stor: aynı üç durum (yaz, ez, Sil) ve tek geri al', () => {
    const wid = tulStor();
    ms().setProductSize(wid, mech(0).id, 'width', 120);
    ms().setProductSize(wid, mech(0).id, 'height', 240);
    expect([mech(0).width, mech(1).width]).toEqual([120, 120]);
    expect([mech(0).height, mech(1).height]).toEqual([240, 240]);
    ms().setProductSize(wid, mech(1).id, 'width', 130); // stor doluyken tül ezilir
    expect([mech(0).width, mech(1).width]).toEqual([130, 130]);
    ms().setProductSize(wid, mech(0).id, 'width', null);
    expect([mech(0).width, mech(1).width]).toEqual([null, null]);
    ms().undo();
    expect([mech(0).width, mech(1).width]).toEqual([130, 130]);
  });

  it('eski kayıtta farklı ölçülü çift: ilk bölmeye aynı değeri yazmak da eşitler', () => {
    const wid = doublePlise();
    useMeasurementStore.setState((state) => ({
      rooms: state.rooms.map((room) => ({
        ...room,
        windows: room.windows.map((w) => ({
          ...w,
          productLayers: w.productLayers.map((layer, index) => ({ ...layer, width: index === 0 ? 60 : 90 }) as ProductLayer),
        })),
      })),
    }));
    expect([mech(0).width, mech(1).width]).toEqual([60, 90]);
    ms().setProductSize(wid, mech(0).id, 'width', 60);
    expect([mech(0).width, mech(1).width]).toEqual([60, 60]);
  });

  it('otomatik miktar iki bölmede yeniden hesaplanır; elle düzeltilmiş miktar korunur', () => {
    const wid = doublePlise();
    ms().setProductSize(wid, mech(0).id, 'width', 60);
    ms().setProductSize(wid, mech(0).id, 'height', 140);
    ms().setLayerQuantity(wid, mech(1).id, 9.99);
    ms().setProductSize(wid, mech(0).id, 'width', 100);
    expect(mech(0).pricing.quantity).not.toBe(9.99);
    expect(mech(1).pricing.quantity).toBe(9.99);
  });

  it('çiftsiz plise ve çiftsiz katmanlar etkilenmez', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'plise');
    ms().addMechanical(wid, 'zebra');
    ms().setProductSize(wid, mech(0).id, 'width', 50);
    ms().setProductSize(wid, mech(1).id, 'width', 70);
    expect(layers().map((layer) => layer.width)).toEqual([50, 70]);
  });

  it('kilitli siparişte yazılmaz', () => {
    const wid = doublePlise();
    ms().lockOrder(ms().selectedOrderId!, '2026-11-04T10:00:00.000Z');
    ms().setProductSize(wid, mech(0).id, 'width', 60);
    expect([mech(0).width, mech(1).width]).toEqual([null, null]);
  });

  it('arayüz yardımcıları: ölçü çipi yalnız ilk bölmede; ölçü girişi ikinci bölmeden ilk bölmeye yönlenir', () => {
    const wid = tulStor();
    expect(showsSizeChips(mech(0))).toBe(true);
    expect(showsSizeChips(mech(1))).toBe(false);
    expect(sizeEntryLayer(layers(), mech(1)).id).toBe(mech(0).id);
    expect(sizeEntryLayer(layers(), mech(0)).id).toBe(mech(0).id);
    ms().addMechanical(wid, 'zebra');
    expect(showsSizeChips(mech(2))).toBe(true);
    expect(sizeEntryLayer(layers(), mech(2)).id).toBe(mech(2).id);
  });
});

describe('Revize AB: cam seçimi (pane)', () => {
  it('Çiftli Sistem seçilince pane temizlenir; çiftte pane yazılamaz', () => {
    const wid = newWindow();
    ms().addMechanical(wid, 'plise');
    ms().setLayerOptions(wid, mech(0).id, { pane: 'lower' });
    expect((mech(0) as PliseLayer).options.pane).toBe('lower');
    ms().setLayerOptions(wid, mech(0).id, { kind: 'double' });
    expect((layers() as PliseLayer[]).map((layer) => layer.options.pane)).toEqual([null, null]);
    ms().setLayerOptions(wid, mech(0).id, { pane: 'upper' });
    expect((mech(0) as PliseLayer).options.pane).toBeNull();
  });
});
