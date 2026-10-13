# Arama ve Liste Hızı — Contract

**Tarih:** 2026-10-13 · **PM:** Opus · **Dev:** Sonnet
**Amaç:** `HIZ_OLCUMU_CONTRACT.md` §6'da eşiği aşan iki kök nedeni gidermek. Davranış ve görünüm **değişmez**; aynı sorgu aynı sonucu, aynı ekranı verir. Yalnız hız.

Kanıt (emülatör, §6.1–6.2):
- **A. Arama:** her tuşta `searchArchive`. Temel veride 138 ms, Y1'de 9,4 sn, Y3'te 29 sn. Sürenin %95'i `foldTurkish` içindeki `toLocaleLowerCase('tr-TR')`: çağrı başına 0,5 ms, `toLowerCase()` ise ~700 kat hızlı. Her tuşta her sipariş için ≈34 çağrı yapılıyor ve sonuç önbelleğe alınmıyor.
- **B. Listeler sanallaştırılmamış:** `ScrollView` + `map` kullanılıyor; Y3'te 900 kartın hepsi bağlanıyor. `CustomerGrid.onLayout` hepsini ikinci kez render ediyor. Kart başına `orders.filter` var. Sonuç: soğuk açılış 5,5 sn, arama sonucu 2805 satır (+11 sn), Arşivdekiler ve tarih render'ı 0,9–1,7 sn, bellek 492 MB.

**Kapsam dışı:** `loadAll` hızı (Y3'te 0,9 sn, ⚠), müşteri detayı (Y3'te 430 ms; bu turda yalnız yeniden ölçülür), yeni paket. Liste için RN çekirdeğindeki `FlatList` kullanılır, FlashList vb. **eklenmez** (`memory/paket-ekleme-kurali`).

## 1. H1: Arama (domain + ekran)

**H1-a `foldTurkish`:** yerel ayarlı küçültme kalkar.
- Önce `İ` → `i` ve `I` → `ı` açıkça değiştirilir, sonra `toLowerCase()`, sonra mevcut aksan tablosu uygulanır.
- Sonuç bugünkü fonksiyonla **birebir aynı** olmalı. Test kâhini eski uygulamadır: test dosyasında `oldFold` olarak kopyalanır ve karşılaştırılır.
- Derlem şunları içerir: büyük/küçük `İ I ı i Ç Ş Ğ Ü Ö`, karışık ad ("İSMAİL ışık", "IĞDIR"), rakam, boşluk, noktalama, `ç`/`Ç` içeren kumaş etiketleri, boş dize.
- Kâhinle bir fark çıkarsa dev durur ve PM'e döner. Kural uydurmaz.

**H1-b Arama dizini, önbellekli:**
- Her siparişin katlanmış arama metinleri (oda adları, oda başına ürün tipi etiketleri, kumaş etiketleri) bir kez üretilir.
- Önbellek `WeakMap<Order, …>` ile sipariş nesnesinin kimliğine bağlanır. Store değişmez veri tuttuğu için düzenlenen sipariş yeni nesnedir ve önbellek kendiliğinden geçersizleşir.
- Kumaş etiketi haritası (`FabricLabelMap`) değişirse dizin yeniden kurulur. Önbellek anahtarı bu haritayı da kapsar.
- Müşteri adı için de aynısı yapılır (`WeakMap<Customer, string>`).
- Saf kalır: dizin `domain/` altındadır, ekran yalnız `searchArchive`i çağırır (A-g kuralı sürer).

**H1-c Sorgu bir kez katlanır:** `searchArchive` sorguyu başta bir kez katlar ve katlanmış hâli aşağıya geçirir. `matchesCustomerSearch` her müşteride sorguyu yeniden katlamaz. Dışa açık imzalar ve testleri korunur; gerekiyorsa içe dönük yardımcı eklenir.

**H1-d `useDeferredValue`:** `CustomersScreen`de arama sorgusu `useDeferredValue` ile ertelenir. Kutu her tuşta hemen güncellenir, sonuç gecikmeli gelir. Ağ yok, debounce yazılmaz (`memory/sorgu-optimizasyon-kurali`).

## 2. H2: Listeler (ekran)

**H2-a Tek sanal liste:** `CustomersScreen` kaydırma alanı tek bir `FlatList` olur.
- Öğeler: "Müşteriler · N" başlığı → kart satırları (her satırda hesaplanan sütun sayısı kadar kart) → "Siparişler · N" başlığı ve tablo başlığı → sipariş satırları → boş metin.
- `keyExtractor` kararlıdır. `keyboardShouldPersistTaps="handled"` korunur.

