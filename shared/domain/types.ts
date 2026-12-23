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

import type { DikeyStorOptions, FonOptions, GuneslikOptions, JaluziOptions, KatlamaOptions, PliseOptions, StorOptions, TulOptions, TulStorOptions, ZebraOptions } from './productOptions';
import type { MechanicalProductType, PairPart, ProductType } from './productTypes';
import type { SupplyStatus } from './supplyStatus';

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

/**
 * Ustanın esnaf terimi — çevrilmez (CLAUDE.md §2b). Tip listesinin tek kaynağı
 * `productTypes.ts` (Teslim Revize L1); burada yalnız yeniden dışa açılır.
 */
export type { MechanicalProductType, PairPart, ProductType };

/**
 * Ürünün miktar birimi: tül/fon/güneşlik metre, mekanikler m² (Fiyat contract F6), türer.
 * Rustikte `mt` ya da `adet`, katmanda saklanır (`Pricing.unit`, Teslim Revize H4).
 */
export type QuantityUnit = 'mt' | 'm2' | 'adet';
/** Rustiğin seçebildiği birimler (H4). */
export type RustikUnit = 'mt' | 'adet';
/** Katalog kaydının birimi; `adet` korniş/aksesuar turu için ayrıldı. */
export type FabricUnit = 'mt' | 'm2' | 'adet';

/**
 * Her ürün katmanının fiyat alanları (Fiyat contract §4a). Hepsi `null` doğar,
 * `quantityManual` `false`. Fiyat = miktar × birim fiyat (F1); tutar saklanmaz,
 * `lineTotal`dan türer. `quantity` otomatik modda (`quantityManual = false`)
 * store tarafından önerilen miktarla yeniden yazılır (F4).
 */
export interface Pricing {
  fabricId: string | null;
  /**
   * Seçilen perde türü (Teslim Revize V2; bu turda yalnız jaluzi). `null` = tür yok. Tür seçilince fiyatı
   * `unitPrice`a KOPYALANIR (F5); tür sonradan değişse ya da arşivlense satır bozulmaz. Tür seçiliyken
   * `fabricId` yalnız bilgidir, fiyatı değiştirmez.
   */
  variantId: string | null;
  /** Yalnız tül ve fonda anlamlı; diğerlerinde hep `null`. */
  pleatTypeId: string | null;
  /** Metre ya da m². */
  quantity: number | null;
  quantityManual: boolean;
  /** TL. Kumaş seçilince katalogdan kopyalanır (F5). */
  unitPrice: number | null;
  /**
   * Miktar birimi. Rustikte (H4) kayıt seçilince katalogdan kopyalanır, kayıt yokken `'mt'`.
   * Diğer ürünlerde (Revize R) alan YOKSA ya da `null` ise ürünün varsayılan birimi (`quantityUnit`);
   * yalnız kayıt varsayılandan farklı birimdeyse dolu (birim fiyat gibi kopyalanır, sonradan katalogda
   * değişse katman bozulmaz). Okuma `layerQuantityUnit(layer)` ile.
   */
  unit?: QuantityUnit;
}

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
  /** Perdecinin ölçüye düştüğü not (§3h); boşsa `null`, `""` saklanmaz. Eksik ölçü sayımına girmez. */
  note: string | null;
}

/**
 * Her ürün katmanının ortak alanları (Teslim Revize B, B-a). `included`
 * (Siparişe dahil): kapalı ürünün fiyatı görünür ama toplama, eksik ölçü
 * sayımına, föye ve sözleşmeye girmez; okuma `isIncluded(layer)` ile yapılır.
 */
export interface LayerBase {
  /** Siparişe dahil mi (B-g). `true` doğar. */
  included: boolean;
  /** Ürün durumu (Teslim Revize AK): `not_ordered` doğar. Belgeye basılmaz, fiyatı etkilemez. */
  supplyStatus: SupplyStatus;
  /** Sipariş tarihi (Ürün Takibi UT1): yalnız sunucu yazar, istemci okur; push'a ve satır farkına girmez. */
  supplyOrderedAt: string | null;
  /**
   * Ek kalemler (Teslim Revize L6): motor, ek parça gibi katmana bağlı ayrı fiyatlı satırlar.
   * Boş dizi = yok. Tutar `layerTotal`da katmanın tutarına eklenir.
   */
  addons: LayerAddon[];
}

/**
 * Katmana bağlı ek kalem (L6): ad, birim, miktar × birim fiyat. `source` `drive`
 * ise motor/otomasyon seçiminin kurduğu satırdır (seçim kalkınca silinir), `option` ise süs seçeneğinin
 * (Bordür, Saçak, Bulyon, Kurdele; Revize V3) kurduğu satırdır (seçenek kapanınca silinir),
 * `manual` ise ustanın eklediği, `variant` ise tür farkıdır (Teslim Revize AN: jaluzi/plise türünün katalog fiyatının
 * üstüne eklenen farkı; tür değişince silinip yenisi açılır). Miktar/fiyat boş `null`dur.
 */
