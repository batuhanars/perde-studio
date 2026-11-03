import { createMechanical, createFon, createTul } from '../domain/product';
import type { ProductLayer } from '../domain/types';
import { detailOpsSvg } from '../documents/detailOpsSvg';
import { DOC_COLORS } from '../documents/documentColors';
import { SKIA_COLORS } from '../theme/skiaColors';
import {
  batchDrawOps,
  boxBase,
  type DetailColor,
  type DrawOp,
  layerDetailOps,
  STOR_LINE_SPACING_RATIO,
  WALLPAPER_DOT_RADIUS_DP,
  WALLPAPER_DOT_SPACING_DP,
  ZEBRA_BAND_COUNT,
} from './layerDetails';
import { type BodyRect, type LayerPlacement, productLayerPlacements } from './productLayerGeometry';

const BODY: BodyRect = { left: 0, top: 0, right: 400, bottom: 200 };

describe('M1: renkler ve placement girdisi', () => {
  it('detay renkleri tuval ve PDF için aynı değerde (frame, slat, laser, motor, ribbon, trim, pattern, patternFill)', () => {
    const keys: DetailColor[] = ['slat', 'laser', 'motor', 'ribbon', 'trim', 'pattern', 'patternFill', 'frame'];
    for (const key of keys) expect(SKIA_COLORS[key]).toBe(DOC_COLORS[key]);
    expect(SKIA_COLORS.slat).toBe('#B7791F');
    expect(SKIA_COLORS.laser).toBe('#8B3A62');
    expect(SKIA_COLORS.motor).toBe('#16304E');
    expect(SKIA_COLORS.ribbon).toBe('#6B4F2A');
    expect(SKIA_COLORS.trim).toBe('#8B3A62');
  });

  it('placement seçenekleri ve çift bölmesini taşır; seçeneksiz tipte alan yok', () => {
    const stor = { ...createMechanical('stor'), id: 's', options: { drive: { kind: 'motor', power: null, side: 'left' }, slatCount: 2, laser: true } } as ProductLayer;
    const tulStor = { ...createMechanical('tul_stor', null, { pairId: 'p', pairPart: 'tul' }), id: 'ts' } as ProductLayer;
    const fon = { ...createFon('left'), id: 'f' } as ProductLayer;
    const tul = { ...createTul(), id: 't' } as ProductLayer;
    const placements = productLayerPlacements([stor, tulStor, fon, tul], [], [], BODY, 300);
    const by = (id: string) => placements.find((p) => p.id === id)!;
    expect(by('s').options).toEqual((stor as { options: unknown }).options);
    expect(by('s').pairPart).toBeNull();
    expect(by('ts').pairPart).toBe('tul');
    expect(by('ts').options).toBeUndefined();
    expect(by('f').options).toEqual((fon as { options: unknown }).options);
    expect(by('t').options).toEqual({ gather: null });
  });
});

describe('batchDrawOps', () => {
  const line = (color: DetailColor, width: number): DrawOp => ({ op: 'line', p1: { x: 0, y: 0 }, p2: { x: 1, y: 1 }, color, width });

  it('art arda aynı renk ve kalınlıktaki çizgiler ve polyline tek yola toplanır', () => {
    const batches = batchDrawOps([
      line('pattern', 1),
      line('pattern', 1),
      { op: 'polyline', points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], color: 'pattern', width: 1 },
      line('pattern', 2),
      line('laser', 2),
    ]);
    expect(batches.map((b) => b.kind)).toEqual(['strokes', 'strokes', 'strokes']);
    expect(batches[0].kind === 'strokes' && batches[0].paths).toHaveLength(3);
  });

  it('dolu daireler toplanır; çizgili daire ve diğer şekiller kendi başına; tek noktalı polyline atlanır', () => {
    const batches = batchDrawOps([
      { op: 'circle', center: { x: 1, y: 1 }, radius: 2, fill: 'pattern' },
      { op: 'circle', center: { x: 5, y: 1 }, radius: 2, fill: 'pattern' },
      { op: 'circle', center: { x: 9, y: 1 }, radius: 2, stroke: 'frame', strokeWidth: 1 },
      { op: 'rect', x: 0, y: 0, width: 4, height: 4, fill: 'motor' },
      { op: 'polyline', points: [{ x: 0, y: 0 }], color: 'frame', width: 1 },
    ]);
    expect(batches.map((b) => b.kind)).toEqual(['dots', 'shape', 'shape']);
    expect(batches[0].kind === 'dots' && batches[0].circles).toHaveLength(2);
  });
});

