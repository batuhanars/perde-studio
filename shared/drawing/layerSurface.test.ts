import { detailOpsSvg } from '../documents/detailOpsSvg';
import { isDarkHex, LIGHT_MARK_HEX, mix, relativeLuminance } from './layerColors';
import { chainStrokes, batchDrawOps, layerDetailOps, panelLabelNeedsBackdrop, type DrawOp } from './layerDetails';
import { layerSurfaceOps, SURFACE_MAX_OPS } from './layerSurface';
import { chainShape } from './patternGeometry';
import type { LayerPlacement } from './productLayerGeometry';

/** Teslim Revize BN: zemin işlem listeleri. Her tür renksiz, açık, koyu ve dar kutuda sınanır. */

const BEIGE = '#D8C3A0';
const BLACK = '#1B1D20';
const COLORS = [null, BEIGE, BLACK] as const;

function placement(type: LayerPlacement['type'], color: string | null, rect = { x: 100, y: 20, width: 120, height: 160 }, extra: Partial<LayerPlacement> = {}): LayerPlacement {
  return { id: type, type, shape: 'box', labelTop: 0, labelX: rect.x, labelWidth: rect.width, included: true, options: { color } as never, ...rect, ...extra };
}

const allOps = (p: LayerPlacement): DrawOp[] => {
  const surface = layerSurfaceOps(p);
  return [...surface.fill, ...surface.lines, ...surface.border];
};

/** İşlemin uç noktaları (kalınlık hariç). */
function pointsOf(op: DrawOp): { x: number; y: number }[] {
  if (op.op === 'line') return [op.p1, op.p2];
  if (op.op === 'polyline' || op.op === 'polygon') return op.points;
  if (op.op === 'circle') return [op.center];
  return [
    { x: op.x, y: op.y },
    { x: op.x + op.width, y: op.y + op.height },
  ];
}

function expectInside(p: LayerPlacement) {
  for (const op of allOps(p)) {
    for (const point of pointsOf(op)) {
      expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
      expect(point.x).toBeGreaterThanOrEqual(p.x - 1e-6);
      expect(point.x).toBeLessThanOrEqual(p.x + p.width + 1e-6);
      expect(point.y).toBeGreaterThanOrEqual(p.y - 1e-6);
      expect(point.y).toBeLessThanOrEqual(p.y + p.height + 1e-6);
    }
    if (op.op === 'rect' || op.op === 'gradient') {
      expect(op.width).toBeGreaterThanOrEqual(0);
      expect(op.height).toBeGreaterThanOrEqual(0);
    }
  }
}

