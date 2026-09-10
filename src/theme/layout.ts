/**
 * Yerleşim oranları ve dokunma hedefi sabitleri — Faz 0 Contract §3.
 *
 * Tasarım çerçevesi 1366x1024 (iPad yatay) baz alınarak çıkarıldı, ama hedef
 * Android tablet; çözünürlük ve en boy oranı cihazdan cihaza değişir. Bu yüzden
 * hiçbir ekran dosyası piksel sabiti yazmaz — her bölge burada oran + alt/üst
 * sınır olarak tanımlanır ve `clampWidth` ile kapsayıcı genişliğine uygulanır.
 */

/** Bir bölgenin genişlik kuralı: tasarım oranı, isteğe bağlı alt/üst sınır (dp). */
interface RegionRule {
  ratio: number;
  min?: number;
  max?: number;
}

export const LAYOUT = {
  /** Sol oda listesi — tasarımda 240px / 1366px kapsayıcı. */
  roomList: { ratio: 0.176, min: 200, max: 280 } satisfies RegionRule,
  /** Orta tuval alanı — kalan alanı doldurur (`flex-1`); oran bilgi amaçlı. */
  canvas: { ratio: 0.59 } satisfies RegionRule,
  /** Sağ özellik paneli — G6'da dolacak; 0'a katlanabilir (contract §3). */
  propertiesPanel: { ratio: 0.234, min: 260, max: 360 } satisfies RegionRule,
  /** Şablon seçici (G2). */
  templatePicker: { ratio: 0.717, max: 980 } satisfies RegionRule,
  /** Tuş takımı kutusu (G4). */
  keypadBox: { ratio: 0.38, max: 520 } satisfies RegionRule,
} as const;

/**
 * Dokunma hedefleri, dp cinsinden (F0-10, en az 44pt kuralı).
 *
 * Bunlar oran değil sabit dp değerdir — parmak ucu boyutu ekran çözünürlüğüyle
 * değişmez. `keypadKey`: isterler belgesi "76" diyor, tasarımın HTML
 * `keyStyle`'ı 74 kullanıyor; contract §3 74'ü doğru kabul ediyor.
 */
export const TOUCH = {
  productType: 80,
  keypadKey: 74,
  buttonMin: 52,
  buttonMax: 56,
  rowMin: 44,
  rowMax: 52,
  /** Şablon seçici başlık şeridindeki kapatma düğmesi (contract §7d, tasarımdan). */
  closeButton: 48,
} as const;

/**
 * Bir bölgenin oranını kapsayıcı genişliğine uygular, `min`/`max` ile kırpar.
 *
 * `containerWidth` 0 iken (ör. ilk render, `onLayout` henüz ölçmedi) sonuç
 * yine de `min` değerine düşer — ekran ilk karede sıfır genişlikli bir sütuna
 * çökmez.
 */
export function clampWidth(containerWidth: number, region: RegionRule): number {
  const raw = containerWidth * region.ratio;
  const lowerClamped = region.min !== undefined ? Math.max(raw, region.min) : raw;
  const upperClamped = region.max !== undefined ? Math.min(lowerClamped, region.max) : lowerClamped;
  return upperClamped;
}
