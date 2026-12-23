import { createMechanical, createTul, emptyPricing } from '../domain/product';
import type { ProductLayer, WidthSegment } from '../domain/types';
import { chainObstacles, LABEL_CHAIN_GAP_DP, panelLabelSpot } from './labelPlacement';
import { type ChainShape } from './patternGeometry';
import { LABEL_HEIGHT_DP, labelLength, productLayerPlacements } from './productLayerGeometry';

const body = { left: 0, top: 0, right: 400, bottom: 300 };
const segments: WidthSegment[] = [
  { id: 'a', sortIndex: 0, kind: 'wall', width: null, note: null },
  { id: 'g', sortIndex: 1, kind: 'glass', width: null, note: null },
  { id: 'c', sortIndex: 2, kind: 'wall', width: null, note: null },
];
const ranges = [
  { left: 0, width: 70 },
  { left: 70, width: 100 },
  { left: 170, width: 230 },
];
const tul = (id: string): ProductLayer => ({ ...createTul(), id });
const guneslik = (id: string) =>
  ({ id, type: 'guneslik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null }, pricing: emptyPricing(), width: null, height: null, note: null }) as ProductLayer;
const jaluzi = (chainSide: 'left' | 'right' | null): ProductLayer => ({ ...createMechanical('jaluzi', 'g'), id: 'j', chainSide });
const place = (layers: ProductLayer[]) => productLayerPlacements(layers, segments, ranges, body, 400);

/** Etiket dikdörtgeni ile zincirin çizgisi/noktası kesişir mi. */
function hits(rect: { left: number; right: number; top: number; bottom: number }, chain: ChainShape): boolean {
  const left = chain.x - chain.radius;
  const right = chain.x + chain.radius;
  const top = chain.y1;
  const bottom = chain.y2 + chain.radius;
  return rect.left < right && rect.right > left && rect.top < bottom && rect.bottom > top;
}

describe('panelLabelSpot (E3)', () => {
  it('zincirsiz pencerede etiket yeri C4 ile aynı (kayma yok)', () => {
    const placements = place([tul('t1'), tul('t2'), jaluzi(null)]);
    const chains = chainObstacles(placements, body);
    expect(chains).toEqual([]);
    const first = placements.find((p) => p.id === 't1')!;
    expect(panelLabelSpot(first, labelLength('Tül 1'), chains, body)).toEqual({
      cx: first.labelX + first.labelWidth / 2,
      top: first.labelTop,
    });
  });

  it('sol zincirli mekanik + iki tül: TÜL 1 etiketi zincir çizgisi ve noktasıyla kesişmez, dilimi içinde kalır', () => {
    const placements = place([tul('t1'), tul('t2'), jaluzi('left')]);
    const chains = chainObstacles(placements, body);
    expect(chains).toHaveLength(1);
    const first = placements.find((p) => p.id === 't1')!;
    const length = labelLength('Tül 1');
    // Kayma gerekiyor: yerinde olsaydı kesişirdi.
    const base = { cx: first.labelX + first.labelWidth / 2, top: first.labelTop };
    const baseRect = { left: base.cx - length / 2, right: base.cx + length / 2, top: base.top, bottom: base.top + LABEL_HEIGHT_DP };
    expect(hits(baseRect, chains[0])).toBe(true);

    const spot = panelLabelSpot(first, length, chains, body);
    const rect = { left: spot.cx - length / 2, right: spot.cx + length / 2, top: spot.top, bottom: spot.top + LABEL_HEIGHT_DP };
    expect(hits(rect, chains[0])).toBe(false);
    expect(rect.left).toBeGreaterThanOrEqual(first.labelX - 1e-9);
    expect(rect.right).toBeLessThanOrEqual(first.labelX + first.labelWidth + 1e-9);
    expect(rect.bottom).toBeLessThanOrEqual(body.bottom + 1e-9);
  });

  it('dilimde yer yoksa bir alt satıra iner; zincir değişmez', () => {
    const placements = place([tul('t1'), tul('t2'), jaluzi('left')]);
    const chains = chainObstacles(placements, body);
    const first = placements.find((p) => p.id === 't1')!;
    // Etiket dilimi neredeyse dolduruyor: yatay kayma imkânsız.
    const length = first.labelWidth - 2;
    const spot = panelLabelSpot(first, length, chains, body);
    expect(spot.top).toBeGreaterThan(first.labelTop);
    expect(chainObstacles(place([tul('t1'), tul('t2'), jaluzi('left')]), body)).toEqual(chains);
  });

  it('tam genişlik sütunu (güneşlik) de aynı kesişme kuralına uyar', () => {
    const placements = place([guneslik('g1'), jaluzi('left')]);
    const chains = chainObstacles(placements, body);
    const g = placements.find((p) => p.id === 'g1')!;
    const length = labelLength('Güneşlik');
    const spot = panelLabelSpot(g, length, chains, body);
    const rect = { left: spot.cx - length / 2, right: spot.cx + length / 2, top: spot.top, bottom: spot.top + LABEL_HEIGHT_DP };
    expect(hits(rect, chains[0])).toBe(false);
    expect(LABEL_CHAIN_GAP_DP).toBeGreaterThan(0);
  });
});
