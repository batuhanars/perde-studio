import { emptyGlassIds, innerWalls } from './product';
import { MECHANICAL_TYPES, isMechanicalType } from './productTypes';
import type { CurtainSide, ProductType, Window } from './types';
import { countGlasses } from '../drawing/mechanicalRows';

/**
 * "Ürün Ekle" penceresinin arayüz kuralları (Web D4a2: tablet `ProductPicker.tsx`ten taşındı). Pasiflik yalnız arayüzün
 * kolaylığı: asıl kural eylemlerde de korunuyor (rustikte başka rustikteki perde düşer; iç duvar olmayan "Orta" yok sayılır).
 */

/** "Boş camların hepsine" anahtarı: görünür mü (2+ cam, §3j/3), kullanılabilir mi (bir tür için boş cam var) ve açık mı. */
export function bulkSwitchState(win: Pick<Window, 'widthSegments' | 'productLayers'>, wanted: boolean): { show: boolean; available: boolean; on: boolean } {
  const show = countGlasses(win.widthSegments) >= 2;
  const available = MECHANICAL_TYPES.some((type) => emptyGlassIds(win.widthSegments, win.productLayers, type).length > 0);
  return { show, available, on: show && available && wanted };
}

/** Ürün türü düğmesi pasif mi: yalnız "boş camların hepsine" açıkken ve o türden mekaniği olmayan cam kalmadıysa mekanik tür pasif. */
export function isProductTypeDisabled(win: Pick<Window, 'widthSegments' | 'productLayers'>, type: ProductType, bulkOn: boolean): boolean {
  if (bulkOn && isMechanicalType(type)) return emptyGlassIds(win.widthSegments, win.productLayers, type).length === 0;
  return false; // tül, fon, güneşlik, rustik, duvar kağıdı için pencere başına sınır yok (B-b, M6, F8, J3, L2)
}

/** Fon taraf seçenekleri: Sol, Sağ, Sol + Sağ ve iç duvarlar için Orta (birden çoksa Orta 1, Orta 2 ...), Teslim G2, M6. */
export type FonChoice =
  | { kind: 'side'; label: string; side: CurtainSide }
  | { kind: 'pair'; label: string; segmentId?: string };

const SIDE_LABELS: Record<CurtainSide, string> = { left: 'Sol', right: 'Sağ' };

export function fonChoices(win: Pick<Window, 'widthSegments'>): FonChoice[] {
  const middleWalls = innerWalls(win.widthSegments);
  return [
    { kind: 'side', label: SIDE_LABELS.left, side: 'left' },
    { kind: 'side', label: SIDE_LABELS.right, side: 'right' },
    { kind: 'pair', label: 'Sol + Sağ' },
    ...middleWalls.map((wall, index): FonChoice => ({
      kind: 'pair',
      label: middleWalls.length === 1 ? 'Orta' : `Orta ${index + 1}`,
      segmentId: wall.id,
    })),
  ];
}
