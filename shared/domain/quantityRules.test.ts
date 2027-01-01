import { defaultShopSettings, type PleatType, type ShopSettings } from './catalog';
import { createFon, createGuneslik, createMechanical, createMechanicalPair, createRustik, createTul, createWallpaper, emptyPricing } from './product';
import { quantityFormula, recentCardPriceLines, recomputeAutoQuantities, roundUpToStep, suggestedQuantity } from './pricing';
import type { MechanicalProductType, ProductLayer, WidthSegment, Window } from './types';

// Teslim Revize V1: miktar kuralları (yuvarlama yukarı, plise / diğer mekanik minimum). Sayılar perdecinin ayarıdır.

const PLEAT_3: PleatType = { id: 'p3', sortIndex: 0, name: "3'lü", ratio: 3, archivedAt: null };
const PLEATS = [PLEAT_3];

function settings(patch: Partial<ShopSettings> = {}): ShopSettings {
  return { ...defaultShopSettings(), fabricAllowanceCm: 20, ...patch };
}

const NO_RULES = settings();
const STEP_10 = settings({ quantityRoundStep: 0.1 });

function segments(...widths: (number | null)[]): WidthSegment[] {
  return widths.map((width, index) => ({ id: `s${index}`, sortIndex: index, kind: 'wall', width, note: null }));
}

