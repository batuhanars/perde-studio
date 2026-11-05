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
   * Müşteri ekranlarının sol menüsü (rail) — contract §7a: "212/1366 ≈
   * 0.155 oran (min 180, max 240)". Müşteri listesi VE müşteri detayında
   * (Tur 1b) kullanılır, ölçü ekranında görünmez (`roomList`in karşılığı
   * değil — ayrı bir bölge, iki ekran ailesi aynı yerleşim dosyasını
   * paylaşıyor).
   */
  customerRail: { ratio: 212 / 1366, min: 180, max: 240 } satisfies RegionRule,
  /**
   * "Yeni/Düzenle Müşteri" kutusu (contract §7a-3: "Şablon seçicinin görsel
   * dili" — kutu köşesi/başlık şeridi/kapatma düğmesi `templatePicker`den
   * ödünç, ama GENİŞLİK değil: o, çok sütunlu bir şablon IZGARASI için
   * `0.717/max 980`; bu kutu tek sütunlu üç metin alanı taşıyor, o kadar
   * genişe ihtiyacı yok. Sayı contract'ta yazılı değil — DEV kararı
   * (`windowBox`teki gibi, bkz. o alanın JSDoc'u), PM farklı isterse tek satır değişir.
   */
  customerFormBox: { ratio: 0.34, min: 340, max: 460 } satisfies RegionRule,
  /**
   * Pencere kutusunun hedef genişliği (G3, contract §7e: "uygun alana
   * sığacak şekilde ölçeklenir"). Contract yalnız tuval iç boşluğu/aralığını
   * veriyor; kutunun kendi hedef genişliği tasarımın referans pencere
   * kutusundan (`Perde Olcu Ekrani.dc.html` satır 111: `width:320px` içerik
   * genişliği) türetildi — bu satır contract'ta yazılı değil, DEV kararı.
   * PM farklı bir değer isterse tek satır değişir.
   *
   * G5b'de 320 → 390 oldu: kutu artık pencerenin kendisine ek olarak sağdaki
   * **yükseklik sütununu** da kapsıyor. Tasarımda yükseklik kutuları
   * `right:-62px` ile pencere kutusunun DIŞINA taşıyor; burada içeri alındı,
   * yoksa yan yana iki pencerede sütun komşu pencerenin üstüne biner.
   * `min`/`max` aynı oranda büyütüldü.
   */
  windowBox: { ratio: 390 / 1366, min: 270, max: 510 } satisfies RegionRule,
  /**
   * "Kumaş ve Fiyat" penceresi (Fiyat contract §5e): tasarımda 1060/1366
   * (`Perde Olcu Ekrani.dc.html` satır 506); ekranın %85'ini aşmaz.
   */
  pricingModal: { ratio: 1060 / 1366, max: 1060 } satisfies RegionRule,
  /** Penceredeki sağ sütun (Pile · Miktar ve Fiyat): tasarımda 330/1060. */
  pricingModalSide: { ratio: 330 / 1060, min: 280, max: 330 } satisfies RegionRule,
  /**
   * Sipariş Özeti sağ "TUTAR ÖZETİ" kartı (Sipariş Özeti contract Ö7: "~ 0,3").
   * Tasarımda kart ~165/626 ama o çerçeve küçültülmüş render; contract oranı
   * 0,3 verdi. Alt sınır: "Aksesuar (iskonto dışı)" etiketi ile "142.500 TL"
   * değeri yan yana sığsın; üst sınır: geniş ekranda kart şişmesin. DEV kararı.
   */
  summaryCard: { ratio: 0.3, min: 300, max: 440 } satisfies RegionRule,
  /**
   * Sipariş Özeti başlığındaki iki tarih kutusu (tasarım: ~80/626 çerçeve ≈ 0,128).
   * Alt sınır "GG.AA.YYYY" + silme düğmesi sığsın diye, üst sınır şişmesin diye. DEV kararı.
   */
  summaryDateBox: { ratio: 0.128, min: 140, max: 190 } satisfies RegionRule,
  /** İmza modalı (Sözleşme + İmza S-h): tasarımda 1180 geniş; ekranın %94'ünü aşmaz, dar ekranda oranla küçülür. */
  signatureModal: { ratio: 0.94, min: 300, max: 1180 } satisfies RegionRule,
  /** Ölçü ekranından açılan Katalog kutusu (Teslim K4): tam ekrana yakın, aynı genişlik mantığı. */
  catalogModal: { ratio: 0.94, min: 300, max: 1180 } satisfies RegionRule,
  /** Sözleşme ekranının sağ "İMZA" paneli (S-e): Sipariş Özeti kartıyla aynı mantık. */
  contractPanel: { ratio: 0.28, min: 280, max: 400 } satisfies RegionRule,
} as const;

