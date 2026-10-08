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

/** Satır anahtarının mekanik alanı taşıyan alt kümesi: `segmentId` yok ya da `null` = "Tüm camlar" (§3i-E2). */
export interface MechanicalLike {
  type: string;
  segmentId?: string | null;
}

/** Penceredeki cam parçası sayısı: kapsam ayrımının geçerli olup olmadığını bu belirler (§3i-E3/5). */
export function countGlasses(segments: readonly { kind: string }[]): number {
  return segments.filter((segment) => segment.kind === 'glass').length;
}

/**
 * Kapsam ayrımı yalnız 2+ camda vardır (§3i-E3/5): 0 ya da 1 camda "Tüm camlar"
 * ile o cam aynı alandır, ayrı satıra düşmesi iki ayrı yükseklik izlenimi verir.
 */
export function isScopeSplit(glassCount: number): boolean {
  return glassCount >= 2;
}

/**
 * Mekanikleri (tür, kapsam) anahtarıyla satırlara böler (§3g-5/2, §3i-E2/2):
 * kapsam `cam` (`segmentId` dolu) ya da `tümü` (`null`). Satır sırası anahtarın
 * `layers` içindeki İLK görünme sırasıdır; satır içinde sıra eklenme sırasıdır.
 * Mekanik yoksa boş dizi (en fazla 6 satır: 3 tür × 2 kapsam). Hepsi `null`
 * iken sonuç tür başına bir satırdır (E2 öncesiyle aynı). `glassCount` 0 ya da
 * 1 iken kapsam ayrımı yapılmaz, tür başına tek satır (§3i-E3/5); veri
 * (`segmentId`) değişmez.
 */
export function mechanicalRows<T extends MechanicalLike>(layers: readonly T[], glassCount: number): T[][] {
  const split = isScopeSplit(glassCount);
  const rows = new Map<string, T[]>();
  for (const layer of layers) {
    if (!isMechanicalType(layer.type)) continue;
    const key = `${layer.type}|${split && layer.segmentId != null ? 'glass' : 'all'}`;
    const row = rows.get(key);
    if (row === undefined) rows.set(key, [layer]);
    else row.push(layer);
  }
  return [...rows.values()];
}

/**
 * Pencerenin mekanik genişlik ihtiyacı, dilim sayısı cinsinden (§3i-E2/4):
 * `perGlass[camId]` = o camdaki `cam` kapsamlı satırlardan en kalabalığının
 * sayısı; `all` = `tümü` kapsamlı satırlardan en kalabalığının sayısı. Mekanik
 * yoksa `all` 0 ve `perGlass` boş. 0–1 camda (§3i-E3/5) bütün mekanikler tek
 * kapsamdadır: `all` = en kalabalık satırın sayısı, `perGlass` boş (tek camın
 * genişliği `mechanicalExtent` ile aynı).
 */
export interface MechanicalSlotNeeds {
  perGlass: Record<string, number>;
  all: number;
}

export function mechanicalSlotNeeds(layers: readonly MechanicalLike[], glassCount: number): MechanicalSlotNeeds {
  const needs: MechanicalSlotNeeds = { perGlass: {}, all: 0 };
  const split = isScopeSplit(glassCount);
  for (const row of mechanicalRows(layers, glassCount)) {
    if (!split) {
      needs.all = Math.max(needs.all, row.length);
      continue;
    }
    const counts = new Map<string | null, number>();
    for (const layer of row) {
      const key = layer.segmentId ?? null;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [key, count] of counts) {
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
