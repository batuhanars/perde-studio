import { defaultShopSettings, type Fabric, type PleatType, type ShopSettings } from './catalog';
import { createFon, createGuneslik, createMechanical, createRustik, createTul, emptyPricing } from './product';
import {
  catalogDrift,
  formatMoney,
  formatMoneyAmount,
  formatQuantityNumber,
  missingReasonText,
  pricingAmountLine,
  pricingModalTitle,
  pricingSummaryLine,
  quantityBoxState,
  quantityFormula,
  formatQuantity,
  layerQuantityUnit,
  usesDefaultUnit,
  lineTotal,
  quantityUnit,
  recomputeAutoQuantities,
  suggestedQuantity,
  suggestedQuantityMissing,
} from './pricing';
import type { Window, WidthSegment } from './types';

const PLEAT_3: PleatType = { id: 'p3', sortIndex: 0, name: "3'lü", ratio: 3, archivedAt: null };
const PLEATS = [PLEAT_3];
const ALLOWANCE_20: ShopSettings = { ...defaultShopSettings(), fabricAllowanceCm: 20 };
const NO_ALLOWANCE: ShopSettings = { ...defaultShopSettings(), fabricAllowanceCm: null };

function segments(...widths: (number | null)[]): WidthSegment[] {
  return widths.map((width, index) => ({ id: `s${index}`, sortIndex: index, kind: 'wall', width, note: null }));
}

function windowOf(widths: (number | null)[], layers: Window['productLayers'] = []): Window {
  return {
    id: 'w1',
    sortIndex: 0,
    widthSegments: segments(...widths),
    leftHeight: null,
    rightHeight: null,
    productLayers: layers,
    canvasPosition: { x: 0, y: 0 },
    note: null,
  };
}

function tulWith(width: number | null, pleatTypeId: string | null) {
  return { ...createTul(), width, pricing: { ...emptyPricing(), pleatTypeId } };
}

describe('quantityUnit (F6)', () => {
  it('tül, fon, güneşlik mt; mekanikler m2', () => {
    expect(['tul', 'fon', 'guneslik'].map((t) => quantityUnit(t as 'tul'))).toEqual(['mt', 'mt', 'mt']);
    expect(['stor', 'jaluzi', 'plise'].map((t) => quantityUnit(t as 'stor'))).toEqual(['m2', 'm2', 'm2']);
  });
});

describe('suggestedQuantity (F2) — perdecinin kağıdından örnekler, pay 20', () => {
  it('tül 317 × 3 -> 9,71', () => {
    const win = windowOf([317]);
    expect(suggestedQuantity(tulWith(null, 'p3'), win, PLEATS, ALLOWANCE_20)).toBeCloseTo(9.71, 10);
  });

  it('tül 246 × 3 -> 7,58 (pencere toplamından)', () => {
    const win = windowOf([100, 46, 100]);
    expect(suggestedQuantity(tulWith(null, 'p3'), win, PLEATS, ALLOWANCE_20)).toBeCloseTo(7.58, 10);
  });

  it('tülün kendi genişliği pencere toplamının önüne geçer', () => {
    const win = windowOf([317]);
    expect(suggestedQuantity(tulWith(246, 'p3'), win, PLEATS, ALLOWANCE_20)).toBeCloseTo(7.58, 10);
  });

  it('fon: katmanın kendi genişliği (pencere toplamı DEĞİL)', () => {
    const fon = { ...createFon('left'), width: 100, pricing: { ...emptyPricing(), pleatTypeId: 'p3' } };
    expect(suggestedQuantity(fon, windowOf([317]), PLEATS, ALLOWANCE_20)).toBeCloseTo(3.2, 10);
    expect(suggestedQuantity({ ...fon, width: null }, windowOf([317]), PLEATS, ALLOWANCE_20)).toBeNull();
  });

  it('güneşlik 250 -> 2,70 ve 350 -> 3,70 (katsayı 1, pile yok)', () => {
    expect(suggestedQuantity(createGuneslik(), windowOf([250]), PLEATS, ALLOWANCE_20)).toBeCloseTo(2.7, 10);
    expect(suggestedQuantity(createGuneslik(), windowOf([350]), PLEATS, ALLOWANCE_20)).toBeCloseTo(3.7, 10);
    expect(suggestedQuantity({ ...createGuneslik(), width: 370 }, windowOf([100]), [], ALLOWANCE_20)).toBeCloseTo(3.9, 10);
  });

  it('stor 120 × 150 -> 1,80 m2 (pay ve pile işe karışmaz)', () => {
    const stor = { ...createMechanical('stor'), width: 120, height: 150 };
    expect(suggestedQuantity(stor, windowOf([]), [], NO_ALLOWANCE)).toBeCloseTo(1.8, 10);
  });

  it('her null girdi için null: genişlik, yükseklik, pile, pay', () => {
    const win = windowOf([317]);
    // tül: pile seçilmemiş / pay yok / genişlik yok
    expect(suggestedQuantity(tulWith(null, null), win, PLEATS, ALLOWANCE_20)).toBeNull();
    expect(suggestedQuantity(tulWith(null, 'p3'), win, PLEATS, NO_ALLOWANCE)).toBeNull();
    expect(suggestedQuantity(tulWith(null, 'p3'), windowOf([317, null]), PLEATS, ALLOWANCE_20)).toBeNull();
    expect(suggestedQuantity(tulWith(null, 'yok'), win, PLEATS, ALLOWANCE_20)).toBeNull(); // bilinmeyen pile
    // güneşlik: pay yok / genişlik yok
    expect(suggestedQuantity(createGuneslik(), windowOf([250]), PLEATS, NO_ALLOWANCE)).toBeNull();
    expect(suggestedQuantity(createGuneslik(), windowOf([null]), PLEATS, ALLOWANCE_20)).toBeNull();
    // mekanik: genişlik ya da yükseklik yok
    expect(suggestedQuantity({ ...createMechanical('stor'), width: 120 }, win, PLEATS, ALLOWANCE_20)).toBeNull();
    expect(suggestedQuantity({ ...createMechanical('plise'), height: 150 }, win, PLEATS, ALLOWANCE_20)).toBeNull();
  });

  it('pay 0 geçerlidir (null değil)', () => {
    expect(suggestedQuantity(tulWith(null, 'p3'), windowOf([100]), PLEATS, { ...defaultShopSettings(), fabricAllowanceCm: 0 })).toBeCloseTo(3, 10);
    expect(suggestedQuantity(createGuneslik(), windowOf([250]), PLEATS, { ...defaultShopSettings(), fabricAllowanceCm: 0 })).toBeCloseTo(2.5, 10);
  });

  it('arşivli pile türü seçili katmanda hâlâ hesaplanır (F7)', () => {
    const archived: PleatType = { ...PLEAT_3, archivedAt: '2026-10-10T00:00:00.000Z' };
    expect(suggestedQuantity(tulWith(null, 'p3'), windowOf([317]), [archived], ALLOWANCE_20)).toBeCloseTo(9.71, 10);
  });
});