describe('renk yardımcıları', () => {
  it('mix: uçlar, orta ve sınır dışı oran', () => {
    expect(mix('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(mix('#000000', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(mix('#000000', '#ff8040', 0.5)).toBe('#804020');
    expect(mix('#102030', '#FFFFFF', -1)).toBe('#102030');
    expect(mix('#102030', '#FFFFFF', 2)).toBe('#FFFFFF');
    expect(mix('bozuk', '#FFFFFF', 0.5)).toBe('bozuk');
  });

  it('koyu eşiği göreli parlaklık < 0,25; hex değilse ya da renk yoksa koyu değil', () => {
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 6);
    expect(isDarkHex(BLACK)).toBe(true);
    expect(isDarkHex('#7A3E48')).toBe(true);
    expect(isDarkHex(BEIGE)).toBe(false);
    expect(isDarkHex(null)).toBe(false);
    expect(isDarkHex('red')).toBe(false);
  });
});

const MECHANICAL = ['stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama'] as const;
const NARROW = { x: 10, y: 10, width: 14, height: 160 };
const SHORT = { x: 10, y: 10, width: 120, height: 22 };
const TINY = { x: 10, y: 10, width: 3, height: 3 };
const EMPTY = { x: 10, y: 10, width: 0, height: 0 };
const HUGE = { x: 0, y: 0, width: 1200, height: 900 };
const SIZES = [{ x: 100, y: 20, width: 120, height: 160 }, NARROW, SHORT, TINY, EMPTY, HUGE];

describe('BN-1: mekanik zeminler', () => {
  for (const type of MECHANICAL) {
    const parts = type === 'tul_stor' ? (['tul', 'stor'] as const) : ([null] as const);
    for (const pairPart of parts) {
      it(`${type}${pairPart === null ? '' : ` (${pairPart} bölmesi)`}: her renk ve boyda sınır içinde, en çok ${SURFACE_MAX_OPS} işlem, kenarlı`, () => {
        for (const color of COLORS) {
          for (const rect of SIZES) {
            const p = placement(type, color, rect, { pairPart });
            expectInside(p);
            expect(allOps(p).length).toBeLessThanOrEqual(SURFACE_MAX_OPS);
            const surface = layerSurfaceOps(p);
            expect(surface.opacity).toBe(1);
            expect(surface.border).toEqual([{ op: 'rect', ...rect, stroke: 'storBorder', strokeWidth: 2 }]);
          }
        }
      });
    }
  }

  it('dahil olmayan katmanda kenar kesikli', () => {
    expect(layerSurfaceOps(placement('stor', null, SHORT, { included: false })).border[0]).toMatchObject({ dash: true });
    expect(layerSurfaceOps(placement('stor', null)).border[0]).not.toHaveProperty('dash');
  });

  it('renk dolguya yansır: renksizde stor tonu, seçilende hex', () => {
    const json = (color: string | null) => JSON.stringify(allOps(placement('stor', color)));
    expect(json(null)).toContain('#ECEEF1');
    expect(json(BEIGE)).toContain(BEIGE);
    expect(json(BEIGE)).not.toContain('#ECEEF1');
  });

  it('jaluzi: cam zemini, ~9 dp lamel, kasa 8, alt çıta 6, ip çiftleri dar kutuda azalır', () => {
    const p = placement('jaluzi', null);
    const ops = allOps(p);
    expect(ops[0]).toMatchObject({ op: 'rect', hex: '#DCE8EF' });
    const gradients = ops.filter((op): op is Extract<DrawOp, { op: 'gradient' }> => op.op === 'gradient');
    const slats = gradients.filter((op) => op.stops.length === 3);
    expect(slats).toHaveLength(Math.round((160 - 14) / 9));
    expect(gradients.some((op) => op.y === p.y && op.height === 8)).toBe(true);
    expect(gradients.some((op) => op.height === 6 && op.y === p.y + p.height - 6)).toBe(true);
    const cords = (width: number) =>
      allOps(placement('jaluzi', null, { x: 0, y: 0, width, height: 160 })).filter((op) => op.op === 'line' && op.p1.x === op.p2.x).length;
    expect([cords(40), cords(80), cords(160)]).toEqual([2, 4, 6]);
  });

  it('stor: rulo 11 ve alt ağırlık 6; zebra: 6 bant; dikey stor: ~15 dp lamel; plise: ~11 dp kıvrım', () => {
    const gradients = (type: LayerPlacement['type']) =>
      allOps(placement(type, null)).filter((op): op is Extract<DrawOp, { op: 'gradient' }> => op.op === 'gradient');
    expect(gradients('stor').some((op) => op.height === 11 && op.y === 20)).toBe(true);
    expect(gradients('stor').some((op) => op.height === 6 && op.y === 174)).toBe(true);
    expect(gradients('zebra').filter((op) => op.stops.length === 3 && op.stops[1].offset === 0.5)).toHaveLength(6);
    expect(gradients('dikey_stor').filter((op) => op.direction === 'horizontal')).toHaveLength(Math.round(120 / 15));
    const pleats = allOps(placement('plise', null)).filter((op) => op.op === 'polygon');
    expect(pleats).toHaveLength(2 * Math.round((160 - 14) / 11));
  });

  it('katlama: 4 kat + 3 etek kıvrımı, yumuşak gradyan ve 6 ayraç', () => {
    const p = placement('katlama', null, { x: 100, y: 20, width: 80, height: 200 });
    const ops = layerSurfaceOps(p).fill;
    const folds = ops.filter((op): op is Extract<DrawOp, { op: 'gradient' }> => op.op === 'gradient');
    expect(folds.map((op) => op.height)).toEqual([...Array(4).fill(expect.closeTo(42, 6)), ...Array(3).fill(expect.closeTo(32 / 3, 6))]);
    expect(folds[0].stops).toHaveLength(4);
    expect(ops.filter((op) => op.op === 'line')).toHaveLength(6);
  });

  it('katlama ayraç çizgisi: koyu eşiğinin altında açık, üstünde koyu (#888888 / #898989)', () => {
    const divider = (color: string) => layerSurfaceOps(placement('katlama', color)).fill.find((op) => op.op === 'line')!;
    expect(divider('#888888')).toMatchObject({ hex: mix('#888888', '#FFFFFF', 0.5) });
    expect(divider('#898989')).toMatchObject({ hex: mix('#898989', '#000000', 0.5) });
  });

  it('tül stor tül bölmesi: ağ çizgileri tek yolda toplanır', () => {
    const fill = layerSurfaceOps(placement('tul_stor', null, undefined, { pairPart: 'tul' })).fill;
    const meshBatches = batchDrawOps(fill).filter((batch) => batch.kind === 'strokes');
    expect(meshBatches).toHaveLength(2);
  });

  it('duvar kağıdı: düz duvar dolgusu ve ince kenar', () => {
    const p = placement('duvar_kagidi', null, undefined, { shape: 'panel' });
    expect(layerSurfaceOps(p).fill).toEqual([{ op: 'rect', x: 100, y: 20, width: 120, height: 160, fill: 'wallFill' }]);
    expect(layerSurfaceOps(p).border).toEqual([{ op: 'rect', x: 100, y: 20, width: 120, height: 160, stroke: 'pattern', strokeWidth: 1 }]);
  });
});

describe('BN: yeni işlemlerin toplanması ve SVG çevirisi', () => {
  const frame = { originX: 0, originY: 0, scale: 1 };
  const gradient = (x: number, hex = '#112233'): DrawOp => ({
    op: 'gradient', x, y: 0, width: 10, height: 5, direction: 'vertical', stops: [{ offset: 0, hex }, { offset: 1, hex: '#000000', opacity: 0 }],
  });
  const triangle = (hex: string, x = 0): DrawOp => ({ op: 'polygon', hex, points: [{ x, y: 0 }, { x: x + 1, y: 0 }, { x, y: 1 }] });

  it('aynı dolgulu ardışık çokgenler tek yol; sıra korunur; üç noktadan az çokgen atlanır', () => {
    const batches = batchDrawOps([triangle('#111111'), triangle('#111111', 2), triangle('#222222'), triangle('#111111'), { op: 'polygon', hex: '#111111', points: [{ x: 0, y: 0 }] }]);
    expect(batches.map((batch) => batch.kind === 'polygons' && [batch.hex, batch.paths.length])).toEqual([['#111111', 2], ['#222222', 1], ['#111111', 1]]);
    expect(detailOpsSvg([triangle('#111111'), triangle('#111111', 2)], frame)).toBe('<path d="M0 0L1 0L0 1ZM2 0L3 0L2 1Z" fill="#111111"/>');
  });

  it('gradyan kimliği içerikten: aynı tarif aynı kimlik, farklı renk farklı kimlik, tanım bir kez', () => {
    const ids = (svg: string) => [...svg.matchAll(/<linearGradient id="([^"]+)"/g)].map((match) => match[1]);
    const first = detailOpsSvg([gradient(0), gradient(20), gradient(40, '#445566')], frame);
    expect(ids(first)).toHaveLength(2);
    expect(new Set(ids(first)).size).toBe(2);
    expect(ids(detailOpsSvg([gradient(99)], frame))[0]).toBe(ids(first)[0]);
    expect(first).toBe(detailOpsSvg([gradient(0), gradient(20), gradient(40, '#445566')], frame));
    expect(first).toContain('x1="0" y1="0" x2="0" y2="1"');
    expect(first).toContain('<stop offset="1" stop-color="#000000" stop-opacity="0"/>');
    expect(first.match(/fill="url\(#/g)).toHaveLength(3);
  });

  it('rect ve polyline hex alır; dash kesikli kenar yazar', () => {
    expect(detailOpsSvg([{ op: 'rect', x: 0, y: 0, width: 2, height: 2, hex: '#ABCDEF' }], frame)).toBe('<rect x="0" y="0" width="2" height="2" fill="#ABCDEF"/>');
    const svg = detailOpsSvg([{ op: 'polyline', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], color: 'frame', hex: '#ABCDEF', width: 1, dash: true }], frame);
    expect(svg).toContain('stroke="#ABCDEF"');
    expect(svg).toContain('stroke-dasharray="4 3"');
  });
});

const FABRICS: { name: string; type: LayerPlacement['type']; gather?: unknown; side?: 'left' | 'right'; alpha: number }[] = [
  { name: 'düz fon', type: 'fon', side: 'left', alpha: 1 },
  { name: 'sağ düz fon', type: 'fon', side: 'right', alpha: 1 },
  { name: 'bağlı fon', type: 'fon', gather: true, side: 'left', alpha: 1 },
  { name: 'bağlı sağ fon', type: 'fon', gather: true, side: 'right', alpha: 1 },
  { name: 'düz tül', type: 'tul', alpha: 0.45 },
  { name: 'sola bağlı tül', type: 'tul', gather: 'left', alpha: 0.8 },
  { name: 'iki yana bağlı tül', type: 'tul', gather: 'both', alpha: 0.8 },
  { name: 'güneşlik', type: 'guneslik', alpha: 1 },
];

const fabric = (item: (typeof FABRICS)[number], color: string | null, rect = { x: 100, y: 20, width: 120, height: 200 }, extra: Partial<LayerPlacement> = {}) =>
  placement(item.type, color, rect, { shape: 'panel', side: item.side, options: { color, gather: item.gather ?? null } as never, ...extra });

type Gradient = Extract<DrawOp, { op: 'gradient' }>;
type Polygon = Extract<DrawOp, { op: 'polygon' }>;
const polygons = (p: LayerPlacement) => layerSurfaceOps(p).fill.filter((op): op is Polygon => op.op === 'polygon');

describe('BN-2: kumaş zeminleri', () => {
  for (const item of FABRICS) {
    it(`${item.name}: her renk ve boyda sınır içinde, en çok ${SURFACE_MAX_OPS} işlem, opaklık ${item.alpha}`, () => {
      for (const color of COLORS) {
        for (const rect of SIZES) {
          const p = fabric(item, color, rect);
          expectInside(p);
          expect(allOps(p).length).toBeLessThanOrEqual(SURFACE_MAX_OPS);
          expect(layerSurfaceOps(p).opacity).toBe(item.alpha);
          expect(layerSurfaceOps(p).border).toEqual([]);
        }
      }
    });
  }

  it('düz kumaş tek yatay gradyan (çokgen yok); sağ fon solun aynası', () => {
    const [left, right] = [FABRICS[0], FABRICS[1]].map((item) => layerSurfaceOps(fabric(item, null)).fill);
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ op: 'gradient', direction: 'horizontal', x: 100, width: 120 });
    const [a, b] = [left[0] as Gradient, right[0] as Gradient];
    expect(a.stops.map((stop) => stop.hex)).toEqual(b.stops.map((stop) => stop.hex).reverse());
    a.stops.forEach((stop, i) => expect(stop.offset).toBeCloseTo(1 - b.stops[b.stops.length - 1 - i].offset, 6));
    expect(b.stops.every((stop, i) => i === 0 || stop.offset > b.stops[i - 1].offset)).toBe(true);
  });

  it('kıvrım sayısı: 49 dp fonda 4, geniş panelde artar; güneşlikte 7', () => {
    const stops = (item: (typeof FABRICS)[number], width: number) => (layerSurfaceOps(fabric(item, null, { x: 0, y: 0, width, height: 200 })).fill[0] as Gradient).stops.length / 8;
    expect(stops(FABRICS[0], 49)).toBe(4);
    expect(stops(FABRICS[0], 160)).toBe(8);
    expect(stops(FABRICS[7], 60)).toBe(7);
    expect(stops(FABRICS[7], 600)).toBe(7);
  });

  it('renk: seçilen yoksa fonFill / guneslikFill / beyaz tonları', () => {
    const base = (item: (typeof FABRICS)[number], color: string | null) => polygons(fabric({ ...item, gather: item.type === 'fon' ? true : 'left' }, color))[0]?.hex;
    expect(base(FABRICS[2], null)).toBe('#EEF0F9');
    expect(base(FABRICS[5], null)).toBe('#FFFFFF');
    expect(base(FABRICS[2], BEIGE)).toBe(BEIGE);
  });

  it('bağlı kumaş: taban + şeritler, bağ hizasında koyu bant, en çok 8 renkli yol grubu (parça başına)', () => {
    const p = fabric(FABRICS[2], BEIGE);
    const fill = layerSurfaceOps(p).fill;
    const band = fill.find((op) => op.op === 'rect') as Extract<DrawOp, { op: 'rect' }>;
    expect(band.hex).toBe(mix(BEIGE, '#000000', 0.35));
    expect(band.y + band.height / 2).toBeCloseTo(20 + 200 * 0.62, 6);
    expect(batchDrawOps(fill).filter((batch) => batch.kind === 'polygons').length).toBeLessThanOrEqual(1 + 8);
  });

  it('kenar çizgisi tam opak; dahil olmayanda kesikli; kanat ayracı ikinci kanatta', () => {
    const lines = (p: LayerPlacement) => layerSurfaceOps(p).lines;
    const outline = lines(fabric(FABRICS[4], null))[0] as Extract<DrawOp, { op: 'polyline' }>;
    expect(outline).toMatchObject({ op: 'polyline', hex: mix('#FFFFFF', '#000000', 0.45), width: 0.9, opacity: 0.8 });
    expect(outline.dash).toBeUndefined();
    expect(lines(fabric(FABRICS[4], null, undefined, { included: false }))[0]).toMatchObject({ dash: true });
    const wing = lines(fabric(FABRICS[4], null, undefined, { wing: { index: 1, count: 2 } as never }));
    expect(wing).toContainEqual({ op: 'line', p1: { x: 100, y: 20 }, p2: { x: 100, y: 220 }, color: 'pattern', width: 1 });
  });
});

