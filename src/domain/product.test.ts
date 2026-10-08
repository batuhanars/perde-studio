import {
  availableFonSides,
  createFon,
  createMechanical,
  createTul,
  glassOrdinal,
  hasMultipleGlasses,
  isMeasuredProduct,
  nextMechanicalSegmentId,
  releaseMechanicals,
  hasTul,
  PRODUCT_TYPES,
  productLayerLabels,
  productSizeText,
  productTypeLabel,
  tulEffectiveWidth,
} from './product';
import type { ProductLayer, SegmentKind, WidthSegment } from './types';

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

function segmentsOf(...kinds: SegmentKind[]): WidthSegment[] {
  return kinds.map((kind, index) => ({ id: `s${index}`, sortIndex: index, kind, width: 100, note: null }));
}
const stor = (segmentId: string | null) => createMechanical('stor', segmentId);
const jaluzi = (segmentId: string | null) => createMechanical('jaluzi', segmentId);
const boundTo = (layers: ProductLayer[]) => layers.map((layer) => (layer.type === 'stor' ? layer.segmentId : undefined));

describe('createMechanical segmentId (§3i-E2)', () => {
  it('verilmezse "Tüm camlar" (null), verilirse o cam', () => {
    expect(createMechanical('stor').segmentId).toBeNull();
    expect(createMechanical('stor', 's1').segmentId).toBe('s1');
  });
});

describe('nextMechanicalSegmentId (§3i-E2)', () => {
  it('cam yoksa null', () => {
    expect(nextMechanicalSegmentId([], [], 'stor')).toBeNull();
    expect(nextMechanicalSegmentId(segmentsOf('wall', 'wall'), [], 'stor')).toBeNull();
  });

  it('tek cam: her şey o cama gider', () => {
    const segments = segmentsOf('wall', 'glass', 'wall');
    expect(nextMechanicalSegmentId(segments, [], 'stor')).toBe('s1');
    expect(nextMechanicalSegmentId(segments, [stor('s1'), stor('s1')], 'stor')).toBe('s1');
  });

  it('iki camda stor/stor/stor: Cam 1, Cam 2, Cam 1', () => {
    const segments = segmentsOf('wall', 'glass', 'wall', 'glass');
    const layers: ProductLayer[] = [];
    for (let i = 0; i < 3; i += 1) layers.push(stor(nextMechanicalSegmentId(segments, layers, 'stor')));
    expect(boundTo(layers)).toEqual(['s1', 's3', 's1']);
  });

  it("stor + jaluzi karışık: her tür kendi sayımıyla Cam 1'den başlar", () => {
    const segments = segmentsOf('wall', 'glass', 'wall', 'glass');
    const layers: ProductLayer[] = [stor('s1'), stor('s3')];
    expect(nextMechanicalSegmentId(segments, layers, 'jaluzi')).toBe('s1');
    layers.push(jaluzi('s1'));
    expect(nextMechanicalSegmentId(segments, layers, 'jaluzi')).toBe('s3');
  });

  it('null (Tüm camlar) mekanikler sayıma girmez', () => {
    const segments = segmentsOf('glass', 'wall', 'glass');
    expect(nextMechanicalSegmentId(segments, [stor(null), stor(null)], 'stor')).toBe('s0');
    expect(nextMechanicalSegmentId(segments, [stor('s0'), stor(null)], 'stor')).toBe('s2');
  });

  it('ortadan cam silinmiş dizi: kalan camlar arasından, eşitlikte en soldaki', () => {
    // [D s0, C s1, D s2, C s3, C s4] içinden s1 silinmiş: camlar s3, s4.
    const segments = segmentsOf('wall', 'glass', 'wall', 'glass', 'glass').filter((segment) => segment.id !== 's1');
    expect(nextMechanicalSegmentId(segments, [], 'stor')).toBe('s3');
    expect(nextMechanicalSegmentId(segments, [stor('s3')], 'stor')).toBe('s4');
    // Silinen cama kalmış yetim bağ sayıma girmez (olmamalı, §2a/9).
    expect(nextMechanicalSegmentId(segments, [stor('s1')], 'stor')).toBe('s3');
  });

  it('plise de aynı kuralı izler', () => {
    const segments = segmentsOf('glass', 'glass');
    expect(nextMechanicalSegmentId(segments, [createMechanical('plise', 's0')], 'plise')).toBe('s1');
  });
});

describe('glassOrdinal (§3i-E2)', () => {
  const segments = segmentsOf('wall', 'glass', 'wall', 'glass', 'glass');

  it("yalnız camlar arasında soldan sağa, 1'den", () => {
    expect(glassOrdinal(segments, 's1')).toBe(1);
    expect(glassOrdinal(segments, 's3')).toBe(2);
    expect(glassOrdinal(segments, 's4')).toBe(3);
  });

  it('duvar ya da olmayan id: null', () => {
    expect(glassOrdinal(segments, 's0')).toBeNull();
    expect(glassOrdinal(segments, 'yok')).toBeNull();
  });
});

describe('hasMultipleGlasses', () => {
  it('2+ cam', () => {
    expect(hasMultipleGlasses(segmentsOf('wall', 'glass', 'wall'))).toBe(false);
    expect(hasMultipleGlasses(segmentsOf('glass', 'wall', 'glass'))).toBe(true);
  });
});

describe('releaseMechanicals (§3i-E2)', () => {
  it('o cama bağlı mekanikleri null yapar, ölçü ve notu korur; diğerleri aynı nesne', () => {
    const a = { ...stor('s1'), width: 90, note: 'not' };
    const b = stor('s3');
    const tul = createTul();
    const result = releaseMechanicals([tul, a, b], 's1');
    expect(result[0]).toBe(tul);
    expect(result[1]).toMatchObject({ id: a.id, segmentId: null, width: 90, note: 'not' });
    expect(result[2]).toBe(b);
  });

  it('etkilenen yoksa AYNI dizi döner', () => {
    const layers = [stor('s3'), stor(null), createTul()];
    expect(releaseMechanicals(layers, 's1')).toBe(layers);
  });
});
