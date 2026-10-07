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

/** Ürün katmanı tipi (F0-8). ustanın esnaf terimi — çevrilmez (contract §2b). */
export type ProductType = 'tul' | 'fon' | 'stor' | 'plise' | 'kornis' | 'toplama';

/** Parçanın tipi. Kapı ayrı tip DEĞİL — perdeci için o da bir cam (Ölçü Modeli v2, §2). */
export type SegmentKind = 'wall' | 'glass';

/** Pencerenin hangi kenarı — yükseklik (sol/sağ) ve fon tarafı için ortak. */
export type CurtainSide = 'left' | 'right';

/**
 * Genişlik parçası (F0-3). Toplam genişlik **saklanmaz**, parçalardan türetilir —
 * kağıttaki parantez içi sayı hesaplanan değerdir.
 *
 * Perdeci pencereyi kağıtta Duvar–Cam–Duvar dizisi olarak ölçer; etiket tipten
 * türer (`segmentLabel`), serbest ad yoktur.
 */
export interface WidthSegment {
  id: string;
  sortIndex: number;
  kind: SegmentKind;
  width: Measurement;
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
  widthSegments: WidthSegment[];
  /** Sol kenarın yüksekliği. Zemin/tavan düz olmadığı için sağdan ayrı girilir (F0-4). */
  leftHeight: Measurement;
  rightHeight: Measurement;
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
