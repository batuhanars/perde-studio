/**
 * Mekaniklerin (stor / jaluzi / plise) tuvalde tür başına satıra dizilmesi ve
 * pencere gövdesinin buna göre dikeyde büyümesi (Ölçü Modeli v2 §3g-5).
 *
 * Satırlara ayırma YALNIZCA ÇİZİMDE yapılır: `productLayers` sırası, panel
 * etiketleri ve geri al geçmişi bu dosyadan etkilenmez. RN/Skia import etmez;
 * `windowWidth.ts` (çerçeve yüksekliği) ve `productLayerGeometry.ts` (yerleşim)
 * ikisi de buradan okur, oranlar tek yerde dursun.
 */

/** Bir katmanın mekanik (kendi tuval dilimini isteyen) olup olmadığı. */
export function isMechanicalType(type: string): boolean {
  return type === 'stor' || type === 'jaluzi' || type === 'plise';
}

/**
 * Mekanikleri tür başına bir satıra böler (§3g-5/2). Satır sırası o türün
 * `layers` içindeki İLK görünme sırasıdır; satır içinde soldan sağa sıra o
 * türün kendi eklenme sırasıdır. Mekanik yoksa boş dizi (en fazla 3 satır).
 */
export function mechanicalRows<T extends { type: string }>(layers: readonly T[]): T[][] {
  const rows = new Map<string, T[]>();
  for (const layer of layers) {
    if (!isMechanicalType(layer.type)) continue;
    const row = rows.get(layer.type);
    if (row === undefined) rows.set(layer.type, [layer]);
    else row.push(layer);
  }
  return [...rows.values()];
}

/** En kalabalık satırdaki mekanik sayısı; pencere genişliği buna göre büyür (§3g-5/3). Mekanik yoksa 0. */
export function widestMechanicalRow(layers: readonly { type: string }[]): number {
  return mechanicalRows(layers).reduce((max, row) => Math.max(max, row.length), 0);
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
 * Gövde yüksekliğinin taban yüksekliğe (`H0`) oranı (§3g-5/4): 0 ve 1 satırda
 * `1` (bugünkü davranış), r ≥ 2 satırda `0,06 + r × 0,36 + (r − 1) × 0,04 +
 * 0,34` (r = 2 → 1,16; r = 3 → 1,56).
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
