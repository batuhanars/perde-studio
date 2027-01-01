import { categoryForProduct, defaultShopSettings } from '@shared/domain/catalog';
import { roomMissing } from '@shared/domain/missing';
import { layerQuantityUnit, quantityFormula, suggestedQuantity } from '@shared/domain/pricing';
import { layerMissingSizes } from '@shared/domain/missing';
import { createGuneslik, createMechanical, createTul, createWallpaper, emptyPricing, hasChain, isMeasuredProduct, productLayerLabels } from '@shared/domain/product';
import type { ProductLayer, ProductType } from '@shared/domain/types';
import { productLayerPlacements } from '@shared/drawing/productLayerGeometry';
import { layerToRow, rowToLayer } from '@shared/persistence/rows';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

/** Teslim Revize L2: dikey stor, zebra, tül stor, duvar kağıdı. */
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

function currentWindow() {
  const room = ms().rooms.find((r) => r.id === ms().selectedRoomId)!;
  return room.windows[room.windows.length - 1];
}

beforeEach(resetStores);

describe('ürün tipi türetmeleri (L1/L2)', () => {
  it('birim: yeni mekanikler ve birimi saklanmamış duvar kağıdı m², öneri genişlik × yükseklik / 10000', () => {
    const layers: ProductLayer[] = [createMechanical('dikey_stor'), createMechanical('zebra'), { ...createWallpaper(), pricing: emptyPricing() }];
    for (const layer of layers) {
      expect(layerQuantityUnit(layer)).toBe('m2');
      const sized = { ...layer, width: 200, height: 250 } as ProductLayer;
      expect(suggestedQuantity(sized, { widthSegments: [], productLayers: [sized] }, [], defaultShopSettings())).toBeCloseTo(5, 10);
      expect(quantityFormula(sized, { widthSegments: [], productLayers: [sized] }, [], defaultShopSettings())).toBe('200 × 250 cm = 5,00 m²');
    }
  });

  it('katalog grubu: yeni mekanikler mekanik, duvar kağıdı duvar kağıdı', () => {
    const expected: Partial<Record<ProductType, string>> = { dikey_stor: 'mechanical', zebra: 'mechanical', tul_stor: 'mechanical', duvar_kagidi: 'wallpaper' };
    for (const [type, category] of Object.entries(expected)) expect(categoryForProduct(type as ProductType)).toBe(category);
  });

  it('zincir: stor, dikey stor, zebra, jaluzi, tül stor evet; plise, tül hayır', () => {
    for (const type of ['stor', 'dikey_stor', 'zebra', 'jaluzi', 'tul_stor'] as const) expect(hasChain(type)).toBe(true);
    for (const type of ['plise', 'tul', 'fon', 'guneslik', 'rustik', 'duvar_kagidi'] as const) expect(hasChain(type)).toBe(false);
  });

  it('duvar kağıdı ölçülü ürün: adetle eksik ölçü sayımına girmez, m² kaydıyla girer (genişlik ve yükseklik)', () => {
    expect(isMeasuredProduct(createWallpaper())).toBe(true);
    ms().addWindow(BOX);
    const win = currentWindow();
    const before = roomMissing(ms().rooms[0]).measurements;
    ms().addWallpaper(win.id);
    expect(before).toBeGreaterThan(0);
    expect(roomMissing(ms().rooms[0]).measurements).toBe(0); // pencerede yalnız adetli duvar kağıdı var
    ms().addTul(win.id);
    expect(roomMissing(ms().rooms[0]).measurements).toBe(before); // perde de varsa pencere ölçüsü yine istenir
    const m2 = useCatalogStore.getState().addFabric({ category: 'wallpaper', brand: 'Duvar', model: 'A', color: '', unit: 'm2', unitPrice: 100 }, '2026-11-05T00:00:00.000Z')!;
    ms().setLayerFabric(win.id, currentWindow().productLayers[0].id, m2);
    expect(roomMissing(ms().rooms[0]).measurements).toBe(before + 2);
    ms().setProductSize(win.id, currentWindow().productLayers[0].id, 'width', 300);
    expect(roomMissing(ms().rooms[0]).measurements).toBe(before + 1);
  });

  it('etiket: tek duvar kağıdı "Duvar Kağıdı", birden çoksa numaralı', () => {
    expect(productLayerLabels([createWallpaper()])).toEqual(['Duvar Kağıdı']);
    expect(productLayerLabels([createWallpaper(), createTul(), createWallpaper()])).toEqual(['Duvar Kağıdı 1', 'Tül', 'Duvar Kağıdı 2']);
  });
});

describe('addWallpaper / addMechanical (yeni tipler)', () => {
  it('duvar kağıdı pencere başına sınırsız eklenir, parçaya bağlı değil, geri alınır', () => {
    ms().addWindow(BOX);
    const winId = currentWindow().id;
    ms().addWallpaper(winId);
    ms().addWallpaper(winId);
    const layers = currentWindow().productLayers;
    expect(layers.map((layer) => layer.type)).toEqual(['duvar_kagidi', 'duvar_kagidi']);
    expect(layers[0]).toMatchObject({ width: null, height: null, included: true, addons: [] });
    expect('segmentId' in layers[0]).toBe(false);

    ms().undo();
    expect(currentWindow().productLayers).toHaveLength(1);
  });

  it('dikey stor ve zebra cama bağlanır, tek katman olarak doğar', () => {
    ms().addWindow(BOX);
    const win = currentWindow();
    ms().addMechanical(win.id, 'dikey_stor');
    ms().addMechanical(win.id, 'zebra');
    const [dikey, zebra] = currentWindow().productLayers;
    const glass = win.widthSegments.find((segment) => segment.kind === 'glass')!;
    expect(dikey).toMatchObject({ type: 'dikey_stor', segmentId: glass.id, pairId: null, pairPart: null });
    expect(zebra).toMatchObject({ type: 'zebra', segmentId: glass.id });
  });
});

