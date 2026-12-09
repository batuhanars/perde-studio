/**
 * Mekaniklerin (stor, dikey stor, zebra, tül stor, jaluzi, plise) tuvalde tür başına satıra dizilmesi ve
 * pencere gövdesinin buna göre dikeyde büyümesi (Ölçü Modeli v2 §3g-5).
 *
 * Satırlara ayırma YALNIZCA ÇİZİMDE yapılır: `productLayers` sırası, panel
 * etiketleri ve geri al geçmişi bu dosyadan etkilenmez. RN/Skia import etmez;
 * `windowWidth.ts` (çerçeve yüksekliği) ve `productLayerGeometry.ts` (yerleşim)
 * ikisi de buradan okur, oranlar tek yerde dursun.
 */

import { isMechanicalType, isPairFollowerPart, type PairPart } from '../domain/productTypes';

/** Bir katmanın mekanik (kendi tuval dilimini isteyen) olup olmadığı: tek kaynak `domain/productTypes` (Teslim Revize L1). */
export { isMechanicalType };

/** Satırlama ve ihtiyaç hesabının okuduğu alanlar: `segmentId` yok ya da `null` = pencerede cam yok, mekanik gövdede (§3j/1). */
export interface MechanicalLike {
  type: string;
  segmentId?: string | null;
  /** Bitişik bölme çifti (L3): izleyici bölme (`lower`, `stor`) ayrı dilim/satır yeri istemez. */
  pairPart?: PairPart | null;
  /** Plisede seçenekler (Revize AB): `pane` üst/alt cam; başka tiplerde ya da yoksa cam seçimi yok. */
  options?: unknown;
}

/** Plisenin cam seçimi (Revize AB): `'upper'` üst cam, `'lower'` alt cam, `null` Tam. */
export type MechanicalPane = 'upper' | 'lower';

export function layerPane(layer: MechanicalLike): MechanicalPane | null {
  if (layer.type !== 'plise') return null;
  const pane = (layer.options as { pane?: unknown } | null | undefined)?.pane;
  return pane === 'upper' || pane === 'lower' ? pane : null;
}

/**
 * Aynı cam parçasındaki katmanların dilim paylaşımı (Revize AB/9). `peers` aynı satırın aynı camdaki
 * katmanları, eklenme sırasıyla. n'inci `upper` ile n'inci `lower` tek dilimi paylaşır; eşi olmayan
 * ve Tam (`null`) katman kendi dilimini alır. `index[i]` = i'nci katmanın dilim sırası, `mate[i]` =
 * eşinin `peers` içindeki sırası (eşi yoksa `null`), `count` = dilim sayısı.
 */
export interface SliceAssignment {
  count: number;
  index: number[];
  mate: (number | null)[];
}

export function assignSlices(peers: readonly MechanicalLike[]): SliceAssignment {
  const panes = peers.map(layerPane);
  const uppers = peers.map((_, i) => i).filter((i) => panes[i] === 'upper');
  const lowers = peers.map((_, i) => i).filter((i) => panes[i] === 'lower');
  const index: number[] = peers.map(() => -1);
  const mate: (number | null)[] = peers.map(() => null);
  let count = 0;
  peers.forEach((_, i) => {
    if (index[i] !== -1) return;
    index[i] = count;
    let other: number | undefined;
    if (panes[i] === 'upper') other = lowers[uppers.indexOf(i)];
    else if (panes[i] === 'lower') other = uppers[lowers.indexOf(i)];
    if (other !== undefined) {
      index[other] = count;
      mate[i] = other;
      mate[other] = i;
    }
    count += 1;
  });
  return { count, index, mate };
}

/** Penceredeki cam parçası sayısı (§3j/3: 2+ camda "Boş camların hepsine" anahtarı görünür). */
export function countGlasses(segments: readonly { kind: string }[]): number {
  return segments.filter((segment) => segment.kind === 'glass').length;
}

/**
 * Mekanikleri tür başına satırlara böler (§3g-5/2, §3j/5): kapsam kavramı yok,
 * her mekanik kendi camında çizilir, aynı türün hepsi aynı satırda durur.
 * Satır sırası türün `layers` içindeki İLK görünme sırasıdır; satır içinde
 * sıra eklenme sırasıdır. Mekanik yoksa boş dizi (en fazla 3 satır).
 */
export function mechanicalRows<T extends MechanicalLike>(layers: readonly T[]): T[][] {
  const rows = new Map<string, T[]>();
  for (const layer of layers) {
    if (!isMechanicalType(layer.type)) continue;
    // Çiftin izleyici bölmesi (L3) başlangıç bölmesiyle AYNI dilimi paylaşır: ayrıca sayılmaz.
    if (isPairFollowerPart(layer.pairPart)) continue;
    const row = rows.get(layer.type);
    if (row === undefined) rows.set(layer.type, [layer]);
    else row.push(layer);
  }
  return [...rows.values()];
}