**H2-b Görünüm aynı kalır:** kart genişliği, aralıklar (`gap-3`, `gap-6`, `px-6`), tablo çerçevesi, köşe yuvarlaması (ilk ve son satır), sütun genişlikleri, "…" kırpma ve ⋮ / Arşivden Çıkar düğmeleri değişmez.
- Tablo şu an tek `View` çerçevesinde. Satır satır öğeye bölünürken çerçeve ve köşe görüntüsü aynı kalmalı.
- Doğrulama: önce/sonra ekran görüntüleri, §4.

**H2-c Genişlik bir kez ölçülür:** liste kapsayıcısının genişliği bir kez alınır (`onLayout` liste düzeyinde ya da `useWindowDimensions`). `computeCardWidth` ve sütun sayısı oradan türer. Bütün kartları ikinci kez render eden ölçüm kalkar. İlk frame'de genişlik 0 iken kart render edilmez (bugünkü tek-sütun "sıçraması" da olmaz).

**H2-d Sayaçlar bir kez:** müşteri başına sipariş sayısı ve son sipariş tarihi `useMemo` içinde tek geçişte kurulan `Map<customerId, …>`'den okunur. Kart başına `orders.filter` kalkar. Kural domain'de yazılır, testli.

**H2-e Kart ve satır `React.memo`:** prop'ları kararlıdır (`onPress` id ile çağrılır; satır başına yeni kapanış üretilmez ya da memo bunu tolere eder).

## 3. Testler
- `foldTurkish` kâhin testi (H1-a).
- Dizin önbelleği: aynı sipariş nesnesi ikinci aramada yeniden katlanmaz (sayaç ya da spy ile). Düzenlenen sipariş (yeni nesne) yeni sonuç verir. Kumaş etiketi değişince sonuç güncellenir.
- `searchArchive` eşdeğerlik testi: sabit tohumlu üretilmiş ~200 siparişlik veride bir sorgu listesi ("s", "salon", "SALON", "İ", "ı", "tul", "tül", "0533", "142", "#142", "cetin", boş) çalıştırılır. Yeni sonuç, eski uygulamayla (test içinde kopya) **aynı müşteri ve sipariş sırasını, aynı `matchText`i** vermelidir.
- Sayaç haritası (H2-d) birim testi: arşiv görünümü ve aktif görünüm.
- Mevcut 958 test geçer.

## 4. Ölçüm ve doğrulama (dev, emülatör)
- **Görünüm:** H2'den önce ve sonra aynı ekranlar, aynı veriyle (base): liste, "salon" araması, tarih aralığı, Arşivdekiler, dar pencere/tek sütun varsa o da. Önce/sonra PNG'leri scratchpad'e `ah-` önekiyle konur. Görünür fark yoksa yazılır, varsa düzeltilir.
- **Hız:** `HIZ_OLCUMU_CONTRACT` §6.0 yöntemiyle, geçici ölçüm satırları yalnız yerelde, base / Y1 / Y3, 5 tekrar. Ölçülenler: soğuk açılış, arama tuş tuş ("salon", telefon, "142"), tarih aralığı, Arşivdekiler, müşteri detayı, Geri Yükle Y3, bellek.
- **Hedefler (Y3, emülatör):**

| Ölçüm | Hedef |
|---|---|
| Arama `searchArchive` | ≤100 ms/tuş |
| Arama, render dahil | ≤150 ms |
| Soğuk açılış | ≤2,5 sn |
| Tarih / Arşivdekiler dokun→frame | ≤400 ms (`adb input tap` gecikmesi dahil) |
| Geri Yükle | ≤5 sn |

  Hedef tutmazsa sebep ölçülerek yazılır. Contract dışı düzeltme yapılmaz, PM'e dönülür.
- Sonuçlar bu contract'ın §6'sına tablo olarak yazılır: önce (HIZ_OLCUMU §6.1) / sonra.
- Ölçüm satırları ölçüm bitince geri alınır. Commit'te ürün kodunda log kalmaz.

## 5. PM: tablet (SM-X210)
1. Önce **Yedek Al** (mevcut test verisi).
2. `perf-y3.db` Download'a konur → Yedekten Geri Yükle.
3. Soğuk açılış (`am start -W` + kronometre), "salon" tuş tuş, tarih aralığı, Arşivdekiler, büyük sipariş #1651 ölçü ekranı ve PDF.
4. Liste görünümü base veride önceki ekran görüntüleriyle karşılaştırılır.
5. Kendi yedeği geri yüklenir.

