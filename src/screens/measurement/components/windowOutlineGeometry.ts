/**
 * Üst kenar ⊓ parçalarının duvar merkezlerini hesaplar (contract §7l G9b-b).
 *
 * Ayrı dosyada: `WindowOutline.tsx` Skia import ediyor, bu yüzden onu import
 * eden bir test dosyası Skia'yı da yüklemek zorunda kalırdı (projede hiçbir
 * test bunu yapmıyor — `productLayerGeometry.ts` aynı sebeple ayrı).
 */

/** Bir ⊓ parçasının sol/sağ duvar merkezinin x koordinatı. */
export interface EdgeStubWalls {
  left: number;
  right: number;
}

/**
 * `segmentBoundaries` (n parça → n+1 sınır) parçaları ⊓ duvar merkezlerine
 * çevirir.
 *
 * **Kök neden düzeltmesi (G9b-b):** boşluk payı önceden çizgi merkezleri
 * arasında uygulanıyordu (`sınır ∓ GAP/2`); 2px'lik hat merkezin iki yanına
 * `STROKE/2` taştığı için görünen boşluk `GAP - STROKE`'a düşüyordu (2px
 * boşluk + 2px hat → 0px görünür boşluk). Tasarımda (satır 119) parçalar
 * `box-sizing:border-box` kenarlıklı kutular, `gap:2px` kenarlıkların **dış
 * yüzleri** arasında — bu yüzden iç sınırda duvar merkezi hattın kendi
 * yarım kalınlığını da içeri, `GAP/2 + STROKE/2` kaydırılır. Dış duvarlar
 * (ilk parçanın solu, son parçanın sağı) gövde kenarıyla aynı x'te kalır —
 * `body.left`/`body.right` zaten gövde hattının merkezi, `STROKE/2` içeride
 * (bkz. `WindowFrame`'deki `bodyLeft`/`bodyRight` hesabı), o yüzden burada
 * ekstra pay eklenmez.
 *
 * Çok dar bir parçada pay, sınırın iki tarafından o kadar içeri kayabilir ki
 * sağ duvar sol duvarı geçer (ters aralık) — böyle bir parça hiç çizilmez,
 * sonuçtan düşer (yanlış yönde bir şekil çizmek boş çizmekten kötüdür).
 */
export function edgeStubWalls(segmentBoundaries: readonly number[], gap: number, stroke: number): EdgeStubWalls[] {
  const stubs: EdgeStubWalls[] = [];

  for (let index = 0; index + 1 < segmentBoundaries.length; index += 1) {
    const isFirst = index === 0;
    const isLast = index + 2 === segmentBoundaries.length;
    const inset = gap / 2 + stroke / 2;
    const left = segmentBoundaries[index] + (isFirst ? 0 : inset);
    const right = segmentBoundaries[index + 1] - (isLast ? 0 : inset);
    if (right <= left) continue;
    stubs.push({ left, right });
  }

  return stubs;
}
