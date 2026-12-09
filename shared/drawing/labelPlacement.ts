import { chainShape, type ChainShape } from './patternGeometry';
import { type BodyRect, isFullWidthPanelType, LABEL_HEIGHT_DP, LABEL_LINE_PITCH_RATIO, type LayerPlacement } from './productLayerGeometry';

/**
 * Panel etiketinin zincirden kaçınması (Teslim E3). Tül kanadı etiketi ve tam
 * genişlik sütunu (tül/güneşlik) etiketi bir zincirin çizgisi ya da noktasıyla
 * kesişirse etiket KENDİ dilimi içinde zincirden uzağa yatay kayar; dilimde yer
 * yoksa bir alt satıra iner. Zincir değişmez. Tuval (`ProductLayerLabels`) ve
 * PDF (`sketchLayersSvg`) aynı fonksiyonu kullanır.
 */

/** Etiketle zincir arasında bırakılan en az boşluk (dp). */
export const LABEL_CHAIN_GAP_DP = 4;

export interface LabelSpot {
  /** Etiket metninin yatay merkezi. */
  cx: number;
  /** Etiket satırının üst kenarı. */
  top: number;
}

/** Bütün zincirler (kutu bırakmış, çizim geometrisiyle aynı). */
export function chainObstacles(placements: readonly LayerPlacement[], body: Pick<BodyRect, 'bottom'>): ChainShape[] {
  return placements.flatMap((placement) => {
    const chain = chainShape(placement, body);
    return chain === null ? [] : [chain];
  });
}

/** Etiketin yalnız tam genişlikli paneller (tül, güneşlik, duvar kağıdı) için geçerli olduğu yer (fon etiketi ayrı kural). */
function avoidsChains(placement: LayerPlacement): boolean {
  return placement.shape === 'panel' && isFullWidthPanelType(placement.type);
}

export function panelLabelSpot(
  placement: LayerPlacement,
  textLength: number,
  chains: readonly ChainShape[],
  body: Pick<BodyRect, 'bottom'>,
  /** Etiketin satır sayısı (iki satırlı ad + ölçü, Revize T4); yer kontrolü ve zincir kesişimi bu yükseklikle yapılır. */
  lines = 1
): LabelSpot {
  const base: LabelSpot = { cx: placement.labelX + placement.labelWidth / 2, top: placement.labelTop };
  if (!avoidsChains(placement) || chains.length === 0) return base;

  const half = textLength / 2;
  const lowest = placement.labelX + half;
  const highest = placement.labelX + placement.labelWidth - half;
  if (highest < lowest) return base;
  const pitch = LABEL_HEIGHT_DP * LABEL_LINE_PITCH_RATIO;
  const height = LABEL_HEIGHT_DP * lines;

  for (let top = placement.labelTop; top + height <= body.bottom + 1e-9; top += pitch) {
    // Bu satırın yüksekliğine değen zincirlerin etiket merkezi için yasak aralıkları.
    const forbidden = chains
      .filter((chain) => chain.y1 < top + height && chain.y2 + chain.radius > top)
      .map((chain) => {
        const reach = chain.radius + LABEL_CHAIN_GAP_DP + half;
        // Çift zincirde (tül stor) iki çizgi de engeldir (Revize AE).
        return { from: Math.min(chain.x, chain.twinX ?? chain.x) - reach, to: Math.max(chain.x, chain.twinX ?? chain.x) + reach };
      });
    const free = (cx: number) => forbidden.every((range) => cx <= range.from + 1e-9 || cx >= range.to - 1e-9);
    const candidates = [base.cx, ...forbidden.flatMap((range) => [range.from, range.to])]
      .map((cx) => Math.min(Math.max(cx, lowest), highest))
      .filter(free)
      .sort((a, b) => Math.abs(a - base.cx) - Math.abs(b - base.cx));
    if (candidates.length > 0) return { cx: candidates[0], top };
  }
  return base;
}
