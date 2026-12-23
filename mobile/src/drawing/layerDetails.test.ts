import { createFon, createMechanical, createMechanicalPair, createTul } from '@shared/domain/product';
import type { FonOptions, PliseKind, TulGather } from '@shared/domain/productOptions';
import type { ProductLayer } from '@shared/domain/types';
import { detailOpsSvg } from '@shared/documents/detailOpsSvg';
import { DOC_COLORS } from '@shared/documents/documentColors';
import { SKIA_COLORS } from '../theme/skiaColors';
import {
  batchDrawOps,
  boxBase,
  type DetailColor,
  layerFillOverride,
  type DrawOp,
  labelRegionPlacement,
  layerDetailOps,
  REDUCER_RING_RADIUS_DP,
  RIBBON_POSITIONS,
  ribbonStrokeWidths,
  ribbonRatios,
  STOR_LINE_SPACING_RATIO,
  WALLPAPER_DOT_RADIUS_DP,
  WALLPAPER_DOT_SPACING_DP,
  ZEBRA_BAND_COUNT,
} from '@shared/drawing/layerDetails';
import { CHAIN_INSET_DP, chainShape } from '@shared/drawing/patternGeometry';
import { labelRect } from '@shared/drawing/noteMarkerGeometry';
import { type BodyRect, fonEdge, fonOutline, fonSpanAtY, GATHER_HEIGHT_RATIO, type LayerPlacement, pairPartBox, productCanvasLabel, productLayerPlacements } from '@shared/drawing/productLayerGeometry';

const BODY: BodyRect = { left: 0, top: 0, right: 400, bottom: 200 };