describe('suggestedQuantityMissing', () => {
  it('ilk eksik girdiyi söyler; hesaplanabiliyorsa null', () => {
    expect(suggestedQuantityMissing(tulWith(null, 'p3'), windowOf([317]), PLEATS, ALLOWANCE_20)).toBeNull();
    expect(suggestedQuantityMissing(tulWith(null, 'p3'), windowOf([null]), PLEATS, ALLOWANCE_20)).toBe('width');
    expect(suggestedQuantityMissing(tulWith(null, null), windowOf([317]), PLEATS, ALLOWANCE_20)).toBe('pleat');
    expect(suggestedQuantityMissing(tulWith(null, 'p3'), windowOf([317]), PLEATS, NO_ALLOWANCE)).toBe('allowance');
    expect(suggestedQuantityMissing(createGuneslik(), windowOf([250]), PLEATS, NO_ALLOWANCE)).toBe('allowance');
    expect(suggestedQuantityMissing({ ...createMechanical('stor'), width: 5 }, windowOf([]), PLEATS, ALLOWANCE_20)).toBe('height');
    expect(suggestedQuantityMissing(createMechanical('stor'), windowOf([]), PLEATS, ALLOWANCE_20)).toBe('width');
  });
});

describe('recomputeAutoQuantities (F4, D2)', () => {
  const EMPTY = windowOf([317]);

  it('yeni (öncesinde olmayan) otomatik katmanın miktarı yazılır; elle katmana dokunulmaz', () => {
    const auto = tulWith(null, 'p3');
    const manual = { ...createGuneslik(), pricing: { ...emptyPricing(), quantity: 9.7, quantityManual: true } };
    const win = windowOf([317], [auto, manual]);

    const next = recomputeAutoQuantities(EMPTY, win, PLEATS, ALLOWANCE_20);

    expect(next.productLayers[0].pricing.quantity).toBeCloseTo(9.71, 10);
    expect(next.productLayers[1]).toBe(manual);
  });

  it('değişen bir şey yoksa aynı pencere nesnesi döner', () => {
    const win = windowOf([317], [createTul()]); // pile yok -> null, zaten null
    expect(recomputeAutoQuantities(win, win, PLEATS, ALLOWANCE_20)).toBe(win);
  });

  it('girdi eksikleşince otomatik miktar null olur', () => {
    const layer = { ...tulWith(null, 'p3'), pricing: { ...emptyPricing(), pleatTypeId: 'p3', quantity: 9.71 } };
    const before = windowOf([317], [layer]);
    const next = recomputeAutoQuantities(before, windowOf([null], [layer]), PLEATS, ALLOWANCE_20);
    expect(next.productLayers[0].pricing.quantity).toBeNull();
  });

  it('D2/1: girdisi değişmeyen katman ayar değişse de dokunulmaz; yeni katman yeni ayarla hesaplanır', () => {
    const tul = { ...tulWith(300, 'p3'), pricing: { ...emptyPricing(), pleatTypeId: 'p3', quantity: 9.3 } };
    const before = windowOf([300], [tul]);
    const guneslik = createGuneslik();
    const after = windowOf([300], [tul, guneslik]);

    const next = recomputeAutoQuantities(before, after, PLEATS, ALLOWANCE_20); // ayar pay 20; tülün 9,30'u pay 30'dan kalma

    expect(next.productLayers[0]).toBe(tul);
    expect(next.productLayers[0].pricing.quantity).toBe(9.3);
    expect(next.productLayers[1].pricing.quantity).toBeCloseTo(3.2, 10);
  });

  it('D2/2: kendi girdisi (genişlik) değişen katman yeni ayarla hesaplanır', () => {
    const tul = { ...tulWith(300, 'p3'), pricing: { ...emptyPricing(), pleatTypeId: 'p3', quantity: 9.3 } };
    const before = windowOf([300], [tul]);
    const after = windowOf([300], [{ ...tul, width: 310 }]);
    const next = recomputeAutoQuantities(before, after, PLEATS, ALLOWANCE_20);
    expect(next.productLayers[0].pricing.quantity).toBeCloseTo(9.5, 10);
  });

  it('D2/3: kendi genişliği boş tül pencere parçası değişince hesaplanır; genişliği dolu güneşlik hesaplanmaz', () => {
    const tul = { ...tulWith(null, 'p3'), pricing: { ...emptyPricing(), pleatTypeId: 'p3', quantity: 9.3 } };
    const guneslik = { ...createGuneslik(), width: 200, pricing: { ...emptyPricing(), quantity: 2.5 } };
    const before = windowOf([300], [tul, guneslik]);
    const after = windowOf([310], [tul, guneslik]);
    const next = recomputeAutoQuantities(before, after, PLEATS, ALLOWANCE_20);
    expect(next.productLayers[0].pricing.quantity).toBeCloseTo(9.5, 10);
    expect(next.productLayers[1]).toBe(guneslik);
  });

  it('D2/4: stor yüksekliği değişince yalnız stor hesaplanır', () => {
    const stor = { ...createMechanical('stor'), width: 100, height: 100, pricing: { ...emptyPricing(), quantity: 1 } };
    const jaluzi = { ...createMechanical('jaluzi'), width: 100, height: 100, pricing: { ...emptyPricing(), quantity: 9 } };
    const before = windowOf([], [stor, jaluzi]);
    const after = windowOf([], [{ ...stor, height: 150 }, jaluzi]);
    const next = recomputeAutoQuantities(before, after, PLEATS, ALLOWANCE_20);
    expect(next.productLayers[0].pricing.quantity).toBeCloseTo(1.5, 10);
    expect(next.productLayers[1]).toBe(jaluzi);
  });

  it('D2/5: pile seçimi değişince yalnız o katman hesaplanır', () => {
    const tul = { ...tulWith(300, 'p3'), pricing: { ...emptyPricing(), pleatTypeId: 'p3', quantity: 9.3 } };
    const fon = { ...createFon('left'), width: 100, pricing: { ...emptyPricing(), pleatTypeId: null, quantity: 4 } };
    const before = windowOf([300], [tul, fon]);
    const after = windowOf([300], [tul, { ...fon, pricing: { ...fon.pricing, pleatTypeId: 'p3' } }]);
    const next = recomputeAutoQuantities(before, after, PLEATS, ALLOWANCE_20);
    expect(next.productLayers[0]).toBe(tul);
    expect(next.productLayers[1].pricing.quantity).toBeCloseTo(3.2, 10);
  });
});

