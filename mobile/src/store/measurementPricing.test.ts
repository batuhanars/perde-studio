import { defaultShopSettings } from '@shared/domain/catalog';
import { quantityBoxState, quantityFormula, suggestedQuantity, suggestedQuantityMissing } from '@shared/domain/pricing';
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

const GOLD = { category: 'fabric' as const, brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt' as const, unitPrice: 670 };

beforeEach(() => {
  resetStores();
  cat().addPleatType("3'lü", '3');
  cat().setFabricAllowance(20);
});

describe('F4: otomatik / elle miktar', () => {
  function tulWithPleat(width: number | null) {
    const wid = windowOfWidth(width);
    ms().addTul(wid);
    ms().setLayerPleat(wid, layerAt(0).id, cat().pleatTypes[0].id);
    return wid;
  }

  it('pile seçilince otomatik miktar yazılır (317 × 3 + 20 -> 9,71)', () => {
    tulWithPleat(317);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.71, 10);
    expect(layerAt(0).pricing.quantityManual).toBe(false);
  });

  it('otomatik modda pencere toplamı değişince miktar değişir', () => {
    const wid = tulWithPleat(317);
    ms().setSegmentWidth(wid, win().widthSegments[0].id, 246);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(7.58, 10);
  });

  it('otomatik modda tülün kendi genişliği değişince miktar değişir', () => {
    const wid = tulWithPleat(317);
    ms().setProductSize(wid, layerAt(0).id, 'width', 100);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(3.2, 10);
  });

  it('girdi eksikleşince (parça eklenir -> toplam null) otomatik miktar null olur', () => {
    const wid = tulWithPleat(317);
    ms().addSegment(wid, 'wall');
    expect(layerAt(0).pricing.quantity).toBeNull();
    ms().removeSegment(wid, win().widthSegments[1].id);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.71, 10);
  });

  it('elle yazılan miktar elle moda alır; genişlik değişse de dokunulmaz', () => {
    const wid = tulWithPleat(317);
    ms().setLayerQuantity(wid, layerAt(0).id, 9.7);
    expect(layerAt(0).pricing).toMatchObject({ quantity: 9.7, quantityManual: true });

    ms().setSegmentWidth(wid, win().widthSegments[0].id, 246);
    ms().setProductSize(wid, layerAt(0).id, 'width', 100);
    expect(layerAt(0).pricing.quantity).toBe(9.7);
  });

  it('"önerilene dön" otomatiğe geçirir ve yeniden hesaplar', () => {
    const wid = tulWithPleat(317);
    ms().setLayerQuantity(wid, layerAt(0).id, 9.7);
    ms().setSegmentWidth(wid, win().widthSegments[0].id, 246);

    ms().resetLayerQuantity(wid, layerAt(0).id);

    expect(layerAt(0).pricing.quantityManual).toBe(false);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(7.58, 10);
    ms().setSegmentWidth(wid, win().widthSegments[0].id, 317);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.71, 10);
  });

  it('ayar değişince mevcut katmanlar yeniden hesaplanmaz; katman girdisi sonra değişirse yeni ayarla', () => {
    const wid = tulWithPleat(317);
    cat().setFabricAllowance(50);
    cat().updatePleatType(cat().pleatTypes[0].id, "3'lü", '4');
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.71, 10);

    ms().setSegmentWidth(wid, win().widthSegments[0].id, 100);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(4.5, 10); // (100 × 4 + 50) / 100
  });

  it('D2: pay 30 -> 20 sonrası aynı pencereye güneşlik eklemek tülün 9,30 miktarını değiştirmez', () => {
    cat().setFabricAllowance(30);
    const wid = tulWithPleat(300);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.3, 10);

    cat().setFabricAllowance(20);
    ms().addGuneslik(wid);

    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.3, 10);
    expect(layerAt(1).pricing.quantity).toBeCloseTo(3.2, 10); // 300 + 20
    ms().setProductSize(wid, layerAt(0).id, 'width', 310);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.5, 10); // kendi girdisi değişti: yeni ayar
    expect(layerAt(1).pricing.quantity).toBeCloseTo(3.2, 10);
  });

  it('P3c/C2: ayar değişince kutu "Ayarlar değişmiş" der, kayıtlı miktar kalır, "önerilene dön" yeni ayarla yazar', () => {
    const wid = tulWithPleat(317);
    const state = () => {
      const { pleatTypes, settings } = cat();
      const layer = layerAt(0);
      return quantityBoxState(
        layer.pricing,
        suggestedQuantityMissing(layer, win(), pleatTypes, settings),
        suggestedQuantity(layer, win(), pleatTypes, settings),
        quantityFormula(layer, win(), pleatTypes, settings)
      );
    };
    expect(state().showSuggestedTag).toBe(true);

    cat().setFabricAllowance(30);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.71, 10);
    expect(state().hint).toBe("Ayarlar değişmiş · şimdiki ayarla: 317 cm × 3 (3'lü) + 30 cm pay = 9,81 mt");
    expect(state().showReset).toBe(true);

    ms().resetLayerQuantity(wid, layerAt(0).id);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.81, 10);
    expect(state().showSuggestedTag).toBe(true);
    expect(state().showReset).toBe(false);
  });

  it('mekanik: genişlik × yükseklik / 10000; yükseklik girilmeden null', () => {
    const wid = windowOfWidth(200);
    ms().addMechanical(wid, 'stor');
    ms().setProductSize(wid, layerAt(0).id, 'width', 120);
    expect(layerAt(0).pricing.quantity).toBeNull();
    ms().setProductSize(wid, layerAt(0).id, 'height', 150);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(1.8, 10);
  });

  it('elle miktar boşaltılabilir (null) ve negatif reddedilir', () => {
    const wid = tulWithPleat(317);
    ms().setLayerQuantity(wid, layerAt(0).id, null);
    expect(layerAt(0).pricing).toMatchObject({ quantity: null, quantityManual: true });
    ms().setLayerQuantity(wid, layerAt(0).id, -3);
    expect(layerAt(0).pricing.quantity).toBeNull();
  });

  it('geri al / ileri al fiyat eylemlerini kapsar', () => {
    const wid = tulWithPleat(317);
    ms().setLayerQuantity(wid, layerAt(0).id, 9.7);
    ms().setLayerUnitPrice(wid, layerAt(0).id, 670);

    ms().undo();
    expect(layerAt(0).pricing.unitPrice).toBeNull();
    ms().undo();
    expect(layerAt(0).pricing.quantityManual).toBe(false);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.71, 10);
    ms().redo();
    expect(layerAt(0).pricing).toMatchObject({ quantity: 9.7, quantityManual: true });
    ms().redo();
    expect(layerAt(0).pricing.unitPrice).toBe(670);
  });

  it('değişmeyen değer geçmişe adım yazmaz', () => {
    const wid = tulWithPleat(317);
    const id = layerAt(0).id;
    ms().setLayerUnitPrice(wid, id, 670);
    const pastLength = () => ms().historyByRoom[ms().selectedRoomId!].past.length;
    const before = pastLength();
    ms().setLayerUnitPrice(wid, id, 670);
    ms().setLayerPleat(wid, id, cat().pleatTypes[0].id);
    ms().resetLayerQuantity(wid, id);
    expect(pastLength()).toBe(before);
  });
});

