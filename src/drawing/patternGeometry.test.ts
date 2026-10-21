import {
  CHAIN_DOT_RADIUS_DP,
  CHAIN_INSET_DP,
  chainShape,
  fonFoldLines,
  GUNESLIK_LINE_SPACING_DP,
  panelLineSpacing,
  TUL_LINE_SPACING_DP,
  verticalPatternLines,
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

  it('güneşlik 6 dp aralıkla çizgi sayısı (320/6 -> 53)', () => {
    expect(verticalPatternLines(rect, GUNESLIK_LINE_SPACING_DP)).toHaveLength(53);
  });

  it('çizgiler panel dışına taşmaz, tam yükseklikte', () => {
    for (const spacing of [TUL_LINE_SPACING_DP, GUNESLIK_LINE_SPACING_DP]) {
      for (const line of verticalPatternLines(rect, spacing)) {
        expect(line.x).toBeGreaterThan(rect.x);
        expect(line.x).toBeLessThan(rect.x + rect.width);
        expect([line.y1, line.y2]).toEqual([50, 250]);
      }
    }
  });

  it('aralık tipten: tül 16, güneşlik 6, diğerleri yok', () => {
    expect(panelLineSpacing('tul')).toBe(16);
    expect(panelLineSpacing('guneslik')).toBe(6);
    expect(panelLineSpacing('fon')).toBeNull();
  });

  it('panel aralıktan dar ya da aralık sıfırsa çizgi yok', () => {
    expect(verticalPatternLines({ ...rect, width: 10 }, 16)).toEqual([]);
    expect(verticalPatternLines(rect, 0)).toEqual([]);
  });
});

describe('fonFoldLines', () => {
  const left = { x: 0, y: 0, width: 120, height: 300, side: 'left' as const };
  const insidePanel = (p: { x: number; y: number }, w: { x: number; width: number; y: number; height: number }) =>
    p.x >= w.x - 1e-9 && p.x <= w.x + w.width + 1e-9 && p.y >= w.y - 1e-9 && p.y <= w.y + w.height + 1e-9;

  it('n = max(3, floor(genişlik / 12))', () => {
    expect(fonFoldLines(left)).toHaveLength(10);
    expect(fonFoldLines({ ...left, width: 20 })).toHaveLength(3);
    expect(fonFoldLines({ ...left, width: 5 })).toHaveLength(3);
  });

  it('dar fonda en az 3 çizgi; üst ve alt uçları panel içinde', () => {
    for (const width of [20, 120]) {
      const placement = { ...left, width };
      for (const fold of fonFoldLines(placement)) {
        expect(insidePanel(fold.from, placement)).toBe(true);
        expect(insidePanel(fold.to, placement)).toBe(true);
        expect(insidePanel(fold.control, placement)).toBe(true);
      }
    }
  });

  it('çizgiler dış kenar ile iç kenar arasında soldan sağa sıralı; ilki dış kenara yakın', () => {
    const folds = fonFoldLines(left);
    const outline = fonOutline(left);
    expect(folds[0].from.x).toBeGreaterThan(outline.topOuter.x);
    expect(folds[folds.length - 1].from.x).toBeLessThan(outline.topInner.x);
    for (let i = 1; i < folds.length; i += 1) expect(folds[i].from.x).toBeGreaterThan(folds[i - 1].from.x);
  });

  it('sağ fon sol fonun aynası', () => {
    const right = fonFoldLines({ ...left, x: 280, side: 'right' });
    const lefts = fonFoldLines({ ...left, x: 0, side: 'left' });
    // Panel [280, 400] için ayna ekseni x = 280 + 60 = 340 -> 2*340 - x; sol panel [0, 120] ekseni 60.
    expect(right).toHaveLength(lefts.length);
    lefts.forEach((fold, i) => {
      expect(right[i].from.x).toBeCloseTo(280 + 120 - fold.from.x, 9);
      expect(right[i].control.x).toBeCloseTo(280 + 120 - fold.control.x, 9);
      expect(right[i].to.x).toBeCloseTo(280 + 120 - fold.to.x, 9);
      expect(right[i].to.y).toBeCloseTo(fold.to.y, 9);
    });
  });
});

describe('chainShape', () => {
  const box = { shape: 'box' as const, x: 100, y: 20, width: 80, height: 100 };

  it('sağ: çizgi kutunun sağ alt köşesinden 4 dp içeride, altından %35 sarkar, uçta nokta', () => {
    const chain = chainShape({ ...box, chainSide: 'right' }, { bottom: 400 });
    expect(chain).toMatchObject({ x: 180 - CHAIN_INSET_DP, y1: 120, y2: 155, radius: CHAIN_DOT_RADIUS_DP });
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

  it('kutu gövde altına dayalıysa çizgi uzunluğu sıfıra iner, negatif olmaz', () => {
    const chain = chainShape({ ...box, chainSide: 'right' }, { bottom: 121 });
    expect(chain?.y2).toBe(chain?.y1);
  });
});

describe('yerleşim -> desen alanları', () => {
  it('productLayerPlacements included ve chainSide taşır', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { productLayerPlacements } = require('./productLayerGeometry') as typeof import('./productLayerGeometry');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createMechanical, createTul } = require('../domain/product') as typeof import('../domain/product');
    const stor = { ...createMechanical('stor', null), chainSide: 'right', included: false } as ReturnType<typeof createMechanical>;
    const placements = productLayerPlacements([createTul(), stor], [], [], { left: 0, top: 0, right: 400, bottom: 300 }, null);
    expect(placements.map((p) => [p.type, p.included])).toEqual([['tul', true], ['stor', false]]);
    expect(placements[1].chainSide).toBe('right');
  });
});