describe('lineTotal', () => {
  it('miktar × birim fiyat; biri null ise null (0 değil)', () => {
    expect(lineTotal({ quantity: 9.7, unitPrice: 670 })).toBeCloseTo(6499, 6);
    expect(lineTotal({ quantity: null, unitPrice: 670 })).toBeNull();
    expect(lineTotal({ quantity: 9.7, unitPrice: null })).toBeNull();
  });
});

describe('formatQuantity', () => {
  it('2 ondalık, virgül, birim; null -> —', () => {
    expect(formatQuantity(9.71, 'mt')).toBe('9,71 mt');
    expect(formatQuantity(10.5, 'm2')).toBe('10,50 m²');
    expect(formatQuantity(3, 'mt')).toBe('3,00 mt');
    expect(formatQuantity(null, 'mt')).toBe('—');
  });
});

describe('formatMoney (F11)', () => {
  it('tam sayı ondalıksız, binlik nokta', () => {
    expect(formatMoney(6499)).toBe('6.499 TL');
    expect(formatMoney(110669)).toBe('110.669 TL');
    expect(formatMoney(670)).toBe('670 TL');
    expect(formatMoney(0)).toBe('0 TL');
    expect(formatMoney(1234567)).toBe('1.234.567 TL');
  });

  it('kesirliyse 2 ondalık virgüllü, kuruşa yuvarlanır', () => {
    expect(formatMoney(6498.7)).toBe('6.498,70 TL');
    expect(formatMoney(9.71 * 670)).toBe('6.505,70 TL');
    expect(formatMoney(0.5)).toBe('0,50 TL');
    expect(formatMoney(1999.999)).toBe('2.000 TL');
  });
});