describe('pile', () => {
  it('güneşlikte pile seçilir (A-h), mekanikte seçilmez; bilinmeyen/arşivli pile yok sayılır', () => {
    const wid = windowOfWidth(250);
    ms().addGuneslik(wid);
    ms().addMechanical(wid, 'stor');
    const pleatId = cat().pleatTypes[0].id;
    ms().setLayerPleat(wid, layerAt(0).id, pleatId);
    ms().setLayerPleat(wid, layerAt(1).id, pleatId);
    expect(layerAt(0).pricing.pleatTypeId).toBe(pleatId);
    expect(layerAt(1).pricing.pleatTypeId).toBeNull();

    ms().addTul(wid);
    ms().setLayerPleat(wid, layerAt(2).id, 'yok');
    expect(layerAt(2).pricing.pleatTypeId).toBeNull();
    cat().archivePleatType(pleatId);
    ms().setLayerPleat(wid, layerAt(2).id, pleatId);
    expect(layerAt(2).pricing.pleatTypeId).toBeNull();
  });

  it('seçili pile arşivlenince katman pile kimliğini ve miktarını korur (F7)', () => {
    const wid = windowOfWidth(317);
    ms().addTul(wid);
    const pleatId = cat().pleatTypes[0].id;
    ms().setLayerPleat(wid, layerAt(0).id, pleatId);
    cat().archivePleatType(pleatId);
    expect(layerAt(0).pricing.pleatTypeId).toBe(pleatId);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.71, 10);
  });
});

