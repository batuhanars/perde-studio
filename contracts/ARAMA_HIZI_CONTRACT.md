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
(Dev buraya yazar.)

## Kurallar
- İki commit: **H1** (arama) ve **H2** (liste). Her biri tsc temiz, jest yeşil.
- Dev push etmez, tablete dokunmaz, yalnız `-s emulator-5554`.
- Commit sonu: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- `TASK.md`deki kutuları işaretler, yeni madde açmaz.
