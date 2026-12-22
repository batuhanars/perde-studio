import {
  CHAIN_DOT_RADIUS_DP,
  CHAIN_INSET_DP,
  chainShape,
  fonFoldLines,
  layerDrawList,
  panelLineSpacing,
  TUL_LINE_SPACING_DP,
  tulGatherParts,
  verticalPatternLines,
  wingDivider,
} from './patternGeometry';
import { fonOutline } from './productLayerGeometry';

describe('verticalPatternLines', () => {
  const rect = { x: 100, y: 50, width: 320, height: 200 };

  it('tül 320 dp panelde 16 dp aralıkla 19 iç çizgi (kenarlar hariç)', () => {
    const lines = verticalPatternLines(rect, TUL_LINE_SPACING_DP);
    expect(lines).toHaveLength(19);
    expect(lines[0].x).toBe(116);
    expect(lines[18].x).toBe(404);
  });

  it('çizgiler panel dışına taşmaz, tam yükseklikte', () => {
    for (const spacing of [TUL_LINE_SPACING_DP, 6]) {
      for (const line of verticalPatternLines(rect, spacing)) {
        expect(line.x).toBeGreaterThan(rect.x);
        expect(line.x).toBeLessThan(rect.x + rect.width);
        expect([line.y1, line.y2]).toEqual([50, 250]);
      }
    }
  });

  it('aralık tipten: yalnız tül 16; güneşlik desensiz (C4-c)', () => {
    expect(panelLineSpacing('tul')).toBe(16);
    expect(panelLineSpacing('guneslik')).toBeNull();
    expect(panelLineSpacing('fon')).toBeNull();
  });

  it('panel aralıktan dar ya da aralık sıfırsa çizgi yok', () => {
    expect(verticalPatternLines({ ...rect, width: 10 }, 16)).toEqual([]);
    expect(verticalPatternLines(rect, 0)).toEqual([]);
  });
});

describe('fonFoldLines', () => {
  const left = { x: 0, y: 0, width: 120, height: 300, side: 'left' as const };
  const tiedOptions = { color: null, gather: true, border: null, fringe: null, pompom: null };
  const insidePanel = (p: { x: number; y: number }, w: { x: number; width: number; y: number; height: number }) =>
    p.x >= w.x - 1e-9 && p.x <= w.x + w.width + 1e-9 && p.y >= w.y - 1e-9 && p.y <= w.y + w.height + 1e-9;

  it('n = max(3, floor(genişlik / 12))', () => {
    expect(fonFoldLines(left)).toHaveLength(10);
    expect(fonFoldLines({ ...left, width: 20 })).toHaveLength(3);
    expect(fonFoldLines({ ...left, width: 5 })).toHaveLength(3);
  });

  it('dar fonda en az 3 çizgi; üst ve alt uçları panel içinde', () => {
    for (const width of [20, 120]) {
      for (const options of [undefined, tiedOptions]) {
        const placement = { ...left, width, options };
        for (const fold of fonFoldLines(placement)) {
          for (const piece of fold) {
            expect(insidePanel(piece.from, placement)).toBe(true);
            expect(insidePanel(piece.to, placement)).toBe(true);
            expect(insidePanel(piece.control, placement)).toBe(true);
          }
        }
      }
    }
  });

  it('her çizgi iç kenarın parça sayısı kadar eğri: düz fonda 1, bağlıda 2; parçalar uç uca birleşir', () => {
    for (const fold of fonFoldLines(left)) expect(fold).toHaveLength(1);
    const tiedFolds = fonFoldLines({ ...left, options: tiedOptions });
    expect(tiedFolds).toHaveLength(10);
    for (const fold of tiedFolds) {
      expect(fold).toHaveLength(2);
      expect(fold[1].from).toEqual(fold[0].to);
    }
  });

  it('çizgiler dış kenar ile iç kenar arasında soldan sağa sıralı; ilki dış kenara yakın', () => {
    for (const options of [undefined, tiedOptions]) {
      const placement = { ...left, options };
      const folds = fonFoldLines(placement);
      const outline = fonOutline(placement);
      expect(folds[0][0].from.x).toBeGreaterThan(outline.topOuter.x);
      expect(folds[folds.length - 1][0].from.x).toBeLessThan(outline.topInner.x);
      for (let i = 1; i < folds.length; i += 1) expect(folds[i][0].from.x).toBeGreaterThan(folds[i - 1][0].from.x);
    }
  });

  it('bağlı fonda çizgiler bağ hizasında birleşir (en dar, hepsi bağ genişliği içinde)', () => {
    const placement = { ...left, options: tiedOptions };
    const outline = fonOutline(placement);
    const waist = outline.inner[0].to;
    for (const fold of fonFoldLines(placement)) {
      expect(fold[0].to.y).toBeCloseTo(waist.y);
      expect(fold[0].to.x).toBeGreaterThan(outline.topOuter.x);
      expect(fold[0].to.x).toBeLessThan(waist.x);
    }
  });

  it('sağ fon sol fonun aynası', () => {
    for (const options of [undefined, tiedOptions]) {
      const right = fonFoldLines({ ...left, x: 280, side: 'right', options });
      const lefts = fonFoldLines({ ...left, x: 0, side: 'left', options });
      // Panel [280, 400] için ayna ekseni x = 280 + 60 = 340 -> 2*340 - x; sol panel [0, 120] ekseni 60.
      expect(right).toHaveLength(lefts.length);
      lefts.forEach((fold, i) => {
        fold.forEach((piece, k) => {
          expect(right[i][k].from.x).toBeCloseTo(280 + 120 - piece.from.x, 9);
          expect(right[i][k].control.x).toBeCloseTo(280 + 120 - piece.control.x, 9);
          expect(right[i][k].to.x).toBeCloseTo(280 + 120 - piece.to.x, 9);
          expect(right[i][k].to.y).toBeCloseTo(piece.to.y, 9);
        });
      });
    }
  });
});