/**
 * Pencerenin mekanik genişlik ihtiyacı, dilim sayısı cinsinden (§3j/5):
 * `perGlass[camId]` = o camdaki satırlardan en kalabalığının sayısı; `all` =
 * cam yokken (`segmentId` `null`) gövdedeki satırlardan en kalabalığının
 * sayısı. Çiftli plise ve tül stor TEK dilim sayılır (L3). Mekanik yoksa `all` 0 ve `perGlass` boş.
 */
export interface MechanicalSlotNeeds {
  perGlass: Record<string, number>;
  all: number;
}

export function mechanicalSlotNeeds(layers: readonly MechanicalLike[]): MechanicalSlotNeeds {
  const needs: MechanicalSlotNeeds = { perGlass: {}, all: 0 };
  for (const row of mechanicalRows(layers)) {
    const groups = new Map<string | null, MechanicalLike[]>();
    for (const layer of row) {
      const key = layer.segmentId ?? null;
      const group = groups.get(key);
      if (group === undefined) groups.set(key, [layer]);
      else group.push(layer);
    }
    for (const [key, group] of groups) {
      const count = assignSlices(group).count;
      if (key === null) needs.all = Math.max(needs.all, count);
      else needs.perGlass[key] = Math.max(needs.perGlass[key] ?? 0, count);
    }
  }
  return needs;
}

/**
 * Mekanik kutunun üstü: `H0`ın %6'sı (§3g-3). Yan boşluk oranı
 * (`MECHANICAL_SIDE_GAP_RATIO`) kutunun yatay yerleşimine ait, `productLayerGeometry`de.
 */
export const MECHANICAL_TOP_GAP_RATIO = 0.06;

/**
 * TEK satırdaki kutu yüksekliği: `H0`ın %60'ı (§3g-3). Kâğıtta mekanik camın
 * içini büyük ölçüde dolduran, yukarıdan sarkan bir kutu. Satır sayısı 0 ya da
 * 1 iken bugünkü yerleşim birebir böyle kalır.
 */
export const MECHANICAL_HEIGHT_RATIO = 0.6;

/**
 * İki ya da daha çok satır olduğunda HER satırın kutu yüksekliği: `H0`ın
 * %36'sı (§3g-5/4). PM değeri, tasarımda yok. Satır kutusu dikey "JALUZİ"
 * etiketine ve not işaretine yetecek yükseklikte olmalı, ama pencere iki
 * katına çıkmasın diye %60'tan küçük.
 */
export const MECHANICAL_ROW_HEIGHT_RATIO = 0.36;

/** Satırlar arası boşluk: `H0`ın %4'ü (§3g-5/4). PM değeri; kutular birbirine yapışmasın. */
export const MECHANICAL_ROW_GAP_RATIO = 0.04;

/**
 * Son satırın altında kalan tül şeridi: `H0`ın %34'ü (§3g-5/4). Bugünkü
 * 1 − 0,06 − 0,60 ile aynı değer; tül etiketi bu şeritte durur.
 */
export const TUL_STRIP_RATIO = 0.34;

/**
 * Gövde yüksekliğinin taban yüksekliğe (`H0`) oranı (§3g-5/4, §3i-E2/3): 0 ve
 * 1 satırda `1` (bugünkü davranış), r ≥ 2 satırda `0,06 + r × 0,36 + (r − 1) ×
 * 0,04 + 0,34` (r = 2 → 1,16; r = 3 → 1,56; r = 4 → 1,96), her r için.
 */
export function bodyHeightFactor(rowCount: number): number {
  if (rowCount <= 1) return 1;
  return (
    MECHANICAL_TOP_GAP_RATIO +
    rowCount * MECHANICAL_ROW_HEIGHT_RATIO +
    (rowCount - 1) * MECHANICAL_ROW_GAP_RATIO +
    TUL_STRIP_RATIO
  );
}

/** Bir satır kutusunun `H0` oranı cinsinden üst kenarı ve yüksekliği. */
export interface RowBand {
  top: number;
  height: number;
}

/** `rowIndex`inci satırın bandı (§3g-5/4); 0 ya da 1 satırda tek kutu %6 / %60. */
export function mechanicalRowBand(rowCount: number, rowIndex: number): RowBand {
  if (rowCount <= 1) return { top: MECHANICAL_TOP_GAP_RATIO, height: MECHANICAL_HEIGHT_RATIO };
  return {
    top: MECHANICAL_TOP_GAP_RATIO + rowIndex * (MECHANICAL_ROW_HEIGHT_RATIO + MECHANICAL_ROW_GAP_RATIO),
    height: MECHANICAL_ROW_HEIGHT_RATIO,
  };
}

/** Son mekanik satırın bittiği hiza (`H0` oranı); altındaki şerit tülün etiket şeridi. 0 satırda tek satırla aynı. */
export function mechanicalEndRatio(rowCount: number): number {
  const last = mechanicalRowBand(rowCount, Math.max(rowCount, 1) - 1);
  return last.top + last.height;
}
