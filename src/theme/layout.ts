/**
 * Yerleşim oranları ve dokunma hedefi sabitleri — Faz 0 Contract §3.
 *
 * Tasarım çerçevesi 1366x1024 (iPad yatay) baz alınarak çıkarıldı, ama hedef
 * Android tablet; çözünürlük ve en boy oranı cihazdan cihaza değişir. Bu yüzden
 * hiçbir ekran dosyası piksel sabiti yazmaz — her bölge burada oran + alt/üst
 * sınır olarak tanımlanır ve `clampGenislik` ile kapsayıcı genişliğine uygulanır.
 */

/** Bir bölgenin genişlik kuralı: tasarım oranı, isteğe bağlı alt/üst sınır (dp). */
interface BolgeKurali {
  oran: number;
  min?: number;
  max?: number;
}

export const YERLESIM = {
  /** Sol oda listesi — tasarımda 240px / 1366px kapsayıcı. */
  odaListesi: { oran: 0.176, min: 200, max: 280 } satisfies BolgeKurali,
  /** Orta tuval alanı — kalan alanı doldurur (`flex-1`); oran bilgi amaçlı. */
  tuval: { oran: 0.59 } satisfies BolgeKurali,
  /** Sağ özellik paneli — G6'da dolacak; 0'a katlanabilir (contract §3). */
  ozellikPaneli: { oran: 0.234, min: 260, max: 360 } satisfies BolgeKurali,
  /** Şablon seçici (G2). */
  sablonSecici: { oran: 0.717, max: 980 } satisfies BolgeKurali,
  /** Tuş takımı kutusu (G4). */
  tusTakimiKutusu: { oran: 0.38, max: 520 } satisfies BolgeKurali,
} as const;

/**
 * Dokunma hedefleri, dp cinsinden (F0-10, en az 44pt kuralı).
 *
 * Bunlar oran değil sabit dp değerdir — parmak ucu boyutu ekran çözünürlüğüyle
 * değişmez. `tusTakimiTusu`: isterler belgesi "76" diyor, tasarımın HTML
 * `keyStyle`'ı 74 kullanıyor; contract §3 74'ü doğru kabul ediyor.
 */
export const DOKUNMA = {
  urunTipi: 80,
  tusTakimiTusu: 74,
  butonMin: 52,
  butonMax: 56,
  satirMin: 44,
  satirMax: 52,
  /** Şablon seçici başlık şeridindeki kapatma düğmesi (contract §7d, tasarımdan). */
  kapatmaDugmesi: 48,
} as const;

/**
 * Bir bölgenin oranını kapsayıcı genişliğine uygular, `min`/`max` ile kırpar.
 *
 * `kapsayiciGenislik` 0 iken (ör. ilk render, `onLayout` henüz ölçmedi) sonuç
 * yine de `min` değerine düşer — ekran ilk karede sıfır genişlikli bir sütuna
 * çökmez.
 */
export function clampGenislik(kapsayiciGenislik: number, bolge: BolgeKurali): number {
  const ham = kapsayiciGenislik * bolge.oran;
  const altSinirli = bolge.min !== undefined ? Math.max(ham, bolge.min) : ham;
  const ustSinirli = bolge.max !== undefined ? Math.min(altSinirli, bolge.max) : altSinirli;
  return ustSinirli;
}