/** Katalog kutusunun yüksekliği (Teslim K4): ekranın bu oranı. */
export const CATALOG_MODAL_HEIGHT_RATIO = 0.92;
/**
 * Tuval başlık şeridi bu genişliğin (dp) altına düşerse "Katalog" düğmesinin yazısı kalkar,
 * yalnız ikon kalır (Teslim K4). Şerit tuvalin genişliğidir, ekranınki değil: iki panel açıkken daralır.
 * DEV kararı: "Pencere Ekle" + geri/ileri + "Ölçüler cm" ile yazılı düğme birlikte sığmıyor.
 */
export const CANVAS_HEADER_COMPACT_BELOW = 640;

/** "Kumaş ve Fiyat" penceresi ekranın en çok bu kadarını kaplar (contract §5e). */
export const PRICING_MODAL_MAX_WIDTH_RATIO = 0.85;
/** Pencere yüksekliği: tasarımda 876/1024; contract tavanı %90. */
export const PRICING_MODAL_HEIGHT_RATIO = 876 / 1024;
/**
 * "Son Kullanılanlar" kartı (Fiyat contract §7 P3c/C4). Tasarımda (`Perde Olcu
 * Ekrani.dc.html` satır 535-540, 792-799) altı kart sol sütunu eşit bölüyor
 * (`flex:1`, aralık 10): sol sütun = 1060 - 2×24 (yan boşluk) - 16 (sütun
 * aralığı) - 330 (sağ sütun) = 666; kart = (666 - 5×10) / 6. Oran modal
 * genişliğine göre.
 */
export const PRICING_RECENT_CARD_WIDTH_RATIO = (1060 - 2 * 24 - 16 - 330 - 5 * 10) / 6 / 1060;
/** "Son Kullanılanlar" kartı yüksekliği: tasarımda 74 / 876 (modal yüksekliği). Alt sınır, içerik büyütebilir. */
export const PRICING_RECENT_CARD_HEIGHT_RATIO = 74 / 876;
/**
 * Dar ekranda (yığılmış düzen) Marka/Model/Renk sütunlarının yüksekliği, ekran
 * yüksekliğine oran. Tasarımda yığılmış varyant yok; P3 değeri korundu (PM
 * kararı, Fiyat contract §10 P3c, 2026-10-12).
 */
export const PRICING_STACKED_COLUMNS_HEIGHT_RATIO = 0.3;
/** Pencere bu genişliğin (dp) altına düşerse sağ sütun kumaş kataloğunun ALTINA iner (contract §5e: "dar ekranda"). */
export const PRICING_MODAL_STACK_BELOW = 720;

/**
 * Sipariş Özeti: ekran genişliği (dp) bu değerin altına düşerse "TUTAR ÖZETİ"
 * kartı oda listesinin ALTINA iner, tek kaydırma alanı olur (contract Ö7).
 * 860: kart min 300 + iki sütun arası 16 + yan boşluklar 48 düşünce sol sütun
 * ~500 dp'ye iner; ürün satırı (çip · kumaş adı · miktar · fiyat · tutar) altında
 * sıkışır. `PRICING_MODAL_STACK_BELOW` (720) modal içindi, bu tam ekran.
 * Tasarımda yığılmış varyant yok, DEV kararı.
 */
export const SUMMARY_STACK_BELOW = 860;

