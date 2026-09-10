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
  /**
   * Pencere kutusunun hedef genişliği (G3, contract §7e: "uygun alana
   * sığacak şekilde ölçeklenir"). Contract yalnız tuval iç boşluğu/aralığını
   * veriyor; kutunun kendi hedef genişliği tasarımın referans pencere
   * kutusundan (`Perde Olcu Ekrani.dc.html` satır 111: `width:320px` içerik
   * genişliği) türetildi — bu satır contract'ta yazılı değil, DEV kararı.
   * PM farklı bir değer isterse tek satır değişir.
   */
  windowBox: { ratio: 320 / 1366, min: 220, max: 420 } satisfies RegionRule,
} as const;

/**
 * Tuval iç boşluğu ve pencereler arası aralık (G3, contract §7e — tasarımdan:
 * `Perde Olcu Ekrani.dc.html` satır 102, `padding:56px 92px 40px 36px`
 * (CSS kısayolu: üst/sağ/alt/sol), `gap:96px`).
 *
 * Tasarım çerçevesi 1366x1024; dikey değerler (top/bottom) yüksekliğe,
 * yatay değerler (right/left/gap) genişliğe oranlanır — `LAYOUT`'un geri
 * kalanıyla aynı yöntem. `CanvasContent` bu oranları kendi ölçtüğü
 * genişlik/yükseklikle çarpar, sabit piksel yazmaz.
 */
export const CANVAS_PADDING = {
  top: 56 / 1024,
  right: 92 / 1366,
  bottom: 40 / 1024,
  left: 36 / 1366,
  gap: 96 / 1366,
} as const;

/**
 * Pencere kutusunun en-boy oranı (G3, contract §7e). Tasarımın referans
 * çerçevesi 320px genişlik / 250px yükseklikte çizilmişti (satır 111, 130);
 * gerçek yükseklik verisi (`HeightPoint`) henüz üretilmediği için (G5) bu
 * oran gerçek bir ölçüden değil, tasarımın görsel oranından geliyor —
 * `windowBox` ile birlikte DEV kararı.
 */
export const WINDOW_BOX_ASPECT_RATIO = 320 / 250;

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