Sonuç §6'ya yazılır. HIZ_OLCUMU §5 de bununla kapanır: tablet "önce" ölçümü yapılmadı (o gün tablet bağlı değildi). Tablet sayıları yalnız düzeltmeden sonradır.

## 6. Sonuçlar
(Dev, 2026-10-13. Commit'ler: **H1 `7a81bf8`**, **H2 `dee6e0d`**. Emülatör ve yöntem `HIZ_OLCUMU_CONTRACT` §6.0 ile aynı: AVD `Perde_Tablet`, release APK + geçici ölçüm satırları (geri alındı), veri `perf-base/y1/y3.db`, her ölçüm 5 tekrar, hücrelerde medyan / en kötü. Tabloda "önce" = HIZ_OLCUMU §6.1.)

### 6.1 Önce / sonra

| Ölçüm | Temel önce → sonra | Y1 önce → sonra | **Y3 önce → sonra** | Hedef (Y3) | Durum |
|---|---|---|---|---|---|
| Soğuk açılış → kartlar frame (ms) | 650/966 → 632/703 | 2331/2810 → 1106/1350 | **5503/6005 → 1737/1764** | ≤2500 | ✓ |
| Arama "salon" son tuş, `searchArchive` (ms) | 138/148 → 0/1 | 9379/9565 → 23/26 | **29 140/29 405 → 76/79** | ≤100 | ✓ |
| Arama "salon" son tuş, render dahil frame (ms) | 183/186 → 49/64 | 9833/10 043 → 212/265 | **30 509/31 224 → 282/283** | ≤150 | ✗ |
| Arama "tul" son tuş, search (ms) | 74 → 0/1 | 6347 → 45/48 | **36 146 → 132/140** | ≤100 | ✗ |
| Arama "s" ilk tuş (dizin kurulur), search (ms) | (≈135) → 0/2 | 3569 → 42/134 | **10 131 → 140/412** | ≤100 | ✗ |
| Arama "0533 59" son tuş, search (ms) | 171/176 → 0/0 | 11 610 → 11/13 | **34 212 → 29/38** | ≤100 | ✓ |
| Arama "142" son tuş, search / frame (ms) | 176/178 → 0/0 · 51/66 | 11 422 → 9/12 · 81/112 | **35 841 → 44/44 · 146/148** | ≤100 / ≤150 | ✓ |
| Tarih aralığı 3 ay, dokun→frame (ms) | 101–114 → 88–142 (med 112) | 868–1134 → 267–310 (med 292) | **1076–1217 → 296–368 (med 314)** | ≤400 | ✓ |
| Arşivdekiler, dokun→frame (ms) | 74–85 → 73–100 (med 80) | 439–500 → 303–364 (med 306) | **1336–1699 → 438–573 (med 479)** | ≤400 | ✗ |
| Müşteri detayı, en çok siparişli (frame, ms) | 83/104 → 70/83 | 187/217 → 185/252 | **430/580 → 357/454** | (≤300, kapsam dışı) | ⚠ |
| Geri Yükle: onay → liste kullanılabilir (sn) | ~0,1 → ~0,1 | ~2,6 → ~0,9 (701 ms yeniden yükleme + 222 ms çizim) | **~7,7 (en kötü 9,0) → ~1,8 (en kötü 2,2)**: dosya kopyası 0,4 + `loadAll` 0,9–1,1 + çizim 0,4–0,7 | ≤5 | ✓ |
| Bellek TOTAL PSS, liste ekranı Y3 (MB, 3 çalıştırma) | — | 224–228 → ölçülmedi | **492–494 → 155–157** | — | bilgi |
| `loadAll` Y3 (ms, kapsam dışı) | — | ~330 → ~313 | ~910 → ~883 | — | değişmedi |

Y3 tuş tuş ayrıntı (search / render dahil frame, ms, medyan): "salon": s 140/552 · sa 113/515 · sal 74/327 · salo 72/278 · salon 76/282; "tul": t 142/610 · tu 135/506 · tul 132/380; "0533 59": 0: 29/112 · 05: 152/233 · 053: 110/462 · 0533: 63/572 · 0533␣: 63/145 · 0533 5: 28/130 · son: 29/81; "142": 1: 121/531 · 14: 47/382 · 142: 44/146. Yazarken artık UI donmuyor (önce: hızlı yazımda >80 sn).

### 6.2 Görünüm karşılaştırması (H2-b)
Aynı veri (base), önce/sonra ekran görüntüleri `ah-before-*.png` / `ah-after-*.png` (scratchpad): liste, "salon" araması, Arşivdekiler, tarih aralığı, dar pencere (1600x1600 → tek sütun) liste ve Arşivdekiler. Piksel farkı (`PIL ImageChops`, eşik 24) **liste ve sonuç alanında (y>432 px) sıfır**; kalan 164–732 piksellik fark yalnız arama kutusunun imleci ve "Tümü" çipinin odak durumu (üst şerit, liste değil). Köşe yuvarlaması, çerçeve, sütun genişlikleri, "…" kırpması, ⋮ düğmeleri aynı. **Dev bulgusu (düzeltildi):** ilk H2 denemesinde ekran görüntüsü farkı çıktı çünkü (1) tasarım aralıkları `rem` tabanlı (`px-6` = 21 dp, 24 değil) — piksel sabitlemek yerine `px-6`/`pt-3`/`pt-6`/`gap-3` sınıfları korundu; (2) genişlik dış `View`dan ölçülünce dolgu dahil geliyordu — `onLayout` içteki `FlatList`e taşındı.

### 6.3 Hedef tutmayanlar ve ölçülmüş sebepleri
1. **Arama "salon"/"tul" tuş başına `searchArchive` ("tul" 132 ms, "s"/"t" 140 ms).** Tek geçişin içinde süre dağılımı (Y3 "tul", 2651 eşleşen sipariş, geçici `performance.now`): müşteri bölümü 1,2 ms · sipariş düzeyi eşleşme (dizin kullanılıyor) 18 ms · sonuç döngüsü (`isOrderInRange`/`orderMatchText`) 44 ms · **sıralama 70 ms** (`compareOrdersNewestFirst` her karşılaştırmada iki `new Date` + `deliveryDateFromPicker`). Yani süre artık katlama değil, çok sonuçlu sorguda sıralama. İlk tuş ayrıca dizini kurar ("s" en kötü 412 ms; WeakMap soğuk). Dar sorgularda ("salon" 1383 sonuç) 76 ms ile hedefte. Düzeltme adayı (yapılmadı, contract dışı): sipariş gününü sıralamadan önce bir kez hesaplamak.
2. **Render dahil frame ("salon" 282 ms, "142" Y3 146 ms ✓).** `searchArchive` (76) + liste commit'i. Deney: aynı sonuç `data.slice(0, 10)` ile verilince commit 248 → 131 ms (Y3, "salo"), yani kalan ≈110–120 ms sonuç satırlarının ilk çizim penceresi (FlatList varsayılan pencere/toplu çizim). Tahmin değil ölçüm, ama FlatList ayarı (`initialNumToRender`, `windowSize`) denenmedi; contract dışı.
3. **Arşivdekiler Y3 (479 ms, tap gecikmesi ~100–150 ms dahil).** `searchArchive` 7–17 ms; 100 müşteri (50 kart satırı) + 187 sipariş satırı ilk çizimde commit 378–490 ms. Aynı sebep (2): ilk çizim penceresi; arama değil.
4. **Müşteri detayı Y3 (357/454, ⚠).** Kapsam dışı (§Kapsam); yalnız yeniden ölçüldü, 430/580 → 357/454 (liste ekranı artık bellekte hafif olduğu için).

### 6.4 Notlar
- Testler: 1119 geçiyor (önce 958); `foldTurkish` kâhini (27 örnek) eski uygulamayla birebir; `searchArchive` eşdeğerlik testi 200 siparişlik sabit tohumlu veri, 20 sorgu x 3 görünüm x 2 aralık (aynı müşteri/sipariş sırası, aynı `matchText`); dizin önbelleği (spy: ikinci aramada yalnız sorgu katlanır), düzenlenen sipariş, kumaş etiketi değişimi; `orderStatsByCustomer`, `computeCardColumns`, `buildCustomersListItems` birim testleri.
- Bilinen sınır: `foldTurkish`te `I` + birleşik nokta (U+0307) gibi çıplak birleşik işaretli girdiler kâhin derleminde yok; derlemdeki bütün Türkçe girdiler birebir.
- Tablet (SM-X210) §5 PM'de; emülatör sayıları tablete çevrilmez.
- Emülatörde temiz release APK (ölçüm satırsız, H2 `dee6e0d`) kurulu; `perf-y3.db` verisi yüklü.

## Kurallar
- İki commit: **H1** (arama) ve **H2** (liste). Her biri tsc temiz, jest yeşil.
- Dev push etmez, tablete dokunmaz, yalnız `-s emulator-5554`.
- Commit sonu: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- `TASK.md`deki kutuları işaretler, yeni madde açmaz.

## 7. H3: Kalan üç ıska (PM, 2026-10-13)
PM denetimi: H1 + H2 kabul (tsc temiz, 1119 test yeşil, görünüm farkı liste alanında sıfır). Y3'te üç hedef tutmadı, dev'in ölçtüğü sebeplerle küçük bir ek tur:
- **H3-a Sıralama:** `searchArchive` sonuçları sıralamadan önce her sipariş için günü (`orderDay`) **bir kez** hesaplar; karşılaştırıcı hazır günü kullanır. `compareOrdersNewestFirst`in dışa açık davranışı ve testi korunur. Hedef: "tul" (Y3) `searchArchive` ≤100 ms.
- **H3-b İlk çizim penceresi:** `FlatList`in `initialNumToRender` / `maxToRenderPerBatch` / `windowSize` değerleri ölçerek seçilir. Ekranı dolduracak kadar satır ilk çizimde olmalı (boş beyaz alan görünmemeli; 1920x1200 tablet ve 2560x1600 emülatörde). Hedef: "salon" render dahil ≤150 ms, Arşivdekiler dokun→frame ≤400 ms.
- **H3-c İlk tuşta dizin kurulumu** ("s" en kötü 412 ms): dizin, liste ekranı açılıp ilk frame çizildikten sonra boşta (`InteractionManager.runAfterInteractions` ya da `requestIdleCallback`) önceden ısıtılır; ilk tuşta yeniden kurulmaz. Isıtma açılış süresini (≤2,5 sn) uzatmamalı; ölçülür.
Hedef yine tutmazsa sebep ölçülür ve yazılır; daha fazlası yapılmaz (kabul edilebilir eşik farkı PM'in kararı). Sonuçlar §6'ya "H3 sonrası" sütunu. Tek commit **H3**.

Not (PM): `foldTurkish` ayrışık `I` + U+0307 girdisinde eskisinden farklı katlar; Türkçe klavye birleşik `İ` üretir, kabul edildi.

### 6.5 H3 sonrası (Y3, emülatör, 5 tekrar, medyan / en kötü, Dev 2026-10-13)
Aynı yöntem (§6.0). H3-b değeri iki varyantla ölçüldü: **A** = varsayılanlar (10/10/21), **B** = seçilen (`initialNumToRender` 10, `maxToRenderPerBatch` 8, `windowSize` 5).

| Ölçüm | H1+H2 sonrası | **H3 sonrası (B)** | (A: yalnız H3-a + H3-c) | Hedef | Durum |
|---|---|---|---|---|---|
| "tul" son tuş, `searchArchive` (ms) | 132/140 | **70/99** | 75/77 | ≤100 | ✓ (en kötü sınırda) |
| "s" ilk tuş, `searchArchive` (ms, her seferinde yeni açılış, 12 sn sonra) | 140/412 | **79/86** | 80/88 | ≤100 | ✓ |
| "s" ilk tuş, render dahil (ms) | 552/846 | **261/262** | 550/578 | — | bilgi |
| "salon" son tuş, `searchArchive` (ms) | 76/79 | **41/46** | 46/48 | ≤100 | ✓ |
| "salon" son tuş, render dahil (ms) | 282/283 | **130/147** | 250/264 | ≤150 | ✓ |
| "tul" son tuş, render dahil (ms) | 380/428 | **168/213** | 345/366 | — | bilgi |
| Arşivdekiler dokun→frame (ms) | 438–573 (med 479) | **183–243 (med 193)** | 442–565 (med 498) | ≤400 | ✓ |
| Soğuk açılış → kartlar frame (ms) | 1737/1764 | **1818/2480** (ilk açılış 2480, diğer dördü 1788–1891) | 1802/2508 | ≤2500 | ✓ (ısıtma açılışı uzatmadı: `runAfterInteractions` + 150'lik parçalar) |

- **H3-a** sıralama günü bir kez: "tul" `searchArchive` 132 → ~75 ms (sıralama 70 ms'lik payı kalktı). Sıra aynı (eşdeğerlik testi eski karşılaştırıcıyla geçiyor).
- **H3-c** ısıtma (`warmArchiveSearch`, parça başına 150 sipariş, 16 ms ara): ilk tuş 412 → 86 ms en kötü; test: ısıtılan veride ilk aramada yalnız sorgu katlanır.
- **H3-b** asıl kazanç pencere: A ile render hâlâ 250 / Arşivdekiler 498 ms; B ile 130 / 193 ms. Boş alan kontrolü: Y3 Arşivdekiler listesinde iki art arda hızlı kaydırma (`adb input swipe`, 60–80 ms) hemen sonrasında ekran görüntülerinde boş beyaz alan yok (`ah-h3-arch-fling0/2.png`). Çok hızlı kaydırmada pencere dışına çıkma riski FlatList'in doğası; 2560x1600'de ölçüldü, 1920x1200 tablette PM §5'te bakılır.
- Testler: 1120 geçiyor; tsc temiz.

## 8. PM: tablet sonucu (SM-X210, 2026-10-13)
Release APK (`2ce249b`). Önce Yedek Al (Drive, `Perde-Yedek-2026-10-13-2141.db`, 3 müşteri / 7 sipariş). Sonra `perf-y3.db` geri yüklendi (1000 müşteri / 3000 sipariş). Ölçüm tablette ekran kaydıyla yapıldı (`screenrecord`): dokunma anı `pointer_location` şeridinin değiştiği kare, sonuç ise bölgenin son kareye oturduğu kare. Bu sürelere tabletin dokunma iletimi de dahildir; emülatördeki JS ölçümünden fazladır. Araçlar scratchpad'de: `tab/rec.py`, `tab/tapt.py`, `tab/settle.py`. Bitişte kendi yedek geri yüklendi; Deniz ve Fiyat Test listede, `pointer_location` / `show_touches` kapatıldı, `perf-*.db` Download'dan silindi.

| Ölçüm (Y3) | Tablet | Emülatör (H3) | Hedef | |
|---|---|---|---|---|
| Soğuk açılış (uygulama penceresi → kartlar oturdu, 5 tekrar) | 3,21–3,31 sn (med 3,23) | 1,8 sn | ≤2,5 sn | ⚠ |
| Arama: dokunma → harf kutuda | ≈0,03 sn | — | — | ✓ |
| Arama: dokunma → sonuçlar ("s" / "sa" / "sal", 3 tekrar) | 0,31–0,34 / 0,36–0,39 / 0,22–0,25 sn; "salo", "salon" görünür liste değişmedi | 0,13 sn (render dahil, dokunma hariç) | ≤0,15 | ⚠ (kutu donmuyor, sonuç ~⅓ sn geride) |
| Arşivdekiler: dokunma → liste (5 tekrar) | 0,23–0,35 sn (med 0,33) | 0,19 sn | ≤0,4 | ✓ |
| Büyük sipariş #1651 ölçü ekranı (3 tekrar) | ilk 1,0 sn, sonra 0,52–0,54 sn | 0,15 sn | ≤1 sn | ✓ |
| Büyük sipariş Sipariş Özeti (3 tekrar) | geçiş dokunmadan 0,75 sn sonra başlıyor, ekran 1,16 sn'de oturuyor | 0,29 sn | ≤0,5 sn | ✗ (yalnız 36 pencereli sipariş) |
| PDF Teklif: Paylaş → paylaşım penceresi (3 tekrar) | 1,0–1,45 sn | 0,3 sn | ≤4 sn | ✓ |
| Hızlı kaydırma (2 fırlatma, 208 kare) | boş alan yok (liste şeritlerinin std sapması her karede ≥57) | — | — | ✓ |
| Geri Yükle Y3 | ölçülemedi (zamanlama ilk denemede kaçtı); gözle birkaç saniye | 1,8 sn | ≤5 sn | — |

**PM kararı:** Tur kapanır. Arama ve liste sorunu çözüldü: tablette yazarken donma yok, Arşivdekiler ve kaydırma akıcı. Hedefi aşan iki ölçüm var, ikisi de **3 yıllık veride**: açılış 3,2 sn ve 36 pencereli dev siparişte Özet. Kapı haftasında (perdeci, birkaç sipariş) bu sorunlar görünmez. Düzeltme contract'ı şimdi açılmaz. Açılış için aday ölçülmüş durumda (`loadAll` 107 bin satır ilk frame'den önce, HIZ_OLCUMU §6.2-C). Özet için aday ölçülmedi. Veri büyüdükçe (ör. 1 yıl sonra) yeniden ölçülür.