describe('formatMoneyAmount ve formatQuantityNumber', () => {
  it('TL soneki olmadan aynı sayı biçimi', () => {
    expect(formatMoneyAmount(670)).toBe('670');
    expect(formatMoneyAmount(6505.7)).toBe('6.505,70');
    expect(formatQuantityNumber(9.7)).toBe('9,70');
    expect(formatQuantityNumber(null)).toBe('—');
  });
});

describe('ürün satırı ve pencere özet metinleri (§5e)', () => {
  const full = { fabricId: 'f', variantId: null, pleatTypeId: 'p', quantity: 9.71, quantityManual: false, unitPrice: 670 };

  it('satır: pile adı başta, miktar × fiyat = tutar', () => {
    expect(pricingAmountLine(full, 'mt', "3'lü")).toBe("3'lü · 9,71 mt × 670 = 6.505,70 TL");
    expect(pricingAmountLine({ ...full, quantity: 9.7, quantityManual: true }, 'mt', null)).toBe('9,70 mt × 670 = 6.499 TL');
  });

  it('eksik parça "—" olur, tutar hesaplanmaz', () => {
    expect(pricingAmountLine({ ...full, unitPrice: null }, 'm2', null)).toBe('9,71 m² × — = —');
    expect(pricingAmountLine({ ...full, quantity: null }, 'mt', null)).toBe('— × 670 = —');
  });

  it('alt özet birim fiyatın yanında TL yazar', () => {
    expect(pricingSummaryLine(full, 'mt')).toBe('9,71 mt × 670 TL = 6.505,70 TL');
    expect(pricingSummaryLine({ ...full, quantity: null, unitPrice: null }, 'mt')).toBe('— × — = —');
  });

  it('başlık: etiket · oda · Pencere N', () => {
    expect(pricingModalTitle('Güneşlik 2', 'Salon', 3)).toBe('Güneşlik 2 · Salon · Pencere 3');
  });

  it('eksik neden metinleri', () => {
    expect(missingReasonText('width')).toBe('Genişlik girilmemiş');
    expect(missingReasonText('pleat')).toBe('Pile seçilmemiş');
    expect(missingReasonText('allowance')).toBe("Ayarlar'da pay girilmemiş");
    expect(missingReasonText('height')).toBe('Yükseklik girilmemiş');
  });
});

describe('güneşlikte pile (Teslim Revize A-h)', () => {
  const guneslik = (pleatTypeId: string | null, extra: object = {}) => ({
    ...createGuneslik(),
    width: 370,
    pricing: { ...emptyPricing(), pleatTypeId, ...extra },
  });

  it('pilesiz güneşlik miktarı eskisiyle aynı; pile seçilince katsayılı', () => {
    expect(suggestedQuantity(guneslik(null), windowOf([100]), PLEATS, ALLOWANCE_20)).toBeCloseTo(3.9, 10);
    expect(suggestedQuantity(guneslik('p3'), windowOf([100]), PLEATS, ALLOWANCE_20)).toBeCloseTo(11.3, 10);
  });

  it('pile hiçbir zaman eksik sayılmaz; formül metni katsayıyı gösterir', () => {
    expect(suggestedQuantityMissing(guneslik(null), windowOf([100]), PLEATS, ALLOWANCE_20)).toBeNull();
    expect(quantityFormula(guneslik('p3'), windowOf([100]), PLEATS, ALLOWANCE_20)).toBe(
      "370 cm × 3 (3'lü) + 20 cm pay = 11,30 mt"
    );
    expect(quantityFormula(guneslik(null), windowOf([100]), PLEATS, ALLOWANCE_20)).toBe('370 cm + 20 cm pay = 3,90 mt');
  });

  it('pile değişince otomatik miktar yenilenir; elle girilmiş miktar korunur', () => {
    const auto = guneslik(null, { quantity: 3.9 });
    const before = windowOf([100], [auto]);
    const after = windowOf([100], [{ ...auto, pricing: { ...auto.pricing, pleatTypeId: 'p3' } }]);
    expect(recomputeAutoQuantities(before, after, PLEATS, ALLOWANCE_20).productLayers[0].pricing.quantity).toBeCloseTo(11.3, 10);

    const manual = guneslik(null, { quantity: 5, quantityManual: true });
    const beforeManual = windowOf([100], [manual]);
    const afterManual = windowOf([100], [{ ...manual, pricing: { ...manual.pricing, pleatTypeId: 'p3' } }]);
    expect(recomputeAutoQuantities(beforeManual, afterManual, PLEATS, ALLOWANCE_20).productLayers[0].pricing.quantity).toBe(5);
  });
});

