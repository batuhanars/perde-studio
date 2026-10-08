import {
  bodyHeightFactor,
  countGlasses,
  type MechanicalLike,
  mechanicalEndRatio,
  mechanicalRowBand,
  mechanicalRows as rowsOf,
  mechanicalSlotNeeds as needsOf,
} from './mechanicalRows';

const layer = (id: string, type: string, segmentId: string | null = null) => ({ id, type, segmentId });
/** Varsayılan: 2+ cam (E2 kapsamlı düzeni); 0–1 cam testleri `glassCount`u açıkça verir. */
const mechanicalRows = <T extends MechanicalLike>(layers: readonly T[], glassCount = 2) => rowsOf(layers, glassCount);
const mechanicalSlotNeeds = (layers: Parameters<typeof needsOf>[0], glassCount = 2) => needsOf(layers, glassCount);
const ids = (rows: { id?: string }[][]) => rows.map((row) => row.map((item) => item.id));

describe('mechanicalRows (§3g-5/2)', () => {
  it('boş liste ve mekaniksiz liste: boş dizi', () => {
    expect(mechanicalRows([])).toEqual([]);
    expect(mechanicalRows([layer('t', 'tul'), layer('f', 'fon')])).toEqual([]);
  });

  it('tek tür: tek satır, eklenme sırasıyla', () => {
    expect(ids(mechanicalRows([layer('a', 'stor'), layer('b', 'stor')]))).toEqual([['a', 'b']]);
  });

  it('karışık sıra: Stor, Jaluzi, Stor → [Stor1, Stor2], [Jaluzi]', () => {
    const rows = mechanicalRows([layer('s1', 'stor'), layer('j', 'jaluzi'), layer('s2', 'stor')]);
    expect(ids(rows)).toEqual([['s1', 's2'], ['j']]);
  });

  it('satır sırası türün İLK görünme sırası; tül ve fon atlanır', () => {
    const rows = mechanicalRows([
      layer('t', 'tul'),
      layer('j1', 'jaluzi'),
      layer('f', 'fon'),
      layer('s', 'stor'),
      layer('j2', 'jaluzi'),
      layer('p', 'plise'),
    ]);
    expect(ids(rows)).toEqual([['j1', 'j2'], ['s'], ['p']]);
  });

  it('girdi dizisini değiştirmez', () => {
    const input = [layer('s1', 'stor'), layer('j', 'jaluzi'), layer('s2', 'stor')];
    mechanicalRows(input);
    expect(input.map((item) => item.id)).toEqual(['s1', 'j', 's2']);
  });
});

describe('mechanicalRows — (tür, kapsam) anahtarı (§3i-E2/2)', () => {
  it('cam ve tümü aynı türde ayrı satır olur', () => {
    const rows = mechanicalRows([layer('a', 'stor', null), layer('b', 'stor', 'g1'), layer('c', 'stor', null)]);
    expect(ids(rows)).toEqual([['a', 'c'], ['b']]);
  });

  it('farklı camlardaki aynı tür mekanikler tek `cam` satırında', () => {
    const rows = mechanicalRows([layer('a', 'stor', 'g1'), layer('b', 'stor', 'g2'), layer('c', 'jaluzi', 'g2'), layer('d', 'stor', 'g2')]);
    expect(ids(rows)).toEqual([['a', 'b', 'd'], ['c']]);
  });

  it('D·C·D·C örneği: Stor→Cam 1, Jaluzi→Cam 2, Stor→Cam 2', () => {
    const rows = mechanicalRows([layer('s1', 'stor', 'g1'), layer('j1', 'jaluzi', 'g2'), layer('s2', 'stor', 'g2')]);
    expect(ids(rows)).toEqual([['s1', 's2'], ['j1']]);
  });

  it('satır sırası anahtarın ilk görünme sırası', () => {
    const rows = mechanicalRows([layer('a', 'stor', null), layer('b', 'jaluzi', 'g1'), layer('c', 'stor', 'g1'), layer('d', 'jaluzi', null)]);
    expect(ids(rows)).toEqual([['a'], ['b'], ['c'], ['d']]);
  });

  it('en çok 6 satır: 3 tür × 2 kapsam', () => {
    const layers = ['stor', 'jaluzi', 'plise'].flatMap((type) => [layer(`${type}-all`, type, null), layer(`${type}-g`, type, 'g1')]);
    expect(mechanicalRows(layers)).toHaveLength(6);
  });

  it('segmentId alanı olmayan nesne "tümü" sayılır', () => {
    expect(ids(mechanicalRows([{ id: 'x', type: 'stor' }, { id: 'y', type: 'stor' }]))).toEqual([['x', 'y']]);
  });
});

