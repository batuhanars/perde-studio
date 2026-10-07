import {
  availableFonSides,
  createFon,
  createMechanical,
  createTul,
  isMeasuredProduct,
  hasTul,
  PRODUCT_TYPES,
  productLayerLabels,
  productSizeText,
  productTypeLabel,
  tulEffectiveWidth,
} from './product';
import type { ProductLayer } from './types';

describe('PRODUCT_TYPES', () => {
  it('beş tip, seçici sırasıyla: Tül · Fon · Stor · Jaluzi · Plise (§3f)', () => {
    expect(PRODUCT_TYPES.map((definition) => definition.type)).toEqual(['tul', 'fon', 'stor', 'jaluzi', 'plise']);
    expect(PRODUCT_TYPES.map((definition) => definition.label)).toEqual(['Tül', 'Fon', 'Stor', 'Jaluzi', 'Plise']);
  });
});

describe('productTypeLabel', () => {
  it('tipin kullanıcıya görünen adını döner', () => {
    expect(productTypeLabel('jaluzi')).toBe('Jaluzi');
  });
});

describe('create*', () => {
  it('tül ölçüsüz (null) doğar ve eksik sayımına girmez', () => {
    const tul = createTul();
    expect(tul).toMatchObject({ type: 'tul', width: null, height: null });
    expect(isMeasuredProduct(tul)).toBe(false);
  });

  it('fon null ölçülerle, rüstiksiz doğar', () => {
    expect(createFon('left')).toMatchObject({ type: 'fon', side: 'left', width: null, height: null, hasRustik: false });
  });

  it('mekanik null ölçülerle doğar', () => {
    expect(createMechanical('plise')).toMatchObject({ type: 'plise', width: null, height: null });
  });
});

describe('tulEffectiveWidth (§3g-4/1)', () => {
  const segments = [{ width: 40 }, { width: 100 }, { width: 40 }];

  it('elle girilmemişse pencere toplamı', () => {
    expect(tulEffectiveWidth(createTul(), segments)).toBe(180);
  });

  it('elle girilmişse o (toplamdan farklı olabilir)', () => {
    expect(tulEffectiveWidth({ ...createTul(), width: 250 }, segments)).toBe(250);
  });

  it('girilmemiş ve toplam da bilinmiyorsa null', () => {
    expect(tulEffectiveWidth(createTul(), [{ width: 40 }, { width: null }])).toBeNull();
  });
});

describe('availableFonSides (§2a/3)', () => {
  it('fon yoksa iki taraf da açık', () => {
    expect(availableFonSides([createTul()])).toEqual(['left', 'right']);
  });

  it('dolu taraf listeden düşer', () => {
    expect(availableFonSides([createFon('left')])).toEqual(['right']);
    expect(availableFonSides([createFon('right')])).toEqual(['left']);
  });

  it('iki taraf da doluysa boş — "Fon" pasif olur', () => {
    expect(availableFonSides([createFon('left'), createFon('right')])).toEqual([]);
  });
});

describe('hasTul', () => {
  it('tül varsa true', () => {
    expect(hasTul([createTul(), createFon('left')])).toBe(true);
    expect(hasTul([createFon('left')])).toBe(false);
  });
});

describe('productLayerLabels (§3f)', () => {
  it('Tül, Sol Fon / Sağ Fon; mekanik numarası aynı tipin kendi içindeki sırası', () => {
    const layers: ProductLayer[] = [
      createTul(),
      createFon('left'),
      createFon('right'),
      createMechanical('stor'),
      createMechanical('jaluzi'),
      createMechanical('stor'),
      createMechanical('plise'),
    ];

    expect(productLayerLabels(layers)).toEqual([
      'Tül',
      'Sol Fon',
      'Sağ Fon',
      'Stor 1',
      'Jaluzi 1',
      'Stor 2',
      'Plise 1',
    ]);
  });

  it('boş liste boş döner', () => {
    expect(productLayerLabels([])).toEqual([]);
  });
});

describe('productSizeText', () => {
  it('G × Y; boş ölçü ?', () => {
    expect(productSizeText({ ...createMechanical('stor'), width: 96, height: 162.5 })).toBe('96 × 162,5');
    expect(productSizeText(createFon('left'))).toBe('? × ?');
  });

  it('tül için null', () => {
    expect(productSizeText(createTul())).toBeNull();
  });
});
