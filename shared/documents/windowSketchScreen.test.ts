import type { WindowSketch } from '../domain/document';
import { GAP_UNITS } from '../domain/window';
import { measureTabOrder, sameMeasureTarget } from '../domain/measureTabOrder';
import type { Room, Window } from '../domain/types';
import { roomCanvasLayout } from '../drawing/roomCanvasLayout';
import { REFERENCE_WINDOW_BOX_DP } from '../drawing/windowBox';
import { windowFrameHeight, windowWidthUnits } from '../drawing/windowWidth';
import { DOC_COLORS } from './documentColors';
import { windowSketchSvg } from './windowSketch';

const ok = (text: string) => ({ text, missing: false });
const sketch: WindowSketch = {
  pieces: [
    { id: 'a', kind: 'wall', width: ok('96'), weight: 96 },
    { id: 'b', kind: 'glass', width: ok('180'), weight: 180 },
  ],
  layers: [],
  totalCm: 276,
  leftHeight: ok('255'),
  rightHeight: { text: '?', missing: true },
  overall: ok('276'),
};

function win(id: string, segmentIds: string[], x = 0, y = 0): Window {
  return {
    id,
    sortIndex: 0,
    widthSegments: segmentIds.map((segmentId, index) => ({ id: segmentId, kind: index % 2 === 0 ? 'wall' : 'glass', width: 100, note: null })),
    leftHeight: 250,
    rightHeight: null,
    productLayers: [],
    canvasPosition: { x, y },
    note: null,
  } as unknown as Window;
}

describe('windowSketchSvg screen görünümü', () => {
  it('varsayılan çıktı document ile aynı, öznitelik yok', () => {
    const doc = windowSketchSvg(sketch);
    expect(windowSketchSvg(sketch, { variant: 'document' })).toBe(doc);
    expect(doc).not.toContain('data-segment-id');
    expect(doc).not.toContain('data-height');
  });

  it('cam boş kalır, duvar parçaları dolgulu (tablet kuralı)', () => {
    const doc = windowSketchSvg(sketch);
    const screen = windowSketchSvg(sketch, { variant: 'screen' });
    expect(doc).toMatch(/<rect data-kind="glass"/);
    expect(doc).not.toContain('data-kind="wall"');
    expect(screen).not.toContain('data-kind="glass"');
    const walls = screen.match(/<rect data-kind="wall"[^>]*>/g) ?? [];
    expect(walls).toHaveLength(1);
    expect(walls[0]).toContain(`fill="${DOC_COLORS.wallFill}"`);
    expect(walls[0]).not.toContain('stroke');
    // Dolgu ⊓ çizgilerinden önce çizilir (altında kalır).
    expect(screen.indexOf('data-kind="wall"')).toBeLessThan(screen.indexOf('data-piece='));
  });

  it('parça ve yükseklik baloncuklarında kimlik öznitelikleri', () => {
    const screen = windowSketchSvg(sketch, { variant: 'screen' });
    expect(screen).toContain('<g data-segment-id="a" data-bubble="width">');
    expect(screen).toContain('<g data-segment-id="b" data-bubble="width">');
    expect(screen).toContain('data-piece="glass" data-segment-id="b"');
    expect(screen).toContain('<g data-height="left" data-bubble="height">');
    expect(screen).toContain('<g data-height="right" data-bubble="height">');
  });
});