describe('BN-2: okunurluk', () => {
  const body = { left: 0, top: 0, right: 600, bottom: 400 };

  it('etiket zemini: fon ve tül her zaman, güneşlik yalnız renkliyken', () => {
    const needs = (type: LayerPlacement['type'], color: string | null) => panelLabelNeedsBackdrop(placement(type, color));
    expect([needs('fon', null), needs('tul', null), needs('guneslik', BEIGE)]).toEqual([true, true, true]);
    expect([needs('guneslik', null), needs('duvar_kagidi', null)]).toEqual([false, false]);
  });

  const marks = (type: LayerPlacement['type'], color: string | null, options: Record<string, unknown>) =>
    JSON.stringify(layerDetailOps(placement(type, color, undefined, { options: { color, ...options } as never }), body));
  const CASES: [string, LayerPlacement['type'], Record<string, unknown>][] = [
    ['lazer', 'stor', { slatCount: 0, laser: true }],
    ['redüktör', 'jaluzi', { drive: { kind: 'reducer', side: 'left', power: null } }],
    ['yapışkanlı plise', 'plise', { kind: 'adhesive' }],
    ['portray plise', 'plise', { kind: 'portray' }],
    ['dikey orta ayrım', 'dikey_stor', { opening: 'center' }],
  ];
  for (const [name, type, options] of CASES) {
    it(`${name}: koyu perdede açık ton, açık ve renksizde bugünkü renk`, () => {
      expect(marks(type, BLACK, options)).toContain('lightMark');
      expect(marks(type, BEIGE, options)).not.toContain('lightMark');
      expect(marks(type, null, options)).not.toContain('lightMark');
    });
  }

  it('kutu dışına taşanlar koyu kalır: kancalı plise, motor silindiri, redüktör kutusu', () => {
    expect(marks('plise', BLACK, { kind: 'hook' })).not.toContain('lightMark');
    expect(marks('stor', BLACK, { slatCount: 0, drive: { kind: 'motor', side: 'left', power: null } })).not.toContain('lightMark');
    expect(marks('jaluzi', BLACK, { drive: { kind: 'reducer', side: 'left', power: null } })).toContain('"fill":"motor"');
  });

  it('vidalı noktaları ve slim çizgisi koyu perdede de koyu kalır (açık profilin üstüne düşer)', () => {
    for (const kind of ['screwed', 'slim']) {
      expect(marks('plise', BLACK, { kind })).not.toContain('lightMark');
      expect(marks('plise', BLACK, { kind })).toContain('"frame"');
    }
  });

  const strokes = (color: string | null, type: LayerPlacement['type'] = 'stor', extra: Partial<LayerPlacement> = {}) => {
    const p = placement(type, color, undefined, { chainSide: 'right', ...extra });
    return chainStrokes(p, chainShape(p, body)!);
  };

  it('zincir: koyu kutuda içteki parça açık, dıştaki ve nokta bugünkü renkte', () => {
    const dark = strokes(BLACK);
    expect(dark.lines).toEqual([
      { x: 216, y1: 20, y2: 180, light: true },
      { x: 216, y1: 180, y2: 236, light: false },
    ]);
    expect(dark.dots).toEqual([{ x: 216, y: 236, light: false }]);
    expect(strokes(BEIGE).lines).toEqual([{ x: 216, y1: 20, y2: 236, light: false }]);
    expect(strokes(null).lines).toHaveLength(1);
  });

  it('zincir gövde altında kutudan taşamıyorsa nokta da açık; tül stor çiftinde alt sınır tam kutudur', () => {
    const p = placement('stor', BLACK, { x: 0, y: 0, width: 100, height: 400 }, { chainSide: 'left' });
    const inside = chainStrokes(p, chainShape(p, body)!);
    expect(inside.lines.every((line) => line.light)).toBe(true);
    expect(inside.dots[0].light).toBe(true);
    const twin = strokes(BLACK, 'tul_stor', { pairPart: 'tul' });
    expect(twin.lines).toHaveLength(4);
    expect(twin.lines[0].y2).toBe(20 + 2 * 160);
  });

  it('açık ton sabiti', () => {
    expect(isDarkHex(LIGHT_MARK_HEX)).toBe(false);
  });
});