describe('chainShape', () => {
  const box = { shape: 'box' as const, x: 100, y: 20, width: 80, height: 100 };

  it('sağ: çizgi kutunun tepesinden başlar, sağ kenardan 4 dp içeride, altından %35 sarkar, uçta nokta (Revize AE §E)', () => {
    const chain = chainShape({ ...box, chainSide: 'right' }, { bottom: 400 });
    expect(chain).toMatchObject({ x: 180 - CHAIN_INSET_DP, y1: 20, y2: 155, radius: CHAIN_DOT_RADIUS_DP });
    expect(chain?.dot).toEqual({ x: 176, y: 155 });
  });

  it('sol: sol alt köşeden 4 dp içeride', () => {
    expect(chainShape({ ...box, chainSide: 'left' }, { bottom: 400 })?.x).toBe(104);
  });

  it('yön yok ya da kutu değilse çizgi yok', () => {
    expect(chainShape({ ...box, chainSide: null }, { bottom: 400 })).toBeNull();
    expect(chainShape({ ...box }, { bottom: 400 })).toBeNull();
    expect(chainShape({ ...box, shape: 'panel', chainSide: 'right' }, { bottom: 400 })).toBeNull();
  });

  it('gövde altına sığmıyorsa kısalır (nokta dahil gövdeyi geçmez)', () => {
    const chain = chainShape({ ...box, chainSide: 'right' }, { bottom: 130 });
    expect(chain?.y2).toBe(130 - CHAIN_DOT_RADIUS_DP);
    expect((chain?.y2 ?? 0) + CHAIN_DOT_RADIUS_DP).toBeLessThanOrEqual(130);
  });

  it('kutu gövde altına dayalıysa sarkma sıfıra iner (çizgi kutu altında biter), negatif olmaz', () => {
    const chain = chainShape({ ...box, chainSide: 'right' }, { bottom: 121 });
    expect(chain?.y2).toBe(box.y + box.height);
  });
});

describe('yerleşim -> desen alanları', () => {
  it('productLayerPlacements included ve chainSide taşır', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { productLayerPlacements } = require('./productLayerGeometry') as typeof import('./productLayerGeometry');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createMechanical, createTul } = require('../domain/product') as typeof import('../domain/product');
    const stor = { ...createMechanical('stor', null), chainSide: 'right', included: false, supplyStatus: 'not_ordered' as const } as ReturnType<typeof createMechanical>;
    const placements = productLayerPlacements([createTul(), stor], [], [], { left: 0, top: 0, right: 400, bottom: 300 }, null);
    expect(placements.map((p) => [p.type, p.included])).toEqual([['tul', true], ['stor', false]]);
    expect(placements[1].chainSide).toBe('right');
  });
});