describe('roomCanvasLayout', () => {
  it('konum ve boyutları tablet fonksiyonlarından türetir, sınır kutusu hepsini kapsar', () => {
    const a = win('w1', ['s1', 's2'], 0, 0);
    const b = win('w2', ['s3'], 2, 1);
    const layout = roomCanvasLayout([a, b], REFERENCE_WINDOW_BOX_DP);
    expect(layout.items[0]).toEqual({
      windowId: 'w1',
      x: 0,
      y: 0,
      width: windowWidthUnits(a, REFERENCE_WINDOW_BOX_DP) * REFERENCE_WINDOW_BOX_DP,
      height: windowFrameHeight(a, REFERENCE_WINDOW_BOX_DP),
    });
    expect(layout.items[1].x).toBe(2 * REFERENCE_WINDOW_BOX_DP);
    expect(layout.items[1].y).toBe(REFERENCE_WINDOW_BOX_DP);
    const b0 = layout.bounds;
    for (const item of layout.items) {
      expect(item.x).toBeGreaterThanOrEqual(b0.x);
      expect(item.y).toBeGreaterThanOrEqual(b0.y);
      expect(item.x + item.width).toBeLessThanOrEqual(b0.x + b0.width + 1e-9);
      expect(item.y + item.height).toBeLessThanOrEqual(b0.y + b0.height + 1e-9);
    }
  });

  describe('çakışma çözümü (yalnız gösterim)', () => {
    const base = REFERENCE_WINDOW_BOX_DP;
    const gap = GAP_UNITS * base;

    it('çakışmasız oda tabletle aynı: konumlar canvasPosition × taban', () => {
      const a = win('w1', ['s1'], 0, 0);
      const first = roomCanvasLayout([a], base).items[0];
      const bx = windowWidthUnits(a, base) + GAP_UNITS + 0.5;
      const layout = roomCanvasLayout([a, win('w2', ['s2'], bx, 0)], base);
      expect(layout.items[0].x).toBe(0);
      expect(layout.items[1].x).toBeCloseTo(bx * base, 9);
      expect(first.x).toBe(0);
    });

    it('büyüyen pencere komşuyu iter, boşluk korunur; veri değişmez', () => {
      const a = win('w1', ['s1', 's2', 's3'], 0, 0);
      const b = win('w2', ['s4'], 1, 0);
      const layout = roomCanvasLayout([a, b], base);
      const aRight = layout.items[0].x + layout.items[0].width;
      expect(layout.items[1].x).toBeCloseTo(aRight + gap, 9);
      expect(layout.items[1].x).toBeGreaterThan(base);
      expect(b.canvasPosition).toEqual({ x: 1, y: 0 });
    });

    it('boşluk aralıktan azsa da itilir', () => {
      const a = win('w1', ['s1'], 0, 0);
      const closeX = windowWidthUnits(a, base) + GAP_UNITS / 2;
      const layout = roomCanvasLayout([a, win('w2', ['s2'], closeX, 0)], base);
      expect(layout.items[1].x).toBeCloseTo(layout.items[0].width + gap, 9);
    });

    it('üç pencerede zincirleme itme', () => {
      const wins = [win('w1', ['a', 'b', 'c'], 0, 0), win('w2', ['d', 'e', 'f'], 1, 0), win('w3', ['g'], 2, 0)];
      const { items } = roomCanvasLayout(wins, base);
      expect(items[1].x).toBeCloseTo(items[0].x + items[0].width + gap, 9);
      expect(items[2].x).toBeCloseTo(items[1].x + items[1].width + gap, 9);
    });

    it('dikeyde ayrık pencereler itilmez', () => {
      const wins = [win('w1', ['a', 'b', 'c'], 0, 0), win('w2', ['d'], 0.5, 5)];
      const { items } = roomCanvasLayout(wins, base);
      expect(items[1].x).toBe(0.5 * base);
    });

    it('çıktı sırası girdi sırasıyla aynı', () => {
      const wins = [win('w2', ['d'], 3, 0), win('w1', ['a'], 0, 0)];
      expect(roomCanvasLayout(wins, base).items.map((item) => item.windowId)).toEqual(['w2', 'w1']);
    });
  });

  it('penceresiz oda sıfır kutu', () => {
    expect(roomCanvasLayout([], REFERENCE_WINDOW_BOX_DP).bounds).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });
});

describe('measureTabOrder', () => {
  const room = { id: 'r', sortIndex: 0, name: 'S1', windows: [win('w1', ['a', 'b']), win('w2', ['c'])] } as Room;

  it('parçalar, sol, sağ yükseklik; sonra sonraki pencere', () => {
    expect(measureTabOrder(room)).toEqual([
      { windowId: 'w1', kind: 'width', segmentId: 'a' },
      { windowId: 'w1', kind: 'width', segmentId: 'b' },
      { windowId: 'w1', kind: 'height', side: 'left' },
      { windowId: 'w1', kind: 'height', side: 'right' },
      { windowId: 'w2', kind: 'width', segmentId: 'c' },
      { windowId: 'w2', kind: 'height', side: 'left' },
      { windowId: 'w2', kind: 'height', side: 'right' },
    ]);
  });

  it('penceresiz oda boş', () => {
    expect(measureTabOrder({ ...room, windows: [] })).toEqual([]);
  });

  it('sameMeasureTarget', () => {
    const [a, b] = measureTabOrder(room);
    expect(sameMeasureTarget(a, a)).toBe(true);
    expect(sameMeasureTarget(a, b)).toBe(false);
    expect(sameMeasureTarget(null, null)).toBe(true);
    expect(sameMeasureTarget(a, null)).toBe(false);
  });
});