describe('M1: renkler ve placement girdisi', () => {
  it('detay renkleri tuval ve PDF için aynı değerde (frame, slat, laser, motor, ribbon, trim, pattern, patternFill)', () => {
    const keys: DetailColor[] = ['slat', 'laser', 'motor', 'ribbon', 'trim', 'pattern', 'patternFill', 'frame', 'storBorder', 'white', 'black'];
    for (const key of keys) expect(SKIA_COLORS[key]).toBe(DOC_COLORS[key]);
    expect(SKIA_COLORS.slat).toBe('#B7791F');
    expect(SKIA_COLORS.laser).toBe('#8B3A62');
    expect(SKIA_COLORS.motor).toBe('#16304E');
    expect(SKIA_COLORS.ribbon).toBe('#6B4F2A');
    expect(SKIA_COLORS.trim).toBe('#8B3A62');
  });

  it('placement seçenekleri ve çift bölmesini taşır; seçeneksiz tipte alan yok', () => {
    const stor = { ...createMechanical('stor'), id: 's', options: { drive: { kind: 'motor', power: null, side: 'left' }, jumboFrame: null, slatCount: 2, laser: true } } as ProductLayer;
    const tulStor = { ...createMechanical('tul_stor', null, { pairId: 'p', pairPart: 'tul' }), id: 'ts' } as ProductLayer;
    const fon = { ...createFon('left'), id: 'f' } as ProductLayer;
    const tul = { ...createTul(), id: 't' } as ProductLayer;
    const placements = productLayerPlacements([stor, tulStor, fon, tul], [], [], BODY, 300);
    const by = (id: string) => placements.find((p) => p.id === id)!;
    expect(by('s').options).toEqual((stor as { options: unknown }).options);
    expect(by('s').pairPart).toBeNull();
    expect(by('ts').pairPart).toBe('tul');
    expect(by('ts').options).toEqual({ color: null, drive: { kind: null, power: null, side: null } }); // tül stor seçenekli (Revize AE)
    expect(by('f').options).toEqual((fon as { options: unknown }).options);
    expect(by('t').options).toEqual({ color: null, gather: null });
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
    const left = layerDetailOps(box('dikey_stor', { options: { color: null, opening: 'left', drive: { kind: null, power: null, side: null }, laser: false } }), BODY);
    expect(lines(left).every((op) => op.p1.x === op.p2.x && op.color === 'pattern')).toBe(true);
    expect(lines(left).map((op) => op.p1.x)).toContain(116);
    const center = layerDetailOps(box('dikey_stor', { options: { color: null, opening: 'center', drive: { kind: null, power: null, side: null }, laser: false } }), BODY);
    expect(center).toHaveLength(left.length + 1);
    expect(center[center.length - 1]).toMatchObject({ op: 'line', color: 'frame', width: 2, p1: { x: 200, y: 20 }, p2: { x: 200, y: 130 } });
    // Açılış seçilmemişse yalnız çizgiler.
    expect(layerDetailOps(box('dikey_stor'), BODY)).toHaveLength(left.length);
  });

  it('tül stor: tül bölmesi desensiz (Revize T3), stor bölmesi seyrek yatay çizgiler; ikisi için taban farklı', () => {
    const tul = layerDetailOps(box('tul_stor', { pairPart: 'tul' }), BODY);
    const stor = layerDetailOps(box('tul_stor', { pairPart: 'stor' }), BODY);
    expect(tul).toEqual([]);
    expect(lines(stor).length).toBeGreaterThan(0);
    expect(lines(stor).every((op) => op.p1.y === op.p2.y)).toBe(true);
    expect(boxBase({ type: 'tul_stor', pairPart: 'tul' })).toEqual({ fill: 'plainFill', border: 'storBorder' });
    expect(boxBase({ type: 'tul_stor', pairPart: 'stor' })).toEqual({ fill: 'storFill', border: 'storBorder' });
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

// ---------------------------------------------------------------------------
// M3: motor, zincir, kurdele, lazer, çıta

const none = { kind: null, power: null, side: null } as const;
type DriveInput = { kind: 'motor' | 'manual' | 'reducer' | null; power: 'automation' | null; side: 'left' | 'right' | null };
const storOptions = (over: Partial<{ drive: DriveInput; jumboFrame: boolean | null; slatCount: number; laser: boolean }> = {}) => ({
  color: null,
  drive: none,
  jumboFrame: null,
  slatCount: 0,
  laser: false,
  ...over,
});

describe('M3: motor silindiri', () => {
  const rect = { x: 100, y: 40, width: 200, height: 110 };
  const motor = (side: 'left' | 'right' | null, kind: 'motor' | 'reducer' | 'manual' = 'motor', power: 'automation' | null = null) =>
    layerDetailOps(box('zebra', { options: { color: null, drive: { kind, power, side }, jumboFrame: null } }, rect), BODY);
  const cylinder = (ops: DrawOp[]) => ops.find((op) => op.op === 'rect' && op.fill === 'motor');

  it('motor sol köşeye yaslı: genişlik %40, yükseklik 9, köşe 4,5, kutunun hemen üstünde, ucunda ayraç', () => {
    const ops = motor('left');
    expect(cylinder(ops)).toEqual({ op: 'rect', x: 100, y: 31, width: 80, height: 9, fill: 'motor', radius: 4.5 });
    expect(ops[ops.length - 1]).toMatchObject({ op: 'line', color: 'pattern', p1: { x: 174, y: 31 }, p2: { x: 174, y: 40 } });
  });

  it('sağ köşede sağa yaslı; otomasyon da motor gibi', () => {
    expect(cylinder(motor('right'))).toMatchObject({ x: 220, width: 80 });
    expect(cylinder(motor('left', 'motor', 'automation'))).toBeDefined();
  });

  it('en az 22 dp, kutudan büyük olmaz; gövde üstüne taşmaz', () => {
    const narrow = layerDetailOps(box('zebra', { options: { color: null, drive: { kind: 'motor', power: null, side: 'left' }, jumboFrame: null } }, { x: 10, y: 3, width: 40, height: 60 }), BODY);
    expect(cylinder(narrow)).toMatchObject({ width: 22, y: 0 }); // 40 × 0,4 = 16 < 22; gövde üstü 0
    const tiny = layerDetailOps(box('zebra', { options: { color: null, drive: { kind: 'motor', power: null, side: 'right' }, jumboFrame: null } }, { x: 10, y: 30, width: 15, height: 60 }), BODY);
    expect(cylinder(tiny)).toMatchObject({ x: 10, width: 15 });
  });

  it('yön boşsa, manuel ya da redüktörde silindir yok', () => {
    expect(cylinder(motor(null))).toBeUndefined();
    expect(cylinder(motor('left', 'reducer'))).toBeUndefined();
    expect(cylinder(motor('left', 'manual'))).toBeUndefined();
  });

  it('stor, dikey stor ve jaluzide de çizilir', () => {
    const drive = { kind: 'motor' as const, power: null, side: 'left' as const };
    const cases: [LayerPlacement['type'], unknown][] = [
      ['stor', storOptions({ drive })],
      ['dikey_stor', { opening: null, drive, laser: false }],
      ['jaluzi', { material: 'wood', variant: null, drive, ribbon: false, zigil: null }],
    ];
    for (const [type, options] of cases) {
      expect(cylinder(layerDetailOps(box(type, { options: options as never }, rect), BODY))).toBeDefined();
    }
  });
});

describe('Teslim Revize AI: kurdele çizgi sayısı katman genişliği ve aralık ayarından', () => {
  const ribbonOptions = { material: null, variant: null, drive: none, ribbon: true, ribbonColor: null, zigil: null } as never;
  const ribbonXs = (widthCm: number | null, ribbonSpacingCm: number | null = 20) =>
    lines(layerDetailOps(box('jaluzi', { options: ribbonOptions, widthCm, ribbonSpacingCm }), BODY)).map((op) => op.p1.x);

  it('ribbonRatios: boş aralık eski iki konum; 20 ile 250 -> 12; 50 ile 250 -> 5; 80 -> 4; küçük genişlik en az 2', () => {
    expect(ribbonRatios(250, null)).toBe(RIBBON_POSITIONS);
    expect(ribbonRatios(250, undefined)).toBe(RIBBON_POSITIONS);
    expect(ribbonRatios(250, 0)).toBe(RIBBON_POSITIONS);
    expect(ribbonRatios(250, -5)).toBe(RIBBON_POSITIONS);
    expect(ribbonRatios(250, 20)).toHaveLength(12);
    expect(ribbonRatios(250, 50)).toHaveLength(5);
    expect(ribbonRatios(80, 20)).toHaveLength(4);
    expect(ribbonRatios(30, 20)).toHaveLength(2);
    expect(ribbonRatios(10, 20)).toHaveLength(2);
    expect(ribbonRatios(null, 20)).toBe(RIBBON_POSITIONS);
    expect(ribbonRatios(0, 20)).toBe(RIBBON_POSITIONS);
    expect(ribbonRatios(undefined, 20)).toBe(RIBBON_POSITIONS);
  });

  it('ayarlı: 250 cm -> 12 çizgi; 30 cm -> 2; 400 cm -> 20; 50 aralıkla 250 -> 5', () => {
    expect(ribbonXs(250)).toHaveLength(12);
    expect(ribbonXs(30)).toHaveLength(2);
    expect(ribbonXs(80)).toHaveLength(4);
    expect(ribbonXs(400)).toHaveLength(20);
    expect(ribbonXs(250, 50)).toHaveLength(5);
  });

  it('ayarsız (aralık null / yok): her genişlikte eski iki konum', () => {
    expect(ribbonXs(250, null)).toEqual([166, 234]);
    expect(ribbonXs(400, null)).toEqual([166, 234]);
    expect(layerDetailOps(box('jaluzi', { options: ribbonOptions, widthCm: 250 }), BODY)).toHaveLength(RIBBON_POSITIONS.length);
  });

  it('genişlik null / sıfır -> eski sabit konumlar', () => {
    for (const widthCm of [null, 0]) {
      expect(ribbonXs(widthCm)).toEqual([166, 234]);
    }
  });

  it('kalınlık aralıktan türer: geniş kutuda 3 ve 5; dar kutuda incelir, en az 1; üst sınır 3', () => {
    expect(ribbonStrokeWidths(66)).toEqual({ line: 3, under: 5 });
    expect(ribbonStrokeWidths(10)).toEqual({ line: 3, under: 5 });
    const mid = ribbonStrokeWidths(5);
    expect(mid.line).toBeCloseTo(1.5, 9);
    expect(mid.under).toBeCloseTo(1.5 + 1, 9);
    expect(ribbonStrokeWidths(0.5)).toEqual({ line: 1, under: 1 + 2 / 3 });
    expect(ribbonStrokeWidths(1000).line).toBe(3);
  });

  it('dar aralıkta çizilen çizgi kalınlığı incelir (400 cm, 20 aralık, 200 dp kutu: aralık ~9,5 dp)', () => {
    const ops = lines(layerDetailOps(box('jaluzi', { options: ribbonOptions, widthCm: 400, ribbonSpacingCm: 20 }), BODY));
    expect(ops).toHaveLength(20);
    expect(ops[0].width).toBeCloseTo((200 / 21) * 0.3, 9);
    // Renkli: alt çizgi üstten kalın, üst çizgi hex taşır.
    const colored = { ...(ribbonOptions as object), ribbonColor: '#C0392B' } as never;
    const both = lines(layerDetailOps(box('jaluzi', { options: colored, widthCm: 400, ribbonSpacingCm: 20 }), BODY));
    expect(both).toHaveLength(40);
    expect(both[0].width).toBeGreaterThan(both[1].width);
  });

  it('üst sınır: çok küçük aralık en çok floor(kutu genişliği / 2) çizgi, eşit dağılır', () => {
    const xs = ribbonXs(400, 0.5);
    expect(xs).toHaveLength(100);
    xs.forEach((x, index) => expect(x).toBeCloseTo(100 + (200 * (index + 1)) / 101, 9));
  });

  it('eşit aralıklı ve kutuya göre simetrik: x = x0 + w (i+1)/(n+1)', () => {
    const xs = ribbonXs(250);
    xs.forEach((x, index) => expect(x).toBeCloseTo(100 + (200 * (index + 1)) / 13, 9));
    xs.forEach((x, index) => expect(x - 100).toBeCloseTo(200 - (xs[xs.length - 1 - index] - 100), 9));
  });

  it('PDF SVG aynı çizgi sayısı: tek path içinde çizgi başına bir M', () => {
    const ops = layerDetailOps(box('jaluzi', { options: ribbonOptions, widthCm: 250, ribbonSpacingCm: 20 }), BODY);
    const svg = detailOpsSvg(ops, { originX: 0, originY: 0, scale: 1 });
    expect((svg.match(/M/g) ?? []).length).toBe(12);
    const unset = layerDetailOps(box('jaluzi', { options: ribbonOptions, widthCm: 250 }), BODY);
    expect((detailOpsSvg(unset, { originX: 0, originY: 0, scale: 1 }).match(/M/g) ?? []).length).toBe(2);
  });

  it('placement katman genişliğini taşır (tuval ve PDF aynı yoldan), yalnız jaluzide', () => {
    const jaluzi = { ...createMechanical('jaluzi'), id: 'j', width: 250, height: 100 } as ProductLayer;
    const stor = { ...createMechanical('stor'), id: 's', width: 250, height: 100 } as ProductLayer;
    const placements = productLayerPlacements([jaluzi, stor], [], [], { left: 0, top: 0, right: 400, bottom: 300 }, 250);
    expect(placements.find((p) => p.id === 'j')?.widthCm).toBe(250);
    expect(placements.find((p) => p.id === 'j')?.ribbonSpacingCm).toBeNull();
    expect(placements.find((p) => p.id === 's')).not.toHaveProperty('widthCm');
    expect(placements.find((p) => p.id === 's')).not.toHaveProperty('ribbonSpacingCm');
    const withSpacing = productLayerPlacements([jaluzi, stor], [], [], { left: 0, top: 0, right: 400, bottom: 300 }, 250, undefined, 50);
    expect(withSpacing.find((p) => p.id === 'j')?.ribbonSpacingCm).toBe(50);
    expect(withSpacing.find((p) => p.id === 's')).not.toHaveProperty('ribbonSpacingCm');
  });
});

describe('M3: kurdele', () => {
  it('jaluzi: %33 ve %67 hizasında tam yükseklikte iki dikey çizgi, 3 dp ribbon', () => {
    const ops = layerDetailOps(box('jaluzi', { options: { color: null, material: null, variant: null, drive: none, ribbon: true, ribbonColor: null, zigil: null } }), BODY);
    expect(ops).toEqual([
      { op: 'line', p1: { x: 166, y: 20 }, p2: { x: 166, y: 130 }, color: 'ribbon', width: 3 },
      { op: 'line', p1: { x: 234, y: 20 }, p2: { x: 234, y: 130 }, color: 'ribbon', width: 3 },
    ]);
    expect(layerDetailOps(box('jaluzi', { options: { color: null, material: null, variant: null, drive: none, ribbon: false, ribbonColor: null, zigil: null } }), BODY)).toEqual([]);
  });

  it('N2: renkli kurdele, kurdele başına iki çizgi (alt ribbon rengi +2 kalın, üst seçilen hex)', () => {
    const ops = layerDetailOps(box('jaluzi', { options: { color: null, material: null, variant: null, drive: none, ribbon: true, ribbonColor: '#C0392B', zigil: null } }), BODY);
    expect(ops).toEqual([
      { op: 'line', p1: { x: 166, y: 20 }, p2: { x: 166, y: 130 }, color: 'ribbon', width: 5 },
      { op: 'line', p1: { x: 166, y: 20 }, p2: { x: 166, y: 130 }, color: 'ribbon', width: 3, hex: '#C0392B' },
      { op: 'line', p1: { x: 234, y: 20 }, p2: { x: 234, y: 130 }, color: 'ribbon', width: 5 },
      { op: 'line', p1: { x: 234, y: 20 }, p2: { x: 234, y: 130 }, color: 'ribbon', width: 3, hex: '#C0392B' },
    ]);
    // Farklı hex'ler (ve hex'siz) birleşmez.
    const batches = batchDrawOps(ops);
    expect(batches).toHaveLength(4);
    expect(batches.map((b) => (b.kind === 'strokes' ? b.hex : 'x'))).toEqual([undefined, '#C0392B', undefined, '#C0392B']);
    // Aynı hex art arda ise birleşir.
    const same = batchDrawOps([ops[1], ops[1]]);
    expect(same).toHaveLength(1);
    // SVG'de seçilen hex var.
    expect(detailOpsSvg(ops, { originX: 0, originY: 0, scale: 1 })).toContain('stroke="#C0392B"');
  });
});

describe('M3: çıta ve lazer (stor)', () => {
  const slatOps = (ops: DrawOp[]) => lines(ops).filter((op) => op.color === 'slat');
  const laserHorizontals = (ops: DrawOp[]) => lines(ops).filter((op) => op.color === 'laser' && op.p1.y === op.p2.y);

  it('n çıta: ilki alt kenardan 1,5 içeride, sonrakiler yükseklik / n aralıkla, 3 dp slat', () => {
    const ops = layerDetailOps(box('stor', { options: storOptions({ slatCount: 3 }) }), BODY); // kutu 20..130
    expect(slatOps(ops).map((op) => [op.p1.y, op.width])).toEqual([
      [128.5, 3],
      [expect.closeTo(130 - 110 / 3, 6), 3],
      [expect.closeTo(130 - 220 / 3, 6), 3],
    ]);
    expect(slatOps(layerDetailOps(box('stor', { options: storOptions({ slatCount: 1 }) }), BODY))).toHaveLength(1);
    expect(slatOps(layerDetailOps(box('stor', { options: storOptions({ slatCount: 0 }) }), BODY))).toHaveLength(0);
  });

  it('çok büyük n hepsini çizer, sınır yok', () => {
    expect(slatOps(layerDetailOps(box('stor', { options: storOptions({ slatCount: 500 }) }), BODY))).toHaveLength(500);
  });

  it('lazer, çıtasızda altta: alt kenardan %6 yukarıda, kutunun %18i; üst ve alt çizgi + çarpılar', () => {
    const ops = layerDetailOps(box('stor', { options: storOptions({ laser: true }) }), BODY);
    const laser = lines(ops).filter((op) => op.color === 'laser');
    const size = 110 * 0.18;
    const bottom = 20 + 110 * 0.94;
    expect(laserHorizontals(ops).map((op) => op.p1.y)).toEqual([expect.closeTo(bottom - size, 6), expect.closeTo(bottom, 6)]);
    // Her hücre iki çapraz; hücre sayısı = floor(200 / size).
    const crosses = laser.filter((op) => op.p1.y !== op.p2.y);
    expect(crosses).toHaveLength(2 * Math.floor(200 / size));
    expect(laser.every((op) => op.width === 1)).toBe(true);
    // Çarpılar şeridin içinde kalır.
    expect(crosses.every((op) => Math.min(op.p1.y, op.p2.y) >= bottom - size - 1e-6 && Math.max(op.p1.y, op.p2.y) <= bottom + 1e-6)).toBe(true);
  });

  it('lazer, en az 2 çıtada en alttaki iki çıtanın arasında; yükseklik aralık ve %20 ile sınırlı', () => {
    // 4 çıta: aralık 110/4 − 1,5 = 26 > %20 (22) → 22.
    const wide = laserHorizontals(layerDetailOps(box('stor', { options: storOptions({ jumboFrame: null, slatCount: 4, laser: true }) }), BODY));
    expect(wide[1].p1.y - wide[0].p1.y).toBeCloseTo(22, 6);
    expect((wide[0].p1.y + wide[1].p1.y) / 2).toBeCloseTo((128.5 + (130 - 110 / 4)) / 2, 6);
    // 8 çıta: aralık 110/8 − 1,5 = 12,25 < 22 → aralığın kendisi.
    const tight = laserHorizontals(layerDetailOps(box('stor', { options: storOptions({ jumboFrame: null, slatCount: 8, laser: true }) }), BODY));
    expect(tight[1].p1.y - tight[0].p1.y).toBeCloseTo(110 / 8 - 1.5, 6);
    // Tek çıtada çıtasız kuralı (altta).
    const one = laserHorizontals(layerDetailOps(box('stor', { options: storOptions({ jumboFrame: null, slatCount: 1, laser: true }) }), BODY));
    expect(one[1].p1.y).toBeCloseTo(20 + 110 * 0.94, 6);
  });

  it('lazer kapalıysa şerit yok', () => {
    expect(lines(layerDetailOps(box('stor', { options: storOptions({ slatCount: 3 }) }), BODY)).some((op) => op.color === 'laser')).toBe(false);
  });
});

describe('M3: lazer (dikey stor)', () => {
  const laserOf = (ops: DrawOp[]) => lines(ops).filter((op) => op.color === 'laser');

  it('çıtasız stordaki yatay şerit: kutu boyunca iki çizgi, alttan %6 yukarıda, kutunun %18i (Revize AC)', () => {
    const ops = layerDetailOps(box('dikey_stor', { options: { color: null, opening: null, drive: none, laser: true } }), BODY);
    const laser = laserOf(ops);
    const size = 110 * 0.18;
    const bottom = 20 + 110 * 0.94;
    const horizontals = laser.filter((op) => op.p1.y === op.p2.y);
    expect(horizontals.map((op) => op.p1.y)).toEqual([expect.closeTo(bottom - size, 6), expect.closeTo(bottom, 6)]);
    expect(horizontals.every((op) => op.p1.x === 100 && op.p2.x === 300)).toBe(true);
    // Dikey lazer çizgisi yok; çarpılar şeridin içinde.
    const crosses = laser.filter((op) => op.p1.y !== op.p2.y);
    expect(laser.some((op) => op.p1.x === op.p2.x)).toBe(false);
    expect(crosses).toHaveLength(2 * Math.floor(200 / size));
    expect(crosses.every((op) => Math.min(op.p1.y, op.p2.y) >= bottom - size - 1e-6 && Math.max(op.p1.y, op.p2.y) <= bottom + 1e-6)).toBe(true);
  });

  it('dikey stor lazeri stor lazeriyle (çıtasız) aynı çizim; lazer kapalıyken op yok; orta açılım çizgisi korunur', () => {
    const dikey = laserOf(layerDetailOps(box('dikey_stor', { options: { color: null, opening: null, drive: none, laser: true } }), BODY));
    const stor = laserOf(layerDetailOps(box('stor', { options: storOptions({ laser: true }) }), BODY));
    expect(dikey).toEqual(stor);
    expect(laserOf(layerDetailOps(box('dikey_stor', { options: { color: null, opening: 'center', drive: none, laser: false } }), BODY))).toEqual([]);
    const center = layerDetailOps(box('dikey_stor', { options: { color: null, opening: 'center', drive: none, laser: true } }), BODY);
    expect(lines(center).some((op) => op.color === 'frame' && op.p1.x === 200 && op.p2.x === 200)).toBe(true);
  });
});

describe('Revize AF/1: lazerli dikey stor etiket bölgesi', () => {
  const laserBox = (rect: { x: number; y: number; width: number; height: number }, laser = true) =>
    box('dikey_stor', { options: { color: null, opening: null, drive: none, laser } }, rect);
  const stripTop = (rect: { y: number; height: number }) => rect.y + rect.height * (1 - 0.06 - 0.18);

  it('bölge kutunun şerit üstünde kalan kısmıdır; şeridin üst çizgisiyle aynı oranlardan okunur', () => {
    const rect = { x: 100, y: 20, width: 200, height: 110 };
    const region = labelRegionPlacement(laserBox(rect));
    const topLine = Math.min(...lines(layerDetailOps(laserBox(rect), BODY)).filter((op) => op.color === 'laser').map((op) => op.p1.y));
    expect(region).toMatchObject({ x: 100, y: 20, width: 200 });
    expect(region.y + region.height).toBeCloseTo(topLine, 6);
    expect(region.y + region.height).toBeCloseTo(stripTop(rect), 6);
  });

  it('lazersiz dikey stor, stor ve diğer tipler aynen döner', () => {
    const plain = laserBox({ x: 100, y: 20, width: 200, height: 110 }, false);
    expect(labelRegionPlacement(plain)).toBe(plain);
    const stor = box('stor', { options: storOptions({ laser: true }) });
    expect(labelRegionPlacement(stor)).toBe(stor);
    const zebra = box('zebra');
    expect(labelRegionPlacement(zebra)).toBe(zebra);
  });

  it('dikey etiket şerit üstünde ortalanır, şeride binmez', () => {
    const rect = { x: 100, y: 20, width: 40, height: 140 };
    const placement = laserBox(rect);
    const region = labelRegionPlacement(placement);
    const label = productCanvasLabel(region, 'Dikey Stor', null);
    const spot = labelRect(region, label.text);
    expect(spot).not.toBeNull();
    expect(spot!.bottom).toBeLessThanOrEqual(stripTop(rect) + 1e-6);
    expect((spot!.top + spot!.bottom) / 2).toBeCloseTo((rect.y + stripTop(rect)) / 2, 6);
  });

  it('şerit üstüne sığmayan etiket gizlenir; bütün kutuya sığsa da', () => {
    const rect = { x: 100, y: 20, width: 40, height: 110 };
    const placement = laserBox(rect);
    const whole = productCanvasLabel(placement, 'Dikey Stor', null);
    expect(labelRect(placement, whole.text)).not.toBeNull();
    const region = labelRegionPlacement(placement);
    expect(labelRect(region, productCanvasLabel(region, 'Dikey Stor', null).text)).toBeNull();
  });
});

describe('M4: plise türleri', () => {
  const plise = (kind: PliseKind | null, extra: Partial<LayerPlacement> = {}) =>
    layerDetailOps(box('plise', { options: { color: null, kind, frameColor: null, pane: null }, ...extra }), BODY); // kutu x 100..300, y 20..130

  it('tür seçilmemiş ya da çiftli sistem: süs yok; çift bölmesinde de yok', () => {
    expect(plise(null)).toEqual([]);
    expect(plise('double')).toEqual([]);
    expect(plise('screwed', { pairPart: 'upper' })).toEqual([]);
  });

  it('vidalı: dört köşede 2,5 yarıçaplı dolu frame dairesi, köşeden 5 içeride', () => {
    const ops = plise('screwed');
    expect(ops).toHaveLength(4);
    expect(ops.every((op) => op.op === 'circle' && op.radius === 2.5 && op.fill === 'frame')).toBe(true);
    expect(ops.map((op) => op.op === 'circle' && [op.center.x, op.center.y])).toEqual([
      [105, 25],
      [105, 125],
      [295, 25],
      [295, 125],
    ]);
  });

  it('yapışkanlı: üstte ve altta %10 yüksekliğinde çerçeve şeridi, içinde tek dalgalı polyline', () => {
    const ops = plise('adhesive');
    const rects = ops.filter((op) => op.op === 'rect');
    const waves = ops.filter((op) => op.op === 'polyline');
    expect(rects).toHaveLength(2);
    expect(waves).toHaveLength(2);
    expect(rects[0]).toMatchObject({ x: 100, y: 20, width: 200, stroke: 'frame' });
    expect(rects[0].op === 'rect' && rects[0].height).toBeCloseTo(11, 6);
    expect(rects[1].op === 'rect' && rects[1].y).toBeCloseTo(130 - 11, 6);
    const wave = waves[0];
    expect(wave.op === 'polyline' && wave.points[0].x).toBe(100);
    expect(wave.op === 'polyline' && wave.points[wave.points.length - 1].x).toBeCloseTo(300, 6);
    // Dalga şeridin içinde kalır (üst şerit y 20..31).
    expect(wave.op === 'polyline' && wave.points.every((p) => p.y >= 20 && p.y <= 31)).toBe(true);
    expect(wave.op === 'polyline' && new Set(wave.points.map((p) => Math.round(p.y * 100))).size).toBeGreaterThan(2);
  });

  it('slim: üst ve alt kenarda 4 dp kalın frame çizgisi', () => {
    expect(plise('slim')).toEqual([
      { op: 'line', p1: { x: 100, y: 22 }, p2: { x: 300, y: 22 }, color: 'frame', width: 4 },
      { op: 'line', p1: { x: 100, y: 128 }, p2: { x: 300, y: 128 }, color: 'frame', width: 4 },
    ]);
  });

  it('kancalı (Teslim Z): dört köşe; üsttekiler kutunun üstünden 6 dp yukarı, alttakiler altından 6 dp aşağı taşar', () => {
    const ops = plise('hook');
    expect(ops).toHaveLength(4);
    for (const op of ops) {
      expect(op.op === 'polyline' && op.points).toHaveLength(5);
      expect(op).toMatchObject({ color: 'frame', width: 1.5 });
    }
    const polys = ops.map((op) => (op.op === 'polyline' ? op.points : []));
    for (const top of [polys[0], polys[1]]) {
      expect(Math.min(...top.map((p) => p.y))).toBe(14);
      expect(top[0].y).toBe(20);
    }
    // Alttakiler: kutu altı 130, dikey ayna (başlangıç noktası kenarda, uç 6 aşağıda).
    for (const bottom of [polys[2], polys[3]]) {
      expect(Math.max(...bottom.map((p) => p.y))).toBe(136);
      expect(bottom[0].y).toBe(130);
    }
    expect(polys.map((points) => points[0].x)).toEqual([104, 296, 104, 296]);
  });

  it('portray: kutunun %6 içinde ikinci dikdörtgen, 1,5 dp kenar (Revize T5)', () => {
    const [rect] = plise('portray');
    expect(rect).toMatchObject({ op: 'rect', x: 112, width: 176, stroke: 'frame', strokeWidth: 1.5 });
    expect(rect.op === 'rect' && rect.y).toBeCloseTo(20 + 6.6, 6);
    expect(rect.op === 'rect' && rect.height).toBeCloseTo(110 - 13.2, 6);
  });
});

describe('M5: fon kenarı, rengi, süsler, toplama', () => {
  const trims = (over: Partial<FonOptions>) => ({ color: null, gather: false, border: null, fringe: null, pompom: null, ...over }) satisfies FonOptions;
  const fonPlacement = (side: 'left' | 'right', options: FonOptions, rect = { x: side === 'left' ? 0 : 300, y: 0, width: 100, height: 200 }) =>
    box('fon', { shape: 'panel', side, options }, rect);

  it('fonEdge: toplama kapalı sol fonda iki kenar da düz; normaller dışa (sol -1, sağ +1)', () => {
    const outline = fonOutline({ x: 0, y: 0, width: 100, height: 200, side: 'left' });
    const left = fonEdge(outline, 'left', 10);
    expect(left.points).toHaveLength(11);
    expect(left.points.every((p) => p.x === 0)).toBe(true);
    expect(left.points[10]).toEqual({ x: 0, y: 200 });
    expect(left.normals.every((n) => n.x === -1 && n.y === 0)).toBe(true);
    const right = fonEdge(outline, 'right', 10);
    expect(right.points[0]).toEqual({ x: 100, y: 0 });
    expect(right.points[10].x).toBeCloseTo(100, 6);
    expect(right.points[10].y).toBeCloseTo(200, 6);
    expect(right.normals.every((n) => Math.abs(n.x - 1) < 1e-9 && Math.abs(n.y) < 1e-9)).toBe(true);
  });

  it('fonEdge: sağ fon aynalıdır, sağ kenar düz ve normali sağa; sol kenar (toplama kapalı) düz ve normali sola', () => {
    const outline = fonOutline({ x: 300, y: 0, width: 100, height: 200, side: 'right' });
    const right = fonEdge(outline, 'right', 10);
    expect(right.points.every((p) => p.x === 400)).toBe(true);
    expect(right.normals.every((n) => n.x === 1 && n.y === 0)).toBe(true);
    const left = fonEdge(outline, 'left', 10);
    expect(left.points[0].x).toBe(300);
    expect(left.points[10].x).toBeCloseTo(300, 6);
    expect(left.normals.every((n) => n.x < 0)).toBe(true);
  });

  it('fonEdge (bağlı): iç kenar iki parça, bağ noktası bir kez ve süreklilik; normaller dışa; boy ve y tekdüze', () => {
    const outline = fonOutline({ x: 0, y: 0, width: 100, height: 200, side: 'left', options: trims({ gather: true }) });
    const edge = fonEdge(outline, 'right', 10);
    expect(edge.points).toHaveLength(21); // 2 parça × 10 aralık + 1, bağ noktası tek
    expect(edge.normals).toHaveLength(21);
    expect(edge.points[10].x).toBeCloseTo(34, 6); // bağ
    expect(edge.points[10].y).toBeCloseTo(200 * GATHER_HEIGHT_RATIO, 6);
    expect(edge.points[20].x).toBeCloseTo(72, 6);
    for (let i = 1; i < edge.points.length; i += 1) {
      expect(edge.points[i].y).toBeGreaterThanOrEqual(edge.points[i - 1].y - 1e-9);
      // Parça sınırında sıçrama yok: komşu noktalar yakın.
      expect(Math.hypot(edge.points[i].x - edge.points[i - 1].x, edge.points[i].y - edge.points[i - 1].y)).toBeLessThan(40);
    }
    for (const n of edge.normals) {
      expect(Math.hypot(n.x, n.y)).toBeCloseTo(1, 6);
      expect(n.x).toBeGreaterThan(0); // sağ kenarda dışa = sağa
    }
    // Üst parça içe daralırken normal aşağı da bakar, alt parça genişlerken yukarı değil.
    expect(edge.normals[5].y).toBeGreaterThan(0);
  });

  it('renk: seçilmişse dolgu o hex, boşsa null (çizici bugünkü rengi kullanır); fon dışında hep null', () => {
    expect(layerFillOverride(fonPlacement('left', trims({ color: '#6D1F2F' })))).toBe('#6D1F2F');
    // Serbest seçici (Revize AI): paletin dışında bir hex de aynen döner.
    expect(layerFillOverride(fonPlacement('left', trims({ color: '#12AB9C' })))).toBe('#12AB9C');
    expect(layerFillOverride(fonPlacement('left', trims({})))).toBeNull();
    expect(layerFillOverride(box('stor', { options: storOptions() }))).toBeNull();
  });

  it('süs yoksa detay da yok', () => {
    expect(layerDetailOps(fonPlacement('left', trims({})), BODY)).toEqual([]);
  });

  it('saçak: kenar boyunca 7 dp aralıkla 6 dp, 1 dp trim; gövde kenarına yaslı sol kenarda İÇE çizilir', () => {
    const ops = layerDetailOps(fonPlacement('left', trims({ fringe: 'left' })), BODY); // fon x 0..100, gövde sol = 0
    expect(ops).toHaveLength(29); // yarım aralıktan başlar: 3,5 + 7 × 28 = 199,5 ≤ 200
    expect(ops[0]).toEqual({ op: 'line', p1: { x: 0, y: 3.5 }, p2: { x: 6, y: 3.5 }, color: 'trim', width: 1 });
    expect(ops.every((op) => op.op === 'line' && op.p2.x === 6 && op.p1.x === 0)).toBe(true);
  });

  it('saçak: kenar gövdeden uzaktaysa dışa (kenara dik, uzaklaşan yön) çizilir', () => {
    const ops = layerDetailOps(fonPlacement('left', trims({ fringe: 'left' }), { x: 100, y: 0, width: 100, height: 200 }), BODY);
    expect(ops[0]).toMatchObject({ op: 'line', p1: { x: 100, y: 3.5 }, p2: { x: 94, y: 3.5 } });
  });

  it('saçak: sağ fonun sağ kenarı gövdeye yaslıysa içe; Bézier iç kenarda uzunluk hep 6 dp ve dışa', () => {
    const flush = layerDetailOps(fonPlacement('right', trims({ fringe: 'right' })), BODY); // fon 300..400, gövde sağ 400
    expect(flush[0]).toMatchObject({ p1: { x: 400 }, p2: { x: 394 } });
    const inner = layerDetailOps(fonPlacement('left', trims({ fringe: 'right' })), BODY); // sol fonun sağ (eğri) kenarı
    for (const op of inner) {
      if (op.op !== 'line') throw new Error('çizgi bekleniyordu');
      expect(Math.hypot(op.p2.x - op.p1.x, op.p2.y - op.p1.y)).toBeCloseTo(6, 6);
      expect(op.p2.x).toBeGreaterThan(op.p1.x); // dışa = sağa
    }
  });

  it('bulyon: 10 dp aralıkla kenardan dışa 3 dp merkezli 2,5 yarıçaplı dolu trim dairesi', () => {
    const ops = layerDetailOps(fonPlacement('left', trims({ pompom: 'left' }), { x: 100, y: 0, width: 100, height: 200 }), BODY);
    expect(ops).toHaveLength(20); // 5 + 10 × 19 = 195 ≤ 200
    expect(ops[0]).toEqual({ op: 'circle', center: { x: 97, y: 5 }, radius: 2.5, fill: 'trim' });
    // Gövdeye yaslıysa içe.
    const flush = layerDetailOps(fonPlacement('left', trims({ pompom: 'left' })), BODY);
    expect(flush[0]).toMatchObject({ center: { x: 3, y: 5 } });
  });

  it('bordür: kenardan içe 5 dp kaydırılmış 5 dp kalın trim polyline (gövdeye yaslı olsa da içe)', () => {
    const [border] = layerDetailOps(fonPlacement('left', trims({ border: 'left' })), BODY);
    expect(border).toMatchObject({ op: 'polyline', color: 'trim', width: 5 });
    expect(border.op === 'polyline' && border.points.every((p) => p.x === 5)).toBe(true);
    const [rightBorder] = layerDetailOps(fonPlacement('right', trims({ border: 'right' })), BODY);
    expect(rightBorder.op === 'polyline' && rightBorder.points.every((p) => p.x === 395)).toBe(true);
  });

  it('süs ekrandaki sol/sağ kenara göre: sağ fonun sol kenarı iç kenardır, toplama kapalıyken düz (dikey)', () => {
    const ops = layerDetailOps(fonPlacement('right', trims({ border: 'left' })), BODY);
    const border = ops[0];
    expect(border.op === 'polyline' && border.points.every((p) => Math.abs(p.x - 305) < 1e-6)).toBe(true); // iç kenar 300 + 5 içeri
  });

  it('süs bağlı fonda iç kenarı izler: bordür bağda daralır, altta genişler', () => {
    const ops = layerDetailOps(fonPlacement('right', trims({ border: 'left', gather: true })), BODY);
    const border = ops[0];
    if (border.op !== 'polyline') throw new Error('polyline bekleniyordu');
    const xs = border.points.map((p) => p.x);
    expect(border.points[0].x).toBeCloseTo(305, 6);
    expect(Math.max(...xs)).toBeGreaterThan(355); // bağda iç kenar 400 − 34 = 366'ya yaklaşır
    expect(border.points[border.points.length - 1].x).toBeGreaterThan(325); // alt iç kenar 400 − 72 = 328
    expect(border.points[border.points.length - 1].x).toBeLessThan(345);
  });

  it('toplama (fon): yüksekliğin %62sinde, fonSpanAtY genişliğinde panel ortasında elips, ry 4, 2 dp frame', () => {
    const placement = fonPlacement('left', trims({ gather: true }));
    const [ellipse] = layerDetailOps(placement, BODY);
    const span = fonSpanAtY(fonOutline(placement), 124);
    expect(ellipse).toEqual({ op: 'ellipse', center: { x: span.left + span.width / 2, y: 124 }, rx: span.width / 2, ry: 4, stroke: 'frame', strokeWidth: 2 });
  });

  it('toplama (tül): sol / sağ / ikisi; %62 yükseklikte, bağ genişliği panelin %30u (rx %15), ry 4; kanatta kendi diliminde', () => {
    const tul = (gather: TulGather | null, rect = { x: 0, y: 0, width: 400, height: 200 }) => box('tul', { shape: 'panel', options: { color: null, gather } }, rect);
    const ellipses = (ops: DrawOp[]) => ops.filter((op): op is Extract<DrawOp, { op: 'ellipse' }> => op.op === 'ellipse');
    expect(layerDetailOps(tul(null), BODY)).toEqual([]);
    const [left] = ellipses(layerDetailOps(tul('left'), BODY));
    expect([left.center.x, left.center.y, left.rx, left.ry, left.stroke, left.strokeWidth]).toEqual([expect.closeTo(60, 6), 124, expect.closeTo(60, 6), 4, 'frame', 2]);
    const [right] = ellipses(layerDetailOps(tul('right'), BODY));
    expect([right.center.x, right.rx]).toEqual([expect.closeTo(340, 6), expect.closeTo(60, 6)]);
    // İkisi: her yarıda bir elips, dış kenardan bağ genişliği (120) kadar.
    const both = ellipses(layerDetailOps(tul('both'), BODY));
    expect(both.map((op) => [op.center.x, op.rx])).toEqual([[expect.closeTo(60, 6), expect.closeTo(60, 6)], [expect.closeTo(340, 6), expect.closeTo(60, 6)]]);
    // Kanat: ikinci kanat x 200..400, genişlik 200 → bağ 60, rx 30, dış kenar solda 200.
    expect(ellipses(layerDetailOps(tul('left', { x: 200, y: 0, width: 200, height: 200 }), BODY))[0]).toMatchObject({ center: { x: expect.closeTo(230, 6) }, rx: expect.closeTo(30, 6) });
  });
});

describe('T5: redüktör çizimi', () => {
  const rect = { x: 100, y: 40, width: 200, height: 110 };
  const reducer = (side: 'left' | 'right' | null, r = rect, body = BODY) =>
    layerDetailOps(
      box('jaluzi', { options: { color: null, material: null, variant: null, drive: { kind: 'reducer', power: null, side }, ribbon: false, ribbonColor: null, zigil: null } }, r),
      body
    );

  it('sol yönde: motor silindirinin yerinde, %60 genişlikte kutu + dikey çubuk + boş halka; zincir çizgisi yok', () => {
    const ops = reducer('left');
    expect(ops).toHaveLength(3);
    // Motor 80 dp geniş (kutunun %40'ı) -> redüktör 48 dp; aynı y ve renk.
    expect(ops[0]).toEqual({ op: 'rect', x: 100, y: 31, width: 48, height: 9, fill: 'motor', radius: 4.5 });
    // Çubuk dış uçtan halka yarıçapı kadar içeride, silindir altından kutu yüksekliğinin %35'i kadar iner.
    expect(ops[1]).toMatchObject({ op: 'line', color: 'motor', p1: { x: 103, y: 40 } });
    expect(ops[1].op === 'line' && ops[1].p2.x).toBe(103);
    expect(ops[1].op === 'line' && ops[1].p2.y).toBeCloseTo(40 + 110 * 0.35, 6);
    // Halka içi boş: stroke var, fill yok, çubuğun ucunda.
    expect(ops[2]).toMatchObject({ op: 'circle', stroke: 'motor', radius: REDUCER_RING_RADIUS_DP });
    expect(ops[2].op === 'circle' && ops[2].fill).toBeUndefined();
    expect(ops[2].op === 'circle' && ops[2].center.y).toBeCloseTo(40 + 110 * 0.35 + REDUCER_RING_RADIUS_DP, 6);
    expect(ops.some((op) => op.op === 'line' && op.color === 'pattern')).toBe(false);
  });

  it('sağ yönde sağa yaslı ve dış uç sağda; yön yoksa çizilmez', () => {
    const ops = reducer('right');
    expect(ops[0]).toMatchObject({ x: 252, width: 48 });
    expect(ops[1]).toMatchObject({ p1: { x: 297 } });
    expect(reducer(null)).toEqual([]);
  });

  it('dar kutuda kutudan büyük olmaz; çubuk ve halka gövde altını geçmez', () => {
    const tiny = reducer('right', { x: 10, y: 30, width: 15, height: 60 });
    expect(tiny[0]).toMatchObject({ x: 16, width: 9 }); // motor 15 dp -> %60 = 9
    const short = reducer('left', { x: 10, y: 10, width: 100, height: 200 }, { left: 0, top: 0, right: 400, bottom: 40 });
    const ring = short[2];
    expect(ring.op === 'circle' && ring.center.y + ring.radius).toBeLessThanOrEqual(40 + 1e-9);
  });

  it('motor ve manuelde redüktör şekli yok', () => {
    const ops = layerDetailOps(box('jaluzi', { options: { material: null, variant: null, drive: { kind: 'motor', power: null, side: 'left' }, ribbon: false, ribbonColor: null, zigil: null } as never }), BODY);
    expect(ops.some((op) => op.op === 'circle')).toBe(false);
  });
});

describe('M3: zincir / redüktör tarafı ve N1 tül stor bölmeleri', () => {
  const win = (layers: ProductLayer[]) => productLayerPlacements(layers, [], [], BODY, 300);
  const jaluzi = (id: string, drive: DriveInput, chainSide: 'left' | 'right' | null): ProductLayer =>
    ({ ...createMechanical('jaluzi'), id, chainSide, options: { material: 'wood', variant: null, drive, ribbon: false, zigil: null } }) as ProductLayer;

  it('placement.chainSide çizilen tarafı verir: redüktör drive.side, motor null, manuel chainSide', () => {
    const placements = win([
      jaluzi('r', { kind: 'reducer', power: null, side: 'right' }, 'left'),
      jaluzi('m', { kind: 'motor', power: null, side: 'left' }, 'left'),
      jaluzi('c', { kind: 'manual', power: null, side: null }, 'left'),
    ]);
    const by = (id: string) => placements.find((p) => p.id === id)!;
    expect(by('r').chainSide).toBeNull(); // redüktör zincir çizmez, kendi kutusu var (Revize T5)
    expect(by('m').chainSide).toBeNull();
    expect(by('c').chainSide).toBe('left');
    expect(chainShape(by('r'), BODY)).toBeNull();
    expect(chainShape(by('c'), BODY)).not.toBeNull();
    expect(chainShape(by('m'), BODY)).toBeNull();
  });

  it('N1 tül stor: iki ayrı bölme (üst tül, alt stor), çakışmaz, birleşimi satır kutusu; zincir yalnız tül bölmesinde, çiftin tam kutusundan (Revize AE)', () => {
    const [tul, stor] = createMechanicalPair('tul_stor', null);
    const placements = win([
      { ...tul, id: 'tul', chainSide: 'left' } as ProductLayer,
      { ...stor, id: 'stor', chainSide: 'left' } as ProductLayer,
    ]);
    const t = placements.find((p) => p.id === 'tul')!;
    const s = placements.find((p) => p.id === 'stor')!;
    expect(t.x).toBe(s.x);
    expect(t.width).toBe(s.width);
    expect(t.y + t.height).toBeCloseTo(s.y, 6);
    expect(t.height).toBeCloseTo(s.height, 6);
    const tulChain = chainShape(t, BODY)!;
    expect(tulChain.x).toBeCloseTo(t.x + CHAIN_INSET_DP, 6);
    expect(tulChain.y1).toBeCloseTo(t.y, 6); // kutunun tepesi
    expect(chainShape(s, BODY)).toBeNull(); // stor bölmesi kendi zincirini çizmez
  });
});

describe('N1: pairPartBox', () => {
  const full = { x: 10, y: 20, width: 100, height: 60 };
  it('tül üst yarı, stor alt yarı; upper/lower aynı; çiftsiz kutunun kendisi', () => {
    expect(pairPartBox(full, 'tul')).toEqual({ x: 10, y: 20, width: 100, height: 30 });
    expect(pairPartBox(full, 'stor')).toEqual({ x: 10, y: 50, width: 100, height: 30 });
    expect(pairPartBox(full, 'upper')).toEqual(pairPartBox(full, 'tul'));
    expect(pairPartBox(full, 'lower')).toEqual(pairPartBox(full, 'stor'));
    expect(pairPartBox(full, null)).toEqual(full);
    expect(pairPartBox(full, undefined)).toEqual(full);
  });
  it('eski tül stor kaydı (options yok, pairPart dolu) hatasız çizilir', () => {
    const [tul, stor] = createMechanicalPair('tul_stor', null);
    const placements = productLayerPlacements([tul, stor] as ProductLayer[], [], [], BODY, 300);
    expect(placements).toHaveLength(2);
    for (const p of placements) expect(() => layerDetailOps(p, BODY)).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Teslim Revize BM-2: katlama perde

describe('katlama deseni', () => {
  // kutu y 20, yükseklik 200: ana bölüm 168 (4 kat × 42), etek 32 (3 kıvrım × 10,667)
  const place = (options?: Record<string, unknown>, extra: Partial<LayerPlacement> = {}) =>
    box('katlama', { ...(options === undefined ? {} : { options: options as unknown as LayerPlacement['options'] }), ...extra }, { x: 100, y: 20, width: 80, height: 200 });
  const rects = (ops: DrawOp[]) => ops.filter((op): op is Extract<DrawOp, { op: 'rect' }> => op.op === 'rect');
  const starts = [0, 42, 84, 126, 168, 168 + 32 / 3, 168 + 64 / 3];
  const heights = [42, 42, 42, 42, 32 / 3, 32 / 3, 32 / 3];

  it('yedi parçanın alt %45inde üç eşit dolu şerit: 0,06 · 0,12 · 0,20', () => {
    const shades = rects(layerDetailOps(place(), BODY));
    expect(shades).toHaveLength(21);
    starts.forEach((start, piece) => {
      const strip = heights[piece] * 0.15;
      [0.06, 0.12, 0.2].forEach((opacity, index) => {
        const shade = shades[piece * 3 + index];
        expect(shade).toMatchObject({ x: 100, width: 80, fill: 'storBorder', opacity });
        expect(shade.stroke).toBeUndefined();
        expect(shade.y).toBeCloseTo(20 + start + heights[piece] * 0.55 + strip * index);
        expect(shade.height).toBeCloseTo(strip);
      });
    });
  });

  it('parça sınırlarında altı çizgi (1,2 dp, 0,6); alt kenara çizgi yok', () => {
    const found = lines(layerDetailOps(place(), BODY));
    expect(found).toHaveLength(6);
    found.forEach((line, index) => {
      expect(line).toMatchObject({ color: 'storBorder', width: 1.2, opacity: 0.6 });
      expect(line.p1).toEqual({ x: 100, y: expect.closeTo(20 + starts[index + 1]) });
      expect(line.p2).toEqual({ x: 180, y: expect.closeTo(20 + starts[index + 1]) });
    });
  });

  it('koyu dolguda çizgi beyaz, gölge siyah ve 1,5 kat; açık dolguda storBorder', () => {
    const dark = layerDetailOps(place({ color: '#1C1C1C' }), BODY);
    expect(lines(dark).every((line) => line.color === 'white' && line.opacity === 0.6)).toBe(true);
    expect(rects(dark).every((rect) => rect.fill === 'black')).toBe(true);
    rects(dark).slice(0, 3).forEach((rect, index) => expect(rect.opacity).toBeCloseTo([0.09, 0.18, 0.3][index]));
    const light = layerDetailOps(place({ color: '#E9DEC4' }), BODY);
    expect(rects(light)[0]).toMatchObject({ fill: 'storBorder', opacity: 0.06 });
  });

  it('eşik WCAG göreli parlaklığı 0,25: #898989 (0,2502) açık, #888888 (0,2462) koyu', () => {
    expect(lines(layerDetailOps(place({ color: '#898989' }), BODY))[0].color).toBe('storBorder');
    expect(lines(layerDetailOps(place({ color: '#888888' }), BODY))[0].color).toBe('white');
  });

  it('dolgu stor zemini, seçilen renk onun yerine; motorda silindir çizilir', () => {
    expect(boxBase(place())).toEqual({ fill: 'storFill', border: 'storBorder' });
    expect(layerFillOverride(place({ color: '#E9DEC4' }))).toBe('#E9DEC4');
    const motor = layerDetailOps(place({ color: null, drive: { kind: 'motor', power: null, side: 'left' } }), BODY);
    expect(motor.some((op) => op.op === 'rect' && op.fill === 'motor')).toBe(true);
  });

  it('manuelde zincir mevcut yoldan', () => {
    expect(chainShape(place(undefined, { chainSide: 'right' }), { bottom: 300 })).not.toBeNull();
  });
});

describe('opaklık (BM-2)', () => {
  const line = (opacity?: number): DrawOp => ({ op: 'line', p1: { x: 0, y: 0 }, p2: { x: 1, y: 1 }, color: 'storBorder', width: 1, ...(opacity === undefined ? {} : { opacity }) });
  const frame = { originX: 0, originY: 0, scale: 1 };

  it('farklı opaklıktaki çizgiler birleşmez, aynı olanlar birleşir', () => {
    expect(batchDrawOps([line(0.6), line(0.6), line(0.2), line()])).toHaveLength(3);
  });

  it('SVG: verilen opaklık yazılır, verilmeyende öznitelik yok', () => {
    const rect: DrawOp = { op: 'rect', x: 1, y: 2, width: 3, height: 4, fill: 'black', opacity: 0.12 };
    expect(detailOpsSvg([rect], frame)).toBe(`<rect x="1" y="2" width="3" height="4" fill="${DOC_COLORS.black}" opacity="0.12"/>`);
    expect(detailOpsSvg([line(0.6)], frame)).toBe(`<path d="M0 0L1 1" fill="none" stroke="${DOC_COLORS.storBorder}" stroke-width="1" opacity="0.6"/>`);
    expect(detailOpsSvg([line()], frame)).not.toContain('opacity');
  });
});
