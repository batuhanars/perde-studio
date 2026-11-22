import { CHIP_MIN_OUTER_WIDTH } from '../../../theme/windowWidth';
import { panelLabelSpot } from '../../../drawing/labelPlacement';
import type { ChainShape } from '../../../drawing/patternGeometry';
import {
  type BodyRect,
  isFullWidthPanelType,
  LABEL_HEIGHT_DP,
  labelLength,
  LABEL_TOP_OFFSET,
  labelOrientation,
  type LayerPlacement,
} from '../../../drawing/productLayerGeometry';

/** Not işaretinin görünen çapı (§3h): 22dp. */
export const NOTE_MARKER_VISIBLE_DP = 22;
/** Dokunma hedefi (F0-10): 44pt. */
export const NOTE_MARKER_HIT_DP = 44;

const RADIUS = NOTE_MARKER_VISIBLE_DP / 2;
/** İşaretle komşusu (etiket, çip) arasındaki boşluk (dp). */
const GAP = 2;

export interface MarkerCenter {
  cx: number;
  cy: number;
}

/** Zincirden kaçınan etiket konumu için girdiler (E3); verilmezse etiket yerinde kalır. */
export interface ChainAvoidance {
  chains: readonly ChainShape[];
  body: Pick<BodyRect, 'bottom'>;
}

/** Çizim koordinatlarında dikdörtgen: çakışma testi için. */
export interface MarkerRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** İşaretin GÖRÜNEN dairesinin sınır kutusu. */
export function markerRect(center: MarkerCenter): MarkerRect {
  return { left: center.cx - RADIUS, top: center.cy - RADIUS, right: center.cx + RADIUS, bottom: center.cy + RADIUS };
}

export function rectsOverlap(a: MarkerRect, b: MarkerRect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
 * Şekil etiketinin kapladığı dikdörtgen (`ProductLayerLabels`in çizdiğiyle aynı
 * kural); etiket gösterilmiyorsa (`hidden`/sığmıyor) `null`. Tül için etiket
 * `placement.labelTop`ta (alt şerit); fon etiketi de orada, fonun o hizadaki
 * genişliğinin ortasında (§3i-E3/3); mekanikte üst kenarın hemen altında,
 * dikey mekanik etiketi kutunun ortasında −90° döner.
 */
export function labelRect(placement: LayerPlacement, label: string, avoid?: ChainAvoidance, lines = 1, vertical = false): MarkerRect | null {
  const length = labelLength(label);
  const height = LABEL_HEIGHT_DP * lines;
  const cx = placement.x + placement.width / 2;

  if (placement.shape === 'panel') {
    if (length > placement.labelWidth) return null;
    // Zincirle kesişen tül/güneşlik etiketi kayabilir (E3): çizimle aynı fonksiyon.
    const spot = avoid ? panelLabelSpot(placement, length, avoid.chains, avoid.body, lines) : { cx: placement.labelX + placement.labelWidth / 2, top: placement.labelTop };
    return { left: spot.cx - length / 2, top: spot.top, right: spot.cx + length / 2, bottom: spot.top + height };
  }

  if (vertical) {
    // İki satır dikey (Revize AV1): kalınlık 2 satır, kutunun ortasında; yön `CanvasLabel.vertical`dan gelir.
    const cy = placement.y + placement.height / 2;
    return { left: cx - height / 2, top: cy - length / 2, right: cx + height / 2, bottom: cy + length / 2 };
  }
  const orientation = labelOrientation(label, placement.width, placement.height);
  if (orientation === 'hidden') return null;
  if (orientation === 'horizontal') {
    const top = placement.y + LABEL_TOP_OFFSET;
    return { left: cx - length / 2, top, right: cx + length / 2, bottom: top + height };
  }
  const cy = placement.y + placement.height / 2;
  return { left: cx - LABEL_HEIGHT_DP / 2, top: cy - length / 2, right: cx + LABEL_HEIGHT_DP / 2, bottom: cy + length / 2 };
}

/**
 * Ürün not işaretinin merkezi (§3h güncellemesi): şeklin içinde, yatayda
 * ortalı; **etiketle ve rustik noktalarıyla çakışmaz**.
 *
 * - Fon (§3i-E3/4): etiket alt şeride indiği için işaret üst kenarın hemen
 *   altında, yatayda ortalı (etiketin eski yeri); rustik noktaları köşelerde.
 * - Üstte yatay etiket (geniş mekanik): etiketin hemen ALTINDA.
 * - Dikey etiketli mekanik: kutunun üst kenarına yakın, etiketin ÜSTÜNDE;
 *   kutu o kadar kısaysa etiketin altına düşer.
 * - Tül (etiket altta): etiketin hemen ÜSTÜNDE.
 * - Etiket gösterilmiyorsa (`label` sığmadı) etiketin olacağı yerin hizası.
 */
export function productNoteMarkerCenter(placement: LayerPlacement, label: string, avoid?: ChainAvoidance, lines = 1, vertical = false): MarkerCenter {
  const cx = placement.x + placement.width / 2;
  const rect = labelRect(placement, label, avoid, lines, vertical);

  if (placement.shape === 'panel' && isFullWidthPanelType(placement.type)) {
    // Etiket sütununun ilk satırında etiketin üstü (bugünkü kural); sonraki
    // satırlarda üstü bir önceki etiketin metnine bineceği için KENDİ etiketinin
    // yanı: tek satırlar sağda, çift satırlar solda (satır aralığı işaret çapından
    // küçük, alt alta iki işaret birbirine değmesin).
    const line = placement.labelLine ?? 0;
    if (line > 0 && rect !== null) {
      const cy = (rect.top + rect.bottom) / 2;
      return line % 2 === 1
        ? { cx: rect.right + GAP + RADIUS, cy }
        : { cx: rect.left - GAP - RADIUS, cy };
    }
    return { cx, cy: (rect?.top ?? placement.labelTop) - GAP - RADIUS };
  }

  if (placement.shape === 'panel') {
    return { cx, cy: placement.y + LABEL_TOP_OFFSET + RADIUS };
  }

  const rotated = vertical || (lines === 1 && rect !== null && rect.bottom - rect.top > LABEL_HEIGHT_DP + 1);
  if (rotated && rect !== null) {
    const above = placement.y + LABEL_TOP_OFFSET + RADIUS;
    if (above + RADIUS + GAP <= rect.top) return { cx, cy: above };
    return { cx, cy: rect.bottom + GAP + RADIUS };
  }

  const labelBottom = rect?.bottom ?? placement.y + LABEL_TOP_OFFSET + LABEL_HEIGHT_DP;
  return { cx, cy: labelBottom + GAP + RADIUS };
}

/** Parça genişlik çipinin tahmini dış genişliği: rakam ~12,5dp (28dp tabular) + iç boşluk/kenar/halka 26. */
export function segmentChipOuterWidth(valueText: string): number {
  return Math.max(CHIP_MIN_OUTER_WIDTH, valueText.length * 12.5 + 26);
}

/**
 * Parça not işaretinin merkezi (§3h): genişlik çipinin HEMEN SAĞINDA, çipin
 * dikey ortasında. `chipCenter` çipin merkezi, `valueText` çipteki metin
 * (genişliği buna göre).
 */
export function segmentNoteMarkerCenter(chipCenter: MarkerCenter, valueText: string): MarkerCenter {
  return { cx: chipCenter.cx + segmentChipOuterWidth(valueText) / 2 + GAP + RADIUS, cy: chipCenter.cy };
}
