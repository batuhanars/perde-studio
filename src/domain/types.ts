/**
 * Faz 0 veri modeli — isterler §5 hiyerarşisinin ölçü tuvaline düşen parçası.
 *
 * Kapsam kasıtlı olarak dar: Faz 0 sadece Ölçü Ekranı'nı (F0-1…F0-11) kapsıyor.
 * `musteri`, `siparis`, `kumas`, fiyat ve birim alanları Faz 1'in işi; buraya
 * şimdiden konmuyor. Veri RAM'de durur, kalıcılık yok.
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
export type Olcu = number | null;

/** Pencere şablonu (F0-2). "Kavisli" burada yok — o bir şablon değil, işaret. */
export type SablonTipi =
  | 'duz'
  | 'balkon_kapili'
  | 'kademeli'
  | 'kose'
  | 'serbest';

/** Pencereye düşen işaretler (isterler §5). */
export type IsaretTipi = 'kavis' | 'centik' | 'kalorifer_payi' | 'esik';

/** Ürün katmanı tipi (F0-8). */
export type UrunTipi = 'tul' | 'fon' | 'stor' | 'plise' | 'kornis' | 'toplama';

/**
 * Genişlik parçası (F0-3). Toplam genişlik **saklanmaz**, parçalardan türetilir —
 * kağıttaki parantez içi sayı hesaplanan değerdir.
 */
export interface GenislikParcasi {
  id: string;
  sira: number;
  /** Ustanın verdiği isim; yoksa arayüz "Parça 1" diye sıradan üretir. */
  ad: string | null;
  genislik: Olcu;
}

/**
 * Yükseklik, **parça başına ayrı** girilir (F0-4) — zemin düz olmadığı için tek
 * "boy" alanı yok. Her nokta bir genişlik parçasına bağlıdır.
 */
export interface YukseklikNoktasi {
  id: string;
  parcaId: GenislikParcasi['id'];
  yukseklik: Olcu;
}

export interface Isaret {
  id: string;
  tip: IsaretTipi;
}

/**
 * Ürün katmanının pencere üzerindeki konumu (F0-9) — **tek model**.
 *
 * Jenerik "sol kanat / orta / sağ kanat" isimleri kullanılmaz; seçenekler
 * pencerenin gerçek parçalarından üretilir. Konum tek seçimdir (tasarım
 * doğrulaması: `s.pos` tek değer tutuyor, çoklu seçim yok).
 */
export type UrunKonumu =
  | { tip: 'tam_genislik' }
  | { tip: 'parca'; parcaId: GenislikParcasi['id'] };

/** Ürün katmanı (F0-8, F0-9). Faz 0'da fiyat, kumaş ve miktar YOK. */
export interface UrunKatmani {
  id: string;
  tip: UrunTipi;
  konum: UrunKonumu;
}

export interface Pencere {
  id: string;
  sira: number;
  sablonTipi: SablonTipi;
  genislikParcalari: GenislikParcasi[];
  yukseklikNoktalari: YukseklikNoktasi[];
  isaretler: Isaret[];
  urunKatmanlari: UrunKatmani[];
}

/** Oda (F0-1). `kod` ustanın kısaltması: S1, S.O, M, B.Ç.O … */
export interface Oda {
  id: string;
  sira: number;
  kod: string;
  pencereler: Pencere[];
}
