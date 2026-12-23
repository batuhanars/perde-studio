import {
  detachFonsFromSegment,
  effectiveFonHeight,
  effectiveFonWidth,
  innerWalls,
  chainSuffix,
  drawnChainSide,
  effectiveChainSide,
  hasChain,
  createFon,
  createGuneslik,
  createMechanical,
  createTul,
  glassOrdinal,
  hasMultipleGlasses,
  isMeasuredProduct,
  nextMechanicalSegmentId,
  attachMechanicalsToFirstGlass,
  emptyGlassIds,
  hasGlass,
  detachFromRustiks,
  rustikAssignedIds,
  rustikChoices,
  RUSTIK_UNASSIGNED_LABEL,
  isIncluded,
  effectiveTulHeight,
  productSizeChips,
  productPanelOrder,
  createRustik,
  mechanicalBindingsValid,
  relocateMechanicals,
  productLayerLabels,
  productSizeText,
  effectiveWidth,
  tulUsesWindowDefaults,
} from './product';
import { catalogNoun, isMechanicalType, MECHANICAL_TYPES, PRODUCT_TYPES, productTypeLabel } from './productTypes';
import type { MechanicalLayer, ProductLayer, SegmentKind, WidthSegment } from './types';

describe('PRODUCT_TYPES', () => {
  it('on iki tip: Tül · Fon · Güneşlik · Rustik · Stor · Dikey Stor · Zebra · Tül Stor · Jaluzi · Plise · Duvar Kağıdı (L1)', () => {
    expect(PRODUCT_TYPES.map((definition) => definition.type)).toEqual([
      'tul', 'fon', 'guneslik', 'rustik', 'stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama', 'duvar_kagidi',
    ]);
    expect(PRODUCT_TYPES.map((definition) => definition.label)).toEqual([
      'Tül', 'Fon', 'Güneşlik', 'Rustik', 'Stor', 'Dikey Stor', 'Zebra', 'Tül Stor', 'Jaluzi', 'Plise', 'Katlama', 'Duvar Kağıdı',
    ]);
  });

  it('seçici grupları: Kumaş (Tül, Fon, Güneşlik) · Mekanik (yedi) · Diğer (Rustik, Duvar Kağıdı)', () => {
    const labels = (group: string) => PRODUCT_TYPES.filter((definition) => definition.group === group).map((definition) => definition.label);
    expect(labels('fabric')).toEqual(['Tül', 'Fon', 'Güneşlik']);
    expect(labels('mechanical')).toEqual(['Stor', 'Dikey Stor', 'Zebra', 'Tül Stor', 'Jaluzi', 'Plise', 'Katlama']);
    expect(labels('other')).toEqual(['Rustik', 'Duvar Kağıdı']);
  });

  it('MECHANICAL_TYPES gruptan türer; isMechanicalType yalnız onlara evet der', () => {
    expect([...MECHANICAL_TYPES]).toEqual(['stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama']);
    for (const definition of PRODUCT_TYPES) expect(isMechanicalType(definition.type)).toBe(definition.group === 'mechanical');
    expect(isMechanicalType('kornis')).toBe(false);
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

  it('fon null ölçülerle doğar', () => {
    expect(createFon('left')).toMatchObject({ type: 'fon', side: 'left', width: null, height: null, included: true });
  });

  it('mekanik null ölçülerle, zincirsiz ve siparişe dahil doğar', () => {
    expect(createMechanical('plise')).toMatchObject({ type: 'plise', width: null, height: null, chainSide: null, included: true });
  });
});

describe('effectiveWidth (§3g-4/1)', () => {
  const segments = [{ width: 40 }, { width: 100 }, { width: 40 }];

  it('elle girilmemişse pencere toplamı', () => {
    expect(effectiveWidth(createTul(), { widthSegments: segments, productLayers: [] })).toBe(180);
  });

  it('elle girilmişse o (toplamdan farklı olabilir)', () => {
    expect(effectiveWidth({ ...createTul(), width: 250 }, { widthSegments: segments, productLayers: [] })).toBe(250);
  });

  it('girilmemiş ve toplam da bilinmiyorsa null', () => {
    expect(effectiveWidth(createTul(), { widthSegments: [{ width: 40 }, { width: null }], productLayers: [] })).toBeNull();
  });
});

describe('catalogNoun (Teslim Revize M7)', () => {
  it('tül, fon, güneşlik ve rustik: kumaş kelimesi aynen', () => {
    for (const type of ['tul', 'fon', 'guneslik', 'rustik'] as const) {
      expect(catalogNoun(type)).toEqual({ pricingButton: 'Kumaş ve fiyat', noneSelected: 'Kumaş seçilmedi' });
    }
  });

  it('mekanikler ve duvar kağıdı: Katalog ve fiyat / Kayıt seçilmedi', () => {
    for (const type of ['stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'duvar_kagidi'] as const) {
      expect(catalogNoun(type)).toEqual({ pricingButton: 'Katalog ve fiyat', noneSelected: 'Kayıt seçilmedi' });
    }
  });
});

describe('innerWalls (Teslim Revize M6)', () => {
  const seg = (id: string, kind: SegmentKind): WidthSegment => ({ id, sortIndex: 0, kind, width: 100, note: null });

  it('ilk ve son parça dışındaki duvarlar, soldan sağa; cam sayılmaz', () => {
    expect(innerWalls([seg('a', 'wall'), seg('b', 'glass'), seg('c', 'wall'), seg('d', 'glass'), seg('e', 'wall'), seg('f', 'glass')]).map((s) => s.id)).toEqual(['c', 'e']);
    expect(innerWalls([seg('a', 'wall'), seg('b', 'glass'), seg('c', 'wall'), seg('d', 'glass'), seg('e', 'wall')]).map((s) => s.id)).toEqual(['c']);
  });

  it('iç duvar yoksa boş (Orta düğmesi yok): D-C-D, tek parça, boş liste', () => {
    expect(innerWalls([seg('a', 'wall'), seg('b', 'glass'), seg('c', 'wall')])).toEqual([]);
    expect(innerWalls([seg('a', 'wall')])).toEqual([]);
    expect(innerWalls([])).toEqual([]);
    expect(innerWalls([seg('a', 'glass'), seg('b', 'glass'), seg('c', 'glass')])).toEqual([]);
  });
});

describe('fon etiketleri ve eş fon (Teslim Revize M6)', () => {
  it('kenar fonları: tek ise Sol Fon / Sağ Fon; aynı etiket birden çoksa numaralı', () => {
    expect(productLayerLabels([createFon('left'), createFon('right')])).toEqual(['Sol Fon', 'Sağ Fon']);
    expect(productLayerLabels([createFon('left'), createFon('left'), createFon('right')])).toEqual(['Sol Fon 1', 'Sol Fon 2', 'Sağ Fon']);
  });

  it('orta fon: right = Orta Fon · Sol, left = Orta Fon · Sağ', () => {
    expect(productLayerLabels([createFon('right', 'w1'), createFon('left', 'w1')])).toEqual(['Orta Fon · Sol', 'Orta Fon · Sağ']);
    expect(productLayerLabels([createFon('left'), createFon('right', 'w1'), createFon('left', 'w1')])).toEqual(['Sol Fon', 'Orta Fon · Sol', 'Orta Fon · Sağ']);
  });

  it('birden çok duvarda numara duvar sırasıyla; tek duvarda tekrar varsa tekrar sırasıyla', () => {
    expect(productLayerLabels([createFon('right', 'w1'), createFon('left', 'w1'), createFon('right', 'w2'), createFon('left', 'w2')])).toEqual([
      'Orta 1 Fon · Sol',
      'Orta 1 Fon · Sağ',
      'Orta 2 Fon · Sol',
      'Orta 2 Fon · Sağ',
    ]);
    expect(productLayerLabels([createFon('right', 'w1'), createFon('left', 'w1'), createFon('right', 'w1'), createFon('left', 'w1')])).toEqual([
      'Orta 1 Fon · Sol',
      'Orta 1 Fon · Sağ',
      'Orta 2 Fon · Sol',
      'Orta 2 Fon · Sağ',
    ]);
  });

  it('eş fon yalnız aynı yerdeki fonlar arasında: orta çift birbirinin eşi, kenar fonlarını etkilemez', () => {
    const edge = { ...createFon('left'), width: 100, height: 250 };
    const midRight = createFon('right', 'w1');
    const midLeft = { ...createFon('left', 'w1'), width: 60, height: 240 };
    const layers = [edge, midRight, midLeft];
    expect(effectiveFonWidth(midRight, layers)).toBe(60);
    expect(effectiveFonHeight(midRight, layers)).toBe(240);
    // Kenarda tek sol fon var, sağ yok: eşi yok; orta fonun ölçüsünden almaz.
    expect(effectiveFonWidth(createFon('right'), layers)).toBeNull();
    // Aynı yerde iki sol fon varsa eş yok.
    const twoLeft = [midLeft, { ...createFon('left', 'w1'), width: 70 }, midRight];
    expect(effectiveFonWidth(midRight, twoLeft)).toBeNull();
  });

  it('detachFonsFromSegment: o duvara yaslı fonlar kenara döner, diğerleri aynı kalır, değişmezse aynı dizi', () => {
    const a = createFon('right', 'w1');
    const b = createFon('left', 'w2');
    const layers = [a, b, createTul()];
    const next = detachFonsFromSegment(layers, 'w1');
    expect(next.map((l) => (l.type === 'fon' ? l.segmentId : 'x'))).toEqual([null, 'w2', 'x']);
    expect(next[1]).toBe(b);
    expect(detachFonsFromSegment(layers, 'yok')).toBe(layers);
  });
});

describe('rustik ataması (Teslim Revize H2)', () => {
  it('etiket atandığı perdeleri taşır, pencere sırasıyla (atama sırası değil)', () => {
    const tul = createTul();
    const left = createFon('left');
    const right = createFon('right');
    expect(productLayerLabels([tul, left, right, createRustik([right.id, left.id])])).toEqual([
      'Tül',
      'Sol Fon',
      'Sağ Fon',
      'Rustik · Sol Fon + Sağ Fon',
    ]);
    expect(productLayerLabels([tul, left, createRustik([tul.id])])[2]).toBe('Rustik · Tül');
    const tul2 = createTul();
    expect(productLayerLabels([tul, tul2, createRustik([tul2.id])])[2]).toBe('Rustik · Tül 2');
  });

  it('ataması boş rustik "perde seçilmemiş" görünür; bilinmeyen id sayılmaz', () => {
    expect(productLayerLabels([createTul(), createRustik()])[1]).toBe('Rustik · perde seçilmemiş');
    expect(RUSTIK_UNASSIGNED_LABEL).toBe('Rustik · perde seçilmemiş');
    expect(productLayerLabels([createRustik(['yok'])])[0]).toBe(RUSTIK_UNASSIGNED_LABEL);
  });

  it('bir perde en çok bir rustikte: seçicide başka rustikteki pasif, kendi rustiğinin seçimi pasif değil', () => {
    const left = createFon('left');
    const right = createFon('right');
    const tul = createTul();
    const first = createRustik([left.id]);
    const layers = [tul, left, right, first];
    expect(rustikAssignedIds(layers)).toEqual(new Set([left.id]));
    expect(rustikChoices(layers).map((choice) => [choice.label, choice.taken])).toEqual([
      ['Tül', false],
      ['Sol Fon', true],
      ['Sağ Fon', false],
    ]);
    expect(rustikChoices(layers, first.id).find((choice) => choice.layer.id === left.id)?.taken).toBe(false);
  });

  it('rustik seçiminde yalnız tül/fon/güneşlik çıkar; mekanik listede yok', () => {
    expect(rustikChoices([createGuneslik(), createTul(), createMechanical('plise')]).map((c) => c.label)).toEqual(['Güneşlik', 'Tül']);
    const gun = createGuneslik();
    expect(productLayerLabels([gun, createRustik([gun.id])])[1]).toBe('Rustik · Güneşlik');
  });

  it('detachFromRustiks: silinen perde atamadan düşer, rustik kalır; düşecek yoksa aynı dizi', () => {
    const left = createFon('left');
    const right = createFon('right');
    const rustik = createRustik([left.id, right.id]);
    const layers = [left, right, rustik];
    const next = detachFromRustiks(layers, right.id);
    expect(next).toHaveLength(3);
    expect((next[2] as typeof rustik).attachedLayerIds).toEqual([left.id]);
    expect(detachFromRustiks(layers, 'başka')).toBe(layers);
  });
});

describe('isIncluded (B-g)', () => {

  it('isIncluded included alanını okur', () => {
    expect(isIncluded(createTul())).toBe(true);
    expect(isIncluded({ ...createTul(), included: false })).toBe(false);
  });
});

describe('rustik ürünü (B-d)', () => {
  const segments = [{ width: 40 }, { width: 100 }, { width: 224 }];

  it('uzunluk elle girilir: boşken pencere toplamı DEĞİL null (H3), girilince o', () => {
    expect(effectiveWidth(createRustik(), { widthSegments: segments, productLayers: [] })).toBeNull();
    expect(effectiveWidth({ ...createRustik(), width: 700 }, { widthSegments: segments, productLayers: [] })).toBe(700);
    expect(effectiveWidth(createRustik(), { widthSegments: [{ width: 40 }, { width: null }], productLayers: [] })).toBeNull();
  });

  it('ölçüsü isteğe bağlı: eksik ölçü sayımına girmez', () => {
    expect(isMeasuredProduct(createRustik())).toBe(false);
  });

  it('panel çipi: tek çip (yükseklik yok), soluk "pencereden" değeri yok (H3)', () => {
    const win = { widthSegments: segments, leftHeight: 250, rightHeight: 250, productLayers: [] };
    expect(productSizeChips(createRustik(), win)).toEqual({ width: { value: null, fromWindow: false }, height: null });
    expect(productSizeChips({ ...createRustik(), width: 700 }, win)).toEqual({ width: { value: 700, fromWindow: false }, height: null });
  });
});

describe('effectiveTulHeight (B-c)', () => {
  const tul = createTul();

  it('sol = sağ ise o yükseklik', () => {
    expect(effectiveTulHeight(tul, { leftHeight: 250, rightHeight: 250, productLayers: [] })).toBe(250);
  });

  it('sol ≠ sağ ise null, biri null ise null', () => {
    expect(effectiveTulHeight(tul, { leftHeight: 250, rightHeight: 251, productLayers: [] })).toBeNull();
    expect(effectiveTulHeight(tul, { leftHeight: 250, rightHeight: null, productLayers: [] })).toBeNull();
    expect(effectiveTulHeight(tul, { leftHeight: null, rightHeight: null, productLayers: [] })).toBeNull();
  });

  it('elle girilmişse o; pencere ölçüsü değişince ön değer izler, elle değer izlemez', () => {
    const manual = { ...tul, height: 240 };
    expect(effectiveTulHeight(manual, { leftHeight: 250, rightHeight: 250, productLayers: [] })).toBe(240);
    expect(effectiveTulHeight(manual, { leftHeight: 260, rightHeight: 260, productLayers: [] })).toBe(240);
    expect(effectiveTulHeight(tul, { leftHeight: 250, rightHeight: 250, productLayers: [] })).toBe(250);
    expect(effectiveTulHeight(tul, { leftHeight: 260, rightHeight: 260, productLayers: [] })).toBe(260);
    // Saklanan değer değişmez: boş alan null kalır.
    expect(tul.height).toBeNull();
  });

  it('panel çipi: tülde genişlik ve yükseklik pencereden gelirse fromWindow', () => {
    const win = { widthSegments: [{ width: 100 }, { width: 264 }], leftHeight: 250, rightHeight: 250, productLayers: [] };
    expect(productSizeChips(tul, win)).toEqual({
      width: { value: 364, fromWindow: true },
      height: { value: 250, fromWindow: true },
    });
    expect(productSizeChips({ ...tul, width: 300, height: 245 }, win)).toEqual({
      width: { value: 300, fromWindow: false },
      height: { value: 245, fromWindow: false },
    });
    // Hiçbiri yoksa nötr "?" (fromWindow false)
    expect(productSizeChips(tul, { widthSegments: [], leftHeight: null, rightHeight: null, productLayers: [] })).toEqual({
      width: { value: null, fromWindow: false },
      height: { value: null, fromWindow: false },
    });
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

  it('tül güneşlikle aynı kural: tekse Tül, birden çoksa Tül 1 / Tül 2 (B-b); rustik etiketi atamadan (H2)', () => {
    expect(productLayerLabels([createTul(), createTul(), createRustik()])).toEqual(['Tül 1', 'Tül 2', 'Rustik · perde seçilmemiş']);
    expect(productLayerLabels([createTul(), createRustik()])).toEqual(['Tül', 'Rustik · perde seçilmemiş']);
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

describe('productPanelOrder (B-e)', () => {
  it('görünüm sırası ters (en yeni üstte); saklanan dizi ve etiket numaraları aynı', () => {
    const layers: ProductLayer[] = [createTul(), createFon('left'), createTul()];
    const labels = productLayerLabels(layers);
    const shown = productPanelOrder(layers);

    expect(shown.map((row) => row.layer)).toEqual([layers[2], layers[1], layers[0]]);
    expect(shown.map((row) => labels[row.index])).toEqual(['Tül 2', 'Sol Fon', 'Tül 1']);
    expect(layers.map((layer) => layer.type)).toEqual(['tul', 'fon', 'tul']); // girdi değişmedi
  });
});

describe('iki ve daha çok tülde ön değer yok (Teslim C4-a)', () => {
  const segs = [{ width: 100 }, { width: 264 }];
  const two = { widthSegments: segs, leftHeight: 250, rightHeight: 250, productLayers: [createTul(), createTul()] };
  const one = { ...two, productLayers: [createTul()] };

  it('tulUsesWindowDefaults: 0 ve 1 tülde evet, 2+ tülde hayır', () => {
    expect(tulUsesWindowDefaults({ productLayers: [] })).toBe(true);
    expect(tulUsesWindowDefaults(one)).toBe(true);
    expect(tulUsesWindowDefaults(two)).toBe(false);
    expect(tulUsesWindowDefaults({ productLayers: [{ type: 'tul' }, { type: 'tul' }, { type: 'guneslik' }] })).toBe(false);
  });

  it('iki tülde elle değer yoksa genişlik ve yükseklik null; elle değer korunur', () => {
    expect(effectiveWidth(createTul(), two)).toBeNull();
    expect(effectiveTulHeight(createTul(), two)).toBeNull();
    expect(effectiveWidth({ ...createTul(), width: 180 }, two)).toBe(180);
    expect(effectiveTulHeight({ height: 240 }, two)).toBe(240);
  });

  it('bir tül kalınca yine pencereden alır; güneşlik ve rustik etkilenmez', () => {
    expect(effectiveWidth(createTul(), one)).toBe(364);
    expect(effectiveTulHeight(createTul(), one)).toBe(250);
    expect(effectiveWidth(createRustik(), two)).toBeNull(); // rustikte pencereden ön değer yok (H3)
  });

  it('panel çipi: iki tülde boş değer soluk ön değer değil', () => {
    const chips = productSizeChips(createTul(), two);
    expect(chips.width).toEqual({ value: null, fromWindow: false });
    expect(chips.height).toEqual({ value: null, fromWindow: false });
  });
});

describe('zincir kuralı (Teslim J2)', () => {
  it('hasChain: stor ve jaluzi evet, plise hayır', () => {
    expect(hasChain('stor')).toBe(true);
    expect(hasChain('jaluzi')).toBe(true);
    expect(hasChain('plise')).toBe(false);
  });

  it('plise chainSide dolu olsa da ek yok, efektif yön null; stor aynen', () => {
    const plise = { ...createMechanical('plise'), chainSide: 'right' as const };
    const stor = { ...createMechanical('stor'), chainSide: 'left' as const };
    expect(effectiveChainSide(plise)).toBeNull();
    expect(chainSuffix(plise)).toBe('');
    expect(effectiveChainSide(stor)).toBe('left');
    expect(chainSuffix(stor)).toBe(''); // seçenekli tipte zincir yönü seçenek özetinde (Revize T2)
    expect(chainSuffix({ ...createMechanical('tul_stor'), chainSide: 'left' as const })).toBe(''); // tül stor da seçenekli (Revize AE): yön seçenek özetinde
    expect(effectiveChainSide(createTul())).toBeNull();
  });
});

describe('drawnChainSide (Teslim Revize M3)', () => {
  type DriveKind = 'manual' | 'reducer' | 'motor' | null;
  const jaluzi = (kind: DriveKind, side: 'left' | 'right' | null, chainSide: 'left' | 'right' | null) =>
    ({
      ...createMechanical('jaluzi'),
      chainSide,
      options: { material: 'wood', variant: null, drive: { kind, power: null, side }, ribbon: false, zigil: null },
    }) as MechanicalLayer;

  it('manuel ya da seçimsiz: chainSide; redüktör, motor (otomasyon dahil): null (redüktörün kendi çizimi var, Revize T5)', () => {
    expect(drawnChainSide(jaluzi(null, null, 'left'))).toBe('left');
    expect(drawnChainSide(jaluzi('manual', null, 'right'))).toBe('right');
    expect(drawnChainSide(jaluzi('reducer', 'right', 'left'))).toBeNull();
    expect(drawnChainSide(jaluzi('reducer', null, 'left'))).toBeNull();
    expect(drawnChainSide(jaluzi('motor', 'left', 'left'))).toBeNull();
  });

  it('plise ve mekanik olmayan katman null; tül stor chainSide; belgedeki zincir yazısı redüktörde değişmez', () => {
    expect(drawnChainSide({ ...createMechanical('plise'), chainSide: 'left' } as MechanicalLayer)).toBeNull();
    expect(drawnChainSide(createTul())).toBeNull();
    expect(drawnChainSide({ ...createMechanical('tul_stor'), chainSide: 'right' } as MechanicalLayer)).toBe('right');
    expect(effectiveChainSide(jaluzi('reducer', 'right', 'left'))).toBeNull();
  });
});