/**
 * Tuval iç boşluğu (G3, contract §7e — tasarımdan: `Perde Olcu Ekrani.dc.html`
 * satır 102, `padding:56px 92px 40px 36px`, CSS kısayolu üst/sağ/alt/sol).
 * Pencerenin konumu bu iç boşluğun bittiği köşeden ölçülür (G10f).
 *
 * Tasarım çerçevesi 1366x1024; dikey değerler (top/bottom) yüksekliğe,
 * yatay değerler (right/left) genişliğe oranlanır — `LAYOUT`'un geri
 * kalanıyla aynı yöntem. `CanvasContent` bu oranları kendi ölçtüğü
 * genişlik/yükseklikle çarpar, sabit piksel yazmaz.
 *
 * `gap` G10f'te kalktı: pencereler arası aralık artık `flex-wrap`'in
 * `gap`i değil, `domain/window.ts`teki `nextWindowPosition`in ürettiği
 * `canvasPosition` farkı (kutu genişliği biriminde, 96/390 oranı) —
 * yerleşim flex'ten mutlak konuma geçti, kaynağı burada tekrarlamaya
 * gerek kalmadı.
 */
export const CANVAS_PADDING = {
  top: 56 / 1024,
  right: 92 / 1366,
  bottom: 40 / 1024,
  left: 36 / 1366,
} as const;

/**
 * Pencere kutusunun en-boy oranı (G3, contract §7e). Tasarımın referans
 * çerçevesi 320px genişlik / 250px gövde yüksekliğinde çizilmişti (satır
 * 111, 130). Bu oran gerçek bir ölçüden değil, tasarımın görsel oranından
 * geliyor — `windowBox` ile birlikte DEV kararı.
 *
 * **Pencere kutusu ölçekli DEĞİLDİR** (contract §7e: "pencereler birbirine
 * göre ölçeklenmez"). Girilen yükseklikler kutunun boyunu değiştirmez;
 * gerçek oran yalnız pencerenin İÇİNDE, parça genişlikleri arasında
 * uygulanır (F0-5). G5b'de yükseklik verisi geldi ama bu kural değişmedi.
 *
 * **Payda G5b'de 250 → 340 oldu.** 250 tasarımın yalnız GÖVDE yüksekliğiydi;
 * oysa oran kutunun tamamına uygulanıyor ve kutu gövdenin üstünde toplam
 * genişlik etiketini (~30), sayı satırını (`NUMBER_ROW_HEIGHT`) ve üst kenar
 * parçalarını (11) da taşıyor. Gövde yüksekliği 250 sayılınca bu üç şerit
 * gövdenin payından yeniyordu ve cihazda pencere basık çıkıyordu (G5b
 * doğrulamasında görüldü). 340 = 30 + 49 + 11 + 250, tasarımın kendi
 * şeritlerinin toplamı.
 *
 * Pay 320 değil 390: `windowBox` artık yükseklik sütununu da kapsıyor.
 *
 * Sütunun kendi genişliği burada DEĞİL, `HeightColumn`da
 * (`HEIGHT_COLUMN_WIDTH`) tanımlıdır ve bilinçli olarak **oran değil sabit
 * dp**'dir: içinde F0-10'un 44dp dokunma hedefi var, o hedef ekran
 * genişliğiyle küçülemez. `WindowFrame` çizim alanını `boxWidth` eksi o
 * sabit olarak hesaplar — oranla bölseydi dar tablette sütun ölçü kutusunu
 * taşırdı.
 */
export const WINDOW_BOX_ASPECT_RATIO = 390 / 340;

/**
 * Seçim çerçevesinin kutu kenarlarından taşma payı (G5a, contract §7l-3) —
 * tasarımdan (`Perde Olcu Ekrani.dc.html` satır 234:
 * `left:-20px;top:-40px;right:-20px;bottom:-30px`, 400px genişlikli referans
 * kutuda). Pay ASİMETRİK, tek bir sabit yanlış olurdu. Kural 7 (piksel
 * sabitli yerleşim yok): oran olarak tutulur, `boxWidth` ile çarpılır.
 *
 * Burada tanımlı — `WindowFrame` çerçeveyi ÇİZMEK için, `windowLayoutGeometry`
 * ise "Pencere Ekle" sonrası yeni pencereyi görüntüye getirmek (`scrollToRevealWindow`,
 * G10g-3, contract §7m) için kullanıyor: kaydırma hesabı seçim payını DAHİL
 * etmeli, yoksa çerçeve görüntü alanının kenarında kırpık kalabilir.
 */