describe('detailOpsSvg', () => {
  const frame = { originX: 10, originY: 20, scale: 0.5 };

  it('boş liste boş dizge', () => {
    expect(detailOpsSvg([], frame)).toBe('');
  });

  it('dp -> viewBox: konum köken + ölçek, kalınlık ölçek', () => {
    const svg = detailOpsSvg(
      [
        { op: 'line', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 }, color: 'slat', width: 3 },
        { op: 'rect', x: 4, y: 4, width: 20, height: 9, fill: 'motor', radius: 4.5 },
        { op: 'ellipse', center: { x: 20, y: 20 }, rx: 10, ry: 4, stroke: 'frame', strokeWidth: 2 },
        { op: 'circle', center: { x: 2, y: 2 }, radius: 2, fill: 'trim' },
      ],
      frame
    );
    expect(svg).toContain(`<path d="M10 20L15 20" fill="none" stroke="${DOC_COLORS.slat}" stroke-width="1.5"/>`);
    expect(svg).toContain(`<rect x="12" y="22" width="10" height="4.5" rx="2.25" fill="${DOC_COLORS.motor}"/>`);
    expect(svg).toContain(`<ellipse cx="20" cy="30" rx="5" ry="2" fill="none" stroke="${DOC_COLORS.frame}" stroke-width="1"/>`);
    expect(svg).toContain(`<circle cx="11" cy="21" r="1" fill="${DOC_COLORS.trim}"/>`);
  });
});

// ---------------------------------------------------------------------------
// Ortak yardımcılar (M2 ve sonrası)

function box(type: LayerPlacement['type'], extra: Partial<LayerPlacement> = {}, rect = { x: 100, y: 20, width: 200, height: 110 }): LayerPlacement {
  return { id: type, type, shape: 'box', labelTop: 0, labelX: rect.x, labelWidth: rect.width, included: true, ...rect, ...extra };
}

const lines = (ops: DrawOp[]) => ops.filter((op): op is Extract<DrawOp, { op: 'line' }> => op.op === 'line');