export interface LayerAddon {
  id: string;
  name: string;
  unit: QuantityUnit;
  quantity: number | null;
  unitPrice: number | null;
  source: 'manual' | 'drive' | 'option' | 'variant';
  /** Ürün durumu (Teslim Revize AK). */
  supplyStatus: SupplyStatus;
  /** Sipariş tarihi (Ürün Takibi UT1), yalnız sunucu yazar. */
  supplyOrderedAt: string | null;
}

/** Ek kalem formunun girdisi (L6): kimlik, kaynak ve durumu store verir (elle eklenen `manual`, `not_ordered`). */
export type LayerAddonInput = Omit<LayerAddon, 'id' | 'source' | 'supplyStatus' | 'supplyOrderedAt'>;

/**
 * Tülün ölçüsü İSTEĞE BAĞLI (§3g-4/1): perdeci tülü ölçmediğini söylemişti
 * (genişlik = pencere toplamı, yükseklik = tavan-taban), ama sahibi ölçü
 * alanı istedi. İkisi de `null` doğar; geçerli genişlik `effectiveWidth`
 * (`width ?? totalWidth`). **Eksik ölçü sayımına girmez** (§2b).
 */
export interface TulLayer extends LayerBase {
  id: string;
  type: 'tul';
  width: Measurement;
  height: Measurement;
  pricing: Pricing;
  /** Perdecinin ölçüye düştüğü not (§3h); boşsa `null`, `""` saklanmaz. Eksik ölçü sayımına girmez. */
  note: string | null;
  /** Seçenekler (L4): toplama yönü. Kaydedilmemişse varsayılan. */
  options: TulOptions;
}

export interface FonLayer extends LayerBase {
  id: string;
  type: 'fon';
  side: CurtainSide;
  /**
   * Fonun kökünün durduğu yer (Teslim Revize M6): `null` = pencere kenarı (sol fon sol kenara, sağ fon sağ kenara
   * yaslı); dolu = aynı penceredeki bir duvar parçasının id'si ("Orta" fon): fon o duvarın ortasına yaslı, `left`
   * sağa, `right` sola açılır. Duvar silinir ya da cama çevrilirse `null`a döner.
   */
  segmentId: string | null;
  width: Measurement;
  height: Measurement;
  pricing: Pricing;
  /** Perdecinin ölçüye düştüğü not (§3h); boşsa `null`, `""` saklanmaz. Eksik ölçü sayımına girmez. */
  note: string | null;
  /** Seçenekler (L4): renk, toplama, bordür, saçak, bulyon. */
  options: FonOptions;
}

/**
 * Güneşlik (Fiyat contract F8): tül gibi bütün pencere genişliğinde, ölçüsü
 * isteğe bağlı (eksik sayımına girmez), pilesizdir. Tül gibi bir pencerede
 * birden çok olabilir (Teslim Revize B, B-b).
 */
export interface GuneslikLayer extends LayerBase {
  id: string;
  type: 'guneslik';
  width: Measurement;
  height: Measurement;
  pricing: Pricing;
  /** Perdecinin ölçüye düştüğü not (§3h); boşsa `null`, `""` saklanmaz. Eksik ölçü sayımına girmez. */
  note: string | null;
  /** Seçenekler (Revize AQ): yalnız perde rengi. */
  options: GuneslikOptions;
}

/**
 * Rustik (Teslim Revize B, B-d; H2): perdenin değil pencerenin kornisi, aynı
 * penceredeki tül, fon ve güneşliklerden bir ya da birkaçı ona asılır (`attachedLayerIds`).
 * Bir perde en çok bir rustikte; pencerede birden çok rustik olabilir. `width` =
 * uzunluk, ELLE girilir (H3: pencere toplamından ön değer yok); yükseklik yok.
 * Ölçüsü isteğe bağlı, eksik ölçü sayımına girmez. Fiyatı katalogdan
 * (metre ya da adet fiyatı); pile ve pay yok.
 */
export interface RustikLayer extends LayerBase {
  id: string;
  type: 'rustik';
  /** Uzunluk (cm). */
  width: Measurement;
  /**
   * Asılı olduğu perdelerin (aynı penceredeki tül, fon ve güneşlik) idleri. Sıra anlamsız:
   * etiket pencere sırasından okunur (`productLayerLabels`). Boş = "perde seçilmemiş".
   */
  attachedLayerIds: string[];
  pricing: Pricing;
  /** Perdecinin ölçüye düştüğü not (§3h); boşsa `null`, `""` saklanmaz. Eksik ölçü sayımına girmez. */
  note: string | null;
}