export const SELECTION_INSET_RATIO = {
  left: 20 / 400,
  right: 20 / 400,
  top: 40 / 400,
  bottom: 30 / 400,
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
  /**
   * Müşteri ekranlarındaki dokunulabilir satır yüksekliği: arama kutusu,
   * filtre çipleri, "Yeni Müşteri" kutusunun metin alanları — üçü de
   * contract §7a/§7a-3'te aynı "yükseklik 56" değerini tekrarlıyor
   * (dağılma sinyali: aynı magic number 2+ yerde → adlandırılmış sabit).
   */
  fieldHeight: 56,
} as const;

/**
 * Sol/sağ panel tutamağı (G10e, contract §7m) — tasarım `handleStyle`: `36x56`,
 * `top:16px`. Tek kaynak burada: `PanelHandle` kendi konumunu, `CanvasHeader`
 * kendi iç boşluğunu (aşağıdaki `CANVAS_HEADER_HANDLE_CLEARANCE`) bundan
 * türetiyor — iki dosyada ayrı `36` sabiti tutulursa biri değişince öbürü
 * unutulur (G10g-2'nin kök nedeni tam olarak buydu: tutamak genişliği
 * `CanvasHeader`in iç boşluğuna hiç yansımıyordu).
 */
export const PANEL_HANDLE = {
  width: 36,
  height: 56,
  top: 16,
} as const;

/**
 * Tuval başlığının (`CanvasHeader`) tutamak tarafındaki iç boşluğu (G10g-2,
 * contract §7m): "tutamağın başlığa taşan genişliği + 16". Panel AÇIKKEN
 * tutamak panel/tuval sınırında ortalanır (`PanelHandle`), yarısı
 * (`width / 2`) tuval tarafına taşar; KAPALIYKEN tutamağın TAMAMI tuval
 * tarafındadır (tasarımdan sapma: kapalı tutamak tamamen ekranda kalır,
 * bkz. `PanelHandle` JSDoc'u). 16dp pay tutamağın kendi kenarından sonra
 * bırakılan nefes payı — tasarımın "Ölçüler cm" için kullandığı
 * `padding-right:34px` (satır 94) açık durumdaki 18'lik taşmaya bu payla
 * denk düşüyor (18+16=34), kuralı doğruluyor.
 */