describe('F5/F6/F7: kumaş seçimi', () => {
  it('fiyatı kopyalar, lastUsedAt günceller; katalog fiyatı sonradan değişince katman değişmez', () => {
    const wid = windowOfWidth(317);
    ms().addTul(wid);
    const fabricId = cat().addFabric(GOLD)!;

    ms().setLayerFabric(wid, layerAt(0).id, fabricId);

    expect(layerAt(0).pricing).toMatchObject({ fabricId, unitPrice: 670 });
    expect(cat().fabrics[0].lastUsedAt).not.toBeNull();

    cat().updateFabric(fabricId, { ...GOLD, unitPrice: 999 });
    expect(layerAt(0).pricing.unitPrice).toBe(670);
  });

  it('birim fiyat elle değiştirilebilir', () => {
    const wid = windowOfWidth(317);
    ms().addTul(wid);
    ms().setLayerFabric(wid, layerAt(0).id, cat().addFabric(GOLD)!);
    ms().setLayerUnitPrice(wid, layerAt(0).id, 650);
    expect(layerAt(0).pricing.unitPrice).toBe(650);
    ms().setLayerUnitPrice(wid, layerAt(0).id, null);
    expect(layerAt(0).pricing.unitPrice).toBeNull();
  });

  it('S1: fiyatı boş kumaş seçilince elle yazılmış birim fiyat silinmez; fiyatlı kumaş üzerine yazar', () => {
    const wid = windowOfWidth(317);
    ms().addTul(wid);
    const noPrice = cat().addFabric({ ...GOLD, model: 'Nova', unitPrice: null })!;
    ms().setLayerUnitPrice(wid, layerAt(0).id, 650);

    ms().setLayerFabric(wid, layerAt(0).id, noPrice);
    expect(layerAt(0).pricing).toMatchObject({ fabricId: noPrice, unitPrice: 650 });

    ms().setLayerFabric(wid, layerAt(0).id, cat().addFabric(GOLD)!);
    expect(layerAt(0).pricing.unitPrice).toBe(670);
  });

  it('birimi ürününkinden farklı kayıt seçilir (Revize R: tül m², stor mt); lastUsedAt yazılır, birim satıra kopyalanır', () => {
    const wid = windowOfWidth(317);
    ms().addTul(wid);
    ms().addMechanical(wid, 'stor');
    const m2Fabric = cat().addFabric({ ...GOLD, unit: 'm2' })!;
    const mtFabric = cat().addFabric(GOLD)!;

    ms().setLayerFabric(wid, layerAt(0).id, m2Fabric);
    ms().setLayerFabric(wid, layerAt(1).id, mtFabric);

    expect(layerAt(0).pricing).toMatchObject({ fabricId: m2Fabric, unit: 'm2' });
    expect(layerAt(1).pricing).toMatchObject({ fabricId: mtFabric, unit: 'mt' });
    expect(cat().fabrics.every((fabric) => fabric.lastUsedAt !== null)).toBe(true);

    // Varsayılan birimdeki kayıt: alan yok.
    ms().setLayerFabric(wid, layerAt(0).id, mtFabric);
    expect(layerAt(0).pricing.fabricId).toBe(mtFabric);
    expect(layerAt(0).pricing).not.toHaveProperty('unit');
  });

  it('arşivli kumaş seçilemez; kullanan katman kumaş referansını korur', () => {
    const wid = windowOfWidth(317);
    ms().addTul(wid);
    ms().addGuneslik(wid);
    const fabricId = cat().addFabric(GOLD)!;
    ms().setLayerFabric(wid, layerAt(0).id, fabricId);

    cat().archiveFabric(fabricId);

    expect(layerAt(0).pricing.fabricId).toBe(fabricId);
    expect(cat().fabrics.find((f) => f.id === fabricId)).toBeDefined(); // adı okunmaya devam eder
    ms().setLayerFabric(wid, layerAt(1).id, fabricId);
    expect(layerAt(1).pricing.fabricId).toBeNull();
  });

  it('kumaş null ile kaldırılır, fiyata dokunulmaz; olmayan kumaş yok sayılır', () => {
    const wid = windowOfWidth(317);
    ms().addTul(wid);
    ms().setLayerFabric(wid, layerAt(0).id, cat().addFabric(GOLD)!);
    ms().setLayerFabric(wid, layerAt(0).id, 'yok');
    expect(layerAt(0).pricing.fabricId).not.toBeNull();
    ms().setLayerFabric(wid, layerAt(0).id, null);
    expect(layerAt(0).pricing).toMatchObject({ fabricId: null, unitPrice: 670 });
  });
});

