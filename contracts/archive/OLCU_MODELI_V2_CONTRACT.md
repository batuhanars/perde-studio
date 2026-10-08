# Ölçü Modeli v2 Contract — Duvar/Cam parçaları, ürün başına ölçü

> **Açıldı:** 2026-10-07 · **Statü:** KAPANDI, arşivde (2026-10-08, son tur F2 `4642bc3`) · **Tur E eklendi:** 2026-10-08 (§3i)
> **Arşivde ama kararları yürürlükte** (veri tipleri, invariant'lar, ekran davranışı).
> Sonraki iş: `contracts/KALICILIK_SQLITE_CONTRACT.md`.
> **Kaynak:** sahibinin 2026-10-07 dükkân görüşmesi (perdeciyle ölçü ekranı
> konuşuldu) + aynı gün sahibinin soru-cevabı. Kâğıt fotoğrafları:
> `knowledge/projects/perde-app/gorseller/2026-10-07-*.jpg`.
> **Kaynak sırası (çelişkide üstteki kazanır):**
> 1. Bu contract (isterler belgesi aynı gün buna göre güncellendi: F0-2, F0-3,
>    F0-4, F0-8, F0-9, F1-3, §5)
> 2. `contracts/FAZ0_CONTRACT.md` §7b…§7n — **bu contract'ın değiştirmediği**
>    her ölçü ekranı kararı geçerli (tuş takımı, `parseNum`, `?`, zoom, geri al,
>    pencere sürükleme, oda listesi, 44pt dokunma hedefi …)
> 3. `contracts/SIPARIS_AKISI_CONTRACT.md` — §10 (Tur 2, Hızlı Ölçü) bu
>    contract'la **geçersiz**; geri kalanı geçerli.
>
> Dev session bu belgeyi tek doğruluk kaynağı kabul eder. Burada yazmayan bir
> karar gerekiyorsa **durur, PM'e döner** — kendisi seçmez.

---

## 1. Neden — ne değişti

Perdeci kâğıtta pencereyi **Duvar–Cam–Duvar** dizisi olarak ölçüyor (D-C-D,
D-C-C-D, D-C-D-C-D … sırayı her evde kendisi kurar), her parçanın yalnız
genişliğini yazıyor. Yükseklik pencere başına **tek**, ama sol ve sağ kenar
farklı çıkabildiği için iki değer. Perdelerin ölçüsü pencereden türetilmiyor:
perdeci her fonun, storun ölçüsünü **kendisi yazıyor**.

Bugünkü kod buna üç yerde uymuyor:

| Bugün (Faz 0) | Olması gereken |
|---|---|
| Parçanın tipi yok, adı serbest ("Parça 1") | Her parça `wall` ya da `glass` |
| Her parçanın kendi yüksekliği (`HeightPoint`) | Pencerenin `leftHeight` + `rightHeight`i |
| Ürünün ölçüsü yok, konumu `fullWidth` / `segment` | Ürünün kendi `width` + `height`i; fon sol/sağ, mekanikler soldan sağa dizi |

Ayrıca **kalkanlar** (sahibi kararı 2026-10-07):

- **Hızlı Ölçü ve mod seçimi.** Sipariş oluşunca soru sorulmadan ölçü ekranı açılır.
- **Pencere şablonları** (`straight`, `balconyDoor`, `stepped`, `corner`, `blank`).
  Balkon kapısı perdecinin gözünde de bir cam; ayrı tip yok.
- **İşaretler** (`curve`, `notch`, `radiatorGap`, `sill`). Görüşmede hiç geçmedi.
- **`kornis` ve `toplama`** ürün tipleri.

Veri RAM'de duruyor, **göç (migration) yok**: eski tipler silinir, uyumluluk
katmanı yazılmaz.

**Neden SQLite'tan önce:** şema bu modelle yazılmalı. Eski modelle yazılsaydı
`yukseklik_noktasi`, `isaret`, `sablon_tipi` diske dondurulurdu.

---

## 2. Veri tipleri — MİMARİ, KİLİTLİ

`src/domain/types.ts` bu hâle gelir. Önce tip, sonra ekran.

```ts
export type Measurement = number | null;            // değişmedi

/** Parçanın tipi. Kapı ayrı tip DEĞİL — perdeci için o da bir cam. */
export type SegmentKind = 'wall' | 'glass';

export interface WidthSegment {
  id: string;
  sortIndex: number;
  kind: SegmentKind;
  width: Measurement;
}
// `name` alanı KALKAR. Etiket tipten türer (§3c).
// `note: string | null` Tur D'de eklenir (§3h).

/** Ustanın esnaf terimi — çevrilmez (CLAUDE.md §2b). */
export type ProductType = 'tul' | 'fon' | 'stor' | 'jaluzi' | 'plise';
export type MechanicalProductType = 'stor' | 'jaluzi' | 'plise';
export type CurtainSide = 'left' | 'right';

/** Tülün kendi ölçüsü YOK: genişliği pencerenin toplamı, yüksekliği tavan-taban. */
export interface TulLayer {
  id: string;
  type: 'tul';
}

export interface FonLayer {
  id: string;
  type: 'fon';
  side: CurtainSide;
  width: Measurement;
  height: Measurement;
  /** Rüstik bir ölçü değil, var/yok. `false` doğar. */
  hasRustik: boolean;
}

/** Stor, jaluzi, plise. Soldan sağa sıra = `productLayers` içindeki sıraları. */
export interface MechanicalLayer {
  id: string;
  type: MechanicalProductType;
  width: Measurement;
  height: Measurement;
}

export type ProductLayer = TulLayer | FonLayer | MechanicalLayer;

export interface Window {
  id: string;
  sortIndex: number;
  widthSegments: WidthSegment[];
  leftHeight: Measurement;
  rightHeight: Measurement;
  productLayers: ProductLayer[];
  canvasPosition: CanvasPosition;   // değişmedi
}
// `templateType`, `heightPoints`, `marks` KALKAR.
// Tur D: `Window`, `WidthSegment` ve üç ürün tipinin HEPSİ `note: string | null`
// alır (§3h). Tur A–C'de bu alan YOK, erken eklenmez.
// Tur E2: `MechanicalLayer` `segmentId: string | null` alır (§3i-E2).
// `Room` değişmedi.
```

Silinen tipler: `TemplateType`, `MarkType`, `Mark`, `HeightPoint`,
`ProductPosition`.

### 2a. Değişmez kurallar (invariant) — domain'de, saf fonksiyonla, testli

1. **Yeni pencere** `Duvar · Cam · Duvar` doğar: üç parça, genişlikler `null`,
   iki yükseklik `null`, `productLayers = [tül]`. Tek fonksiyon:
   `createWindow(...)` (`src/domain/window.ts`).
   **Tur E0 ile değişti (2026-10-08):** `productLayers = []`. Tül varsayılan
   değil, "Perde Ekle"den eklenir (§3i-E0).
2. **Pencere başına en fazla bir tül.** Silinebilir (sadece jaluzili pencere
   var, kâğıtta görülüyor), "Ürün Ekle"den geri eklenebilir.
3. **Pencere başına her taraftan en fazla bir fon.** Saf fonksiyon
   `availableFonSides(layers): CurtainSide[]`. Boş dizi dönerse "Fon" seçeneği
   pasif olur.
4. **Mekanikler sona eklenir**, aralarındaki sıra soldan sağa çizim sırasıdır.
   Stor, jaluzi ve plise **aynı sırayı paylaşır**: tipe göre gruplanmaz,
   eklenme sırası korunur.
5. Ürün ölçüleri **pencereden türetilmez, elle girilir** (CLAUDE.md kural 4).
   Fonun genişliği camdan hesaplanmaz, tül genişliği dışında hiçbir değer
   otomatik dolmaz.
6. **Tülün genişliği = `totalWidth(widthSegments)`.** Ayrı saklanmaz. Zaten
   tuvalin üstünde parantez içinde görünen toplam budur (F0-3). Ek sayı
   çizilmez.
7. `null` = `?`, "Sil" tuşu `null` yapar, `0` değil. Değişmedi, yeni ölçülerin
   hepsi için geçerli.
8. Parça silinince ürün **etkilenmez**. Artık ürün parçaya bağlı değil,
   `reconcileProductLayers` ve `reconcileHeightPoints` silinir.
   **Tur E2 ile değişti:** mekanik bir cama bağlanabilir. Bağlı olduğu cam
   silinirse ya da duvara çevrilirse ürün silinmez, "Tüm camlar"a düşer
   (§3i-E2). Fon ve tül parçaya bağlı değil, değişmedi.
9. **Tur E2:** mekaniğin `segmentId`si ya `null`dır ya da aynı penceredeki bir
   `glass` parçanın idsidir (§3i-E2, `releaseMechanicals`).

### 2b. Eksik ölçü sayımı (F0-11)

`windowMissing` sayar: her `width === null` parça, `leftHeight` ve
`rightHeight` (ayrı ayrı), her fon ve mekaniğin `width` ve `height`i. **Tül
sayılmaz** (kendi ölçüsü yok). Rüstik sayılmaz. Bu sayım bilinçli: iki
yükseklik eşit olsa da perdeci ikisini de yazar. "Sağ = sol" kısayolu bu
turda **yok**, usta testinde ihtiyaç çıkarsa açılır.

---

## 3. Ekran davranışı

### 3a. Sipariş açılışı (Tur A)

- Müşteri detaydaki **"Yeni Sipariş"** → `createOrder(customerId)` →
  `router.push('/measurement')`. Arada ekran yok.
- Çift dokunma tek sipariş oluşturur. Bugünkü `NewOrderScreen`deki `useRef`
  bayrağı butona taşınır. Gerekçesi aynı, o ekranın JSDoc'unda yazılı.
- Sipariş tablosundan bir siparişe dokunmak her zaman `/measurement` açar.
  `OrderTable`ın Oda sütunu her zaman `order.rooms.length` gösterir.

### 3b. "Pencere Ekle"

Buton adı **"Pencere Ekle"** kalır. Şablon seçici açılmaz, dokununca §2a/1'in
penceresi tuvale düşer. Pencerenin tuvaldeki konumu yine `nextWindowPosition`ten
gelir.

### 3c. Parçalar (sağ panel)

- Satır etiketi tipten gelir: **"Duvar"**, **"Cam"**. Numara yok, perdeci
  kâğıtta da D / C yazıyor. `segmentLabel(segment)` bu metni döner, tuş
  takımının alan etiketi de bunu kullanır.
- Ekleme iki buton: **"+ Duvar"** ve **"+ Cam"**, ikisi de parçayı **sona**
  ekler.
- Satırda tip değiştirme: satırın tip etiketine dokunmak `wall ↔ glass`
  çevirir (`setSegmentKind`). Yanlış eklenen parçayı silip yeniden eklemek
  zorunda kalınmasın. Genişlik korunur.
- Sil ve yukarı/aşağı taşıma **bugünkü gibi** kalır.
- Panel sayı kutusu tutmaz (F0-10): satır değeri salt okunur, düzenleme tuvalde.

### 3c-2. Tur B-e: sağ panel bölümleri açılıp kapanır (sahibi onayı 2026-10-07)

**Cihazda bulunan.** SM-X210'da 23 parçalı pencerede parça listesi paneli
aşağı uzattı. "+ Cam" ekranın altına kaydı, her eklemede panel kaydırılmak
zorunda kaldı. "Perdeler" bölümü görünmez oldu. Kış bahçesi işinde doğrudan
yavaşlatır. Panel listesi sayı tutmaz (F0-10), sadece sırala / sil / tip çevir
için var. Bu yüzden gizlemek bilgi kaybettirmez.

**Panelin yeni sırası** (seçili pencere):

1. Başlık: "Pencere N" + sil (değişmedi).
2. **Genişlik Parçaları** bölüm başlığı. Dokununca liste açılır/kapanır. Başlık
   satırı:
   - Solda "GENİŞLİK PARÇALARI · 23" (parça sayısı).
   - Eksik genişlik varsa "· 18 eksik", eksik ölçü tonunda. Yalnız bu bölümün
     genişlikleri sayılır, yükseklikler sayılmaz. 0 ise yazılmaz.
   - Sağda bugünkü "tuvalden düzenle" ipucu ve bir ok (açık: yukarı, kapalı:
     aşağı). Mevcut `Icon` bileşeni kullanılır.
   - Dokunma hedefi tüm satır, en az 44pt.
   - `accessibilityLabel`: "Parçaları göster" / "Parçaları gizle".
3. **Her zaman görünen** satırlar, bölüm kapalıyken de: "+ Duvar" / "+ Cam"
   butonları, altında **Toplam** satırı. Bugün listenin altındaydılar, artık
   listenin **üstünde**. Böylece liste açıkken de 23 parça eklenirken panel
   kaydırılmaz.
4. Parça listesi (açıksa). Satırlar bugünkü gibi.
5. **Perdeler** bölüm başlığı, aynı desen: "PERDELER · n", ok, dokununca aç/kapat.
6. **"+ Perde Ekle" her zaman görünür**, perde listesinin üstünde.
7. Perde listesi (açıksa).

**Açık/kapalı durumu:**
- Yalnız arayüz durumu. Store'a, geri al/ileri al geçmişine ve sipariş
  verisine **girmez**.
- Pencere başına tutulur. Başka pencereye geçip dönünce o pencerenin son seçimi
  korunur, oda değişince sıfırlanabilir.
- **Başlangıç değeri** pencere ilk kez panelde gösterildiğinde belirlenir:
  parça sayısı **≤ 5 ise açık, ≥ 6 ise kapalı**. Perdeler her zaman açık başlar.
- Çalışırken parça sayısı 6'yı geçse bile liste kendiliğinden **kapanmaz**
  (kullanıcının gözünün önünde kaybolmasın). Kural yalnız başlangıçta uygulanır.
  **Tur F2 ile değişti (2026-10-08, sahibi onayı):** bkz. aşağıdaki düzeltme.
- Eşik (5) adlandırılmış bir sabit olur, JSDoc'ta gerekçesiyle yazılır.

**Değişmeyen:** panelin kendisi yine kaydırılabilir. Satır davranışları ve
etiketler aynı. Tuval aynı.

**Bitiş şartı:** tsc + jest (başlangıç değeri kuralı ve özet metni saf
fonksiyon + test) + emülatör: 3 parça açık başlar; 23 parçalı pencere seçilince
kapalı başlar; kapalıyken "+ Cam" kaydırmadan art arda çalışır ve başlıktaki
sayılar artar; aç/kapat geri al geçmişine girmez. PM tablette 23 cam ekler, bir
kez bile panel kaydırılmamalı.

**§3c-2 düzeltmesi — Tur F2 (sahibi onayı 2026-10-08).**

*Cihazda bulunan (SM-X210, Tur F doğrulaması).* Pencere 3 parçayla açılınca
liste açık başlıyor. Usta "+ Cam" ile 25 parçaya çıkınca liste açık kalıyor,
"+ Perde Ekle" ekranın altına itiliyor. Kış bahçesinde perde eklemek için
panel kaydırmak ya da listeyi elle kapatmak gerekiyor. Yukarıdaki "kendiliğinden
kapanmaz" kuralı tam bu akışı yavaşlatıyor: kış bahçesi 3 parçalı yeni bir
pencereden başlayıp büyüyor, yani başlangıç kuralı hiç devreye girmiyor.

*Kural.*
- Parça sayısı eşiği **yukarı doğru geçtiğinde** (`≤ 5` iken `≥ 6` olunca),
  o pencerede liste için **kullanıcının elle yaptığı bir seçim yoksa** liste
  **bir kez** kendiliğinden kapanır.
- Usta o pencerede listeyi elle açtıysa ya da kapattıysa (başlığa dokunduysa)
  hiçbir otomatik değişiklik olmaz. Elle seçim her zaman kazanır.
- Sayı eşiğin altına düşünce liste kendiliğinden **açılmaz**.
- Geri al ile eşiğin altına inip ileri al ile yeniden geçmek "yukarı geçiş"
  sayılır. Elle seçim yoksa yine kapanır, sorun değil.
- Kaybolan bilgi yok: "+ Duvar / + Cam", Toplam satırı ve başlıktaki "· 23 ·
  18 eksik" kapalıyken de görünür (yukarıdaki madde 2–3).
- Açık/kapalı durumu yine yalnız arayüz durumu: store'a, geçmişe, sipariş
  verisine girmez.
- Saf fonksiyon: önceki parça sayısı, yeni sayı, elle seçim var mı, şu anki
  açıklık → yeni açıklık. Testli: 5→6 elle seçim yok → kapanır; 5→6 elle açık
  → açık kalır; 6→7 → değişmez; 6→5 → değişmez; 3→25 (tek adımda, ör. ileri
  al) → kapanır.
- `SEGMENTS_INITIALLY_OPEN_MAX` aynı eşik olarak kullanılır, adı ve JSDoc'u
  yeni anlamı da kapsayacak şekilde güncellenir (aynı kavram iki sabitle
  dolaşmaz).

*Bitiş şartı:* tsc + jest + emülatör: yeni pencerede (3 parça) "+ Cam"a art
arda bas → 6. parçada liste kapanıyor, "+ Perde Ekle" görünür kalıyor; başlığa
dokunup aç, "+ Cam"a devam et → açık kalıyor. PM tablette 23 cam ekler, sonra
"+ Perde Ekle"ye kaydırmadan dokunabilmeli.

### 3d. Yükseklik

- Tuvalde iki ölçü çipi: **sol** kenarın yanında `leftHeight`, **sağ** kenarın
  yanında `rightHeight`. Bugünkü `HeightColumn`ın görünümü korunur, parça
  başına sütun yerine pencerenin iki yanında birer tane.
- Tuş takımı alan etiketleri: **"Sol Yükseklik"**, **"Sağ Yükseklik"**.
- Sağ paneldeki `HeightPointsSection` **kalkar**.
- Çizim dikdörtgen kalır. İki yükseklik farklı olsa da eğik çizilmez
  (birkaç santim farkı ölçekte görünmez, eğim yanlış bir kesinlik izlenimi
  verir).

### 3e. Duvar ve cam nasıl çizilir

- **Cam** parçası bugünkü ⊓ bölme gibi çizilir (`edgeStubWalls`, değişmedi).
- **Duvar** parçası aynı kutunun içinde **dolgulu** çizilir, zemin
  `surface-alt` `#F1F4F4`. Bu, bugünkü `SKIA_COLORS.markGapFill` değeri;
  işaretler silinince token `wallFill` adıyla yaşar. Yeni ton uydurulmaz.
- Genişlik oranı bugünkü gibi `segmentDisplayWeights` (F0-5).

### 3e-2. Tur B düzeltmesi: pencere parça ekledikçe genişler (sahibi onayı 2026-10-07)

**Cihazda bulunan.** SM-X210'da D·C·D·C·D (40·100·40·?·?) çizildiğinde genişlik
çipleri üst üste bindi ("40" ile "?" çakışıyor, yanlış çipe dokunulabilir).
Kök neden: kutu genişliği sabit (`LAYOUT.windowBox`), iki yükseklik sütunu
çizim alanını daralttı. Parça sayısı arttıkça her parçaya düşen pay 44pt'lik
çipin altına iniyor. **Zoom çözmez**: çipler de aynı oranda büyüyor. §3g'deki
"çip taşar, çözüm zoom" cümlesi parça çipleri için geçersiz. Ürün çiplerinde
hâlâ geçerli.

**Kural.** Kutu genişliği parça sayısına göre büyür, yüksekliği **büyümez**.
Her parça, ölçü çipinin sığacağı bir en küçük çizim genişliği alır.

1. **Birim saf ve cihazdan bağımsız** (kural 7). Kutu genişliği `canvasPosition`
   biriminde (`1` = taban kutu) saf bir fonksiyondan gelir:
   `windowWidthUnits(segmentCount) = max(1, (2 × COLUMN_DP + n × SLOT_DP) / MIN_BOX_DP)`.
   - `MIN_BOX_DP` = `LAYOUT.windowBox.min` (270). En dar ekrana göre hesaplanır,
     böylece her ekranda yer yeter (geniş ekranda biraz fazla kalır, sorun değil).
   - `COLUMN_DP` = `HEIGHT_COLUMN_WIDTH`.
   - `SLOT_DP` = **5 karakterlik bir değerin** ("888,5") parça çipindeki genişliği
     + 8dp aralık. Dev bir kez hesaplar, sabit olarak yazar, JSDoc'ta gerekçesini
     anlatır. Cihazda "162,5" gibi bir değerle doğrulanır.
   - Fonksiyon `src/domain/` dışında kalır (dp sabitleri ekran katmanının),
     ama saf ve testli olur.
2. **Kutunun dp genişliği** = `windowWidthUnits × taban kutu dp`. **Yükseklik
   taban kutununki** (`taban × WINDOW_BOX_ASPECT_RATIO`), genişlikle büyümez.
   Bugünkü `aspectRatio` kullanımı buna göre değişir.
3. **Parça çizim genişlikleri** saf bir fonksiyondan gelir:
   `segmentDrawWidths(weights, drawWidth, minWidth)`. Önce orantılı dağıtılır,
   `minWidth`in altında kalan parça `minWidth`e çekilir, kalan genişlik diğer
   parçalara yine orantılı dağıtılır (gerekirse tekrarlanır). Toplam
   `drawWidth`e eşittir. `minWidth = SLOT_DP`. Oran yalnız çok dar parçada
   bozulur, F0-5'in sapması bu kadar.
4. **Kutu genişliğini bugün `1` varsayan her yer** pencerenin kendi
   `windowWidthUnits`ını kullanır: `nextWindowPosition` (`BOX_WIDTH_UNITS`
   sabiti gider, en sağ pencerenin **kendi** genişliği kullanılır),
   `windowLayoutGeometry` (`windowsContentSize`, `hitTestWindow`,
   `windowWorldBox`, `scrollToRevealWindow`), `useCanvasViewport`,
   `useWindowDrag`. Dev hepsini bulur. Bir yerde varsayım belirsizse durur, sorar.
5. **Bilinen sınır (kabul):** pencere eklendikten sonra parça eklenip genişlerse
   sağdaki komşusunun üstüne binebilir. Perdeci sürükleyerek ayırır. Otomatik
   itme **yok**.
6. Seçim çerçevesi payı (`SELECTION_INSET_RATIO`) taban kutu genişliğinden
   hesaplanır, kutu büyüdükçe kalınlaşmaz.

**3e-2 düzeltmesi (PM, cihazda ölçüldü, `69ba9b9` sonrası).** Madde 1'in
`MIN_BOX_DP = 270` tabanı yanlıştı. SM-X210'da taban kutu ~412dp olduğu için
pencere gereğinden ~1,5 kat geniş çıktı: 3 parça 1,63×, 5 parçalı D·C·D·C·D
tuvale sığmadı (sağı ekran dışında, parça başı ~215px, çip ~70px). Yeni kural:

- `windowWidthUnits(segmentCount, baseBoxDp) = max(1, (2 × HEIGHT_COLUMN_WIDTH + n × SLOT_DP) / baseBoxDp)`.
  `baseBoxDp` o ekranın **gerçek** taban kutu genişliği (`clampWidth(screenWidth, LAYOUT.windowBox)`).
  Fonksiyon saf kalır, ekran değeri parametre olarak girer. `MIN_BOX_DP` sabiti gider.
- Bu fonksiyonu kullanan her yer (`nextWindowPosition`'a giden genişlikler,
  geometri, `WindowFrame`) aynı `baseBoxDp`yi kullanır. Store'a gerekiyorsa
  ekran değeri eylem parametresiyle girer, store dp sabiti tutmaz.
- Beklenen (SM-X210, ~412dp taban): 3 parça → 1 (kutu değişmez), 5 parça →
  ~1,53, tuvale sığar. Kaydedilen `canvasPosition` birimi değişmedi. Başka
  çözünürlükte pencere genişliği biraz farklı çıkabilir, komşuya binerse
  sürüklenir (madde 5'le aynı kabul).
- `SLOT_DP = 95` değişmedi.

**Bitiş şartı:** tsc + jest (yeni fonksiyonlar `windowWidthUnits`,
`segmentDrawWidths`, `nextWindowPosition` geniş pencereyle testli) + emülatörde
3 parça (kutu değişmedi), 5 parça (çipler çakışmıyor), 23 parça (şerit, tuval
kaydırılıyor, yeni pencere sağına düşüyor). PM tablette ölçer: **çip sınırları
`uiautomator` bounds'ta kesişmiyor.**

### 3f. Ürün ekleme

"Ürün Ekle" seçici sırası: **Tül · Fon · Stor · Jaluzi · Plise**.

| Seçim | Davranış |
|---|---|
| Tül | Pencerede tül varsa pasif. Yoksa ekler. |
| Fon | **Sol / Sağ** sorulur. Dolu taraf pasif, iki taraf da doluysa "Fon" pasif. |
| Stor / Jaluzi / Plise | Sona eklenir. **Tur E2:** soru sorulmaz, store camı otomatik seçer (o türden mekaniği en az olan cam, eşitlikte en soldaki); "Camı Değiştir" ile değişir (§3i-E2). |

Konum şeması (`PositionScheme`) **kalkar**.

Sağ panel ürün satırı: etiket + salt okunur ölçüler + sil.

- Etiketler: **"Tül"**, **"Sol Fon"** / **"Sağ Fon"**, **"Stor 1"**,
  **"Jaluzi 1"**, **"Plise 1"**. Numara aynı tipin kendi içindeki sırasıdır
  (`Stor 1, Jaluzi 1, Stor 2`).
- Fon satırında **"Rüstik"** anahtarı (`toggleRustik`). Rüstik **yalnız fonda**
  var, tülde yok (sahibi kararı: perdeci fon üzerinden anlattı).

### 3g. Ürünler tuvalde nasıl çizilir — ve ölçüleri nerede girilir

Ürün ölçüsünün düzenleme yeri **tuval** (F0-10'un ilkesi: sayı çizimin
üstünde, panel sayı kutusu tutmaz). Her fon ve mekanik şeklin içinde, ortada,
üstte genişlik altta yükseklik olmak üzere iki ölçü çipi durur. Mevcut
`MeasurementChip` kullanılır, 44pt hedef korunur. Şekil çipten darsa çip
taşar; çözüm zoom, çip küçültülmez.

Çizim sırası (alttan üste): pencere → tül → fon → mekanikler → rüstik → çipler.
**Tur E3 ile değişti:** pencere → tül → mekanikler → fon (0,5 opak) → rüstik →
çipler (§3i-E3).

- **Tül:** bugünkü dokusuz panel, pencere gövdesinin **tam genişliği** (duvarlar
  dahil, çünkü tül duvara taşabilir). Çipi yok.
- **Fon:** bugünkü taralı panel, gövdenin tam yüksekliği, sol fon sol kenara,
  sağ fon sağ kenara yaslı. Panel genişliği:
  - fon genişliği ve toplam genişlik biliniyorsa `fon.width / totalWidth` oranı,
    **0.5 ile sınırlı** (iki fon üst üste binmesin);
  - bilinmiyorsa **0.25** (PM değeri, tasarımda karşılığı yok).
- **Rüstik:** fon panelinin **sol üst ve sağ üst köşesinde** dolu siyah daire,
  renk `SKIA_COLORS.frame`, yarıçap = çerçeve hattı kalınlığı × 3.
- **Mekanikler:** pencerenin içinde (perdeci: "stor, fon, jaluzi pencerenin
  içinde"). Yerleşim alanı ilk `glass` parçanın solundan son `glass` parçanın
  sağına kadardır. Hiç cam yoksa gövdenin tamamı. Bu alan mekanik sayısı kadar
  **eşit dilime** bölünür, her mekanik kendi diliminde, bugünkü kutu oranlarıyla
  ortalanır.
  - `stor`: bugünkü stor kutusu (`150/320`, `96/250`, `storBorder`/`storFill`).
  - `plise`: bugünkü plise kutusu (`140/240`, `112/214`, 45° tarama).
  - `jaluzi`: stor kutusunun ölçüsü ve renkleri + kutu yüksekliğinin **%10'u**
    aralıkla yatay çizgiler, renk `panelEdge`. Kâğıtta jaluzi böyle çiziliyor.
- Ürün ölçüsü çizim boyutunu **değiştirmez** (fon genişliği hariç, yukarıda).
  Mekanik kutular oranla değil dilimle çizilir.

### 3h. Not (Tur D — sahibi kararı 2026-10-07)

Perdeci ölçüye not düşmek istiyor ("burası kavisli", "fon yere değsin" gibi).
Not **pencereye, parçaya ya da ürüne** bağlanır. Sipariş başlığındaki genel
`note` (F1-4) ayrı bir alan, ona dokunulmaz.

**Veri.** `note: string | null`. Kaydederken `normalizeOptionalText`
(`src/lib/text.ts`) uygulanır: boş ya da yalnız boşluk varsa `null` olur,
`""` saklanmaz (CLAUDE.md kural 1'in metin karşılığı). Uzunluk sınırı yok.
Not eksik ölçü sayımına (§2b) **girmez**.

**Giriş: sağ panel.**
- Parça satırı, ürün satırı ve panel başlığı (seçili pencere) birer **⋮**
  menüsü alır. Mevcut `ActionMenu` kullanılır, `RoomRow`daki desen.
- Menü maddesi not yoksa **"Not Ekle"**, varsa **"Notu Düzenle"**.
- Satırlarda bugün olan sil / taşı butonları yerinde kalır, menüye taşınmaz.

**Not penceresi.** Tek ortak bileşen (`NoteSheet`), üç hedef de bunu açar.
- Başlık hedefin mevcut etiketi + " · Not": "Cam · Not", "Sol Fon · Not",
  pencere için panel başlığının metni.
- Çok satırlı metin kutusu, açılınca odaklı.
- Butonlar: **"Kaydet"**, **"Vazgeç"**, not varsa ayrıca **"Notu Sil"**.
  "Notu Sil" `null` yazar. Kutuyu boşaltıp "Kaydet"e basmak da aynı sonucu verir.
- Klavye açılış/kapanış davranışında bugünkü oda adı düzenlemesinin
  (`useInlineTextEdit`, G10l-1 `requestAnimationFrame` çözümü) dersleri geçerli,
  yeniden icat edilmez.

**İşaret: tuval.**
- Notu olan her hedefte **ünlem işareti**: dolu daire, zemin `primary`
  `#0E7C73`, içinde beyaz "!". Görünen çap 22dp, **dokunma hedefi 44pt**
  (F0-10). Renk sahibi kararı: eksik ölçünün kehribar `?`ından ayrışsın, yeni
  ton eklenmesin.
- Yerleşim:
  - **Pencere:** çerçevenin sağ üst köşesinin dışında.
  - **Parça:** parçanın genişlik çipinin hemen sağında.
  - **Ürün:** şeklin içinde, üst kenara yakın, yatayda ortalı. Rüstik noktaları
    köşelerde olduğu için çakışmaz. Ölçü çiplerinin üstünde kalır.
- İşarete dokununca aynı `NoteSheet` açılır (okuma + düzenleme tek ekran).
- Çizim sırasında işaretler en üstte, çiplerden de sonra.

**Ürün işaretinin yeri — güncelleme (PM, Tur C-d/C-e sonrası).** Tuvalde
ürün çipi artık yok (§3g-2). Şekil etiketleri yer değiştirdi: fonda üstte,
mekanikte üstte ya da dikey ortada, tülde altta (§3g-3). Yukarıdaki "ölçü
çiplerinin üstünde" cümlesi geçersiz. Kural:

- İşaret şeklin içinde, yatayda ortalı durur.
- **Etiketle ve rüstik noktalarıyla çakışmaz.**
  - Yatay etiket üstteyse (fon, geniş mekanik) etiketin hemen altında.
  - Dikey etiketli mekanikte kutunun üst kenarına yakın, etiketin üstünde.
  - Tülde alt etiketin hemen üstünde.
- Yerleşim saf fonksiyon olur, çakışmama kuralı testli.

**Geçmiş.** Not ekleme, değiştirme ve silme geri al / ileri al geçmişine girer.
Değişmeyen metinle "Kaydet" geçmişe girmez (`preserveIdentity` deseni).

### 3g-2. Tur C-d: cihazda bulunanlar ve sahibi kararları (2026-10-07, `968fdaa` sonrası)

**Cihazda bulunan (SM-X210).** En yaygın düzen D·C·D + sol fon + sağ fon + iki
jaluzi. İki jaluzinin 4 çipi tek camın içinde üst üste bindi, jaluzi şekilleri
çiplerin altında kayboldu. Tül opak çizildiği için duvar dolgusunu örttü:
hangi parçanın duvar hangisinin cam olduğu çizimden okunmuyor. Rüstik
noktaları gövde kenarında yarım kesildi.

**Kararlar** (1-3 sahibi, 4-5 PM):

1. **Ürün ölçüleri sağ panelden girilir. Tuvalde ürün çipi YOK.** §3g'nin
   "ürün ölçüsünün düzenleme yeri tuval" kuralı geçersiz. F0-10 pencere
   ölçüleri (parça genişliği, sol/sağ yükseklik) için aynen geçerli.
   - `ProductSizeChips` silinir.
   - Panelde fon ve mekanik satırındaki salt okunur "G × Y" yerine **iki
     dokunulabilir ölçü çipi** gelir: genişlik, "×", yükseklik. Mevcut
     `MeasurementChip` kullanılır, 44pt hedef, boşsa kehribar `?`.
   - Dokununca mevcut tuş takımı açılır. Alan etiketi "Sol Fon · Genişlik",
     "Jaluzi 2 · Yükseklik".
   - Tül satırında çip yok. Rüstik satırı fon satırında aynen kalır.
   - Gerekçe: bir camın içine birden çok mekanik girince şekil başına iki 44pt
     çip fiziksel olarak sığmıyor. Pencere genişlemesi (§3e-2) bunu çözmez,
     mekanikler hep cam aralığında. Kâğıtta da perde ölçüleri çizimin yanında.
2. **Fon aşağı doğru incelir** (kâğıt çizimlerinden; sahibi önerisi).
   - Üst kenar tam panel genişliği (§3g'nin oranı). Rüstik noktaları bu kenarın
     iki ucunda.
   - Dış kenar (pencere kenarı tarafı) düz iner.
   - İç kenar (camın ortasına bakan taraf) üst iç köşeden alt uca yumuşak bir
     kavisle (ikinci derece Bézier) içe çekilir. **Alt genişlik = üst genişlik
     × 0,5**. PM değeri, tasarımda yok; adlandırılmış sabit, JSDoc'ta gerekçesi.
   - Tarama dokusu bu yola kırpılır (clip). Sağ fon sol fonun aynası.
3. **Duvar/cam harfi.** Her parçanın genişlik çipinin hemen üstünde, ortalı,
   **"D"** ya da **"C"**. Kâğıttaki gösterim, perdeci D C D C D diye yazıyor.
   - Mevcut küçük etiket metin stili ve `text-secondary` kullanılır, yeni boyut
     ya da renk yok.
   - Toplam `(…)` satırı bunun üstünde kalır. Sayı satırı yüksekliği gerektiği
     kadar artar, pencere gövdesi küçülmez.
   - Çipin `accessibilityLabel`ı "Duvar"/"Cam" içerir.
4. **Tül yarı saydam:** mevcut `plainFill`, opaklık **0,5**. Duvar dolgusu
   altından görünür. Yeni ton yok.
5. **Rüstik noktası tam görünür:** merkez fonun üst köşesinden yatayda ve
   dikeyde **yarıçap kadar içeri** alınır.

**Şekil etiketleri.** Tuvaldeki şekil üstü etiket panelle **aynı metni** kullanır
(`productLayerLabels`: "Sol Fon", "Jaluzi 2"). Dilim etiketten darsa etiket
**gösterilmez**, kesilmiş/taşan metin olmaz. Sıra zaten soldan sağa paneldeki
sırayla aynı.

**Bitiş şartı:** tsc + jest (fon yolu geometrisi, harf, etiket sığma kuralı
saf + testli) + emülatör. PM tablette D·C·D + iki fon + iki jaluzi + rüstik
kurar ve ölçer:
- Tuvalde ürün çipi yok, jaluziler görünür.
- Duvarlar tülün altından seçiliyor, D/C harfleri doğru.
- Fonlar inceliyor, rüstik noktaları tam görünüyor.
- Paneldeki çiplerden değer girilince eksik sayısı düşüyor.

### 3g-3. Tur C-e: perde adları ve belirgin mekanik (sahibi kararı 2026-10-07)

**Sahibinin tablette gördüğü:** fonun adı dar panelde gizleniyor (§3g-2'nin
sığma kuralı). Mekanikler cam diliminin içinde ince, uzun ve silik birer kutu.
Kâğıtta jaluzi camın içini büyük ölçüde dolduran, yatay çizgili bir kutu
(Ali Zengi föyü: "180 · jaluzi", "160-160 · M.Cam jaluzi").

1. **Tuval etiketi kısa tip adı:** `productTypeLabel` → "Tül", "Fon", "Stor",
   "Jaluzi", "Plise". §3g-2'deki "panelle aynı metin" kuralı (Sol Fon,
   Jaluzi 2) tuval için geçersiz, panel aynen kalır.
   - Sıra soldan sağa panelle aynı olduğu için numaraya gerek yok.
   - Sığma kuralı (`labelFits`) kalır: kısa adla pratikte hep sığar, sığmazsa
     yine gösterilmez.
   - Fonda etiket, üst kenarın hemen altında ortalı durur, rüstik noktalarının
     arasında.
2. **Mekanik kutu belirgin olur.** Dilim içi yerleşim:
   - Yatay boşluk her yanda dilim genişliğinin **%6**'sı (en az 4dp). Kutu
     genişliği dilim − 2 × boşluk.
   - Üst = gövde üstü + gövde yüksekliğinin **%6**'sı.
   - Kutu yüksekliği = gövde yüksekliğinin **%60**'ı. Mekanik perde yukarıdan
     sarkar.
   - Eski `widthRatio`/`heightRatio` (tasarım kutu oranları) mekanik yerleşimde
     kullanılmaz.
   - Doku ve renkler aynı: stor dolgulu, jaluzi %10 aralıklı yatay çizgi,
     plise 45° tarama.
   - Oranlar PM değeri (tasarımda yok), adlandırılmış sabitler, JSDoc'ta
     gerekçesi: "kâğıtta mekanik camın içini dolduruyor".
   - Çizilen boyut gerçek ölçüyü yansıtmaz, ölçü panelde.

**3g-3 düzeltmesi (PM, SM-X210'da görüldü, `221ab2e` sonrası):**

- **Tül etiketi** gövdenin **alt** kısmına iner, yatayda ortalı. Konumu:
  mekaniklerin bittiği hizanın (gövde üstü + %6 + %60) altında kalan boş
  şeridin ortası. Mekanik kutunun üstüne binmez.
- **Mekanik etiketi** yatayda sığmıyorsa **dikey** yazılır: −90° döndürülmüş,
  kutunun içinde ortalı, aşağıdan yukarı okunur. Dikeyde de sığmıyorsa
  (kutu yüksekliği metinden kısa) gösterilmez.
  - Sığma kuralı saf fonksiyon olur: `'horizontal' | 'vertical' | 'hidden'`
    döner, testli.
- Fon etiketi aynı kalır.

**Bitiş şartı:** tsc + jest (mekanik yerleşim yeni oranlarla, etiket metni) +
emülatör. PM tablette D·C·D + 2 fon + stor + jaluzi + plise kurar:
- Her şeklin üstünde adı var.
- Üç mekanik camın içinde belirgin, okunuyor.

### 3g-4. Tur C-f: tül ölçüsü (isteğe bağlı) + pencere mekanik sayısıyla genişler (sahibi onayı 2026-10-07)

**1. Tülün isteğe bağlı ölçüsü.** Sahibi tüle de ölçü alanı istedi. Perdeci
ölçmediğini söylemişti (genişlik = toplam, yükseklik tavan-taban).

- `TulLayer` `width: Measurement` + `height: Measurement` alır, ikisi `null`
  doğar. §2a/6 güncellenir: tülün **geçerli genişliği**
  `tul.width ?? totalWidth(widthSegments)`. Saf fonksiyon, testli; ileride
  fiyat bunu okuyacak.
- Panelde tül satırına fon/mekanikle aynı G × Y çipleri gelir. Etiketler
  "Tül · Genişlik" / "Tül · Yükseklik". `setProductSize` tülü de kabul eder.
- **Eksik sayımına (§2b) girmez.** Boşken çip `?` gösterir (kural 1) ama
  eksik ölçü (kehribar) tonunda değil, nötr tonda. Mevcut `MeasurementChip`te
  nötr boş görünüm yoksa dev durur, sorar. Yeni renk uydurulmaz.
- Tuval değişmez: tül yine gövdenin tamamını kaplar, çipi yok.
- Ustaya sorulacak (§9'a): tül genişliği toplamdan farklı oluyor mu, yüksekliği
  pencere yüksekliğiyle aynı mı? Cevaba göre sayıma dahil edilir.

**2. Pencere, mekanik sayısıyla da genişler** (§3e-2'nin devamı, aynı ilke).

- SM-X210'da D·C·D + stor + jaluzi + plise: üç mekanik tek camın üçte birlik
  payında ~33dp'lik şeritlere düştü.
- **Kural:** çizilen cam aralığı (ilk camın solundan son camın sağına; cam
  yoksa gövde) en az `mekanik sayısı × MECH_SLOT_DP` olur. Gerekirse pencere
  genişler, yüksekliği değişmez.
- `MECH_SLOT_DP`: en uzun mekanik etiketi ("JALUZİ") tuval etiket fontunda
  **yatay** sığacak dilim genişliği, yan boşluklar (%6 × 2) dahil. Dev
  `SLOT_DP` gibi font ölçüsünden bir kez hesaplar, sabit yazar, JSDoc'ta
  gerekçesini anlatır.
- Saf fonksiyon: gerekli çizim genişliğini parça ağırlıkları, parça tipleri ve
  mekanik sayısından hesaplar. `segmentDrawWidths`in en küçük parça kuralıyla
  birlikte tutarlı olur, gerekirse yinelemeli. `windowWidthUnits` bunu da
  hesaba katar. Testli: 0 mekanikte bugünkü sonuç değişmez; 2 ve 3 mekanikte
  cam aralığı ≥ m × slot.
- Geometri, isabet testi, `nextWindowPosition` zaten pencerenin kendi
  genişliğini kullanıyor (§3e-2/4), ek iş yok.
- Mekanik eklenince genişleyen pencere komşusuna binebilir. Kabul, §3e-2/5
  ile aynı.

**Bitiş şartı:** tsc + jest + emülatör. PM tablette D·C·D + 2 fon + stor +
jaluzi + plise kurar:
- Üç mekanik etiketi yatay okunuyor, pencere tuvale sığıyor.
- Tül çiplerine değer yazılınca eksik sayısı değişmiyor.

### 3g-5. Tur C-g: mekanikler tür başına satır (sahibi onayı 2026-10-07)

**Sorun.** Bütün mekanikler cam aralığında tek sırada eşit dilime bölünüyor.
Stor + jaluzi + plise + bir stor daha eklenince pencere yatayda çok uzuyor
(§3g-4/2) ve aynı tür ürünler birbirinden ayrılıyor.

**Karar (sahibi).** Aynı türdeki mekanikler **yan yana**, farklı türler **alt
alta** durur. Pencere bunun için **dikeyde** büyür.

**1. Veri değişmez.** `productLayers` ve §2a/4 (eklenme sırası, tipe göre
gruplama yok) aynen kalır. Satırlara ayırma **yalnızca çizimde** yapılır,
ekleme sırasından türetilir. Sağ paneldeki sıra ve etiketler ("Stor 1,
Jaluzi 1, Stor 2") değişmez. Store'a yeni eylem eklenmez, geri al
geçmişinde değişiklik olmaz.

**2. Satırlar.** Saf fonksiyon `mechanicalRows(layers)`, tür başına bir satır
döner:
- Satır sırası, o türün `productLayers` içinde **ilk göründüğü** sıradır.
  Örnek: Stor, Jaluzi, Stor → 1. satır `[Stor 1, Stor 2]`, 2. satır `[Jaluzi 1]`.
- Satır içinde soldan sağa sıra o türün kendi eklenme sırasıdır.
- Mekanik yoksa boş dizi döner. En fazla 3 satır olur (stor, jaluzi, plise).
- Testli: boş liste, tek tür, karışık sıra, üç tür.

**3. Yatay yerleşim.** Her satır mekanik alanını (`mechanicalExtent`, cam
aralığı) **kendi** mekanik sayısı kadar eşit dilime böler. Kutunun dilim içi
yan boşluğu §3g-3'teki gibidir (%6, en az 4dp).
`requiredDrawWidth`/`windowWidthUnits` artık toplam mekanik sayısını değil
**en kalabalık satırın** sayısını kullanır: cam aralığı ≥ `max satır sayısı ×
MECH_SLOT_DP`. `mechanicalCount` bu anlamla yeniden adlandırılır ya da yerine
yeni bir fonksiyon gelir. Aynı kavram iki isimle dolaşmaz. Testli: Stor+Jaluzi+Plise
(her satırda 1) için gereken genişlik, tek mekaniğin gerektirdiğiyle aynıdır.

**4. Dikey yerleşim.** `H0`, bugünkü taban gövde yüksekliğidir (satır sayısı
≤ 1 iken çizilen gövde).

- **Satır sayısı 0 ya da 1 iken hiçbir şey değişmez:** üst boşluk %6, kutu
  %60 (§3g-3).
- **Satır sayısı r ≥ 2 iken:**
  - Üst boşluk `0,06 × H0`.
  - Her satırın kutu yüksekliği `MECHANICAL_ROW_HEIGHT_RATIO = 0,36` × `H0`.
  - Satırlar arası boşluk `MECHANICAL_ROW_GAP_RATIO = 0,04` × `H0`.
  - Son satırın altında tül şeridi kalır: `TUL_STRIP_RATIO = 0,34` × `H0`.
    Bugünkü 1 − 0,06 − 0,60 ile aynı değer.
  - Gövde yüksekliği = `H0 × (0,06 + r × 0,36 + (r − 1) × 0,04 + 0,34)`.
    r = 2 için `1,16 × H0`, r = 3 için `1,56 × H0`.
  - Oranlar PM değeridir, tasarımda karşılıkları yok. Hepsi adlandırılmış
    sabit olur, gerekçeleri JSDoc'ta yazılır: "satır kutusu dikey 'JALUZİ'
    etiketine ve not işaretine yetecek yükseklikte, pencere iki katına
    çıkmasın".
  - Saf fonksiyon `bodyHeightFactor(rowCount)`: 0 ve 1 için `1`, 2 için
    `1,16`, 3 için `1,56`. Testli.
- Gövdenin büyümesi pencere çerçevesinin yüksekliğine **eklenir**. Harf, sayı
  ve stub şeritleri aynı kalır.
- `windowFrameHeight` pencereyi de alır, imzası `windowFrameHeight(win,
  baseBoxDp)` olur. Yükseklik **tek yerde** hesaplanır, `windowWidthUnits`teki
  desen burada da kullanılır. Çizim (`WindowFrame`), isabet testi, içerik
  boyutu ve görünüme getirme (`useCanvasViewport`, `windowLayoutGeometry`) bu
  fonksiyonu **pencere başına** çağırır. Bugün hepsine verilen tek ortak
  yükseklik kalkar.
- Gövde ile birlikte dikeyde uzayanlar: tül ve fonlar (tam gövde), sol/sağ
  yükseklik sütunları (`bodyHeight` zaten prop olarak geliyor), duvar
  dolguları ve çerçeve. Yükseklik çipleri yine sütunun ortasında durur.
- Tül etiketi (`tulLabelTop`), **son** satırın bittiği hizanın altındaki tül
  şeridinin ortasına iner.
- Uzayan pencere alt komşusuna binebilir. Bu kabul edilmiş bir durumdur, §3e-2/5 ile
  aynı. `nextWindowPosition` değişmez (pencereler yan yana diziliyor).

**5. Etiket ve not işareti.** Kutu başına bugünkü kurallar geçerlidir:
`labelOrientation` ve §3h'deki ürün işareti yerleşimi kutunun kendi
geometrisinden hesaplanır. Ek kural yok. Satır kutusu yüksekliğinde dikey
"JALUZİ" ve not işareti sığıyor mu, bunu dev testte gösterir: `H0` en dar
ekrandaki değerle, yani `windowBox.min` 270'ten hesaplanır.

**5 — PM kararı (`9ffc5a9` sonrası).** En dar ekranda satır kutusu ≈ 49,5dp,
dikey "JALUZİ" 52dp istiyor, sığmıyor. **Kabul, sabitler değişmez.** Satırlı
düzende dikey etikete hiç düşülmüyor: cam aralığı en kalabalık satır ×
`MECH_SLOT_DP` kadar genişlediği için yatay etiket her zaman sığıyor (testli).
Dikey kural yalnızca güvenlik ağı olarak kalıyor. `TOTAL_ROW_HEIGHT = 30`
dev tahmini, SM-X210'da ölçülecek. Yalnızca r ≥ 2 iken eklenen payı etkiliyor.

**6. OLMAYACAK.** Satır sırasını elle değiştirme, satırlar için ayrı ölçü,
mekaniği tuvalde sürükleme. Ustaya gidecek soru (aynı camda stor ve jaluzi
birlikte mi takılıyor, yoksa ikisinden biri mi seçiliyor) bu turu **bloklamaz**.
Cevap "seçenek" çıkarsa çizim değişmez, fiyat turunda ele alınır.

**Bitiş şartı:** tsc + jest (`mechanicalRows`, `bodyHeightFactor`, satırlı
yerleşim, en kalabalık satıra göre genişlik, pencere başına çerçeve yüksekliği,
tül etiketi) + emülatör. PM tablette şunları kurar ve ölçer:
- D·C·D + Stor + Jaluzi + Stor: iki satır, üstte iki stor yan yana, altta jaluzi
  tam cam aralığında. Pencere dikeyde ~1,16 kat, yatayda iki stora göre.
- \+ Plise: üç satır, gövde ~1,56 kat. Yükseklik sütunları ve fonlar gövdeyle
  birlikte uzuyor.
- Uzun pencereye dokununca alt kısmında da seçiliyor (isabet testi). Seçince
  görünüme getirme tamamını gösteriyor.
- Jaluziyi silince pencere 1 satıra, tek satırda bugünkü boyuna dönüyor.
- Panel sırası ve etiketleri değişmedi, geri al / ileri al çalışıyor.

### 3i. Tur E: oranlı parça, mekaniğin camı, fon önde (sahibi onayı 2026-10-08)

**Nereden çıktı.** §6a cihaz doğrulaması (2026-10-08, SM-X210, `6d5e802`)
14/14 geçti. Sahibi aynı gün tablette üç şey gördü:

1. **Parçalar oranını kaybetmiş.** `40 · 100 · 40 · 50` dört eşit sütun
   çizildi. Faz 0'da büyük ölçülü parça geniş görünüyordu.
2. **Mekanikler fonun üstüne kayıyor.** D·C·D·C'de mekanikler sağ fonun,
   C·D·C·D'de sol fonun üstüne çıkıyor. D·C·C·D'de çıkmıyor.
3. **"FON" yazısı "STOR" yazısıyla çakışıyor** (2'nin sonucu).

**Kök nedenler (PM, kodda doğrulandı).**

- **1:** `requiredDrawWidth`in tabanı `parça sayısı × SLOT_DP`, en küçük
  parça genişliği de `SLOT_DP`. Toplam genişlik tam alt sınırların toplamı
  olunca `segmentDrawWidths` her parçayı alt sınıra çeker, oran sıfırlanır.
  SM-X210'da 3 parça bile böyle: 2 × 78 + 3 × 95 = 441dp > taban kutu 412dp.
  §3e-2/3'ün "oran yalnız çok dar parçada bozulur" varsayımı tutmadı.
- **2:** mekanik alanı ilk camın solundan son camın sağına (§3g), fon
  pencerenin dış kenarına yaslı. Kenardaki parça cam olunca ikisi aynı yere
  düşer. Kod contract'a uygun. Eksik olan şu: §2a/8 ürünü parçadan ayırınca
  "bu stor hangi camda" bilgisi de silindi. D·C·D·C'de (pencere + köşedeki
  balkon kapısı) "stor pencereye, jaluzi kapıya" demenin yolu yok. Bu bilgi
  imalat föyüne ve fiyata da lazım.

**Karar (sahibi, 2026-10-08).** Bu üç düzeltme SQLite'tan önce yapılır, çünkü
E0 ve E2 veri modelini değiştiriyor. Sıra **E0 → E1 → E2 → E3**. Her biri ayrı commit,
bir tur bitmeden sonraki açılmaz.

**Kapsam dışı.** Kenarda cam olan diziler (D·C·D·C, C·D·C·D, C·C·C) **yasak
değil**. Köşedeki balkon kapısı ve kış bahçesi gerçek işler. "Kenarda cam
olmaz" diye kural yazmak kural uydurmak olur (isterler §7.5). Ustaya
sorulacak soru §9'da.

#### E0. Tül varsayılan değil (sahibi kararı 2026-10-08)

**Neden.** Yeni pencere tülle doğuyordu (§2a/1, isterler F0-8). Sahibi
"çoğu pencerede tül yok" dedi. Kâğıt da bunu gösteriyor: Ali Zengi föyündeki
14 pencere grubunun 3'ünde tül var, kalanı jaluzi, plise, fon, wodyfab. Bugünkü
varsayılanla usta çoğu pencerede tülü siliyor.

1. `createWindow` `productLayers = []` döner. Testi buna göre değişir.
2. Tül "Perde Ekle"den eklenir, davranış §3f'deki gibi: pencerede tül varsa
   "Tül" pasif. **Pencere başına en fazla bir tül** (§2a/2) aynen kalır.
3. Tuval geometrisi değişmez. Tül şeridi (`TUL_STRIP_RATIO`) tül olmasa da
   gövdenin altında kalır, E3'te "FON" etiketi orada durur. Tül yoksa tül
   etiketi çizilmez (bugünkü davranış, tül silinmiş pencereyle aynı).
4. Eksik sayımı değişmez: tül zaten sayılmıyor (§3g-4/1).
5. Yeni pencere sonrası panel "Perdeler · 0" gösterir. "+ Perde Ekle" butonu
   yerinde, ek boş durum metni yazılmaz.

**Kural yazılmaz:** "tül varsa stor olmaz" gibi bir kısıt **yok**. Ali Zengi
föyünde tül ile mekanik aynı pencerede geçmiyor, ama bu tek müşterinin tek
föyü. Seçici her iki ürünü de serbest bırakır. Soru §9'da.

#### E1. Parça oranı geri gelir

**Kural.** En dar parça `SLOT_DP` (95dp) alır. Diğerleri ölçüleriyle orantılı
genişler, pencere de buna göre uzar. Oranın bir tavanı vardır.

1. **Ağırlık tavanı.** Yeni saf fonksiyon `cappedWeights(weights, maxRatio)`
   (`src/theme/windowWidth.ts`). `segmentDisplayWeights`in çıktısı girer:
   - `wMin` = pozitif ağırlıkların en küçüğü. Hiç pozitif ağırlık yoksa
     (hepsi `0`) hepsi `1` döner, yani eşit.
   - `0` ağırlık `wMin`e çekilir. `0` cm'lik bir parça da çip kadar yer ister.
   - Her ağırlık en fazla `maxRatio × wMin` olur.
   - `MAX_SEGMENT_RATIO = 3` (PM değeri, tasarımda yok). Adlandırılmış sabit,
     JSDoc'ta gerekçesi: "kâğıtta da oran kabaca doğru, ölçekli değil; 10 cm
     duvarın yanındaki 300 cm cam pencereyi 30 kat uzatmasın".
   - `segmentDisplayWeights` (domain) **değişmez**. Tavan gösterim katmanının
     işi.
2. **Orantılı taban.** `requiredDrawWidth`in tabanı `parça sayısı × SLOT_DP`
   olmaktan çıkar:
   `taban = SLOT_DP × Σ (cw_i / min(cw))`, `cw` = tavanlı ağırlıklar.
   - Bütün ağırlıklar eşitse (hiçbir ölçü girilmemiş ya da hepsi aynı) taban
     bugünküyle **aynı** çıkar: `n × SLOT_DP`. Testli.
   - Mekanik ihtiyacı (E2'de yeniden tanımlanıyor) bu tabanın üstüne gelir,
     ikiye bölme deseni aynen kalır. `MAX_DRAW_GROWTH` kalır.
3. **Çizim.** `WindowFrame` ve `requiredDrawWidth`, `segmentDrawWidths`e
   **tavanlı** ağırlıkları verir. İkisi aynı fonksiyondan beslenir, iki yerde
   ayrı hesap olmaz.
4. **Yükseklik değişmez.** Pencere yalnızca yatayda uzar.
5. **Kabul edilen yan etki.** Ölçü girildikçe pencere genişler, sağdaki
   komşusuna binebilir (§3e-2/5 ile aynı). Değer yazıldıkça pencerenin
   yeniden boyutlanması da beklenen davranış.

**Beklenen değerler (testte ve cihazda).**
- `40 · 100 · 40 · 50` → oranlar 1 · 2,5 · 1 · 1,25 → çizim `5,75 × 95 ≈ 546dp`.
  100'lük cam, 40'lık duvarın 2,5 katı.
- `10 · 300 · 10` → 300 tavana takılır (3 kat) → çizim `5 × 95 = 475dp`.
- Hiç ölçü yok, 3 parça → `285dp` (bugünkü gibi).
- `0 · 100` → `0`, en küçük pozitif ağırlığa (100) çekilir → iki parça eşit.
  Testli.

#### E2. Mekanik bir cama bağlanır

**Veri (§2'ye eklenir).**

```ts
export interface MechanicalLayer {
  id: string;
  type: MechanicalProductType;
  width: Measurement;
  height: Measurement;
  note: string | null;
  /**
   * Takıldığı cam: aynı penceredeki bir `glass` parçanın `id`si.
   * `null` = "Tüm camlar" (ilk camın solundan son camın sağına, §3g'nin alanı).
   */
  segmentId: string | null;
}
```

Alanın adı `segmentId`. Aynı kavram başka adla dolaşmaz (`glassId`,
`placement` yok). Fon ve tül değişmez: fon pencerenin sol/sağ dış kenarında,
tül tam gövdede.

**Değişmez kural (§2a/9, domain'de, saf, testli).** Bir mekaniğin
`segmentId`si ya `null`dır ya da **aynı penceredeki bir `glass` parçanın**
idsidir. Bunu koruyan yerler:

- `removeSegment`: silinen parçaya bağlı mekaniklerin `segmentId`si `null`
  olur. Geçmişte **tek adım**dır, geri al ikisini birlikte geri getirir.
- `setSegmentKind` → `wall`: aynı kural.
- Saf fonksiyon `releaseMechanicals(layers, segmentId)`, ikisi de bunu
  kullanır. Testli.
- **Neden "Tüm camlar"a düşer:** silmek ölçüyü ve notu kaybettirir. Başka
  bir cama taşımak ölçüyü yanlış yere yazdırır. "Tüm camlar"da ürün ustanın
  gözü önünde kalır, istersen yeniden cam seçer.
- `moveSegmentUp/Down` `segmentId`ye dokunmaz. Mekanik camıyla birlikte
  yer değiştirir.
- `addSegment` dokunmaz. Yeni cam eklenince "Tüm camlar"daki mekanikler daha
  geniş alana yayılır, bu beklenen.

**Ekleme: soru yok, otomatik yerleşir (sahibi kararı 2026-10-08).** İlk
yazımda 2+ camlı pencerede bir cam seçici adımı vardı. Sahibi kod yazılmadan
önce otomatik yerleştirmeyi seçti. Gerekçe: usta testinde hız ölçülecek, her
ek dokunuş sayılır. Kış bahçesinde (23 cam) 24 seçenekli liste her storda
açılırdı. Tahmin yanlışsa tuvalde hemen görünür (mekanik o camın içinde
çizilir), "Camı Değiştir" ile düzeltilir.

- "Perde Ekle" → Stor/Jaluzi/Plise **bugünkü gibi tek dokunuşla** eklenir, ek
  adım açılmaz.
- Camı store seçer. Saf fonksiyon
  `nextMechanicalSegmentId(segments, layers, type)`:
  - Pencerede cam yoksa `null`.
  - Varsa, **o türden** (`type`) bağlı mekaniği **en az olan** cam. Eşitlikte
    **en soldaki**. `null` (Tüm camlar) mekanikler bu sayıma girmez.
  - Sonuç: 1. stor Cam 1'e, 2. stor Cam 2'ye … her camda bir stor olunca
    sonraki stor yine Cam 1'e (yan yana iki stor). Jaluzi kendi sayımıyla
    Cam 1'den başlar, yani bir camda stor + jaluzi olabilir. Tek camda her
    şey o cama gider. En yaygın D·C·D'de davranış bugünküyle aynı görünür.
  - Testli: cam yok, tek cam, iki camda sırayla stor/stor/stor, stor + jaluzi
    karışık, `null` mekanik sayıma girmiyor, ortadan cam silinmiş dizi.
- **"Tüm camlar" ekleme sırasında seçilmez**, yalnız "Camı Değiştir"den
  seçilir ya da bağlı cam silinince düşülür.
- "Cam N" numarası **yalnız camlar arasında** soldan sağa sıradır. Saf
  fonksiyon `glassOrdinal(segments, segmentId)`, testli. §3c'nin "parça
  satırında numara yok" kuralı değişmez. Numara yalnız "Camı Değiştir"
  seçicisinde ve ürün satırındaki konum metninde görünür.

**Panel.**

- Mekanik satırında, etiketin yanında ikincil metin: **"Cam 2"** ya da **"Tüm
  camlar"**. Pencerede 2'den az cam varsa gösterilmez (tek camda gürültü).
- Mekaniğin ⋮ menüsüne **"Camı Değiştir"** gelir. Pencerede 2'den az cam varsa
  görünmez. Dokununca fon seçicideki "Sol / Sağ" adımıyla **aynı desende** bir
  seçici açılır:
  - Başlık "Stor 1 · Cam" (ürünün panel etiketi + " · Cam").
  - Seçenekler soldan sağa **"Cam 1"**, **"Cam 2"**, … ve en sonda **"Tüm
    camlar"**. Şu anki seçenek seçili görünür.
  - Her cam seçeneğinin altında, küçük ikincil metinle o camın genişliği
    (`formatMeasurement`; boşsa `?`). Usta "Cam 2"yi çizimdeki C ile bu
    sayıdan eşler.
  - Çok camda (23) seçenekler satır kırar. Seçici kaydırılabilir, ekrandan
    taşmaz, 44pt hedef korunur.
  - Kapat (✕) hiçbir şey değiştirmez.

**Store (§4'e eklenir).**

- `addMechanical(windowId, type)` imzası **değişmez**. Store yeni katmanın
  `segmentId`sini `nextMechanicalSegmentId` ile yazar. Arayüz cam bilmez.
- Yeni: `setMechanicalSegment(windowId, layerId, segmentId: string | null)`.
  Geçersiz (yok ya da `wall`) ya da değişmeyen değer sessizce yok sayılır,
  geçmişe girmez (`preserveIdentity`).

**Çizim (§3g ve §3g-5'in yerleşimi değişir).**

1. **Alan.** `segmentId` dolu mekaniğin alanı **o camın çizilen aralığıdır**.
   `null` mekaniğin alanı bugünkü `mechanicalExtent`tir (ilk camdan son cama,
   cam yoksa gövde).
2. **Satırlar.** §3g-5'in "tür başına satır" ilkesi kalır. Satır anahtarı
   artık **(tür, kapsam)**: kapsam `cam` (`segmentId` dolu) ya da `tümü`
   (`null`).
   - Satır sırası, anahtarın `productLayers` içinde **ilk göründüğü** sıra.
   - `cam` kapsamlı bir satırda her mekanik kendi camında durur. Aynı satırda
     **aynı camdaki** mekanikler o camın aralığını eşit dilimlere böler
     (eklenme sırası soldan sağa). Farklı camlardakiler yan yana, kendi
     camlarında durur.
   - `tümü` kapsamlı satır bütün alanı kendi sayısı kadar eşit dilime böler
     (bugünkü davranış).
   - Örnek: D·C·D·C, Stor→Cam 1, Jaluzi→Cam 2, Stor→Cam 2. 1. satır (stor,
     cam): Cam 1'de Stor 1, Cam 2'de Stor 2. 2. satır (jaluzi, cam): Cam 2'de
     Jaluzi 1.
   - `mechanicalRows` bu anahtarla yeniden yazılır, adı aynı kalır. Testli:
     boş, tek tür, karışık camlar, `cam` ve `tümü` aynı türde, hepsi `tümü`
     (bugünkü sonuçla aynı).
3. **Satır sayısı.** En fazla 6 olabilir (3 tür × 2 kapsam). `bodyHeightFactor`
   §3g-5/4'teki formülü **her r için** uygular, 3'te durmaz:
   `0,06 + r × 0,36 + (r − 1) × 0,04 + 0,34`. Testli (r = 4 → 1,96). 4+
   satır pratikte nadir. Pencere uzarsa kabul, §3g-5/4'ün son maddesi gibi.
4. **Genişlik ihtiyacı.** `requiredDrawWidth` iki koşulu birlikte sağlar:
   - Her cam için o camın çizilen genişliği ≥ (o camdaki, `cam` kapsamlı
     satırlardan en kalabalığının sayısı) × `MECH_SLOT_DP`.
   - `mechanicalExtent` ≥ (`tümü` kapsamlı satırlardan en kalabalığının
     sayısı) × `MECH_SLOT_DP`.
   - İkisi de çizim genişliğiyle tekdüze büyür, ikiye bölme deseni yeterli.
     Bugünkü `mechanicalSlots` parametresi bu ihtiyaç yapısıyla değişir. Aynı
     kavram iki isimle dolaşmaz. Hepsi `null` iken sonuç bugünküyle aynı.
     Testli.
5. Etiket (`labelOrientation`), not işareti (§3h) ve dilim içi boşluk (%6, en
   az 4dp) **kutu başına** bugünkü gibi.

#### E3. Fon mekaniğin önünde, "FON" yazısı aşağıda

E2'den sonra çakışma yalnızca usta bir mekaniği **kenardaki** cama bağlarsa
olur. Gerçekte de fon storun önüne sarkar. Çizim bunu doğru göstermeli ve
okunmalı.

1. **Çizim sırası** (§3g'nin sırası değişir, alttan üste):
   pencere → tül → **mekanikler → fon** → rüstik → çipler → not işaretleri.
2. **Fon yarı saydam.** Fonun bütün çizimi (dolgu + tarama + kenar) tek bir
   grup olarak **0,5 opaklıkla** çizilir. Tülün değeriyle aynı (§3g-2/4),
   yeni ton ya da değer yok. `ProductLayerShapes.tsx`teki `TUL_OPACITY`
   artık iki katman için geçerli olduğundan `CURTAIN_OPACITY` adını alır, tek
   sabit kalır. Altındaki
   mekanik kutu ve duvar dolgusu görünür kalır. Rüstik noktaları gruptan
   ayrı, tam opak.
3. **"FON" etiketi aşağı iner.** Mekanik satırlarının bittiği hizanın altındaki
   tül şeridinde, tül etiketiyle **aynı dikey hizada** (`tulLabelTop`
   hesabı) durur.
   - Yatayda, fonun **o hizadaki** genişliğinin ortasında. Fon aşağı doğru
     incelir (§3g-2/2). Dev genişliği fon yolunun kendi geometrisinden alır,
     ayrı bir yaklaşık hesap yazmaz.
   - Sığma kuralı (`labelFits`) o hizadaki genişlikle uygulanır. Sığmazsa
     gösterilmez (bugünkü kural).
   - Tül etiketi ortada kalır. Fon etiketleriyle **kesişmez**: saf test, en
     dar ekranda (`windowBox.min` 270) ve fon oranı en büyükken (0,5). Kesişme
     çıkarsa dev durur, PM'e sorar. Kendi başına bir etiketi gizlemez.
4. **Fonun not işareti yerinde kalır:** üst kenarın hemen altında, yatayda
   ortalı, rüstik noktalarının arasında (etiketin eski yeri). §3h'deki "yatay
   etiket üstteyse etiketin hemen altında" kuralı fon için bu cümleyle
   değişir. Mekanik için değişmez.

5. **Tek camlı pencerede "Tüm camlar" ayrı satıra düşmez** (sahibi onayı
   2026-10-08, E2'den sonra tablette görüldü). Pencerede 2+ cam varken bir
   cama bağlı stor bağlandığı camda çizilir; aynı türden "Tüm camlar"daki
   stor ise ayrı satırda, bütün alana yayılır (E2/Çizim/2). Bağlı cam silinip
   tek cam kalınca iki stor **aynı camda üst üste** görünüyor. Usta bunu "iki
   ayrı yükseklikte stor" sanar. Oysa tek camda "Tüm camlar" ile o cam aynı
   alan.
   - **Kural:** pencerede **0 ya da 1 cam** varken `mechanicalRows` satır
     anahtarındaki kapsam ayrımını yapmaz. `null` mekanikler o türün tek
     satırına, eklenme sırasıyla girer. Satır alanı `mechanicalExtent` (tek
     camda o cam, cam yoksa gövde), satır içi eşit dilim. Pencere bugünkü
     tek-kapsam düzeniyle çizilir.
   - Genişlik ihtiyacı (`mechanicalSlotNeeds`) aynı kurala uyar: 0–1 camda
     `null` mekanikler o camın sayımına eklenir.
   - **Veri değişmez.** `segmentId` `null` kalır, panel "Tüm camlar" yazmaz
     (zaten 2'den az camda konum metni gizli). Pencereye yeniden cam
     eklenince E2'nin kapsamlı düzenine dönülür.
   - Testli: tek camda `[Stor→Cam 1, Stor→null]` tek satır iki dilim; cam
     yokken iki `null` stor tek satır; iki camda aynı girdi iki satır
     (E2 davranışı değişmedi).

**Tur E bitiş şartı:** her alt tur için tsc + jest + emülatör (§6). Testli
olacak yeni saf fonksiyonlar: `cappedWeights`, orantılı taban,
`nextMechanicalSegmentId`, `glassOrdinal`, `releaseMechanicals`, yeni
anahtarlı `mechanicalRows`, cam başına genişlik ihtiyacı, genelleşen
`bodyHeightFactor`, fon etiketi yerleşimi ve tül etiketiyle kesişmeme. PM
cihaz doğrulaması §6b'de.

### 3j. Tur F: "Tüm camlar" konum değil, toplu ekleme (sahibi kararı 2026-10-08)

**Nereden çıktı.** §6b'den sonra sahibi tablette gördü: D·C·D·C'de Stor 1
Cam 1'de, Stor 2 "Tüm camlar"da. Stor 2 hem Cam 1'i hem Cam 2'yi kaplıyor
ama Cam 1'de zaten stor var. Bir cama hem tek başına hem "hepsinin parçası"
olarak stor takılamaz, kayıt kendi içinde çelişkili. Ayrıca "Tüm camlar"
storu aradaki duvarın üstünden tek stor olarak çiziliyor (§9/5b).

**Karar.** "Tüm camlar" bir **konum** olmaktan çıkar, bir **ekleme eylemi**
olur: o türden perdesi olmayan her cama ayrı bir mekanik eklenir, her biri
kendi ölçüsüyle. Bir mekanik her zaman tek bir camdadır.

**1. Veri ve değişmez kural** (§2a/9 değişir).

- `MechanicalLayer.segmentId: string | null` tipi aynı kalır, **anlamı
  değişir**: `null` artık yalnız **pencerede hiç cam yokken** geçerlidir
  ("camsız pencere", mekanik gövdeye çizilir). Pencerede en az bir cam varsa
  her mekaniğin `segmentId`si o pencerede bir `glass` parçanın idsidir.
- Kural: `segmentId === null` ⇔ pencerede `glass` yok. Saf denetim
  fonksiyonu, testli. Store'daki her eylem bu kuralı korur.
- Pencereye **ilk cam** gelince (`addSegment(glass)` ya da
  `setSegmentKind(→ glass)` ile cam sayısı 0'dan 1'e çıkınca) `null`
  mekaniklerin hepsi o cama bağlanır, aynı geçmiş adımında.

**2. Cam silinince ya da duvara çevrilince** (`releaseMechanicals` yerine
saf `relocateMechanicals(segments, layers, removedSegmentId)`; `removeSegment`
ve `setSegmentKind(→ wall)` ikisi de bunu kullanır, tek geçmiş adımı):

- Hedef cam: silinen parçanın **solundaki en yakın cam**; solda cam yoksa
  **sağındaki en yakın cam**.
- Silinen cama bağlı her mekanik için: hedef camda **aynı türden** mekanik
  **yoksa** o cama taşınır; **varsa** mekanik silinir (ölçüsü ve notuyla).
  Farklı tür sayılmaz: Cam 2'deki jaluzi, storu olan Cam 1'e taşınır.
  Kaynak: sahibi, "diğerinde zaten stor var, taşımaya gerek yok".
- Aynı türden birden çok mekanik silinen camdaysa (yan yana iki stor) hedefte
  o tür yoksa hepsi taşınır, varsa hepsi silinir.
- Pencerede hiç cam kalmazsa mekanikler silinmez, `null` olur (kural 1).
- Geri al hepsini tek adımda geri getirir: cam, bağlar, silinen mekanikler.
- Testli: solda cam var/yok, hedefte aynı tür var/yok, farklı tür taşınıyor,
  iki stor birlikte, son cam silinince `null`, duvara çevirme aynı sonuç.

**3. Ekleme.**

- Tek ekleme bugünkü gibi kalır: `addMechanical(windowId, type)`, cam
  `nextMechanicalSegmentId` ile, ek adım yok. Cam yoksa `null`.
- **Toplu ekleme:** "Perde Ekle" penceresinde, pencerede **2+ cam** varken
  Stor/Jaluzi/Plise düğmelerinin üstünde bir anahtar: **"Boş camların
  hepsine"**.
  - Kapalı doğar, pencere her açıldığında kapalı. Kapalıyken davranış
    bugünkü.
  - Açıkken Stor/Jaluzi/Plise'ye dokunmak, **o türden mekaniği olmayan her
    cama** soldan sağa birer mekanik ekler. Tek geçmiş adımıdır.
  - Anahtar açıkken, boş camı kalmayan türün düğmesi pasif görünür. Hiçbir
    tür için boş cam yoksa anahtar pasif.
  - 0–1 camda anahtar görünmez.
  - Yeni store eylemi: `addMechanicalToEmptyGlasses(windowId, type)`. Boş cam
    yoksa sessizce yok sayılır, geçmişe girmez. Saf yardımcı
    `emptyGlassIds(segments, layers, type)`, testli.
  - Mevcut anahtar bileşeni kullanılır (fon satırındaki "Rüstik" anahtarıyla
    aynı), 44pt hedef. Yeni bileşen ya da ton yok.

**4. "Camı Değiştir".** Seçicideki **"Tüm camlar" seçeneği kalkar**, yalnız
"Cam 1 … Cam N" kalır. `setMechanicalSegment` cam varken `null` kabul etmez;
geçersiz değer sessizce yok sayılır. Panelde konum metni her zaman "Cam N"
(2+ camda).

**5. Çizim.** Kapsam kavramı kalkar: her mekanik kendi camında çizilir, cam
yoksa gövdede. `mechanicalRows` tür başına bir satıra döner. Satır içinde her
cam kendi mekaniklerini eşit böler. `mechanicalSlotNeeds` yalnız cam başına
ihtiyaç tutar (cam yoksa gövde için tek sayı). E3/5'in "0–1 camda kapsam
ayrımı yok" kuralı kendiliğinden gereksizleşir; `isScopeSplit` ve "tümü"
kapsamı kaldırılır, aynı kavram ölü kodla dolaşmaz. Satır en fazla 3 (stor,
jaluzi, plise).

**6. Kapsam dışı.** Duvarı da örten tek büyük (tavandan) stor bu modelle
çizilemez. Usta "böyle iş oluyor" derse yeni bir durum olarak konuşulur
(§9/5b).

**Bitiş şartı:** tsc + jest (yukarıdaki saf fonksiyonlar + store eylemleri
tek adım/geri al) + emülatör. PM cihaz doğrulaması §6c.

---

## 4. Store eylemleri

| Kalkan | Yerine |
|---|---|
| `createOrder(customerId, mode)` | `createOrder(customerId)` |
| `addWindow(templateType)` | `addWindow()` |
| `addSegment(windowId)` | `addSegment(windowId, kind)` |
| `setSegmentHeight` | `setWindowHeight(windowId, side: CurtainSide, value)` |
| `addProductLayer(windowId, type, position)` | `addTul(windowId)` · `addFon(windowId, side)` · `addMechanical(windowId, type)` |
| `toggleMark` | — |
| `addQuickGroup` … `removeQuickPane` (8 eylem) | — |
| — | `setSegmentKind(windowId, segmentId, kind)` |
| — | `setProductSize(windowId, layerId, axis: 'width' \| 'height', value)` |
| — | `toggleRustik(windowId, layerId)` |
| — | Tur D: `setNote(windowId, target, text)`. `target`: `{ kind: 'window' }` · `{ kind: 'segment'; segmentId }` · `{ kind: 'product'; layerId }`. Normalizasyonu `setNote` yapar, çağıran değil. |
| — | Tur E2: `setMechanicalSegment(windowId, layerId, segmentId: string \| null)`. **Tur F:** cam varken `null` kabul etmez |
| — | Tur F: `addMechanicalToEmptyGlasses(windowId, type)` (§3j/3) |

Tur E2: `removeSegment` ve `setSegmentKind(→ wall)` bağlı mekanikleri aynı
adımda "Tüm camlar"a düşürür (`releaseMechanicals`, §3i-E2).

`removeProductLayer`, `setSegmentWidth`, `removeSegment`, `moveSegmentUp/Down`,
`moveWindow`, `removeWindow` aynen kalır.

**Her yeni eylem geri al / ileri al geçmişine girer** (bugünkü desen). Kural
ihlali çağrısı (dolu tarafa fon, ikinci tül) store'da **sessizce yok sayılır**
ve geçmişe girmez (`preserveIdentity` deseni). Arayüz zaten pasif gösterir.

`Order` ayrımlı birleşimi kalkar: tek `Order` tipi, `rooms: Room[]` ile.
`OrderMode`, `DetailedOrder`, `QuickOrder`, `QuickGroup`, `QuickPane`,
`canOpenMeasurementScreen` silinir. `mode` daraltması yapan her yer sadeleşir.

---

## 5. Silinecek dosyalar

Dev bunları siler, kopyası, yorum satırı ya da "ileride lazım olur" diye
bırakılmış parçası kalmaz (git geçmişi zaten saklıyor):

- `app/quick-measurement/`, `app/new-order/`
- `src/screens/quickMeasurement/` (tamamı), `src/screens/newOrder/` (tamamı)
- `src/domain/quickMeasurement.ts`, `template.ts`, `mark.ts`, `heightPoint.ts`
  + testleri
- `src/screens/measurement/components/`: `TemplateCard`, `TemplatePicker`,
  `TemplatePreview`, `MarkLabels`, `MarkShapes`, `MarksSection`,
  `HeightPointsSection`, `PositionScheme`
- `SKIA_COLORS` içinde `markCurve`, `markNotchFill`, `markSill` (`markGapFill`
  → `wallFill`, §3e)

Bir dosyanın silinmesi başka bir yerde beklenmedik kırılma çıkarırsa (ör. bir
bileşen başka ekranda da kullanılıyorsa) dev durur, PM'e yazar.

---

## 6. Turlar ve bitiş şartı

Her tur ayrı commit, sırayla. Bir tur bitmeden sonraki açılmaz.

- **Tur A — Hızlı Ölçü ve mod seçimi kalkar** (§3a, §4'ün sipariş satırları,
  §5'in ilk iki maddesi). En küçük ve bağımsız tur.
- **Tur B — pencere modeli** (§2'nin `WidthSegment`/`Window` kısmı, §2a/1'in
  parça ve yükseklik yarısı, §2b'nin pencere kısmı, §3b–§3e). Şablon, işaret, `HeightPoint` silinir.
  Ürünlere bu turda **dokunulmaz**. `ProductPosition` ve
  `reconcileProductLayers` Tur C'ye kadar olduğu gibi çalışır, parça kimlikleri
  değişmediği için köprü gerekmez. §2a/8'in ürün yarısı Tur C'nin işi.
- **Tur B-e — panel bölümleri** (§3c-2). Tur C'den önce: Tur C "Perdeler"
  bölümüne satır ekleyecek, yapı önce kurulur.
- **Tur C — ürünler** (§2'nin ürün tipleri, §2a/2–7, §2b'nin ürün kısmı, §3f–§3g).
- **Tur D — not** (§3h, §4'ün `setNote` satırı). Tur C bitmeden açılmaz, çünkü
  ürün tipleri Tur C'de oluşuyor.
- **Tur C-g — mekanikler tür başına satır** (§3g-5). Tur D'den sonra açıldı
  (sahibi onayı 2026-10-07), §6a cihaz doğrulamasından önce biter.
- **Tur E — oranlı parça, mekaniğin camı, fon önde** (§3i). §6a'dan sonra
  açıldı (sahibi onayı 2026-10-08). Sıra **E0 → E1 → E2 → E3**, her biri ayrı
  commit. SQLite'tan önce biter, çünkü E0 ve E2 veri modelini değiştiriyor.
- **Tur F — "Tüm camlar" toplu ekleme olur** (§3j). §6b'den sonra açıldı
  (sahibi kararı 2026-10-08). Tek commit. SQLite'tan önce, çünkü `null`un
  anlamını değiştiriyor.
- **Tur F2 — parça listesi eşiği geçince kapanır** (§3c-2 düzeltmesi). §6c'den
  sonra (sahibi onayı 2026-10-08). Yalnız arayüz, veri değişmez.

**Her turun bitiş şartı (üçü birden, CLAUDE.md "doğrulandı" tanımı):**

1. `npx tsc --noEmit` temiz
2. `npx jest` tamamı geçiyor. Yeni saf fonksiyonların hepsi testli:
   `createWindow`, `availableFonSides`, `segmentLabel`, `windowMissing`,
   ürün etiket numaralama, fon panel oranı, mekanik dilim yerleşimi, `setNote`
   normalizasyonu ve not işareti yerleşimi.
3. Dev emülatörde elle denedi. Push **etmez**, cihaz doğrulaması PM'in.

### 6a. PM cihaz doğrulaması (Tur D'den sonra, Samsung SM-X210, `uiautomator` ile ölçülerek)

1. Müşteri → "Yeni Sipariş" → **doğrudan** ölçü ekranı. Çift dokunma tek sipariş.
2. Oda → "Pencere Ekle" → D·C·D, tül çizili (Tur E0'dan sonra: tül yok), 3 genişlik + 2 yükseklik `?`,
   özet "5 ölçü eksik".
3. "+ Cam" → D·C·D·C. Bir parçanın tipini çevir, genişlik korunuyor mu?
4. `40 · 100 · 40` gir → parantez içinde `(180)`, duvarlar dolgulu.
5. Sol 260 / sağ 263 → iki yanda doğru çipte.
6. Sol Fon ekle → sol kenarda, 2 `?` çip. Fon seçici "Sol"u pasif gösteriyor.
   Sağ Fon ekle → "Fon" pasif.
7. Sol Fona rüstik → iki üst köşede nokta. Kapat → noktalar gider.
8. Stor + Jaluzi + Stor → soldan sağa "Stor 1, Jaluzi 1, Stor 2", camın
   içinde, eşit dilimde.
9. Tülü sil → "Ürün Ekle"de Tül yeniden etkin, eklenince geri geliyor.
10. Ortadaki camı sil → ürünler duruyor, mekanikler kalan cam aralığına yeniden
    yerleşiyor.
11. Her adımı geri al / ileri al ile bir kez geri çevir.
12. Not: pencereye, bir cama ve Sol Fona not ekle. Üç işaret doğru yerde, ana
    renkte. İşarete dokun → not açılıyor, düzenle, kaydet. Kutuyu boşaltıp
    kaydet → işaret gidiyor. "Notu Sil" → işaret gidiyor. Geri al → geri geliyor.
13. Notlu bir parçayı sil → notu da gider, başka hedefte işaret kalmaz.
14. 23 camlık bir dizi (kış bahçesi işi) gir. Ekleme ve giriş akıcı mı? Bu madde
    Hızlı Ölçü kalkarken isterler F1-3'ün gerekçesiydi, burada ölçülüyor.

**Sonuç (PM, 2026-10-08, SM-X210, `6d5e802`): 14/14 geçti.** Notlar:

- Adım 3–4 D·C·D·C ile yapıldı (`40 · 100 · 40 · 50` → `(230)`). Adım 8'in
  "eşit dilim" ifadesi §3g-5'ten önce yazılmıştı, satır düzeni doğru çıktı.
- 22 "+ Cam" dokunuşunun hepsi kaydedildi (2,7 sn). Tuş takımı 0,6 sn içinde
  açılıyor. 24 parçalı pencerede kaydırma: medyan 12ms, p95 34ms, %8,5 jank.
  "Sığdır" `MIN_SCALE` 0,5'te durur, pencere ekrana sığmaz, yatay kaydırılır
  (bilinçli, 44dp hedefi).
- Geri al ×20 / ileri al ×20 işlem sırasıyla birebir örtüştü.
- **Bulgular → Tur E (§3i):** parça oranı kaybolmuş; mekanikler kenardaki
  camda fonun üstüne kayıyor; "FON" ve "STOR" etiketleri çakışıyor.
- **Bilinen, kapsam dışı:** duvar dolgusu tül altında ΔRGB 3 (232/235), gözle
  zor seçiliyor (D/C harfi telafi ediyor; E3'teki yarı saydam fon fonun
  altındaki duvarı da gösterecek). Silinip yeniden eklenen tül panelin
  sonuna düşüyor, görünür alana kaydırılmıyor. Ölçülü fonu olmayan geniş
  pencerede fon 0,25 × gövde olduğu için çok geniş çiziliyor.

### 6b. PM cihaz doğrulaması (Tur E sonrası, SM-X210, `uiautomator` ile ölçülerek)

0. **E0:** "Pencere Ekle" → tuvalde tül yok, panel "Perdeler · 0". "Perde
   Ekle" → Tül etkin, eklenince tuvalde; ikinci kez pasif.
1. **E1:** D·C·D·C, `40 · 100 · 40 · 50` → cam 1'in çizilen genişliği
   duvarınkinin ~2,5 katı (bounds'tan ölçülür). Çip sınırları kesişmiyor.
2. **E1:** `10 · 300 · 10` → cam en fazla 3 kat. Ölçüsüz D·C·D bugünkü boyda.
3. **E2:** D·C·D'de Stor ekle → ek adım yok, stor camda.
4. **E2:** D·C·D·C'de Stor, Stor, Jaluzi → ek adım yok; Stor 1 Cam 1'de,
   Stor 2 Cam 2'de, Jaluzi 1 Cam 1'de (storun altında).
5. **E2:** Panelde "Cam 1" / "Cam 2" metni. Jaluzi ⋮ → "Camı Değiştir" →
   seçici "Cam 1 · Cam 2 · Tüm camlar", altlarında genişlikler, şu anki
   seçili. Cam 2 → jaluzi Cam 2'de. Tüm camlar → bütün alana yayılıyor.
6. **E2:** Cam 2'yi sil → Stor 2 silinmedi, "Tüm camlar"da. Geri al → Stor 2
   yeniden Cam 2'de, tek adımda.
7. **E2:** Cam 1'i duvara çevir → Cam 1'deki mekanikler "Tüm camlar"a düştü.
8. **E2:** 23 camlık dizide 3 Stor → Cam 1, 2, 3'e dağıldı. "Camı Değiştir"
   seçicisi ekrandan taşmıyor, kaydırılıyor, hedefler 44pt.
9. **E3:** D·C·D·C + sağ fon + jaluzi Cam 2'de → jaluzi fonun **altından**
   görünüyor, "FON" alt şeritte, "JALUZİ" ile çakışmıyor (bounds).
10. **E3:** Fon not işareti üst kenarın altında, rüstik noktalarının arasında.
10b. **E3/5:** D·C·D·C'de Stor (Cam 1) + Stor (Cam 2), Cam 2'yi sil → iki stor
   tek camda **yan yana**, tek satır, pencere dikeyde uzamıyor. "+ Cam" →
   Stor 2 yeniden ayrı satırda bütün alanda.
11. Her adımı geri al / ileri al ile bir kez geri çevir.

**Sonuç (PM, 2026-10-08, SM-X210): 13/13 geçti.** Her alt tur kendi
derlemesinde ölçüldü: E0 `c1fb7e8`, E1 `24159f8`, E2 `a6bbb54`, E3 `d330396`
(487 test).

- E1: `40 · 100 · 40 · 50` → parça sınırları 126 / 316 / 127 / 158 px (2,51 ve
  1,25), toplam ≈ 546dp.
- E2: 23 camda "Camı Değiştir" seçicisi tek ekrana sığıyor, düğme ≈ 125×80dp.
- E3: jaluzi sağ fonun altından görünüyor; "FON" alt şeritte, "JALUZİ" ile
  çakışmıyor; rüstik (20,36,35) tam opak.
- Görülen, karar bekleyen: 2+ camda "Tüm camlar" storu aradaki duvarın
  üstünden tek stor olarak geçiyor (§9/5b, usta sorusu). → Tur F (§3j).

### 6c. PM cihaz doğrulaması (Tur F sonrası, SM-X210)

1. D·C·D·C, Stor ekle → Cam 1. "Perde Ekle"de "Boş camların hepsine" açık,
   Stor → yalnız Cam 2'ye eklendi (Cam 1'de zaten var). Tek geri al yalnız
   toplu eklemeyi geri alır.
2. Anahtar açıkken Stor pasif (boş cam yok), Jaluzi etkin → iki cama birer
   jaluzi.
3. D·C·D'de anahtar görünmüyor.
4. Cam 2'yi sil → Cam 2'deki stor ve jaluzi silindi (Cam 1'de ikisi de var).
   Geri al → hepsi geri.
5. Cam 1'de yalnız stor, Cam 2'de yalnız jaluzi; Cam 2'yi sil → jaluzi
   Cam 1'e taşındı, stor ile aynı camda.
6. Cam 1'i duvara çevir → aynı kural (solda cam yok, sağdaki cama).
7. Son camı sil → mekanikler duruyor, gövdede çiziliyor; "+ Cam" → yeni cama
   bağlandı.
8. "Camı Değiştir"de "Tüm camlar" yok.
9. 23 camda "Boş camların hepsine" + Stor → 23 stor, tek dokunuş, tek geri al.
10. Her adımı geri al / ileri al ile bir kez geri çevir.

**Sonuç (PM, 2026-10-08, SM-X210, `ea3f10c`, 504 test): 10/10 geçti.**
23 camda toplu ekleme 23 stor, tek geri al 23 → 0. Cam 2 silinince Cam 1'de
aynı tür olanlar silindi, farklı tür (jaluzi) taşındı. Son cam silinince
mekanikler gövdede, "+ Cam" ile yeni cama bağlandı.
Gözlem (kapsam dışı): 3 parçayla açılıp sonra 25 parçaya çıkan pencerede
"Genişlik Parçaları" bölümü açık kalıyor, "+ Perde Ekle" ekranın altına
itiliyor (bölüm açık/kapalı kararı pencere ilk görüldüğünde veriliyor, §3c-2).

---

## 7. Bu contract boyunca OLMAYACAK

- Pile seçimi (tül/fon kıvrım çeşidi). Not alındı, fiyat turunda gelir.
- Fiyat, kumaş, miktar, birim: fiyat turu ayrı. Bilinen tek ipucu: mekanik →
  m², kumaş → metre, pileye bağlı (isterler §9'a not düşüldü). **Kural yazılmaz.**
- Tülde rüstik.
- Ürün yeniden sıralama, sürükleyerek konumlama.
- "Sağ yükseklik = sol" kısayolu.
- Eğimli pencere çizimi.
- Yeni mekanik tip (Wodyfab, zebra, dikey …): perdeci sorunca açılır.
- **Serbest (elle) çizim modu** (2026-10-07). Gerekçe: elle çizilen şekilden
  ölçü çıkmaz, eksik sayımına, fiyata ve imalat föyüne katılamaz (isterler
  §7.1 kırmızı çizgisi). Kavisli/köşe pencere zaten D/C dizisiyle kuruluyor.
  Kurulamayan bir şey olursa en yakın dizi + not (§3h). Usta testinde gerçek
  bir "çizemedim" örneği gelirse yeniden konuşulur.
- Fotoğraf ekleme. Serbest çizime göre daha ucuz bir alternatif, ama ayrı karar.
- Notların PDF'te basılması: F1-9'un işi. Not orada ilgili satırın altına
  düşecek, veri modeli buna hazır.
- SQLite. Bu contract bitince sıradaki iş o (§8).

---

## 8. Sonraki işlerin sırası (SIPARIS_AKISI §11b güncellemesi)

1. **Bu contract** (Tur A → B → C → D, sonra Tur E)
2. Kalıcılık: SQLite. Şema **bu modelle** yazılır. → `contracts/KALICILIK_SQLITE_CONTRACT.md`
2b. **F1-11 yedekleme** (2026-10-08 PM: fiyat turunun önüne alındı. Kalıcılık
   gelince veri tek dosyada durur, yedeksiz gerçek kayıt girilmez. Gerekçe
   KALICILIK_SQLITE §9)
3. Fiyat turu: pileyi, m²/metre ayrımını ve sipariş özetini içerir. Sahibi
   kuralı perdeciden öğrenince açılır.
4. F1-4 · F1-6 · F1-11 · F1-8 · F1-9 · F1-10 (sıra §11b'deki gibi)

---

## 9. Açık sorular — dev karar VERMEZ

0. **Tül ölçüsü** (§3g-4/1): tül genişliği toplamdan farklı oluyor mu, yüksekliği pencere yüksekliğiyle aynı mı? Cevaba göre tül eksik sayımına girer.

1. **Sipariş düzeyindeki korniş/aksesuar kalemi** (isterler F1-7, §5
   `siparis_kalemi`). Kalkan şey tuvaldeki korniş katmanı. Siparişin fiyat
   özetinde "korniş/aksesuar" satırının kalıp kalmadığı fiyat turunda sorulur.
   Bu contract ona dokunmaz.
2. Kilitli siparişten vazgeçilirse ne olur (SIPARIS_AKISI §13b). Hâlâ açık.
3. **Kenarda duvar yokken fon** (§3i, usta testinde sorulur): pencere bir
   kenarda doğrudan camla başlıyorsa (köşedeki balkon kapısı, kış bahçesi) o
   tarafa fon asılıyor mu, asılıyorsa storun önüne mi sarkıyor? E3 "önüne
   sarkar" varsayımıyla çiziyor. Cevap farklıysa çizim değişir, veri değişmez.
4. **Aynı camda iki mekanik** (§3g-5/6'dan): stor ve jaluzi aynı cama birlikte
   mi takılıyor, yoksa ikisinden biri mi seçiliyor? E2 ikisine de izin veriyor.
   Bloklamaz, fiyat turundan önce sorulur.
5b. **"Tüm camlar" ne demek?** (2026-10-08, sahibi tablette gördü): C·D·C'de
   "Tüm camlar" storu ortadaki duvarın üstünden geçen **tek** stor olarak
   çiziliyor. Ustaya: arada duvar varken iki camı tek stor kaplıyor mu? Yan
   yana iki camda (C·C) tek stor oluyor mu? Cevap "her cama ayrı" ise "Tüm
   camlar" konumu kalkar, yerine "her cama ayrı ekle" toplu eylemi gelir
   (kış bahçesinde 23 cama tek dokunuşla 23 stor). Veri kararı, cevap
   gelmeden yazılmaz.
   **Güncelleme:** sahibi kayıttaki çelişki yüzünden (bir camda hem tek stor
   hem "Tüm camlar" storu) kararı ustayı beklemeden verdi → Tur F (§3j). Ustaya
   kalan tek soru: duvarı da örten tek büyük (tavandan) stor oluyor mu?
5. **Tül ve mekanik aynı pencerede** (§3i-E0): tül varken stor/jaluzi/plise
   takılıyor mu? Ali Zengi föyünde birlikte geçmiyor. Kısıt yazılmadı. Usta
   "olmaz" derse bile seçici serbest kalır, karar sahibinin.
