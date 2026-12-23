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
  /** Fon (Teslim F1): FON rozetinin rengi, `tailwind.config.js` `fon.bg` / `fon.fg` ile BİREBİR (testle bağlı). `DOC_COLORS.fonFill/fonEdge` ile aynı. */
  fonFill: '#EEF0F9',
  fonEdge: '#3E4A8A',
  /** Fon panelinin yan kenarı (satır 134: `1px #C6D0D1`). */
  panelEdge: '#C6D0D1',
  /** Tül deseni (Teslim C2 C-b): seyrek ve açık çizgi, `panelEdge` ile aynı değer. `DOC_COLORS.tulLine` ile BİREBİR. */
  tulLine: '#C6D0D1',
  /** Toplamalı tül (Revize AF/2): kenar ve kıvrımlar tam opak çizilir, `DOC_COLORS.tulGatherEdge/Fold` ile BİREBİR. */
  tulGatherEdge: '#7C8B8D',
  tulGatherFold: '#A9B4B6',
  /** Güneşlik (Teslim C4-c): desensiz opak düz kumaş, tülün arkasında; `pliseStripe` ile aynı değer, `DOC_COLORS.guneslikFill` ile BİREBİR. */
  guneslikFill: '#E2E9E9',
  /** Stor kutusu (satır 139): `2px solid primary`, zemin `primary-light`. */
  storBorder: '#16304E',
  storFill: '#ECEEF1',
  /** Plise kutusu (satır 205): `2px solid #8A9A9B`, 45° tarama. */
  pliseBorder: '#8A9A9B',
  pliseBase: '#F4F7F7',
  pliseStripe: '#E2E9E9',
  /**
   * Dokusuz katmanın (tül) zemini — tasarımda karşılığı YOK
   * (contract §7i açık sorusu). Yeni bir ton uydurulmadı, palette'in mevcut
   * `surface-raised` değeri kullanıldı.
   */
  plainFill: '#F6F8F8',

  /**
   * Duvar parçasının dolgusu (Ölçü Modeli v2 §3e): `surface-alt`. Tasarımın
   * kalorifer payı kutusunun zemini ile aynı değer (satır 259: `#F1F4F4`),
   * yeni ton uydurulmadı.
   */
  wallFill: '#F1F4F4',
  /** Rustik (Teslim AZ): koyu ahşap çubuk, başlık ve etiket zemini; `DOC_COLORS.rustik` ile BİREBİR. */
  rustik: '#5B3A1E',
  /** Rustik başlığının iç halkası; `DOC_COLORS.rustikInner` ile BİREBİR. */
  rustikInner: '#D9B98C',

  /**
   * Katman detayı renkleri (Teslim Revize M1, `drawing/layerDetails.ts` `DetailColor`). `frame` yukarıda.
   * `pattern` = `panelEdge`; `patternFill` = `pliseBorder` tonu (zebra bantları, koyu dolgu). `DOC_COLORS` ile BİREBİR (testle bağlı).
   */
  slat: '#B7791F',
  laser: '#8B3A62',
  motor: '#16304E',
  ribbon: '#6B4F2A',
  trim: '#8B3A62',
  pattern: '#C6D0D1',
  patternFill: '#8A9A9B',
  /** Katlama (Teslim BM): koyu dolguda kat çizgisi ve gölgesi; açık dolguda `storBorder`. */
  white: '#FFFFFF',
  black: '#000000',

  /**
   * Tuvalin kılavuz ızgarası (G8, contract §7k) — tasarım satır 97'nin dört
   * `linear-gradient`inden: ince 20px `#EDF2F2`, kalın 100px `#E3EAEA`.
   * Palette'te tam karşılıkları yok, tasarımın kendi tonları.
   */
  gridMinor: '#EDF2F2',
  gridMajor: '#E3EAEA',
} as const;
