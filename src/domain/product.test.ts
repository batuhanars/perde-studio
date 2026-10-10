import {
  availableFonSides,
  createFon,
  createMechanical,
  createTul,
  glassOrdinal,
  hasMultipleGlasses,
  isMeasuredProduct,
  nextMechanicalSegmentId,
  attachMechanicalsToFirstGlass,
  emptyGlassIds,
  hasGlass,
  hasTul,
  mechanicalBindingsValid,
  relocateMechanicals,
  PRODUCT_TYPES,
  productLayerLabels,
  productSizeText,
  productTypeLabel,
  effectiveWidth,
} from './product';
import type { ProductLayer, SegmentKind, WidthSegment } from './types';

describe('PRODUCT_TYPES', () => {
  it('altı tip, seçici sırasıyla: Tül · Fon · Güneşlik · Stor · Jaluzi · Plise (§3f, Fiyat F8)', () => {
    expect(PRODUCT_TYPES.map((definition) => definition.type)).toEqual(['tul', 'fon', 'guneslik', 'stor', 'jaluzi', 'plise']);
    expect(PRODUCT_TYPES.map((definition) => definition.label)).toEqual(['Tül', 'Fon', 'Güneşlik', 'Stor', 'Jaluzi', 'Plise']);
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

describe('effectiveWidth (§3g-4/1)', () => {
  const segments = [{ width: 40 }, { width: 100 }, { width: 40 }];

  it('elle girilmemişse pencere toplamı', () => {
    expect(effectiveWidth(createTul(), segments)).toBe(180);
  });

  it('elle girilmişse o (toplamdan farklı olabilir)', () => {
    expect(effectiveWidth({ ...createTul(), width: 250 }, segments)).toBe(250);
  });

  it('girilmemiş ve toplam da bilinmiyorsa null', () => {
    expect(effectiveWidth(createTul(), [{ width: 40 }, { width: null }])).toBeNull();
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
  it('verilmezse camsız (null), verilirse o cam', () => {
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

describe('mechanicalBindingsValid (§3j/1)', () => {
  it('cam yokken hepsi null olmalı', () => {
    const segments = segmentsOf('wall', 'wall');
    expect(hasGlass(segments)).toBe(false);
    expect(mechanicalBindingsValid(segments, [stor(null), createTul()])).toBe(true);
    expect(mechanicalBindingsValid(segments, [stor('s0')])).toBe(false);
  });

  it('cam varken her mekanik bir camda olmalı, null ve duvar/yabancı id geçersiz', () => {
    const segments = segmentsOf('wall', 'glass');
    expect(mechanicalBindingsValid(segments, [stor('s1'), jaluzi('s1')])).toBe(true);
    expect(mechanicalBindingsValid(segments, [stor(null)])).toBe(false);
    expect(mechanicalBindingsValid(segments, [stor('s0')])).toBe(false);
    expect(mechanicalBindingsValid(segments, [stor('yok')])).toBe(false);
  });
});

describe('attachMechanicalsToFirstGlass (§3j/1)', () => {
  it('null mekanikleri ilk cama bağlar, ölçü ve notu korur', () => {
    const a = { ...stor(null), width: 90, note: 'not' };
    const result = attachMechanicalsToFirstGlass(segmentsOf('wall', 'glass'), [a, createTul()]);
    expect(result[0]).toMatchObject({ id: a.id, segmentId: 's1', width: 90, note: 'not' });
  });

  it('cam yoksa ya da bağlanacak yoksa AYNI dizi döner', () => {
    const layers = [stor(null)];
    expect(attachMechanicalsToFirstGlass(segmentsOf('wall'), layers)).toBe(layers);
    const bound = [stor('s0')];
    expect(attachMechanicalsToFirstGlass(segmentsOf('glass'), bound)).toBe(bound);
  });
});

describe('relocateMechanicals (§3j/2)', () => {
  // D0 C1 D2 C3 D4 C5
  const segments = segmentsOf('wall', 'glass', 'wall', 'glass', 'wall', 'glass');
  const typesAt = (layers: ProductLayer[]) => layers.map((layer) => `${layer.type}@${(layer as { segmentId: string | null }).segmentId}`);

  it('hedef solundaki en yakın cam: hedefte o tür yoksa taşınır, ölçü ve not korunur', () => {
    const moving = { ...stor('s3'), width: 90, note: 'not' };
    const result = relocateMechanicals(segments, [moving], 's3');
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: moving.id, segmentId: 's1', width: 90, note: 'not' });
  });

  it('hedefte aynı tür varsa silinir', () => {
    const result = relocateMechanicals(segments, [stor('s1'), stor('s3')], 's3');
    expect(typesAt(result)).toEqual(['stor@s1']);
  });

  it('farklı tür sayılmaz: jaluzi, storu olan cama taşınır', () => {
    const result = relocateMechanicals(segments, [stor('s1'), jaluzi('s3')], 's3');
    expect(typesAt(result)).toEqual(['stor@s1', 'jaluzi@s1']);
  });

  it('silinen camda iki stor: hedefte stor yoksa ikisi de taşınır', () => {
    const result = relocateMechanicals(segments, [stor('s3'), stor('s3')], 's3');
    expect(typesAt(result)).toEqual(['stor@s1', 'stor@s1']);
  });

  it('silinen camda iki stor: hedefte stor varsa ikisi de silinir', () => {
    const keep = stor('s1');
    const result = relocateMechanicals(segments, [keep, stor('s3'), stor('s3')], 's3');
    expect(result).toEqual([keep]);
  });

  it('solda cam yoksa sağdaki en yakın cama taşınır', () => {
    const result = relocateMechanicals(segments, [stor('s1')], 's1');
    expect(typesAt(result)).toEqual(['stor@s3']);
  });

  it('solda cam yoksa ve sağda aynı tür varsa silinir', () => {
    const result = relocateMechanicals(segments, [stor('s1'), stor('s3')], 's1');
    expect(typesAt(result)).toEqual(['stor@s3']);
  });

  it('ortadaki cam: SOLDAKİ cama gider, sağdakine değil', () => {
    const result = relocateMechanicals(segments, [stor('s3')], 's3');
    expect(typesAt(result)).toEqual(['stor@s1']);
  });

  it('son cam silinince mekanikler silinmez, null olur', () => {
    const only = segmentsOf('wall', 'glass');
    const result = relocateMechanicals(only, [stor('s1'), jaluzi('s1')], 's1');
    expect(typesAt(result)).toEqual(['stor@null', 'jaluzi@null']);
  });

  it('başka cama bağlı olanlar ve tül/fon dokunulmaz (aynı nesne)', () => {
    const tul = createTul();
    const other = stor('s5');
    const result = relocateMechanicals(segments, [tul, other, stor('s3')], 's3');
    expect(result[0]).toBe(tul);
    expect(result[1]).toBe(other);
  });

  it('etkilenen yoksa AYNI dizi döner', () => {
    const layers = [stor('s3'), createTul()];
    expect(relocateMechanicals(segments, layers, 's1')).toBe(layers);
    expect(relocateMechanicals(segments, layers, 's0')).toBe(layers);
  });
});

describe('emptyGlassIds (§3j/3)', () => {
  const segments = segmentsOf('glass', 'wall', 'glass', 'glass');

  it('o türden mekaniği olmayan camlar soldan sağa', () => {
    expect(emptyGlassIds(segments, [], 'stor')).toEqual(['s0', 's2', 's3']);
    expect(emptyGlassIds(segments, [stor('s2')], 'stor')).toEqual(['s0', 's3']);
  });

  it('başka tür sayılmaz', () => {
    expect(emptyGlassIds(segments, [jaluzi('s0'), jaluzi('s2')], 'stor')).toEqual(['s0', 's2', 's3']);
  });

  it('hepsinde varsa ya da cam yoksa boş', () => {
    expect(emptyGlassIds(segments, [stor('s0'), stor('s2'), stor('s3')], 'stor')).toEqual([]);
    expect(emptyGlassIds(segmentsOf('wall'), [], 'stor')).toEqual([]);
  });
});