describe('M2: mekanik desenleri', () => {
  it('stor: kutu yüksekliğinin %20 aralığıyla dört seyrek yatay çizgi, kenarlar hariç', () => {
    const ops = layerDetailOps(box('stor'), BODY);
    expect(ops).toHaveLength(4);
    expect(ops.every((op) => op.op === 'line' && op.color === 'pattern' && op.p1.y === op.p2.y && op.p1.x === 100 && op.p2.x === 300)).toBe(true);
    expect(lines(ops).map((op) => op.p1.y)).toEqual([0.2, 0.4, 0.6, 0.8].map((r) => expect.closeTo(20 + 110 * r, 6)));
    expect(STOR_LINE_SPACING_RATIO).toBe(0.2);
  });

  it('zebra: 5 eşit dolu bant, üstten bir boşlukla, bant = kutu / 11', () => {
    const ops = layerDetailOps(box('zebra'), BODY);
    expect(ops).toHaveLength(ZEBRA_BAND_COUNT);
    const unit = 110 / 11;
    ops.forEach((op, index) => {
      expect(op).toMatchObject({ op: 'rect', x: 100, width: 200, fill: 'patternFill' });
      if (op.op !== 'rect') return;
      expect(op.height).toBeCloseTo(unit, 6);
      expect(op.y).toBeCloseTo(20 + unit * (2 * index + 1), 6);
    });
    // Son bandın altında da bir boşluk kalır.
    const last = ops[ops.length - 1];
    expect(last.op === 'rect' && last.y + last.height).toBeCloseTo(20 + 110 - unit, 6);
  });

  it('dikey stor: TUL aralığıyla dikey çizgiler; ortadan açılışta ortada kalın frame çizgisi', () => {
    const left = layerDetailOps(box('dikey_stor', { options: { opening: 'left', drive: { kind: null, power: null, side: null }, laser: false } }), BODY);
    expect(lines(left).every((op) => op.p1.x === op.p2.x && op.color === 'pattern')).toBe(true);
    expect(lines(left).map((op) => op.p1.x)).toContain(116);
    const center = layerDetailOps(box('dikey_stor', { options: { opening: 'center', drive: { kind: null, power: null, side: null }, laser: false } }), BODY);
    expect(center).toHaveLength(left.length + 1);
    expect(center[center.length - 1]).toMatchObject({ op: 'line', color: 'frame', width: 2, p1: { x: 200, y: 20 }, p2: { x: 200, y: 130 } });
    // Açılış seçilmemişse yalnız çizgiler.
    expect(layerDetailOps(box('dikey_stor'), BODY)).toHaveLength(left.length);
  });

  it('tül stor: tül bölmesi dikey çizgiler, stor bölmesi seyrek yatay çizgiler; ikisi için taban farklı', () => {
    const tul = layerDetailOps(box('tul_stor', { pairPart: 'tul' }), BODY);
    const stor = layerDetailOps(box('tul_stor', { pairPart: 'stor' }), BODY);
    expect(lines(tul).every((op) => op.p1.x === op.p2.x)).toBe(true);
    expect(lines(stor).every((op) => op.p1.y === op.p2.y)).toBe(true);
    expect(boxBase({ type: 'tul_stor', pairPart: 'tul' })).toEqual({ fill: 'plainFill', border: 'storBorder' });
    expect(boxBase({ type: 'tul_stor', pairPart: 'stor' })).toEqual({ fill: null, border: 'storBorder' });
    expect(boxBase({ type: 'plise', pairPart: null })).toEqual({ fill: 'pliseBase', border: 'pliseBorder' });
    expect(boxBase({ type: 'jaluzi', pairPart: null })).toEqual({ fill: 'storFill', border: 'storBorder' });
  });

  it('duvar kağıdı: 16 dp aralıkla 1,5 yarıçaplı nokta ızgarası, gövdenin içinde', () => {
    const wall = box('duvar_kagidi', { shape: 'panel' }, { x: 0, y: 0, width: 100, height: 50 });
    const ops = layerDetailOps(wall, BODY);
    // 100 / 16 → merkezler 8, 24, ..., 88 (6 sütun); 50 / 16 → 8, 24, 40 (3 satır).
    expect(ops).toHaveLength(18);
    expect(ops[0]).toEqual({ op: 'circle', center: { x: 8, y: 8 }, radius: WALLPAPER_DOT_RADIUS_DP, fill: 'pattern' });
    expect(WALLPAPER_DOT_SPACING_DP).toBe(16);
    expect(ops.every((op) => op.op === 'circle' && op.center.x + op.radius <= 100 && op.center.y + op.radius <= 50)).toBe(true);
  });

  it('seçeneksiz ve desensiz tiplerde detay yok (jaluzi çizgileri mevcut kodda)', () => {
    expect(layerDetailOps(box('jaluzi'), BODY)).toEqual([]);
    expect(layerDetailOps(box('guneslik', { shape: 'panel' }), BODY)).toEqual([]);
    expect(layerDetailOps(box('rustik', { shape: 'panel' }), BODY)).toEqual([]);
  });
});