function windowOf(widths: (number | null)[], layers: ProductLayer[] = []): Window {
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

function mech(type: MechanicalProductType, width: number | null, height: number | null) {
  return { ...createMechanical(type), width, height };
}

describe('roundUpToStep (V1)', () => {
  it('adım 0,10: 1,21 ve 1,28 -> 1,30; 1,30 aynen; 9,71 -> 9,80', () => {
    expect(roundUpToStep(1.21, 0.1)).toBe(1.3);
    expect(roundUpToStep(1.28, 0.1)).toBe(1.3);
    expect(roundUpToStep(1.3, 0.1)).toBe(1.3);
    expect(roundUpToStep(9.71, 0.1)).toBe(9.8);
  });

  it('kayan nokta hatası katı bir üste atlatmaz: her 0,1 katı aynen kalır', () => {
    for (let k = 1; k <= 400; k += 1) {
      const value = k * 0.1; // 0.30000000000000004 gibi gürültülü değerler dahil
      expect(roundUpToStep(value, 0.1)).toBe(Number((k / 10).toFixed(1)));
    }
    expect(roundUpToStep(1.3000000000000003, 0.1)).toBe(1.3);
    expect(roundUpToStep(0.1 + 0.2, 0.1)).toBe(0.3);
  });

  it('sonuç gürültüsüz (1,3000000000000003 değil 1,3)', () => {
    expect(String(roundUpToStep(1.25, 0.1))).toBe('1.3');
    expect(String(roundUpToStep(2.01, 0.1))).toBe('2.1');
  });

  it('adım 0,5 ve 0,05; tam sayı adım', () => {
    expect(roundUpToStep(1.21, 0.5)).toBe(1.5);
    expect(roundUpToStep(1.5, 0.5)).toBe(1.5);
    expect(roundUpToStep(1.21, 0.05)).toBe(1.25);
    expect(roundUpToStep(3.2, 1)).toBe(4);
  });

  it('adım null (ya da sıfır/negatif): değer aynen', () => {
    expect(roundUpToStep(1.21, null)).toBe(1.21);
    expect(roundUpToStep(1.21, 0)).toBe(1.21);
    expect(roundUpToStep(1.21, -0.1)).toBe(1.21);
  });

  it('sıfır sıfır kalır', () => {
    expect(roundUpToStep(0, 0.1)).toBe(0);
  });
});

describe('suggestedQuantity: yuvarlama (V1)', () => {
  it('tül 317 × 3 + 20 = 9,71 -> 9,80', () => {
    const tul = { ...createTul(), pricing: { ...emptyPricing(), pleatTypeId: 'p3' } };
    expect(suggestedQuantity(tul, windowOf([317]), PLEATS, STEP_10)).toBe(9.8);
    expect(suggestedQuantity(tul, windowOf([317]), PLEATS, NO_RULES)).toBeCloseTo(9.71, 10);
  });

  it('fon, güneşlik (pilesiz ve pileli), rustik mt, duvar kağıdı yuvarlanır', () => {
    const fon = { ...createFon('left'), width: 100, pricing: { ...emptyPricing(), pleatTypeId: 'p3' } };
    expect(suggestedQuantity(fon, windowOf([317]), PLEATS, STEP_10)).toBe(3.2);
    const guneslik = { ...createGuneslik(), width: 251 };
    // (251 + 20) / 100 = 2,71 -> 2,80
    expect(suggestedQuantity(guneslik, windowOf([100]), PLEATS, STEP_10)).toBe(2.8);
    const rustik = { ...createRustik(), width: 364 };
    expect(suggestedQuantity(rustik, windowOf([100]), PLEATS, STEP_10)).toBe(3.7);
    const wallpaper = { ...createWallpaper(), pricing: emptyPricing(), width: 100, height: 121 };
    expect(suggestedQuantity(wallpaper, windowOf([]), PLEATS, STEP_10)).toBe(1.3);
  });

  it('mekanik m² yuvarlanır: 100 × 121 -> 1,21 -> 1,30', () => {
    expect(suggestedQuantity(mech('stor', 100, 121), windowOf([]), [], STEP_10)).toBe(1.3);
    expect(suggestedQuantity(mech('jaluzi', 100, 128), windowOf([]), [], STEP_10)).toBe(1.3);
    expect(suggestedQuantity(mech('zebra', 100, 130), windowOf([]), [], STEP_10)).toBe(1.3);
  });

  it('adet ve varsayılan dışı birimde öneri zaten yok: kural bir şey eklemez', () => {
    const rustikAdet = { ...createRustik(), width: 364, pricing: { ...emptyPricing(), unit: 'adet' as const } };
    expect(suggestedQuantity(rustikAdet, windowOf([100]), PLEATS, settings({ quantityRoundStep: 0.1, minMechanicalM2: 1 }))).toBeNull();
    const storAdet = { ...mech('stor', 100, 58), pricing: { ...emptyPricing(), unit: 'adet' as const } };
    expect(suggestedQuantity(storAdet, windowOf([]), [], settings({ quantityRoundStep: 0.1, minMechanicalM2: 1 }))).toBeNull();
  });

  it('girdi eksikse null kalır', () => {
    expect(suggestedQuantity(mech('stor', 100, null), windowOf([]), [], settings({ quantityRoundStep: 0.1, minMechanicalM2: 1 }))).toBeNull();
  });
});

describe('suggestedQuantity: minimum (V1)', () => {
  it('plise 100 × 58 = 0,58, minimum 1 -> 1,00; minimumun üstü aynen', () => {
    const rules = settings({ minPliseM2: 1 });
    expect(suggestedQuantity(mech('plise', 100, 58), windowOf([]), [], rules)).toBe(1);
    expect(suggestedQuantity(mech('plise', 100, 150), windowOf([]), [], rules)).toBe(1.5);
    expect(suggestedQuantity(mech('plise', 100, 100), windowOf([]), [], rules)).toBe(1); // tam minimum
  });

  it('plise minimumu yalnız plisede, diğer mekanik minimumu yalnız diğer mekaniklerde', () => {
    const rules = settings({ minPliseM2: 1, minMechanicalM2: 0.8 });
    for (const type of ['stor', 'dikey_stor', 'zebra', 'jaluzi', 'tul_stor'] as const) {
      expect(suggestedQuantity(mech(type, 100, 58), windowOf([]), [], rules)).toBe(0.8);
    }
    expect(suggestedQuantity(mech('plise', 100, 58), windowOf([]), [], rules)).toBe(1);
    // diğer mekanik ayarı plisede, plise ayarı storda işlemez
    expect(suggestedQuantity(mech('plise', 100, 58), windowOf([]), [], settings({ minMechanicalM2: 0.8 }))).toBeCloseTo(0.58, 10);
    expect(suggestedQuantity(mech('stor', 100, 58), windowOf([]), [], settings({ minPliseM2: 1 }))).toBeCloseTo(0.58, 10);
  });

  it('kumaşta ve duvar kağıdında minimum yok', () => {
    const rules = settings({ minPliseM2: 5, minMechanicalM2: 5 });
    const tul = { ...createTul(), width: 10, pricing: { ...emptyPricing(), pleatTypeId: 'p3' } };
    expect(suggestedQuantity(tul, windowOf([10]), PLEATS, rules)).toBeCloseTo(0.5, 10);
    const wallpaper = { ...createWallpaper(), pricing: emptyPricing(), width: 100, height: 58 };
    expect(suggestedQuantity(wallpaper, windowOf([]), [], rules)).toBeCloseTo(0.58, 10);
  });

  it('sıra: önce yuvarlama sonra minimum', () => {
    // 0,58 -> yuvarla 0,60 -> minimum 1 -> 1
    expect(suggestedQuantity(mech('plise', 100, 58), windowOf([]), [], settings({ quantityRoundStep: 0.1, minPliseM2: 1 }))).toBe(1);
    // minimum yuvarlanmaz: minimum 0,95 ve adım 0,1, ham 0,5 -> 0,5 -> 0,95 (minimum aynen, 1,0 değil)
    expect(suggestedQuantity(mech('plise', 100, 50), windowOf([]), [], settings({ quantityRoundStep: 0.1, minPliseM2: 0.95 }))).toBe(0.95);
    // yuvarlama minimumun üstüne çıkarırsa minimum devreye girmez: 0,91 -> 1,0 (adım 0,5), minimum 0,95
    expect(suggestedQuantity(mech('plise', 100, 91), windowOf([]), [], settings({ quantityRoundStep: 0.5, minPliseM2: 0.95 }))).toBe(1);
  });

  it('çift bölmelerde (çiftli plise, tül stor) her bölmeye ayrı uygulanır', () => {
    const rules = settings({ minPliseM2: 1, minMechanicalM2: 0.8 });
    const [upper, lower] = createMechanicalPair('plise', null);
    const upperSized = { ...upper, width: 100, height: 40 };
    const lowerSized = { ...lower, width: 100, height: 150 };
    expect(suggestedQuantity(upperSized, windowOf([]), [], rules)).toBe(1);
    expect(suggestedQuantity(lowerSized, windowOf([]), [], rules)).toBe(1.5);
    const [tul, stor] = createMechanicalPair('tul_stor', null);
    expect(suggestedQuantity({ ...tul, width: 100, height: 30 }, windowOf([]), [], rules)).toBe(0.8);
    expect(suggestedQuantity({ ...stor, width: 100, height: 120 }, windowOf([]), [], rules)).toBe(1.2);
  });

  it('ayarlar boşsa ham miktar', () => {
    expect(suggestedQuantity(mech('plise', 100, 58), windowOf([]), [], NO_RULES)).toBeCloseTo(0.58, 10);
  });
});

describe('quantityFormula: kural metinleri (V1)', () => {
  it('kural uygulanmadıysa bugünkü metin', () => {
    expect(quantityFormula(mech('stor', 100, 121), windowOf([]), [], NO_RULES)).toBe('100 × 121 cm = 1,21 m²');
    // yuvarlama değişiklik yapmadıysa ok yok
    expect(quantityFormula(mech('stor', 100, 130), windowOf([]), [], STEP_10)).toBe('100 × 130 cm = 1,30 m²');
    // minimum aşılmadıysa ok yok
    expect(quantityFormula(mech('plise', 100, 150), windowOf([]), [], settings({ minPliseM2: 1 }))).toBe('100 × 150 cm = 1,50 m²');
  });

  it('yuvarlama: ham miktar, ok, yuvarlanmış', () => {
    expect(quantityFormula(mech('stor', 100, 121), windowOf([]), [], STEP_10)).toBe('100 × 121 cm = 1,21 m² → 1,30 m²');
  });

  it('minimum: ham miktar, ok, "en az"', () => {
    expect(quantityFormula(mech('plise', 100, 58), windowOf([]), [], settings({ minPliseM2: 1 }))).toBe('100 × 58 cm = 0,58 m² → en az 1,00 m²');
  });

  it('ikisi birden uygulanmışsa son sonuç tek okla', () => {
    const both = settings({ quantityRoundStep: 0.1, minPliseM2: 1 });
    expect(quantityFormula(mech('plise', 100, 58), windowOf([]), [], both)).toBe('100 × 58 cm = 0,58 m² → en az 1,00 m²');
  });

  it('kumaş formülü: yuvarlama sonuca eklenir', () => {
    const tul = { ...createTul(), pricing: { ...emptyPricing(), pleatTypeId: 'p3' } };
    expect(quantityFormula(tul, windowOf([317]), PLEATS, STEP_10)).toBe("317 cm × 3 (3'lü) + 20 cm pay = 9,71 mt → 9,80 mt");
    const rustik = { ...createRustik(), width: 364 };
    expect(quantityFormula(rustik, windowOf([100]), PLEATS, STEP_10)).toBe('364 cm = 3,64 mt → 3,70 mt');
  });
});

describe('ayar değişimi geriye işlemez (V1, F4)', () => {
  it('ayar değişince eski otomatik satırın miktarı değişmez; girdisi değişen satır yeni ayarı kullanır', () => {
    const stor = { ...mech('stor', 100, 121), pricing: { ...emptyPricing(), quantity: 1.21 } };
    const before = windowOf([], [stor]);
    // Ayar değişti, satırın girdisi aynı: recompute AYNI pencereyi döner.
    expect(recomputeAutoQuantities(before, before, [], STEP_10)).toBe(before);
    // Girdi değişti (yükseklik 128): yeni ayarla yuvarlanır.
    const resized = windowOf([], [{ ...stor, height: 128 }]);
    const after = recomputeAutoQuantities(before, resized, [], STEP_10);
    expect(after.productLayers[0].pricing.quantity).toBe(1.3);
  });

  it('elle girilen miktar kurala bakmadan korunur', () => {
    const stor = { ...mech('plise', 100, 58), pricing: { ...emptyPricing(), quantity: 0.5, quantityManual: true } };
    const before = windowOf([], [stor]);
    const resized = windowOf([], [{ ...stor, height: 60 }]);
    const rules = settings({ quantityRoundStep: 0.1, minPliseM2: 1 });
    expect(recomputeAutoQuantities(before, resized, [], rules)).toBe(resized);
    expect(resized.productLayers[0].pricing.quantity).toBe(0.5);
  });
});

describe('Son Kullanılanlar kartı fiyat satırları (Revize V4)', () => {
  it('fiyat ve birim iki satır; fiyat yoksa yalnız birim', () => {
    expect(recentCardPriceLines({ unit: 'adet', unitPrice: 500 })).toEqual({ price: '500 TL', unit: '/ adet' });
    expect(recentCardPriceLines({ unit: 'm2', unitPrice: 1250.5 })).toEqual({ price: '1.250,50 TL', unit: '/ m²' });
    expect(recentCardPriceLines({ unit: 'mt', unitPrice: 670 })).toEqual({ price: '670 TL', unit: '/ mt' });
    expect(recentCardPriceLines({ unit: 'adet', unitPrice: null })).toEqual({ price: 'adet', unit: null });
    // Sıfır fiyat boş değildir (Hediye): 0 TL yazılır.
    expect(recentCardPriceLines({ unit: 'adet', unitPrice: 0 })).toEqual({ price: '0 TL', unit: '/ adet' });
  });
});
