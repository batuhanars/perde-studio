import { createMechanical, createFon, createTul } from '../domain/product';
import type { ProductLayer } from '../domain/types';
import { detailOpsSvg } from '../documents/detailOpsSvg';
import { DOC_COLORS } from '../documents/documentColors';
import { SKIA_COLORS } from '../theme/skiaColors';
import { batchDrawOps, type DetailColor, type DrawOp } from './layerDetails';
import { type BodyRect, productLayerPlacements } from './productLayerGeometry';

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