describe('güneşlik (F8)', () => {
  it('birden çok eklenir, tülle aynı pencerede durur', () => {
    const wid = windowOfWidth(250);
    ms().addTul(wid);
    ms().addGuneslik(wid);
    ms().addGuneslik(wid);
    expect(win().productLayers.map((l) => l.type)).toEqual(['tul', 'guneslik', 'guneslik']);
  });

  it('önerilen miktar eklenirken yazılır (250 + 20 -> 2,70); pay yoksa null', () => {
    const wid = windowOfWidth(250);
    ms().addGuneslik(wid);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(2.7, 10);

    cat().setFabricAllowance(null);
    ms().addGuneslik(wid);
    expect(layerAt(1).pricing.quantity).toBeNull();
  });

  it('kendi genişliği 370 -> 3,90; ikincisi 325 -> 3,45', () => {
    const wid = windowOfWidth(250);
    ms().addGuneslik(wid);
    ms().addGuneslik(wid);
    ms().setProductSize(wid, layerAt(0).id, 'width', 370);
    ms().setProductSize(wid, layerAt(1).id, 'width', 325);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(3.9, 10);
    expect(layerAt(1).pricing.quantity).toBeCloseTo(3.45, 10);
  });

  it('removeProductLayer güneşliği siler', () => {
    const wid = windowOfWidth(250);
    ms().addGuneslik(wid);
    ms().removeProductLayer(wid, layerAt(0).id);
    expect(win().productLayers).toEqual([]);
  });
});