/**
 * Duvar kağıdı (Teslim Revize L2): pencereye bağlı düz panel, parçaya bağlı değil,
 * pencere başına sınır yok. Ölçüsü (genişlik × yükseklik) eksik ölçü sayımına girer.
 * Birimi m², önerilen miktar genişlik × yükseklik / 10000.
 */
export interface DuvarKagidiLayer extends LayerBase {
  id: string;
  type: 'duvar_kagidi';
  width: Measurement;
  height: Measurement;
  pricing: Pricing;
  /** Perdecinin ölçüye düştüğü not (§3h); boşsa `null`, `""` saklanmaz. Eksik ölçü sayımına girmez. */
  note: string | null;
}

/** Mekaniklerin ortak alanları (stor, dikey stor, zebra, tül stor, jaluzi, plise, katlama). Soldan sağa sıra = `productLayers` içindeki sıraları. */
interface MechanicalBase extends LayerBase {
  id: string;
  width: Measurement;
  height: Measurement;
  pricing: Pricing;
  /** Perdecinin ölçüye düştüğü not (§3h); boşsa `null`, `""` saklanmaz. Eksik ölçü sayımına girmez. */
  note: string | null;
  /**
   * Takıldığı cam (§2a/9, §3j/1): aynı penceredeki bir `glass` parçanın `id`si.
   * `null` YALNIZ pencerede hiç cam yokken (mekanik gövdeye çizilir).
   */
  segmentId: string | null;
  /** Zincir yönü (B-f); isteğe bağlı, boşsa `null`. Eksik ölçü sayımına girmez. */
  chainSide: CurtainSide | null;
  /**
   * Bitişik bölme çifti (L3): çiftli plise ve tül stor tek karede iki katmandır, her biri
   * kendi ölçüsü/kataloğu/fiyatı/notu/"Siparişe dahil"i ile. İkisi AYNI `pairId`yi taşır;
   * tek katmanda ikisi de `null`. `pairPart`: `upper`/`lower` (plise), `tul`/`stor` (tül stor).
   */
  pairId: string | null;
  pairPart: PairPart | null;
}

export interface StorLayer extends MechanicalBase {
  type: 'stor';
  options: StorOptions;
}

export interface DikeyStorLayer extends MechanicalBase {
  type: 'dikey_stor';
  options: DikeyStorOptions;
}

export interface ZebraLayer extends MechanicalBase {
  type: 'zebra';
  options: ZebraOptions;
}

/**
 * Tül stor: her zaman çift (`tul` + `stor` bölmeleri). Çalışma şekli ve yön TEKtir (Revize AE): başlangıç
 * bölmesinde (`pairPart: 'tul'`) saklanır, stor bölmesi okumaz.
 */
export interface TulStorLayer extends MechanicalBase {
  type: 'tul_stor';
  options: TulStorOptions;
}

export interface JaluziLayer extends MechanicalBase {
  type: 'jaluzi';
  options: JaluziOptions;
}

export interface PliseLayer extends MechanicalBase {
  type: 'plise';
  options: PliseOptions;
}

/** Katlama perde (Teslim Revize BM): cama takılan, pilesiz, tek parça (çift bölmesi yok). */
export interface KatlamaLayer extends MechanicalBase {
  type: 'katlama';
  options: KatlamaOptions;
}

/** Cama bağlanan, kendi kutusunu isteyen ürünler. */
export type MechanicalLayer = StorLayer | DikeyStorLayer | ZebraLayer | TulStorLayer | JaluziLayer | PliseLayer | KatlamaLayer;

/**
 * Ürün katmanı (F0-8, Ölçü Modeli v2 §2). Ürünün ölçüsü pencereden
 * türetilmez, elle girilir (CLAUDE.md kural 4); parçaya bağlı değildir,
 * parça silmek ürünü etkilemez. Fiyat alanları `pricing`te (Fiyat contract §4a).
 */
export type ProductLayer = TulLayer | FonLayer | GuneslikLayer | RustikLayer | DuvarKagidiLayer | MechanicalLayer;

/**
 * Notun bağlandığı hedef (§3h): pencerenin kendisi, bir genişlik parçası ya da
 * bir ürün katmanı. Sipariş başlığındaki genel `note` (F1-4) AYRI bir alan.
 */
export type NoteTarget =
  | { kind: 'window' }
  | { kind: 'segment'; segmentId: string }
  | { kind: 'product'; layerId: string };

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
  /** Perdecinin ölçüye düştüğü not (§3h); boşsa `null`, `""` saklanmaz. Eksik ölçü sayımına girmez. */
  note: string | null;
}

/** Oda (F0-1). `name` ustanın kısaltması: S1, S.O, M, B.Ç.O … */
export interface Room {
  id: string;
  sortIndex: number;
  name: string;
  windows: Window[];
}