describe('tül kanatları, çizim sırası (Teslim C4)', () => {
  const { productLayerPlacements } = require('./productLayerGeometry') as typeof import('./productLayerGeometry');
  const { createMechanical, createTul, emptyPricing } = require('../domain/product') as typeof import('../domain/product');
  type PL = import('../domain/types').ProductLayer;
  const body = { left: 0, top: 0, right: 400, bottom: 300 };
  const guneslik = (id: string) =>
    ({ id, type: 'guneslik', included: true, supplyStatus: 'not_ordered' as const, addons: [], options: { color: null }, pricing: emptyPricing(), width: null, height: null, note: null }) as PL;
  const tul = (id: string) => ({ ...createTul(), id });
  const place = (layers: PL[]) => productLayerPlacements(layers, [], [], body, 400);

  it('iki tül: iki eşit dilim, soldan sağa saklanan sırayla; üç tülde üç dilim', () => {
    const two = place([tul('t1'), tul('t2')]);
    expect(two.map((p) => [p.id, p.x, p.width, p.wing])).toEqual([
      ['t1', 0, 200, { index: 0, count: 2 }],
      ['t2', 200, 200, { index: 1, count: 2 }],
    ]);
    const three = place([tul('a'), tul('b'), tul('c')]);
    expect(three.map((p) => p.width)).toEqual([400 / 3, 400 / 3, 400 / 3]);
    expect(three.map((p) => p.x)).toEqual([0, 400 / 3, 800 / 3]);
  });

  it('etiket kendi diliminde; kanatlar aynı satırda', () => {
    const [first, second] = place([tul('t1'), tul('t2')]);
    expect([first.labelX, first.labelWidth]).toEqual([0, 200]);
    expect([second.labelX, second.labelWidth]).toEqual([200, 200]);
    expect(first.labelTop).toBe(second.labelTop);
  });

  it('desen çizgileri dilim dışına taşmaz; ayraç yalnız ikinci ve sonraki kanatta', () => {
    for (const p of place([tul('t1'), tul('t2')])) {
      for (const line of verticalPatternLines(p, TUL_LINE_SPACING_DP)) {
        expect(line.x).toBeGreaterThan(p.x);
        expect(line.x).toBeLessThan(p.x + p.width);
      }
    }
    const [a, b] = place([tul('t1'), tul('t2')]);
    expect(wingDivider(a)).toBeNull();
    expect(wingDivider(b)).toEqual({ x: 200, y1: 0, y2: 300 });
    expect(wingDivider(place([tul('solo')])[0])).toBeNull();
  });

  it('toplamalı kanatta ayraç çizilmez (Revize AC)', () => {
    const [, b] = place([tul('t1'), tul('t2')]);
    expect(wingDivider({ ...b, options: { color: null, gather: 'left' } })).toBeNull();
    expect(wingDivider({ ...b, options: { color: null, gather: null } })).toEqual({ x: 200, y1: 0, y2: 300 });
  });

  it('güneşlik tülden ÖNCE; tek tül tam genişlik', () => {
    const placements = place([tul('t'), guneslik('g')]);
    expect(placements.map((p) => p.id)).toEqual(['g', 't']);
    expect(placements[1].width).toBe(400);
    expect(placements[1].wing).toBeUndefined();
  });

  it('iki tül + güneşlik: kanat etiketleri tek satırda, güneşlik altında ayrı satır', () => {
    const placements = place([tul('t1'), tul('t2'), guneslik('g')]);
    const byId = (id: string) => placements.find((p) => p.id === id)!;
    expect(byId('t1').labelLine).toBe(0);
    expect(byId('g').labelLine).toBe(1);
    expect(byId('g').labelTop).toBeGreaterThan(byId('t1').labelTop);
  });

  it('çizim listesi (AY2): güneşlik, mekanik kutular, tül, fon, zincirler (bütün kutulardan sonra), rustik', () => {
    const stor = (id: string) => ({ ...createMechanical('stor', null), id, chainSide: 'right' as const });
    const jaluzi = (id: string) => ({ ...createMechanical('jaluzi', null), id, chainSide: 'left' as const });
    const rustik = { id: 'r', type: 'rustik', included: true, supplyStatus: 'not_ordered' as const, addons: [], width: null, attachedLayerIds: [], pricing: emptyPricing(), note: null } as PL;
    const fon = { id: 'f', type: 'fon', side: 'left', included: true, supplyStatus: 'not_ordered' as const, width: null, height: null, pricing: emptyPricing(), note: null } as PL;
    const placements = place([rustik, fon, stor('s'), jaluzi('j'), tul('t'), guneslik('g')]);
    const list = layerDrawList(placements, body).map((item) => item.kind + ':' + item.placement.id);
    expect(list).toEqual(['shape:g', 'shape:s', 'shape:j', 'shape:t', 'shape:f', 'chain:s', 'chain:j', 'rustik:r']);
  });
});

describe('tulGatherParts (Revize AC)', () => {
  const rect = { x: 0, y: 0, width: 320, height: 200 };

  it('parça başına kıvrım: üst genişlik / 16, en az 3; çizgiler panelin içinde', () => {
    const [part] = tulGatherParts({ ...rect, options: { color: null, gather: 'left' } });
    expect(part.folds).toHaveLength(Math.floor(320 / TUL_LINE_SPACING_DP));
    const both = tulGatherParts({ ...rect, options: { color: null, gather: 'both' } });
    expect(both).toHaveLength(2);
    expect(both.every((p) => p.folds.length === Math.floor(160 / TUL_LINE_SPACING_DP))).toBe(true);
    expect(tulGatherParts({ ...rect, width: 20, options: { color: null, gather: 'left' } })[0].folds).toHaveLength(3);
    for (const fold of part.folds) {
      for (const curve of fold) {
        for (const p of [curve.from, curve.control, curve.to]) {
          expect(p.x).toBeGreaterThanOrEqual(-1e-6);
          expect(p.x).toBeLessThanOrEqual(320 + 1e-6);
        }
      }
    }
  });

  it('toplama yoksa boş', () => {
    expect(tulGatherParts({ ...rect, options: { color: null, gather: null } })).toEqual([]);
  });
});
