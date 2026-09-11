/**
 * Skia çizim renkleri (G3, contract §1 + §7e).
 *
 * `@shopify/react-native-skia`'nın `<Canvas>` geometrisi NativeWind
 * `className` sistemine dahil değil — Skia kendi çizim API'siyle çalışır,
 * `color` prop'u düz bir renk değeri bekler (RN `View`/`Text` gibi
 * className/style üzerinden token okuyamaz). Bu, contract'ın kilitli
 * kararı gereği zaten ayrı bir katman (Skia şekil çizer, RN sayı/dokunma
 * çizer) — kaçınılmaz bir istisna, "hex yazma" kuralının ihlali değil.
 *
 * Tek kaynak yine `tailwind.config.js`: buradaki değerler oradaki
 * karşılık gelen token'ın BİREBİR kopyası. `tailwind.config.js`'te o token
 * değişirse burası da güncellenmeli.
 */
export const SKIA_COLORS = {
  /** Pencere çerçevesi ve üst kenar parçaları — tailwind `text` token'ı. */
  frame: '#14201F',

  /**
   * Ürün katmanı renkleri (G6, contract §7i). Hepsi tasarımın kendi
   * değerlerinden (`Perde Olcu Ekrani.dc.html` satır 134-141, 205-207).
   */
  /** Fon panelinin taban ve şerit tonları (satır 134: 90° tarama). */
  fonBase: '#F2F5F5',
  fonStripe: '#E4EAEA',
  /** Fon panelinin yan kenarı (satır 134: `1px #C6D0D1`). */
  panelEdge: '#C6D0D1',
  /** Stor kutusu (satır 139): `2px solid primary`, zemin `primary-light`. */
  storBorder: '#0E7C73',
  storFill: '#EAF4F3',
  /** Plise kutusu (satır 205): `2px solid #8A9A9B`, 45° tarama. */
  pliseBorder: '#8A9A9B',
  pliseBase: '#F4F7F7',
  pliseStripe: '#E2E9E9',
  /**
   * Dokusuz katmanların (tül, toplama) zemini — tasarımda karşılığı YOK
   * (contract §7i açık sorusu). Yeni bir ton uydurulmadı, palette'in mevcut
   * `surface-raised` değeri kullanıldı.
   */
  plainFill: '#F6F8F8',

  /**
   * İşaret renkleri (G7, contract §7j) — tasarımın işaret varyantından
   * (`Perde Olcu Ekrani.dc.html` satır 255-265).
   */
  /** Kavis çizgisi: `2px dashed #0E7C73` — `primary` token'ı. */
  markCurve: '#0E7C73',
  /** Kalorifer payı kutusunun zemini (satır 259: `#F1F4F4` — `surface-alt`). */
  markGapFill: '#F1F4F4',
  /** Çentik kutusunun zemini (satır 262: beyaz). */
  markNotchFill: '#FFFFFF',
  /** Eşik şeridi (satır 265: `#3A4C4D` — `text-secondary`, %65 opaklık). */
  markSill: '#3A4C4D',

  /**
   * Tuvalin kılavuz ızgarası (G8, contract §7k) — tasarım satır 97'nin dört
   * `linear-gradient`inden: ince 20px `#EDF2F2`, kalın 100px `#E3EAEA`.
   * Palette'te tam karşılıkları yok, tasarımın kendi tonları.
   */
  gridMinor: '#EDF2F2',
  gridMajor: '#E3EAEA',
} as const;
