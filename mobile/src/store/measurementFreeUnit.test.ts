import { defaultShopSettings } from '@shared/domain/catalog';
import { layerQuantityUnit, lineTotal, suggestedQuantity, suggestedQuantityMissing } from '@shared/domain/pricing';
import type { ProductLayer } from '@shared/domain/types';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

const BOX = 412;
const ms = () => useMeasurementStore.getState();
const cat = () => useCatalogStore.getState();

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

function layerAt(index: number): ProductLayer {
  return win().productLayers[index];
}

/** Tek duvar parçalı (genişlik `width`) pencere. */
function windowOfWidth(width: number | null): string {
  ms().addWindow(BOX);
  const w = win();
  for (const segment of w.widthSegments.slice(1)) ms().removeSegment(w.id, segment.id);
  ms().setSegmentWidth(w.id, win().widthSegments[0].id, width);
  return w.id;
}

beforeEach(() => {
  resetStores();
  cat().addPleatType("3'lü", '3');
  cat().setFabricAllowance(20);
});

describe('serbest birim: kayıttan gelen birim (Teslim Revize R3)', () => {
  const mech = (unit: 'mt' | 'm2' | 'adet', model: string = unit, unitPrice: number | null = 500) =>
    cat().addFabric({ category: 'mechanical', brand: 'Valens', model, color: '', unit, unitPrice })!;
  const cloth = (unit: 'mt' | 'm2' | 'adet', unitPrice: number | null = 300) =>
    cat().addFabric({ category: 'fabric', brand: 'Taç', model: `K-${unit}`, color: '', unit, unitPrice })!;

  /** Genişlik 120, yükseklik 150 jaluzi (öneri 1,80 m²). */
  function jaluziWindow() {
    const wid = windowOfWidth(317);
    ms().addMechanical(wid, 'jaluzi');
    ms().setProductSize(wid, layerAt(0).id, 'width', 120);
    ms().setProductSize(wid, layerAt(0).id, 'height', 150);
    return wid;
  }

  it('jaluzi + m² kayıt: öneri genişlik × yükseklik, unit alanı yok', () => {
    const wid = jaluziWindow();
    ms().setLayerFabric(wid, layerAt(0).id, mech('m2'));
    expect(layerAt(0).pricing).not.toHaveProperty('unit');
    expect(layerAt(0).pricing.quantity).toBeCloseTo(1.8, 10);
    expect(layerAt(0).pricing.quantityManual).toBe(false);
    expect(suggestedQuantity(layerAt(0), win(), cat().pleatTypes, cat().settings)).toBeCloseTo(1.8, 10);
  });

  it('jaluzi + adet kayıt: unit "adet", öneri null, miktar elle, tutar miktar × fiyat', () => {
    const wid = jaluziWindow();
    ms().setLayerFabric(wid, layerAt(0).id, mech('adet', 'adet', 800));
    expect(layerAt(0).pricing).toMatchObject({ unit: 'adet', unitPrice: 800, quantity: null, quantityManual: false });
    expect(suggestedQuantity(layerAt(0), win(), cat().pleatTypes, cat().settings)).toBeNull();
    expect(suggestedQuantityMissing(layerAt(0), win(), cat().pleatTypes, cat().settings)).toBe('quantity');

    ms().setLayerQuantity(wid, layerAt(0).id, 3);
    expect(layerAt(0).pricing).toMatchObject({ unit: 'adet', quantity: 3, quantityManual: true });
    expect(lineTotal(layerAt(0).pricing)).toBe(2400);
    expect(layerQuantityUnit(layerAt(0))).toBe('adet');
    // Genişlik değişse de elle adet izlemez.
    ms().setProductSize(wid, layerAt(0).id, 'width', 200);
    expect(layerAt(0).pricing.quantity).toBe(3);
  });

  it('tül + m² ya da adet kayıt: öneri yok; pile miktarı etkilemez', () => {
    const wid = windowOfWidth(317);
    ms().addTul(wid);
    const pleatId = cat().pleatTypes[0].id;
    ms().setLayerPleat(wid, layerAt(0).id, pleatId);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.71, 10); // kayıtsız: öneri çalışır

    ms().setLayerFabric(wid, layerAt(0).id, cloth('m2'));
    expect(layerAt(0).pricing).toMatchObject({ unit: 'm2', quantity: null, quantityManual: false });
    ms().setLayerQuantity(wid, layerAt(0).id, 5);
    ms().setLayerPleat(wid, layerAt(0).id, null);
    ms().setLayerPleat(wid, layerAt(0).id, pleatId);
    expect(layerAt(0).pricing).toMatchObject({ quantity: 5, pleatTypeId: pleatId }); // pile seçimi saklı, miktar oynamaz

    ms().setLayerFabric(wid, layerAt(0).id, cloth('adet'));
    expect(layerAt(0).pricing).toMatchObject({ unit: 'adet', quantity: null, quantityManual: false });
  });

  it('m² -> adet -> m²: miktar taşınmaz, dönüşte öneri geri gelir', () => {
    const wid = jaluziWindow();
    const m2 = mech('m2');
    const adet = mech('adet');
    ms().setLayerFabric(wid, layerAt(0).id, m2);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(1.8, 10);

    ms().setLayerFabric(wid, layerAt(0).id, adet);
    expect(layerAt(0).pricing).toMatchObject({ unit: 'adet', quantity: null, quantityManual: false });

    ms().setLayerFabric(wid, layerAt(0).id, m2);
    expect(layerAt(0).pricing).not.toHaveProperty('unit');
    expect(layerAt(0).pricing.quantity).toBeCloseTo(1.8, 10);
    expect(layerAt(0).pricing.quantityManual).toBe(false);
  });

  it('elle miktar birim değişince temizlenir; birim aynıysa korunur', () => {
    const wid = jaluziWindow();
    const m2 = mech('m2');
    const m2Other = mech('m2', 'baska');
    const adet = mech('adet');
    ms().setLayerFabric(wid, layerAt(0).id, m2);
    ms().setLayerQuantity(wid, layerAt(0).id, 2.4);

    ms().setLayerFabric(wid, layerAt(0).id, m2Other); // birim aynı: elle miktar korunur
    expect(layerAt(0).pricing).toMatchObject({ fabricId: m2Other, quantity: 2.4, quantityManual: true });

    ms().setLayerFabric(wid, layerAt(0).id, adet); // 2,40 m² asla 2,40 adet olmaz
    expect(layerAt(0).pricing).toMatchObject({ unit: 'adet', quantity: null, quantityManual: false });

    ms().setLayerQuantity(wid, layerAt(0).id, 4);
    ms().setLayerFabric(wid, layerAt(0).id, mech('adet', 'adet2')); // adet -> adet: elle 4 korunur
    expect(layerAt(0).pricing).toMatchObject({ unit: 'adet', quantity: 4, quantityManual: true });

    ms().setLayerFabric(wid, layerAt(0).id, m2); // adet -> m²: elle 4 temizlenir, öneri gelir
    expect(layerAt(0).pricing.quantityManual).toBe(false);
    expect(layerAt(0).pricing).not.toHaveProperty('unit');
    expect(layerAt(0).pricing.quantity).toBeCloseTo(1.8, 10);
  });

  it('kayıt kaldırılınca satır varsayılan birime döner (unit kalkar), fiyat kalır', () => {
    const wid = jaluziWindow();
    ms().setLayerFabric(wid, layerAt(0).id, mech('adet', 'adet', 800));
    ms().setLayerQuantity(wid, layerAt(0).id, 3);

    ms().setLayerFabric(wid, layerAt(0).id, null);
    expect(layerAt(0).pricing).not.toHaveProperty('unit');
    expect(layerAt(0).pricing).toMatchObject({ fabricId: null, unitPrice: 800, quantityManual: false });
    expect(layerAt(0).pricing.quantity).toBeCloseTo(1.8, 10); // varsayılan birimde öneri

    // Varsayılan birimdeki kaydı kaldırmak elle miktara dokunmaz (birim değişmedi).
    ms().setLayerFabric(wid, layerAt(0).id, mech('m2'));
    ms().setLayerQuantity(wid, layerAt(0).id, 2);
    ms().setLayerFabric(wid, layerAt(0).id, null);
    expect(layerAt(0).pricing).toMatchObject({ fabricId: null, quantity: 2, quantityManual: true });
  });

  it('mekanik satıra mt kayıt seçilir; boş fiyatlı kayıt mevcut birim fiyatı ezmez', () => {
    const wid = jaluziWindow();
    ms().setLayerUnitPrice(wid, layerAt(0).id, 650);
    ms().setLayerFabric(wid, layerAt(0).id, mech('mt', 'metre', null));
    expect(layerAt(0).pricing).toMatchObject({ unit: 'mt', unitPrice: 650, quantity: null });
  });

  it('rustik davranışı aynen: mt öneri, m² reddedilir', () => {
    const wid = windowOfWidth(364);
    ms().addRustik(wid);
    ms().setProductSize(wid, layerAt(0).id, 'width', 364); // rustikte uzunluk elle girilir (H3)
    const rustik = (unit: 'mt' | 'm2', model: string) =>
      cat().addFabric({ category: 'accessory', brand: 'V', model, color: '', unit, unitPrice: 2850 })!;
    ms().setLayerFabric(wid, layerAt(0).id, rustik('mt', 'R-mt'));
    expect(layerAt(0).pricing.unit).toBe('mt');
    expect(layerAt(0).pricing.quantity).toBeCloseTo(3.64, 10);
    ms().setLayerFabric(wid, layerAt(0).id, rustik('m2', 'R-m2'));
    expect(layerAt(0).pricing.unit).toBe('mt');
  });
});