describe('quantityFormula (P3c/C1)', () => {
  it('tül: genişlik × katsayı (pile adı) + pay = sonuç', () => {
    expect(quantityFormula(tulWith(null, 'p3'), windowOf([317]), PLEATS, ALLOWANCE_20)).toBe(
      "317 cm × 3 (3'lü) + 20 cm pay = 9,71 mt"
    );
  });

  it('tül: pencere toplamı parçalanmaz, tek sayı yazılır', () => {
    expect(quantityFormula(tulWith(null, 'p3'), windowOf([100, 46, 100]), PLEATS, ALLOWANCE_20)).toBe(
      "246 cm × 3 (3'lü) + 20 cm pay = 7,58 mt"
    );
  });

  it('fon: katmanın kendi genişliği', () => {
    const fon = { ...createFon('left'), width: 100, pricing: { ...emptyPricing(), pleatTypeId: 'p3' } };
    expect(quantityFormula(fon, windowOf([317]), PLEATS, ALLOWANCE_20)).toBe("100 cm × 3 (3'lü) + 20 cm pay = 3,20 mt");
  });

  it('ondalıklı katsayı ve genişlik virgüllü, gereksiz sıfır yok', () => {
    const pleats: PleatType[] = [{ ...PLEAT_3, ratio: 2.5, name: 'Amerikan' }];
    expect(quantityFormula(tulWith(317.5, 'p3'), windowOf([100]), pleats, ALLOWANCE_20)).toBe(
      '317,5 cm × 2,5 (Amerikan) + 20 cm pay = 8,14 mt'
    );
  });

  it('pay 0 yine yazılır', () => {
    expect(quantityFormula(tulWith(null, 'p3'), windowOf([100]), PLEATS, { ...defaultShopSettings(), fabricAllowanceCm: 0 })).toBe(
      "100 cm × 3 (3'lü) + 0 cm pay = 3,00 mt"
    );
  });

  it('güneşlik: ×1 ve pile yazılmaz', () => {
    expect(quantityFormula({ ...createGuneslik(), width: 370 }, windowOf([100]), PLEATS, ALLOWANCE_20)).toBe(
      '370 cm + 20 cm pay = 3,90 mt'
    );
  });

  it('mekanik: genişlik × yükseklik cm = m²', () => {
    const stor = { ...createMechanical('stor'), width: 120, height: 150 };
    expect(quantityFormula(stor, windowOf([]), [], NO_ALLOWANCE)).toBe('120 × 150 cm = 1,80 m²');
  });

  it('önerilen null ise null: genişlik, pile, pay, yükseklik', () => {
    const win = windowOf([317]);
    expect(quantityFormula(tulWith(null, null), win, PLEATS, ALLOWANCE_20)).toBeNull();
    expect(quantityFormula(tulWith(null, 'p3'), win, PLEATS, NO_ALLOWANCE)).toBeNull();
    expect(quantityFormula(tulWith(null, 'p3'), windowOf([null]), PLEATS, ALLOWANCE_20)).toBeNull();
    expect(quantityFormula(createGuneslik(), windowOf([250]), PLEATS, NO_ALLOWANCE)).toBeNull();
    expect(quantityFormula({ ...createMechanical('stor'), width: 120 }, win, PLEATS, ALLOWANCE_20)).toBeNull();
  });
});

describe('quantityBoxState (F4, P3c/C2)', () => {
  const FORMULA = "317 cm × 3 (3'lü) + 20 cm pay = 9,71 mt";

  it('otomatik, önerilen = kayıtlı: formül ve "önerilen", sıfırlama yok', () => {
    expect(quantityBoxState({ quantity: 9.71, quantityManual: false }, null, 9.71, FORMULA)).toEqual({
      showSuggestedTag: true,
      hint: FORMULA,
      showReset: false,
    });
  });

  it('otomatik, önerilen null: neden metni, etiket ve sıfırlama yok', () => {
    expect(quantityBoxState({ quantity: null, quantityManual: false }, 'pleat', null, null)).toEqual({
      showSuggestedTag: false,
      hint: 'Pile seçilmemiş',
      showReset: false,
    });
  });

  it('otomatik, önerilen ≠ kayıtlı: "Ayarlar değişmiş", etiket yok, "Önerilene dön" var', () => {
    const next = "317 cm × 3 (3'lü) + 30 cm pay = 9,81 mt";
    expect(quantityBoxState({ quantity: 9.71, quantityManual: false }, null, 9.81, next)).toEqual({
      showSuggestedTag: false,
      hint: `Ayarlar değişmiş · şimdiki ayarla: ${next}`,
      showReset: true,
    });
  });

  it('elle, önerilen var: "Önerilen: formül" ve "Önerilene dön"', () => {
    expect(quantityBoxState({ quantity: 9.7, quantityManual: true }, null, 9.71, FORMULA)).toEqual({
      showSuggestedTag: false,
      hint: `Önerilen: ${FORMULA}`,
      showReset: true,
    });
  });

  it('elle, önerilen null: "Önerilen hesaplanamıyor · neden"', () => {
    expect(quantityBoxState({ quantity: 9.7, quantityManual: true }, 'allowance', null, null)).toEqual({
      showSuggestedTag: false,
      hint: "Önerilen hesaplanamıyor · Ayarlar'da pay girilmemiş",
      showReset: true,
    });
  });

  it('kayıtlı miktar SQLite gidiş-dönüşünde 1e-12 kayarsa yine "eşit" sayılır', () => {
    expect(quantityBoxState({ quantity: 9.71 + 1e-12, quantityManual: false }, null, 9.71, FORMULA).hint).toBe(FORMULA);
  });
});

