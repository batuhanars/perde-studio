/**
 * Faz 0 veri modeli — isterler §5 hiyerarşisinin ölçü tuvaline düşen parçası.
 *
 * Kapsam kasıtlı olarak dar: Faz 0 sadece Ölçü Ekranı'nı (F0-1…F0-11) kapsıyor.
 * `musteri`, `siparis`, `kumas`, fiyat ve birim alanları Faz 1'in işi; buraya
 * şimdiden konmuyor. Veri RAM'de durur, kalıcılık yok.
 *
 * İsimlendirme: kod baştan sona İngilizce (contract §2b), `ProductType`
 * değerleri hariç — onlar ustanın esnaf terimi, çevrilmez.
 */

/**
 * Ölçü değeri, **santimetre** cinsinden.
 *
 * `null` = ölçü henüz girilmedi; ekranda `?` olarak görünür (F0-6).
 * `0` bunun yerine geçmez — `0` "sıfır santim" demektir ve geçerli bir ölçü değildir.
 * Tuş takımının "Sil" tuşu alanı `null`'a döndürür, `0`'a değil.
 *
 * Santim tek doğru birim: ustanın kağıdı santim cinsinden (96 · 180 · 93 · 255).
 * Tuş takımındaki cm/mt geçişi yalnız **giriş** kolaylığıdır; girilen değer
 * santime çevrilip öyle saklanır, metre burada saklanmaz.
 */
export type Measurement = number | null;

/** Pencere şablonu (F0-2). "Kavisli" burada yok — o bir şablon değil, işaret. */
export type TemplateType =
  | 'straight'
  | 'balconyDoor'
  | 'stepped'
  | 'corner'
  | 'blank';

/** Pencereye düşen işaretler (isterler §5). */
export type MarkType = 'curve' | 'notch' | 'radiatorGap' | 'sill';

/** Ürün katmanı tipi (F0-8). ustanın esnaf terimi — çevrilmez (contract §2b). */
export type ProductType = 'tul' | 'fon' | 'stor' | 'plise' | 'kornis' | 'toplama';

/**
 * Genişlik parçası (F0-3). Toplam genişlik **saklanmaz**, parçalardan türetilir —
 * kağıttaki parantez içi sayı hesaplanan değerdir.
 */
export interface WidthSegment {
  id: string;
  sortIndex: number;
  /** Ustanın verdiği isim; yoksa arayüz "Parça 1" diye sıradan üretir. */
  name: string | null;
  width: Measurement;
}

/**
 * Yükseklik, **parça başına ayrı** girilir (F0-4) — zemin düz olmadığı için tek
 * "boy" alanı yok. Her nokta bir genişlik parçasına bağlıdır.
 */
export interface HeightPoint {
  id: string;
  segmentId: WidthSegment['id'];
  height: Measurement;
}

export interface Mark {
  id: string;
  type: MarkType;
}

/**
 * Ürün katmanının pencere üzerindeki konumu (F0-9) — **tek model**.
 *
 * Jenerik "sol kanat / orta / sağ kanat" isimleri kullanılmaz; seçenekler
 * pencerenin gerçek parçalarından üretilir. Konum tek seçimdir (tasarım
 * doğrulaması: `s.pos` tek değer tutuyor, çoklu seçim yok).
 */
export type ProductPosition =
  | { kind: 'fullWidth' }
  | { kind: 'segment'; segmentId: WidthSegment['id'] };

/**
 * Ürün katmanı (F0-8, F0-9). Faz 0'da fiyat, kumaş, miktar ve birim YOK —
 * bunlar Faz 1'in işi (isterler F0 kapsam listesi: "Faz 0'da OLMAYACAK …
 * fiyat … kumaş kataloğu").
 *
 * `position` **`null` olabilir** (G6, contract §7i): katmanın bağlı olduğu
 * genişlik parçası silinirse konum referansı boşalır. Katman silinmez ve
 * konumu tahmin edilmez — isterler §5'in kendi kuralı `NULL = "?"`. Ekranda
 * kehribar `?` görünür ve katman tuvale ÇİZİLMEZ (nereye çizileceği
 * bilinmiyor).
 */
export interface ProductLayer {
  id: string;
  type: ProductType;
  position: ProductPosition | null;
}

/**
 * Pencerenin tuvaldeki konumu (F0'da yeni, G10f — contract §7m). **Pencere
 * kutusu genişliği biriminde** (`x: 1` = bir kutu boyu sağa), tuval
 * içeriğinin sol üst köşesinden (iç boşluk sonrası) ölçülür — dp/px
 * SAKLANMAZ (kural 7): farklı çözünürlükteki bir tablette aynı yerleşim
 * çıksın diye. Sürükleyerek taşıma dışında değer üretilmez; yeni pencere
 * `nextWindowPosition`ten gelir (`src/domain/window.ts`).
 */
export interface CanvasPosition {
  x: number;
  y: number;
}

export interface Window {
  id: string;
  sortIndex: number;
  templateType: TemplateType;
  widthSegments: WidthSegment[];
  heightPoints: HeightPoint[];
  marks: Mark[];
  productLayers: ProductLayer[];
  canvasPosition: CanvasPosition;
}

/** Oda (F0-1). `name` ustanın kısaltması: S1, S.O, M, B.Ç.O … */
export interface Room {
  id: string;
  sortIndex: number;
  name: string;
  windows: Window[];
}
