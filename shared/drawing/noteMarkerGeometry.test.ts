import { labelRect, markerRect, productNoteMarkerCenter, rectsOverlap, segmentChipOuterWidth, segmentNoteMarkerCenter } from './noteMarkerGeometry';
import { type BodyRect, LABEL_HEIGHT_DP, LABEL_TOP_OFFSET, productLayerPlacements, rustikCenters, type SegmentRange } from './productLayerGeometry';
import { createMechanical, emptyPricing } from '../domain/product';
import type { FonLayer, MechanicalLayer, ProductLayer, WidthSegment } from '../domain/types';

const BODY: BodyRect = { left: 0, top: 100, right: 400, bottom: 300 };
const SEGMENTS: WidthSegment[] = [
  { id: 'a', sortIndex: 0, kind: 'wall', width: 40, note: null },
  { id: 'b', sortIndex: 1, kind: 'glass', width: 100, note: null },
  { id: 'c', sortIndex: 2, kind: 'wall', width: 40, note: null },
];
const RANGES: SegmentRange[] = [
  { left: 0, width: 100 },
  { left: 100, width: 200 },
  { left: 300, width: 100 },
];

const TUL: ProductLayer = { id: 'tul', type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, pricing: emptyPricing(), width: null, height: null, note: null };
const fon = (side: FonLayer['side'], _rustik = false): FonLayer => ({
  id: `fon-${side}`, type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null }, pricing: emptyPricing(), side, width: null, height: null, note: null,
});
const mech = (id: string, type: MechanicalLayer['type']): MechanicalLayer => ({ ...createMechanical(type), id });

const LABELS: Record<string, string> = { tul: 'Tül', 'fon-left': 'Fon', 'fon-right': 'Fon', m1: 'Stor', m2: 'Jaluzi', m3: 'Plise' };

function place(layers: ProductLayer[]) {
  return productLayerPlacements(layers, SEGMENTS, RANGES, BODY, 180);
}

describe('productNoteMarkerCenter — etiketle ve rustikle çakışmaz (§3h)', () => {
  it('fon (§3i-E3/4): üst kenarın hemen altında, yatayda ortalı; rustik noktalarıyla ve alt şerit etiketiyle çakışmaz', () => {
    const [panel] = place([fon('left', true)]);
    const center = productNoteMarkerCenter(panel, LABELS['fon-left']);
    const marker = markerRect(center);
    const label = labelRect(panel, LABELS['fon-left']);

    expect(center.cx).toBeCloseTo(panel.x + panel.width / 2);
    expect(label).not.toBeNull();
    expect(rectsOverlap(marker, label!)).toBe(false);
    expect(marker.top).toBeCloseTo(panel.y + LABEL_TOP_OFFSET);
    expect(label!.top).toBeGreaterThan(marker.bottom);
    for (const dot of rustikCenters(panel, 6)) {
      expect(rectsOverlap(marker, { left: dot.x - 6, top: dot.y - 6, right: dot.x + 6, bottom: dot.y + 6 })).toBe(false);
    }
  });

  it('tül: alttaki etiketin hemen üstünde', () => {
    const [tul] = place([TUL]);
    const center = productNoteMarkerCenter(tul, 'Tül');
    const label = labelRect(tul, 'Tül')!;

    expect(markerRect(center).bottom).toBeLessThanOrEqual(label.top);
    expect(rectsOverlap(markerRect(center), label)).toBe(false);
  });

  it('geniş mekanik (yatay etiket): etiketin altında', () => {
    const [box] = place([mech('m1', 'stor')]);
    const center = productNoteMarkerCenter(box, 'Stor');
    const label = labelRect(box, 'Stor')!;

    expect(rectsOverlap(markerRect(center), label)).toBe(false);
    expect(markerRect(center).top).toBeGreaterThanOrEqual(label.bottom);
  });

  it('dar mekanik (dikey etiket): kutunun üst kenarına yakın, etiketin üstünde', () => {
    const boxes = place([mech('m1', 'stor'), mech('m2', 'jaluzi'), mech('m3', 'plise')]);

    boxes.forEach((box) => {
      const label = labelRect(box, LABELS[box.id]);
      const center = productNoteMarkerCenter(box, LABELS[box.id]);
      if (label !== null) expect(rectsOverlap(markerRect(center), label)).toBe(false);
      expect(center.cx).toBeCloseTo(box.x + box.width / 2);
    });
  });
});

describe('segmentNoteMarkerCenter (§3h)', () => {
  it('genişlik çipinin hemen sağında, aynı dikey ortada', () => {
    const chip = { cx: 100, cy: 40 };
    const center = segmentNoteMarkerCenter(chip, '100');

    expect(center.cy).toBe(40);
    expect(center.cx).toBeGreaterThan(chip.cx + segmentChipOuterWidth('100') / 2);
    expect(markerRect(center).left).toBeGreaterThanOrEqual(chip.cx + segmentChipOuterWidth('100') / 2);
  });

  it('uzun değerde işaret daha sağa kayar (çipin üstüne binmez)', () => {
    const short = segmentNoteMarkerCenter({ cx: 0, cy: 0 }, '9');
    const long = segmentNoteMarkerCenter({ cx: 0, cy: 0 }, '162,5');

    expect(long.cx).toBeGreaterThan(short.cx);
  });
});

describe('labelRect', () => {
  it('sığmayan etiket için null', () => {
    const [box] = place([mech('m1', 'stor')]);

    expect(labelRect({ ...box, width: 10, height: 10 }, 'Jaluzi')).toBeNull();
    expect(LABEL_HEIGHT_DP).toBe(16);
  });
});