describe('mechanicalSlotNeeds (§3i-E2/4)', () => {
  it('mekanik yoksa boş ihtiyaç', () => {
    expect(mechanicalSlotNeeds([])).toEqual({ perGlass: {}, all: 0 });
  });

  it('hepsi null: all = en kalabalık satır (eski widestMechanicalRow)', () => {
    expect(mechanicalSlotNeeds([layer('a', 'stor'), layer('b', 'jaluzi'), layer('c', 'plise')]).all).toBe(1);
    expect(mechanicalSlotNeeds([layer('a', 'stor'), layer('b', 'jaluzi'), layer('c', 'stor')]).all).toBe(2);
  });

  it('cam başına: o camdaki en kalabalık tür satırı', () => {
    const needs = mechanicalSlotNeeds([
      layer('a', 'stor', 'g1'),
      layer('b', 'stor', 'g1'),
      layer('c', 'jaluzi', 'g1'),
      layer('d', 'stor', 'g2'),
      layer('e', 'stor', null),
    ]);
    expect(needs).toEqual({ perGlass: { g1: 2, g2: 1 }, all: 1 });
  });
});

describe('bodyHeightFactor (§3g-5/4)', () => {
  it('r = 4 → 1,96; r = 6 her r için aynı formül', () => {
    expect(bodyHeightFactor(4)).toBeCloseTo(1.96);
    expect(bodyHeightFactor(6)).toBeCloseTo(0.06 + 6 * 0.36 + 5 * 0.04 + 0.34);
  });

  it('0 ve 1 satır: 1', () => {
    expect(bodyHeightFactor(0)).toBe(1);
    expect(bodyHeightFactor(1)).toBe(1);
  });

  it('2 satır 1,16; 3 satır 1,56', () => {
    expect(bodyHeightFactor(2)).toBeCloseTo(1.16);
    expect(bodyHeightFactor(3)).toBeCloseTo(1.56);
  });
});

describe('mechanicalRowBand', () => {
  it('0 ve 1 satırda tek kutu %6 / %60 (§3g-3)', () => {
    expect(mechanicalRowBand(1, 0)).toEqual({ top: 0.06, height: 0.6 });
    expect(mechanicalRowBand(0, 0)).toEqual({ top: 0.06, height: 0.6 });
    expect(mechanicalEndRatio(0)).toBeCloseTo(0.66);
    expect(mechanicalEndRatio(1)).toBeCloseTo(0.66);
  });

  it('2 satır: üst %6, her satır %36, aralık %4; son satırın altında %34 şerit', () => {
    expect(mechanicalRowBand(2, 0).top).toBeCloseTo(0.06);
    expect(mechanicalRowBand(2, 1).top).toBeCloseTo(0.46);
    expect(mechanicalRowBand(2, 1).height).toBeCloseTo(0.36);
    expect(bodyHeightFactor(2) - mechanicalEndRatio(2)).toBeCloseTo(0.34);
  });

  it('3 satırda da son satırın altında %34 şerit kalır', () => {
    expect(bodyHeightFactor(3) - mechanicalEndRatio(3)).toBeCloseTo(0.34);
  });
});

describe('0–1 camda kapsam ayrımı yok (§3i-E3/5)', () => {
  it('tek camda [Stor→Cam 1, Stor→null]: tek satır, iki dilim, eklenme sırasıyla', () => {
    expect(ids(mechanicalRows([layer('a', 'stor', 'g1'), layer('b', 'stor', null)], 1))).toEqual([['a', 'b']]);
    expect(ids(mechanicalRows([layer('b', 'stor', null), layer('a', 'stor', 'g1')], 1))).toEqual([['b', 'a']]);
  });

  it('cam yokken iki null stor: tek satır', () => {
    expect(ids(mechanicalRows([layer('a', 'stor'), layer('b', 'stor')], 0))).toEqual([['a', 'b']]);
  });

  it('iki camda aynı girdi iki satır (E2 davranışı değişmedi)', () => {
    expect(ids(mechanicalRows([layer('a', 'stor', 'g1'), layer('b', 'stor', null)], 2))).toEqual([['a'], ['b']]);
  });

  it('tek camda tür başına yine ayrı satır (jaluzi ayrı)', () => {
    expect(ids(mechanicalRows([layer('a', 'stor', 'g1'), layer('j', 'jaluzi', null), layer('b', 'stor', null)], 1))).toEqual([['a', 'b'], ['j']]);
  });

  it('mechanicalSlotNeeds: tek camda null mekanikler o camın sayımına eklenir', () => {
    const layers = [layer('a', 'stor', 'g1'), layer('b', 'stor', null)];
    expect(needsOf(layers, 1)).toEqual({ perGlass: {}, all: 2 });
    expect(needsOf(layers, 0)).toEqual({ perGlass: {}, all: 2 });
    expect(needsOf(layers, 2)).toEqual({ perGlass: { g1: 1 }, all: 1 });
  });
});

describe('countGlasses', () => {
  it('yalnız glass parçaları sayar', () => {
    expect(countGlasses([{ kind: 'wall' }, { kind: 'glass' }, { kind: 'wall' }, { kind: 'glass' }])).toBe(2);
    expect(countGlasses([])).toBe(0);
  });
});