describe('yerleşim: duvar kağıdı (L2)', () => {
  const body = { left: 0, top: 0, right: 300, bottom: 200 };

  it('tam gövde düz panel, güneşliğin ve tülün ARKASINDA (listede ilk); etiketi tül, güneşlik, duvar kağıdı sırasıyla sütunda', () => {
    const wall = createWallpaper();
    const sun = createGuneslik();
    const tul = createTul();
    const placements = productLayerPlacements([sun, wall, tul], [], [], body, null);
    expect(placements.map((placement) => placement.id)).toEqual([wall.id, sun.id, tul.id]);
    const [wallPlacement] = placements;
    expect(wallPlacement).toMatchObject({ shape: 'panel', x: 0, y: 0, width: 300, height: 200, type: 'duvar_kagidi' });
    const lines = Object.fromEntries(placements.map((placement) => [placement.type, placement.labelLine]));
    expect(lines).toEqual({ tul: 0, guneslik: 1, duvar_kagidi: 2 });
  });
});

describe('duvar kağıdı birimi: m² ve adet (Revize AD)', () => {
  function setup() {
    const m2 = useCatalogStore.getState().addFabric({ category: 'wallpaper', brand: 'Duvar', model: 'A', color: '', unit: 'm2', unitPrice: 100 }, '2026-11-05T00:00:00.000Z')!;
    const adet = useCatalogStore.getState().addFabric({ category: 'wallpaper', brand: 'Duvar', model: 'B', color: '', unit: 'adet', unitPrice: 250 }, '2026-11-05T00:00:00.000Z')!;
    ms().addWindow(BOX);
    const winId = currentWindow().id;
    ms().addWallpaper(winId);
    const layerId = currentWindow().productLayers[0].id;
    ms().setProductSize(winId, layerId, 'width', 200);
    ms().setProductSize(winId, layerId, 'height', 250);
    return { winId, layerId, m2, adet };
  }
  const layer = () => currentWindow().productLayers[0];

  it('yeni duvar kağıdı adetle başlar: miktar elle, boş ölçü eksik sayılmaz; m² kaydında sayılır', () => {
    const { winId, layerId, m2 } = setup();
    expect(layerQuantityUnit(layer())).toBe('adet');
    expect(layer().pricing.quantity).toBeNull();
    ms().setProductSize(winId, layerId, 'width', null);
    ms().setProductSize(winId, layerId, 'height', null);
    expect(layerMissingSizes(layer(), currentWindow().productLayers)).toBe(0);
    ms().setLayerFabric(winId, layerId, m2);
    expect(layerMissingSizes(layer(), currentWindow().productLayers)).toBe(2);
  });

  it('birimi saklanmamış eski satır m² kalır, ölçüsü eksik sayılır', () => {
    const wall = createWallpaper();
    const old = { ...wall, pricing: { ...wall.pricing, unit: undefined } };
    expect(layerQuantityUnit(old)).toBe('m2');
    expect(layerMissingSizes(old, [old])).toBe(2);
  });

  it('adet kaydı: birim adet, miktar boş, en/boy öneri yazmaz; kayıt kalkınca adet ve miktar kalır', () => {
    const { winId, layerId, m2, adet } = setup();
    ms().setLayerFabric(winId, layerId, m2);
    expect(layer().pricing.quantity).toBeCloseTo(5, 10);
    ms().setLayerFabric(winId, layerId, adet);
    expect(layerQuantityUnit(layer())).toBe('adet');
    expect(layer().pricing).toMatchObject({ quantity: null, quantityManual: false, unitPrice: 250 });
    ms().setProductSize(winId, layerId, 'width', 300);
    expect(layer().pricing.quantity).toBeNull();
    ms().setLayerQuantity(winId, layerId, 3);
    expect(layer().pricing).toMatchObject({ quantity: 3, quantityManual: true });
    ms().setLayerFabric(winId, layerId, null);
    expect(layerQuantityUnit(layer())).toBe('adet');
    expect(layer().pricing.quantity).toBe(3);
  });

  it('m² kaydında öneri çalışır', () => {
    const { winId, layerId, m2 } = setup();
    ms().setLayerFabric(winId, layerId, m2);
    expect(layerQuantityUnit(layer())).toBe('m2');
    expect(layer().pricing.quantity).toBeCloseTo(5, 10);
  });

  it('kaydet-oku döngüsünde birim korunur', () => {
    const { winId, layerId, adet } = setup();
    ms().setLayerFabric(winId, layerId, adet);
    const row = layerToRow(layer(), winId, 0, 'o1');
    expect(rowToLayer(row).pricing.unit).toBe('adet');
  });
});