export const CANVAS_HEADER_HANDLE_CLEARANCE = {
  open: PANEL_HANDLE.width / 2 + 16,
  closed: PANEL_HANDLE.width + 16,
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

/**
 * Ekranın dibine değen bir ögenin TASARIM boşluğuna, cihazın alt güvenli alan
 * (bottom safe-area inset) payını ekler.
 *
 * Kök neden (Sipariş Akışı contract §12a, PM cihaz taraması 2026-10-01):
 * `android/gradle.properties`'te `edgeToEdgeEnabled=true` — uygulama tüm
 * ekranı kaplıyor, sistem gezinme çubuğunun (SM-X210'da 3 tuşlu, kalıcı,
 * 64 px/30 dp) altında kalan payı KENDİSİ uygulamak zorunda, uygulamıyordu.
 * `react-native-safe-area-context` zaten bağımlılıktaydı (`~5.6.0`), hiç
 * ÇAĞRILMAMIŞTI.
 *
 * **Tek fonksiyon** — ekranın dibine değen her öge (rail kullanıcı bloğu,
 * "+ Oda Ekle", zoom kutusu, Hızlı Ölçü'nün kaydırma alanı) BUNU çağırır;
 * üç/dört yerde elle ölçülmüş ayrı bir piksel sabiti YAZILMAZ (contract
 * §12a: "üç noktaya paddingBottom serpiştirilmesin... üç belirti, tek kök
 * neden, tek düzeltme"). Çağıran component `useSafeAreaInsets().bottom`u
 * okur, kendi TASARIM boşluğuyla birlikte bu fonksiyona verir — zemin
 * (arka plan rengi) kapsayıcısının tam boyunu doldurmaya devam eder, yalnız
 * İÇERİK bu kadar yukarı çekilir (padding arka planı KESMEZ), bu yüzden sağ
 * özellik panelinin dibe uzanma kuralı (contract §10l/2) bozulmaz.
 *
 * `insetBottom` cihazda hiçbir zaman negatif olmamalı ama savunma amaçlı
 * `0`'a kırpılır (kural: sınır durumu eksikse tamamla).
 */
export function withBottomInset(designPadding: number, insetBottom: number): number {
  return designPadding + Math.max(insetBottom, 0);
}

/**
 * Sistem gezinme çubuğu ile ekran içeriği arasındaki sabit boşluk (dp, Teslim X).
 * Sol menülü ekranlarda (`AppShell`) ve Sipariş Özeti / Sözleşme kökünde
 * `withBottomInset(SCREEN_BOTTOM_GAP, insets.bottom)` olarak uygulanır; tablo ve
 * kartlar çubuğa bitişik görünmesin diye.
 */
export const SCREEN_BOTTOM_GAP = 16;

/**
 * Marka rozeti oranları (Marka Rozeti contract §2) — sabit piksel yok (kural 7).
 * `railWidthRatio`/`railBottomGapRatio`: sol menü genişliğine oran (taslakta
 * 396 px menüde 176 px rozet → ~%44). `railMinWidthRatio`: bunun altına
 * küçülecekse rozet gizlenir (okunmaz hâle gelen minik rozet göstermekten iyi).
 * `watermarkSizeRatio`/`watermarkOpacity`: boş ekran silüeti, içerik alanının
 * kısa kenarına oran, %7 opaklık.
 */
export const BRAND_BADGE = {
  railWidthRatio: 0.44,
  railBottomGapRatio: 0.08,
  railMinWidthRatio: 0.24,
  watermarkSizeRatio: 0.25,
  watermarkOpacity: 0.07,
  /** Silüet ile boş ekran metni arası: alanın kısa kenarına oran. */
  watermarkGapRatio: 0.04,
} as const;

/**
 * Sol menü rozetinin kenarı. `railWidth` menünün tam genişliği, `freeHeight`
 * menü öğelerinin altında kalan boş yükseklik. Önce tam boy denenir; yer
 * yetmiyorsa kalan yüksekliğe (alt boşluk düşülerek) küçülür; o da asgari
 * boyutun altındaysa `null` (rozet gizlenir). Menü öğeleri bu hesaba göre
 * asla itilmez: rozet yalnız KALAN boşluğa oturur.
 */
export function railBadgeSize(railWidth: number, freeHeight: number): number | null {
  if (railWidth <= 0 || freeHeight <= 0) return null;
  const gap = railWidth * BRAND_BADGE.railBottomGapRatio;
  const full = railWidth * BRAND_BADGE.railWidthRatio;
  const fitting = Math.min(full, freeHeight - gap);
  return fitting >= railWidth * BRAND_BADGE.railMinWidthRatio ? fitting : null;
}

/** Sol menü logo yuvasının asgari ve azami kenarı (dp). */
export const RAIL_LOGO_MIN = 56;
export const RAIL_LOGO_MAX = 96;

/** Sol menü logo yuvasının kenarı: menü genişliğinin %40ı, [56, 96] arasına sıkıştırılmış; ölçülmediyse (0) asgari. */
export function railLogoSize(railWidth: number): number {
  if (railWidth <= 0) return RAIL_LOGO_MIN;
  return Math.min(RAIL_LOGO_MAX, Math.max(RAIL_LOGO_MIN, railWidth * 0.4));
}

/** Logo kutusunun iç payı: kutu kenarının %8i (Teslim Revize AL3b), her kenardan. Kırpılan logo kutuya/yuvarlak köşeye değmesin. */
export const LOGO_INSET_RATIO = 0.08;

/** Logo kutusunun her kenardan iç payı. Logo yokken (baş harf) kullanılmaz. */
export function logoInset(boxSize: number): number {
  return boxSize <= 0 ? 0 : boxSize * LOGO_INSET_RATIO;
}

/** Logonun çizileceği kenar: kutu eksi iki yan pay. */
export function logoInnerSize(boxSize: number): number {
  return Math.max(0, boxSize - 2 * logoInset(boxSize));
}

/** Boş ekran silüetinin kenarı: içerik alanının kısa kenarı × oran. */
export function watermarkSize(containerWidth: number, containerHeight: number): number {
  if (containerWidth <= 0 || containerHeight <= 0) return 0;
  return Math.min(containerWidth, containerHeight) * BRAND_BADGE.watermarkSizeRatio;
}