describe('rustikte birim mt / adet (Teslim Revize H4)', () => {
  const adet = { ...createRustik(), width: 364, pricing: { ...emptyPricing(), unit: 'adet' as const } };

  it('layerQuantityUnit: rustikte katmandan (yoksa mt), diğerlerinde tipten', () => {
    expect(layerQuantityUnit(createRustik())).toBe('mt');
    expect(layerQuantityUnit(adet)).toBe('adet');
    expect(layerQuantityUnit({ ...adet, pricing: { ...adet.pricing, unit: undefined } })).toBe('mt');
    expect(layerQuantityUnit(createTul())).toBe('mt');
    expect(layerQuantityUnit(createMechanical('stor'))).toBe('m2');
  });

  it('adette öneri yok (uzunluk dolu olsa da); eksik neden "Miktar girin"', () => {
    expect(suggestedQuantity(adet, windowOf([364]), PLEATS, ALLOWANCE_20)).toBeNull();
    expect(suggestedQuantityMissing(adet, windowOf([364]), PLEATS, ALLOWANCE_20)).toBe('quantity');
    expect(quantityFormula(adet, windowOf([364]), PLEATS, ALLOWANCE_20)).toBeNull();
  });

  it('gösterim: "2 adet × 450 = 900 TL"', () => {
    const pricing = { ...emptyPricing(), unit: 'adet' as const, quantity: 2, quantityManual: true, unitPrice: 450 };
    expect(formatQuantity(2, 'adet')).toBe('2 adet');
    expect(formatQuantity(2.5, 'adet')).toBe('2,5 adet');
    expect(pricingAmountLine(pricing, 'adet', null)).toBe('2 adet × 450 = 900 TL');
    expect(pricingSummaryLine(pricing, 'adet')).toBe('2 adet × 450 TL = 900 TL');
  });

  it('kutu: adette boşken "Miktar girin", sonra alt metin ve "Önerilene dön" yok', () => {
    expect(quantityBoxState({ quantity: null, quantityManual: false, unit: 'adet' }, 'quantity', null, null)).toEqual({
      showSuggestedTag: false,
      hint: 'Miktar girin',
      showReset: false,
    });
    expect(quantityBoxState({ quantity: 2, quantityManual: true, unit: 'adet' }, 'quantity', null, null)).toEqual({
      showSuggestedTag: false,
      hint: null,
      showReset: false,
    });
  });

  it('mt -> adet: otomatik miktar silinir, elle girilen korunur', () => {
    const auto = { ...createRustik(), width: 364, pricing: { ...emptyPricing(), unit: 'mt' as const, quantity: 3.64 } };
    const manual = { ...createRustik(), width: 364, pricing: { ...emptyPricing(), unit: 'mt' as const, quantity: 7, quantityManual: true } };
    const toAdet = <T extends typeof auto>(layer: T) => ({ ...layer, pricing: { ...layer.pricing, unit: 'adet' as const } });
    const result = recomputeAutoQuantities(windowOf([364], [auto, manual]), windowOf([364], [toAdet(auto), toAdet(manual)]), PLEATS, ALLOWANCE_20);
    expect(result.productLayers[0].pricing.quantity).toBeNull();
    expect(result.productLayers[1].pricing.quantity).toBe(7);
  });
});

describe('rustik ürünü (Teslim Revize B-d)', () => {
  it('birim mt', () => {
    expect(quantityUnit('rustik')).toBe('mt');
  });

  it('önerilen miktar uzunluk / 100: pile ve pay yok (pay boş olsa da hesaplanır)', () => {
    expect(suggestedQuantity({ ...createRustik(), width: 364 }, windowOf([]), PLEATS, ALLOWANCE_20)).toBeCloseTo(3.64, 10);
    expect(suggestedQuantity({ ...createRustik(), width: 364 }, windowOf([]), PLEATS, NO_ALLOWANCE)).toBeCloseTo(3.64, 10);
  });

  it('uzunluk boşken öneri YOK (pencere toplamı ön değer değil, H3); elle girilince o', () => {
    expect(suggestedQuantity(createRustik(), windowOf([100, 264]), PLEATS, ALLOWANCE_20)).toBeNull();
    expect(suggestedQuantity({ ...createRustik(), width: 700 }, windowOf([100, 264]), PLEATS, ALLOWANCE_20)).toBe(7);
    expect(suggestedQuantity({ ...createRustik(), width: 364 }, windowOf([100, null]), PLEATS, ALLOWANCE_20)).toBeCloseTo(3.64, 10);
    expect(suggestedQuantityMissing(createRustik(), windowOf([100, 264]), PLEATS, ALLOWANCE_20)).toBe('length');
    expect(missingReasonText('length')).toBe('Uzunluk girilmemiş');
  });

  it('atanan perdenin genişliği de ön değer vermez', () => {
    const fon = { ...createFon('left'), width: 180 };
    const rustik = createRustik([fon.id]);
    expect(suggestedQuantity(rustik, windowOf([100, 264], [fon, rustik]), PLEATS, ALLOWANCE_20)).toBeNull();
  });

  it('formül: "364 cm = 3,64 mt"', () => {
    expect(quantityFormula({ ...createRustik(), width: 364 }, windowOf([364]), PLEATS, ALLOWANCE_20)).toBe('364 cm = 3,64 mt');
    expect(quantityFormula(createRustik(), windowOf([364]), PLEATS, ALLOWANCE_20)).toBeNull();
  });

  it('birim fiyatla toplam: elle 7 mt × 2850 = 19.950 TL', () => {
    const pricing = { ...emptyPricing(), quantity: 7, quantityManual: true, unitPrice: 2850 };
    expect(lineTotal(pricing)).toBe(19950);
    expect(formatMoney(lineTotal(pricing)!)).toBe('19.950 TL');
  });

  it('otomatik miktar yalnız girdisi (uzunluk) değişince yeniden yazılır; pencere toplamı rustiği ETKİLEMEZ (H3)', () => {
    const rustik = { ...createRustik(), width: 364 };
    const before = windowOf([100, 264], [rustik]);
    const widened = { ...before, widthSegments: segments(100, 300) };
    expect(recomputeAutoQuantities(before, widened, PLEATS, ALLOWANCE_20)).toBe(widened); // girdi aynı: boş adım yok
    const changed = recomputeAutoQuantities(before, { ...before, productLayers: [{ ...rustik, width: 400 }] }, PLEATS, ALLOWANCE_20);
    expect(changed.productLayers[0].pricing.quantity).toBeCloseTo(4, 10);
    // Elle moddaki rustik dokunulmaz.
    const manual = { ...createRustik(), pricing: { ...emptyPricing(), quantity: 7, quantityManual: true } };
    const kept = recomputeAutoQuantities(windowOf([100, 264], [manual]), windowOf([100, 300], [manual]), PLEATS, ALLOWANCE_20);
    expect(kept.productLayers[0].pricing.quantity).toBe(7);
  });
});