describe('rustik ürünü (Teslim Revize B-d)', () => {
  const RUSTIK = { category: 'accessory' as const, brand: 'Valens', model: 'Karaca', color: 'Antrasit', unit: 'mt' as const, unitPrice: 2850 };

  it('eklenince uzunluk boş, pencere toplamı ön değer değil: miktar null (H3); uzunluk girilince 364 cm -> 3,64 mt, pile ve pay gerekmez', () => {
    cat().setFabricAllowance(null);
    const wid = windowOfWidth(364);
    ms().addRustik(wid);
    expect(layerAt(0)).toMatchObject({ type: 'rustik', width: null });
    expect(layerAt(0).pricing.quantity).toBeNull();
    expect(layerAt(0).pricing.quantityManual).toBe(false);

    ms().setProductSize(wid, layerAt(0).id, 'width', 364);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(3.64, 10);
    expect(layerAt(0).pricing.quantityManual).toBe(false);
  });

  it('H4: birim kayıttan kopyalanır (adet), katalogda sonradan değişse katman bozulmaz; kayıt yokken mt', () => {
    const wid = windowOfWidth(364);
    ms().addRustik(wid);
    expect(layerAt(0).pricing.unit).toBe('mt');

    const adetId = cat().addFabric({ category: 'fabric', brand: 'Valens', model: 'Braket', color: '', unit: 'adet', unitPrice: 450 })!;
    ms().setLayerFabric(wid, layerAt(0).id, adetId);
    expect(layerAt(0).pricing).toMatchObject({ fabricId: adetId, unitPrice: 450, unit: 'adet' });

    ms().setLayerQuantity(wid, layerAt(0).id, 2);
    expect(layerAt(0).pricing).toMatchObject({ quantity: 2, quantityManual: true, unit: 'adet' });
    expect(2 * (layerAt(0).pricing.unitPrice ?? 0)).toBe(900);

    cat().archiveFabric(adetId);
    expect(layerAt(0).pricing.unit).toBe('adet');
  });

  it('H4: adet öneri üretmez; mt -> adet otomatik miktarı siler, elle girileni korur; adet -> mt uzunluktan önerir', () => {
    const wid = windowOfWidth(364);
    ms().addRustik(wid);
    ms().setProductSize(wid, layerAt(0).id, 'width', 364);
    const mtId = cat().addFabric(RUSTIK)!;
    const adetId = cat().addFabric({ category: 'fabric', brand: 'Valens', model: 'Braket', color: '', unit: 'adet', unitPrice: 450 })!;
    ms().setLayerFabric(wid, layerAt(0).id, mtId);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(3.64, 10);

    ms().setLayerFabric(wid, layerAt(0).id, adetId); // otomatik miktar silinir
    expect(layerAt(0).pricing).toMatchObject({ unit: 'adet', quantity: null, quantityManual: false });

    ms().setLayerQuantity(wid, layerAt(0).id, 2); // elle
    ms().setLayerFabric(wid, layerAt(0).id, mtId);
    expect(layerAt(0).pricing).toMatchObject({ unit: 'mt', quantity: 2, quantityManual: true }); // elle korunur

    ms().resetLayerQuantity(wid, layerAt(0).id);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(3.64, 10);
  });

  it('H4 (Revize R ile güncel): rustik m² kaydı seçemez; diğer ürünler adet kaydı seçer ve birim satıra yazılır', () => {
    const wid = windowOfWidth(364);
    ms().addTul(wid);
    ms().addRustik(wid);
    const adetId = cat().addFabric({ category: 'fabric', brand: 'Valens', model: 'Braket', color: '', unit: 'adet', unitPrice: 450 })!;
    const m2Id = cat().addFabric({ category: 'fabric', brand: 'Valens', model: 'Stor', color: '', unit: 'm2', unitPrice: 300 })!;
    ms().setLayerFabric(wid, layerAt(0).id, adetId);
    expect(layerAt(0).pricing).toMatchObject({ fabricId: adetId, unit: 'adet' });
    ms().setLayerFabric(wid, layerAt(1).id, m2Id);
    expect(layerAt(1).pricing.fabricId).toBeNull();
  });

  it('katalogdan mt kumaş seçilir, birim fiyat kopyalanır; elle 7 mt -> 19.950 TL', () => {
    const wid = windowOfWidth(364);
    ms().addRustik(wid);
    const id = cat().addFabric(RUSTIK)!;
    ms().setLayerFabric(wid, layerAt(0).id, id);
    expect(layerAt(0).pricing).toMatchObject({ fabricId: id, unitPrice: 2850 });

    ms().setLayerQuantity(wid, layerAt(0).id, 7);
    expect(layerAt(0).pricing).toMatchObject({ quantity: 7, quantityManual: true });
    expect(7 * (layerAt(0).pricing.unitPrice ?? 0)).toBe(19950);
  });

  it('uzunluk elle girilince öneri onu izler; pencere toplamı değişince elle uzunluk izlemez', () => {
    const wid = windowOfWidth(364);
    ms().addRustik(wid);
    ms().setProductSize(wid, layerAt(0).id, 'height', 200); // rustikte yükseklik yok: yok sayılır
    expect(layerAt(0)).not.toHaveProperty('height');

    ms().setProductSize(wid, layerAt(0).id, 'width', 500);
    expect(layerAt(0)).toMatchObject({ width: 500 });
    expect(layerAt(0).pricing.quantity).toBe(5);

    ms().setSegmentWidth(wid, win().widthSegments[0].id, 400);
    expect(layerAt(0).pricing.quantity).toBe(5);

    ms().setProductSize(wid, layerAt(0).id, 'width', null); // Sil -> boş, ön değer yok (H3)
    expect(layerAt(0).width).toBeNull();
    expect(layerAt(0).pricing.quantity).toBeNull();
  });

  it('çift tül (C4-a): ön değer yok; her biri kendi genişliği, pilesi ve fiyatıyla', () => {
    const wid = windowOfWidth(317);
    ms().addTul(wid);
    ms().addTul(wid);
    ms().setLayerPleat(wid, layerAt(0).id, cat().pleatTypes[0].id);
    // İki tülde pencere genişliği ön değer değil: genişlik girilmeden öneri yok.
    expect(layerAt(0).pricing.quantity).toBeNull();
    ms().setProductSize(wid, layerAt(0).id, 'width', 317);
    expect(layerAt(0).pricing.quantity).toBeCloseTo(9.71, 10);
    expect(layerAt(1).pricing.quantity).toBeNull();
    ms().setLayerUnitPrice(wid, layerAt(1).id, 50);
    expect(layerAt(0).pricing.unitPrice).toBeNull();
    expect(layerAt(1).pricing.unitPrice).toBe(50);
  });
});
