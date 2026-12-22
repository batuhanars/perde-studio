import { TOUCH } from '../theme/layout';
import { RUSTIK_KNOB_RADIUS_DP } from '@shared/drawing/patternGeometry';
import {
  fonOutline,
  fonSpanAtY,
  type LayerPlacement,
  type Point,
  rustikCenters,
  rustikLabel,
  rustikLine,
  tulGatherOutlines,
} from '@shared/drawing/productLayerGeometry';

/** Rustik çizgisinin her iki yanındaki dokunma payı (dp): çizgi ince, parmak 44dp (Teslim J7). */
export const RUSTIK_HIT_PAD_DP = TOUCH.rowMin / 2;

function inRect(placement: Pick<LayerPlacement, 'x' | 'y' | 'width' | 'height'>, point: Point): boolean {
  return (
    point.x >= placement.x &&
    point.x <= placement.x + placement.width &&
    point.y >= placement.y &&
    point.y <= placement.y + placement.height
  );
}

/** Noktanın `a`–`b` doğru parçasına uzaklığı (`a` = `b` ise noktaya uzaklık). */
function distanceToSegment(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.min(Math.max(((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared, 0), 1);
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

function hits(placement: LayerPlacement, point: Point): boolean {
  if (placement.type === 'rustik') {
    // Çizgili rustik: çizgi çevresinde pay. Çizgisiz (ataması boş): yalnız iki nokta çevresinde.
    const line = rustikLine(placement, RUSTIK_KNOB_RADIUS_DP);
    const [first, second] = rustikCenters(placement, RUSTIK_KNOB_RADIUS_DP);
    // Etiket kutusu da rustiği seçer (Teslim AZ).
    const label = rustikLabel(placement, RUSTIK_KNOB_RADIUS_DP);
    if (label !== null && point.x >= label.left && point.x <= label.right && point.y >= label.top && point.y <= label.bottom) return true;
    const a = line === null ? first : line.p1;
    const b = line === null ? first : line.p2;
    if (distanceToSegment(point, a, b) <= RUSTIK_HIT_PAD_DP) return true;
    return line === null && distanceToSegment(point, second, second) <= RUSTIK_HIT_PAD_DP;
  }
  if (placement.type === 'fon') {
    // Gerçek kıvrım: dış kenar dik, iç kenar Bézier; `y` panelin dışındaysa isabet yok.
    if (point.y < placement.y || point.y > placement.y + placement.height) return false;
    const span = fonSpanAtY(fonOutline(placement), point.y);
    return point.x >= span.left && point.x <= span.left + span.width;
  }
  if (placement.type === 'tul') {
    // Toplamalı tül yalnız parçaların üstünde isabet verir, ortadaki boşluk seçmez (Revize AC).
    const parts = tulGatherOutlines(placement);
    if (parts.length > 0) {
      if (point.y < placement.y || point.y > placement.y + placement.height) return false;
      return parts.some((outline) => {
        const span = fonSpanAtY(outline, point.y);
        return point.x >= span.left && point.x <= span.left + span.width;
      });
    }
  }
  // Tül (kanatlıysa kendi dilimi, `x`/`width` zaten dilim), güneşlik ve mekanik kutular dikdörtgendir.
  return inRect(placement, point);
}

/**
 * Tuvalde dokunulan noktadaki perde katmanlarının idleri, ÜSTTEN ALTA çizim sırasıyla
 * (Teslim J7): rustik, fon, mekanik, tül, güneşlik. `placements` `productLayerPlacements`in
 * çıktısıdır (çizim sırası: alttan üste), burada tersi okunur. `point` placement'larla AYNI
 * koordinatta (pencere çizim alanı). Boş gövde boş liste verir.
 */
export function layersAtPoint(placements: readonly LayerPlacement[], point: Point): string[] {
  const ids: string[] = [];
  for (let index = placements.length - 1; index >= 0; index -= 1) {
    if (hits(placements[index], point)) ids.push(placements[index].id);
  }
  return ids;
}