describe('serbest birim: satırın birimi kayıttan gelir (Teslim Revize R)', () => {
  const jaluzi = (unit?: 'mt' | 'm2' | 'adet', quantity: number | null = null, manual = false) => ({
    ...createMechanical('jaluzi'),
    width: 120,
    height: 150,
    pricing: { ...emptyPricing(), quantity, quantityManual: manual, ...(unit === undefined ? {} : { unit }) },
  });
  const tul = (unit?: 'mt' | 'm2' | 'adet') => ({
    ...tulWith(317, 'p3'),
    pricing: { ...emptyPricing(), pleatTypeId: 'p3', ...(unit === undefined ? {} : { unit }) },
  });
  const win = windowOf([317]);

  it('layerQuantityUnit: pricing.unit varsa o, yoksa rustikte mt, diğerlerinde tipin varsayılanı', () => {
    expect(layerQuantityUnit(jaluzi())).toBe('m2');
    expect(layerQuantityUnit(jaluzi('adet'))).toBe('adet');
    expect(layerQuantityUnit(jaluzi('mt'))).toBe('mt');
    expect(layerQuantityUnit(tul())).toBe('mt');
    expect(layerQuantityUnit(tul('m2'))).toBe('m2');
    expect(layerQuantityUnit(createRustik())).toBe('mt');
    expect(layerQuantityUnit({ ...createRustik(), pricing: { ...emptyPricing(), unit: 'adet' } })).toBe('adet');
  });

  it('usesDefaultUnit: varsayılan birimde true, değilse false; rustik hiçbir zaman true sayılmaz', () => {
    expect(usesDefaultUnit(jaluzi())).toBe(true);
    expect(usesDefaultUnit(jaluzi('m2'))).toBe(true);
    expect(usesDefaultUnit(jaluzi('adet'))).toBe(false);
    expect(usesDefaultUnit(jaluzi('mt'))).toBe(false);
    expect(usesDefaultUnit(tul())).toBe(true);
    expect(usesDefaultUnit(tul('m2'))).toBe(false);
    expect(usesDefaultUnit(tul('adet'))).toBe(false);
    expect(usesDefaultUnit(createRustik())).toBe(false);
    expect(usesDefaultUnit({ ...createRustik(), pricing: { ...emptyPricing(), unit: 'mt' } })).toBe(false);
  });

  it('varsayılan birimde öneri aynen: jaluzi 120 × 150 = 1,80 m²; tül 317 × 3 + 20 = 9,71', () => {
    expect(suggestedQuantity(jaluzi(), win, PLEATS, ALLOWANCE_20)).toBeCloseTo(1.8, 10);
    expect(suggestedQuantity(tul(), win, PLEATS, ALLOWANCE_20)).toBeCloseTo(9.71, 10);
  });

  it('varsayılan dışı birimde öneri YOK: jaluzi adet/mt, tül m²/adet (pile ve pay etkisiz); neden "quantity"', () => {
    for (const layer of [jaluzi('adet'), jaluzi('mt'), tul('m2'), tul('adet')]) {
      expect(suggestedQuantity(layer, win, PLEATS, ALLOWANCE_20)).toBeNull();
      expect(suggestedQuantityMissing(layer, win, PLEATS, ALLOWANCE_20)).toBe('quantity');
      expect(quantityFormula(layer, win, PLEATS, ALLOWANCE_20)).toBeNull();
    }
    // Pile seçili ve pay dolu olsa da, pile yok ve pay yok olsa da sonuç aynı.
    expect(suggestedQuantity(tul('m2'), win, [], NO_ALLOWANCE)).toBeNull();
  });

  it('güneşlik ve fon da aynı kural: varsayılan dışı birimde öneri yok', () => {
    const guneslik = { ...createGuneslik(), pricing: { ...emptyPricing(), unit: 'adet' as const } };
    expect(suggestedQuantity(guneslik, win, PLEATS, ALLOWANCE_20)).toBeNull();
    const fon = { ...createFon('left'), pricing: { ...emptyPricing(), pleatTypeId: 'p3', unit: 'm2' as const } };
    expect(suggestedQuantity(fon, win, PLEATS, ALLOWANCE_20)).toBeNull();
  });

  it('rustik kendi kuralıyla: mt öneri, adet elle (değişmedi)', () => {
    const mt = { ...createRustik(), width: 364 };
    expect(suggestedQuantity(mt, win, PLEATS, ALLOWANCE_20)).toBeCloseTo(3.64, 10);
    const adet = { ...mt, pricing: { ...emptyPricing(), unit: 'adet' as const } };
    expect(suggestedQuantity(adet, win, PLEATS, ALLOWANCE_20)).toBeNull();
    expect(suggestedQuantityMissing(adet, win, PLEATS, ALLOWANCE_20)).toBe('quantity');
  });

  it('kutu: varsayılan dışı birim adet gibi; boşken "Miktar girin", doluyken alt metin ve "Önerilene dön" yok', () => {
    const empty = quantityBoxState({ quantity: null, quantityManual: false, unit: 'm2' }, 'quantity', null, null);
    expect(empty).toEqual({ showSuggestedTag: false, hint: 'Miktar girin', showReset: false });
    const filled = quantityBoxState({ quantity: 3, quantityManual: true, unit: 'mt' }, 'quantity', null, null);
    expect(filled).toEqual({ showSuggestedTag: false, hint: null, showReset: false });
  });

  it('hesap: miktar × birim fiyat, dönüşüm yok (jaluzi 3 adet × 800 = 2.400; birim etiketi "adet")', () => {
    const pricing = { ...emptyPricing(), unit: 'adet' as const, quantity: 3, quantityManual: true, unitPrice: 800 };
    expect(lineTotal(pricing)).toBe(2400);
    expect(pricingAmountLine(pricing, 'adet', null)).toBe('3 adet × 800 = 2.400 TL');
  });

  it('recompute: birim değişince girdi aynı sayılmaz (m² -> adet miktarı siler, adet -> m² öneriyi geri getirir)', () => {
    const before = jaluzi('m2', 1.8);
    const toAdet = { ...before, pricing: { ...before.pricing, unit: 'adet' as const } };
    const afterAdet = recomputeAutoQuantities(windowOf([317], [before]), windowOf([317], [toAdet]), PLEATS, ALLOWANCE_20);
    expect(afterAdet.productLayers[0].pricing.quantity).toBeNull();

    const back = { ...toAdet, pricing: { ...toAdet.pricing, unit: undefined, quantity: null } };
    const afterBack = recomputeAutoQuantities(windowOf([317], [toAdet]), windowOf([317], [back]), PLEATS, ALLOWANCE_20);
    expect(afterBack.productLayers[0].pricing.quantity).toBeCloseTo(1.8, 10);
  });
});

describe('catalogDrift (Teslim AY1)', () => {
  const fabric = (unit: Fabric['unit'], unitPrice: number | null): Fabric => ({
    id: 'f1', category: 'fabric', brand: 'B', brandId: null, model: 'M', color: null, unit, unitPrice,
    priceUpdatedAt: null, lastUsedAt: null, createdAt: '2026-01-01T00:00:00Z', archivedAt: null,
  });
  const tul = (unit?: 'mt' | 'm2' | 'adet', unitPrice: number | null = 100) => ({
    ...createTul(), pricing: { ...emptyPricing(), fabricId: 'f1', unitPrice, ...(unit === undefined ? {} : { unit }) },
  });

  it('kayıt yok -> null', () => {
    expect(catalogDrift(tul(), null)).toBeNull();
  });
  it('aynı birim ve fiyat -> null (varsayılan birimde unit alanı olmayan tül mt ile mt kayıt)', () => {
    expect(catalogDrift(tul(), fabric('mt', 100))).toBeNull();
  });
  it('yalnız birim farkı', () => {
    expect(catalogDrift(tul(), fabric('adet', 100))).toEqual({ unit: true, price: false });
  });
  it('yalnız fiyat farkı', () => {
    expect(catalogDrift(tul(), fabric('mt', 120))).toEqual({ unit: false, price: true });
  });
  it('katalog fiyatı boşsa fiyat farkı yok', () => {
    expect(catalogDrift(tul(), fabric('mt', null))).toBeNull();
  });
  it('rustik -> null', () => {
    expect(catalogDrift({ ...createRustik(), pricing: { ...emptyPricing(), fabricId: 'f1', unitPrice: 1 } }, fabric('adet', 99))).toBeNull();
  });
});
