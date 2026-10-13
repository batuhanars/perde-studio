# Arşiv Arama (F1-10) — Contract

**Tarih:** 2026-10-13 · **PM:** Opus · **Dev:** Sonnet
**Kaynaklar:** isterler §3 F1-10 ("Arşiv arama: müşteri adı, telefon, tarih aralığı, oda/ürün. Kayıtlı siparişten PDF yeniden üretilebilir. Ustanın 'müşteri gelip şu tarihin kaydını isterse' sorusunun cevabı bu ekran"), usta görüşmesi ("bu müşterinin salon tülü kaç metreydi"), ekran haritası ("Müşteri Listesi: müşterileri listele + ara (arşiv arama buradan)"), `contracts/archive/KALICILIK_SQLITE_CONTRACT.md` K4/K5/§6c (arşivleme = `archived_at`, geri alınabilir, "arayüz sonra"; müşteri arşivlenince aktif siparişlerine aynı damga). Tasarımda tarih/oda/ürün araması ve arşiv görünümü YOK: yeni tasarım turu açılmaz (kural 8), mevcut parçalarla kurulur (arama çubuğu + çipler, `OrderTable` satırı, `OrderStatusBadge`, `DeliveryDateBox`'taki tarih seçici, `ActionMenu`).

**Sahibi kararları (2026-10-13):**
1. **Sonuç biçimi: sipariş satırları.** Ad/telefon araması bugünkü gibi müşteri kartları; tarih aralığı açıkken ya da metin bir siparişin içeriğiyle eşleşince **sipariş satırları** (müşteri · #no · tarih · eşleşen oda/ürün · durum), satıra dokununca sipariş açılır.
2. **Oda/ürün: tek arama kutusu.** Kutu ad ve telefona ek olarak oda adında, ürün tipinde, kumaşta da arar. Yeni düğme yok.
3. **Arşivliler bu turda:** "Arşivdekiler" çipi + ⋮ → "Arşivden Çıkar".

PDF'in "kayıtlı siparişten yeniden üretilmesi" zaten karşılanıyor (F1-9: belge her an aynı veriden, tarih = kilit tarihi); bu turda ek iş yok, sonuçtan açılan kilitli siparişin özetinde belge düğmeleri var.

İki tur: **A1** saf arama + geri alma eylemleri (UI yok) → **A2** ekran. Her turda `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatörde denendi. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru; ham kontrol karakteri yazma.

---

## 1. Ne, ne değil
**Var:** genişletilmiş arama (ad, telefon, sipariş no, oda adı, ürün tipi, kumaş) · sipariş tarihi aralığı · sipariş sonuç satırları · "Arşivdekiler" görünümü + "Arşivden Çıkar".
**Yok:** not içinde arama · fiyat/tutar araması · kaydedilmiş arama · sıralama seçeneği · arşivliyi kalıcı silme · yeni tasarım.

## 2. Kararlar: KİLİTLİ

**A-a. Eşleşme kuralları (saf, `domain/` altında, testli).** Arama metni kırpılır; boşsa metin filtresi yok. Karşılaştırma bugünkü `foldTurkish` kuralıyla (büyük/küçük harf ve Türkçe karakter duyarsız, alt dizge). Tek metin aynı anda şu alanlara bakar:
- **Müşteri düzeyi:** müşteri adı; telefon (bugün ham alt dizge → **yalnız rakamlar** karşılaştırılır: sorgu en az bir rakam içeriyorsa sorgunun ve telefonun rakamları; "0500 123" de "05001234567"yi bulur).
- **Sipariş düzeyi:** **sipariş no** (sorgu `#`'li ya da `#`'siz yalnız rakamsa ve siparişin numarasına **tam** eşitse; "142" #142'yi bulur, #1420'yi bulmaz) · **oda adı** · **ürün tipi** (`productTypeLabel` metni: Tül, Fon, Güneşlik, Stor, Jaluzi, Plise) · **kumaş** (`fabricLabel`; arşivli kumaş dahil, katalogdan).
- Notlar aranmaz.
- Telefon/no kuralı bir müşteri ya da siparişi diğer alanlardan da bulabilir; eşleşme "herhangi biri".

**A-b. Görünüm kuralı: iki bölüm.** Liste alanı yukarıdan aşağı en fazla iki bölüm gösterir:
1. **Müşteriler bölümü** (bugünkü kart ızgarası): **tarih aralığı yokken** görünür; metin müşteri düzeyinde (ad/telefon) eşleşen müşteriler, bugünkü "Tümü / Bu ay" çipi kurallarıyla. Metin boşsa bugünkü tam liste.
2. **Siparişler bölümü** (yeni, sipariş satırları): şu iki durumdan biri varsa görünür: (a) tarih aralığı seçili, (b) metin boş değil ve en az bir sipariş **sipariş düzeyinde** eşleşiyor. İçerik: tarih aralığındaki (varsa) siparişler ∩ metinle eşleşen siparişler, metin burada **hem müşteri hem sipariş düzeyinde** eşleşebilir (tarih aralığı + "Kazım" → Kazım'ın o aralıktaki siparişleri).
- Başlıklar: "MÜŞTERİLER · N", "SİPARİŞLER · N" (mevcut bölüm başlığı stili, ör. müşteri detayındaki "SİPARİŞLER · 2"). Tek bölüm görünüyorsa da başlık yazılır.
- Sıra: siparişler **sipariş tarihi yeniden eskiye**, aynı günde numara büyükten küçüğe.
- Hiçbir şey eşleşmezse tek metin: "Bu aramayla eşleşen kayıt yok." (bugünkü boş arama metni varsa o kullanılır, yenisi yazılmaz).
- Sayfa uzunsa tek kaydırma alanı; iki bölüm aynı kaydırmada.

**A-c. Sipariş satırı.** Müşteri detayındaki `OrderTable` satırının görsel dili (yükseklik, yazı, ayraç); sütunlar: **Müşteri** (ad) · **Sipariş** (#no) · **Tarih** (sipariş tarihi `GG.AA.YYYY`) · **Eşleşme** · **Durum** (`OrderStatusBadge`, rozet turunun dört durumu).
- **Eşleşme metni (saf, testli):** metin sipariş düzeyinde eşleştiyse eşleşen odaların her biri için "<Oda adı>: <o odadaki ürün tiplerinin tekil listesi>" (ör. "Salon 1: Tül, Fon"), birden çok oda " · " ile; eşleşme kumaş ya da ürün tipiyse o tipi/kumaşı içeren odalar. Eşleşme yalnız tarih/müşteri/no ise siparişin bugünkü özet metni (`orderSummary`: "Tül, Fon · 8 pencere"). Taşarsa tek satır "…".
- Satıra dokunmak **aktif** siparişte müşteri detayındaki satırla aynı yere gider (ölçü ekranı; kilitliyse oradan "Sipariş Özeti"). Arşivli görünümde satır dokunulmaz (A-e).
- Dar ekranda sütunlar `orderTableLayout`'un yaptığı gibi oranla küçülür; Müşteri ve Eşleşme kısalır, Durum ve # kısalmaz.

**A-d. Tarih aralığı.** Ölçüt **sipariş tarihi** (`orderDate`). Çip satırına **"Tarih"** çipi: dokununca önce başlangıç, sonra bitiş günü seçilir (mevcut `@react-native-community/datetimepicker`, `DeliveryDateBox`'taki kullanım; yerel gün, `Date` ayrıştırma tuzağına düşmeden — `deliveryDateFromPicker` ile aynı kural). Seçiliyken çip "GG.AA – GG.AA" (yıl farklıysa yıl da) + "×" ile temizlenir. Bitiş başlangıçtan önceyse ikisi yer değiştirir (kullanıcı uyarılmaz). Aralık **iki ucu dahil**, gün olarak karşılaştırılır (saat yok). Başlangıç seçilip bitişte vazgeçilirse aralık kurulmaz.
- "Bu ay" bugünkü anlamında kalır (bu ay eklenen müşteriler, yalnız Müşteriler bölümünü süzer); tarih aralığıyla birlikte seçilebilir ama tarih aralığı varken Müşteriler bölümü zaten gizli. "Tümü / Bu ay" seçimi tarih çipini etkilemez.

**A-e. Arşivdekiler.** Çip satırına **"Arşivdekiler"** çipi ("Tümü / Bu ay" ile **tek seçimli** grup: üçünden biri seçili). Seçiliyken:
- Kaynak **yalnız arşivli kayıtlar**: arşivli müşteriler (Müşteriler bölümü) ve arşivli siparişler (Siparişler bölümü; müşterisi aktif olsa da). Aynı A-a/A-b/A-d kuralları.
- Arşivli müşteri kartı ve arşivli sipariş satırı **açılmaz** (route bugün arşivliyi zaten reddediyor); kartın ve satırın ⋮ menüsünde tek satır **"Arşivden Çıkar"**. Onaysız (geri alınabilir bir eylemin tersi; yanlışlıkla basılırsa yeniden arşivlenir). Çıkarılan kayıt bu görünümden kalkar.
- Arşivli kayıt yoksa: "Arşivde kayıt yok."
- **Boş durum düzeltmesi:** bugün aktif müşteri kalmayınca `EmptyCustomersState` arama çubuğunu gizliyor; arşivli kayıt varken arama çubuğu ve çipler **görünür kalır** (boş durum metni ızgaranın yerinde), yoksa "Arşivdekiler"e ulaşılamaz.
- Kartta/satırda soluk "Arşivlendi · GG.AA.YYYY" (arşiv tarihi). Durum rozeti satırda yine görünür.

**A-f. Arşivden çıkarma kuralı (store, tek yerde, testli).** Arşivlemenin simetriği (`archiveCustomer` gibi iki store'a dokunan eylem tek dosyada):
- **Müşteriyi çıkar:** müşterinin `archivedAt`'i `null`; **aynı damgayı taşıyan** siparişleri de `null` (onunla birlikte arşivlenenler). Müşteriden önce kendi başına arşivlenmiş siparişler (farklı damga) arşivde kalır.
- **Siparişi çıkar:** siparişin `archivedAt`'i `null`; müşterisi arşivliyse **müşteri de** çıkar (yoksa sipariş görünmez bir müşterinin altında kalırdı) ama müşterinin diğer siparişleri dokunulmaz.
- Kilit durumu değişmez (kilitli sipariş kilitli geri gelir). Sipariş numarası değişmez.
- Kalıcı yazım store farkından (bugünkü yol); yedeğe girer.

**A-g. Performans.** Hepsi bellekte (K4). Eşleşme bir kez `useMemo` ile; kumaş etiketi sipariş başına tekrar tekrar katalog taramasın (kumaş id → etiket haritası bir kez). Yüzlerce sipariş × birkaç oda için yeterli; ek indeks yok.

**A-h. Mimari.** Saf: `src/domain/archiveSearch.ts` (ya da `customer.ts`/`order.ts`'e dağıtma; dev tek dosyada toplar, testli): eşleşme, bölüm kuralı, eşleşme metni, tarih aralığı karşılaştırması, sıralama. `matchesCustomerSearch` ve `foldTurkish` mevcut; kopyası yazılmaz (gerekirse `foldTurkish` dışa açılır). Ekran: `CustomersScreen` compose eder; yeni bileşenler `src/screens/customers/components/` altında (`OrderResultsSection`, `OrderResultRow`, `DateRangeChip` gibi). Geri alma eylemleri `src/store/` altında (`archiveCustomer.ts`'in yanına).

## 3. Testler (zorunlu)
**A1**
1. Eşleşme: ad (Türkçe duyarsız), telefon rakam kuralı ("0500 123" ↔ "05001234567"; harfli sorguda rakam kuralı devreye girmez), no tam eşleşme ("142" ↔ #142, #1420 değil; "#142"), oda adı, ürün tipi ("tul" → Tül), kumaş (arşivli kumaş dahil); notlar aranmaz.
2. Bölüm kuralı: tarih yok + ad sorgusu → yalnız Müşteriler; "salon" → Müşteriler (eşleşen yoksa 0) + Siparişler; tarih aralığı → Müşteriler yok, Siparişler aralıktakiler; tarih + ad → o müşterinin aralıktaki siparişleri.
3. Tarih aralığı: iki uç dahil, ters aralık düzelir, gün karşılaştırması (saat dilimi kaymıyor).
4. Eşleşme metni: "Salon 1: Tül, Fon", çok oda, kumaş eşleşmesi, yalnız tarih → özet metni.
5. Sıralama: tarih yeniden eskiye, aynı gün no büyükten.
6. Arşiv görünümü: yalnız arşivliler, aktif müşterinin arşivli siparişi dahil.
7. Arşivden çıkarma (A-f): müşteri + aynı damgalı siparişler; farklı damgalı sipariş kalır; arşivli müşterinin siparişini çıkarınca müşteri de çıkar, diğer siparişleri kalır; kilit korunur; kalıcı yazım (DB'de `archived_at` NULL) ve yedek round-trip.

## 4. Turlar

### Tur A1: Saf arama + arşivden çıkarma (UI yok)
A-a, A-b (saf kural), A-c eşleşme metni, A-d karşılaştırma, A-f, A-g; testler 1–7.

### Tur A2: Ekran
A-b … A-e ekranda. Emülatör: en az 3 müşteri, 6+ sipariş, farklı tarihler, "Salon" adlı odalar, bir arşivli müşteri (2 siparişli), bir aktif müşterinin arşivli siparişi. Senaryolar: "salon" → iki bölüm; "tül" → siparişler; "142" → #142; telefonun boşluklu parçası; Tarih çipi → aralık → yalnız siparişler, "×" temizler; Arşivdekiler → arşivli müşteri + arşivli sipariş, ⋮ Arşivden Çıkar → Tümü'de yeniden görünüyor, müşterinin birlikte arşivlenen siparişleri de; hepsini arşivle → arama çubuğu duruyor, Arşivdekiler'e ulaşılıyor; dar pencere (`wm size`) taşma yok. Ekran görüntüleri scratchpad'e `ar-` önekiyle.

## 5. PM cihaz doğrulaması (A2 sonrası, SM-X210, release APK)
1. Kaldırmadan kurulum; veri yerinde, liste bugünkü gibi.
2. "fiyat" → Fiyat Test kartı; "tül" → Siparişler bölümü, satırda "Oda 1: Tül, Güneşlik, Stor"; "6" → #6; "0555 000" → Fiyat Test.
3. Tarih çipi: 12.10–13.10 → yalnız o günlerin siparişleri, sıralama doğru; "×" ile temizlenir.
4. Satıra dokun → sipariş açılır (kilitliyse özette belge düğmeleri).
5. Bir siparişi ⋮ → Arşivle → Arşivdekiler'de görünür → Arşivden Çıkar → yerinde, kilidi korunmuş.
6. Force-stop sonrası durum yerinde.

Sonuç bu bölüme yazılır; geçerse push, contract arşive.

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

**A1 notları (dev, 2026-10-13)** — karar gerektirmeyen yorumlar, PM itiraz ederse değişir:
1. Telefon rakam kuralı (A-a "sorgu en az bir rakam içeriyorsa"): "salon 1" gibi harf+rakam sorgusunda telefonun "1" rakamıyla eşleşmesi istenmez diye kural yalnız **telefon biçimli** sorguda (yalnız rakam, boşluk, `+`, `-`, parantez) işler. Test 1'in "harfli sorguda devreye girmez" cümlesiyle uyumlu. `matchesCustomerSearch` bu kuralı kullanır (ham alt dizge kalktı; "0500 123" yine bulur).
2. Eşleşme metninde odada ürün yoksa yalnız oda adı yazılır ("Salon 1"), iki nokta ve boş liste yok.
3. Sipariş düzeyinde yalnız no eşleşirse (oda eşleşmedi) eşleşme metni `orderSummary` olur.
4. Müşteri düzeyi eşleşen müşterinin siparişleri, Siparişler bölümü açıkken (başka siparişler oda/tip ile eşleştiği için) listede çıkar; metni özet.
5. Yetim sipariş (müşteri kaydı yok) `customer: null` ile döner.

**A2 notları (dev, 2026-10-13)**
1. Android tarih seçicide ikinci pencere (bitiş günü) ilk pencerenin `onChange`i içinde hemen açılınca düşüyordu (emülatörde görüldü); `setTimeout(0)` ile bir kare sonra açılıyor. Gün seçimi sırası: başlangıç 13, bitiş 12 -> "12.10 – 13.10" (ters aralık düzeldi).
2. Arama kutusunun placeholder'ı "İsim veya telefon ara" olarak kaldı (contract değiştirmiyor). Kutu artık oda/ürün/kumaş/no da arıyor; ipucu metni istenirse PM kararı.
3. Boş sonuç metni: bugünkü "Eşleşen müşteri bulunamadı." korundu (A-b kuralı); sipariş/tarih aramasında da aynı metin çıkar. "Arşivde kayıt yok." yalnız arşiv görünümü + boş arama + boş tarih iken.
4. Arşivde hiç kayıt kalmayınca (son kayıt çıkarıldı) "Arşivdekiler" çipi seçili kalmaz, görünüm "Tümü"ye döner (ekranda türetilir, `effectiveFilter`).
5. Eşleşme/Müşteri sütunları kısalır, Sipariş no/Tarih/Durum kısalmaz (`computeResultColumnWidths`). Aşırı dar kapsayıcıda (~530dp) Durum sağdan kırpılır; mevcut `OrderTable` aynı eşikte daha erken taşıyor (sabit 624dp + özet 160). 960dp pencerede taşma yok, uzun metin "…".
6. `CustomerGrid` artık kendi `ScrollView`ini taşımıyor; tek kaydırma `CustomersScreen`de (iki bölüm aynı kaydırmada). Müşteriler bölümü başlığı "Müşteriler · N" (label varyantı büyütüyor).

### A1 sonucu (PM denetimi, 2026-10-13, `020a21f`)
tsc temiz, jest 948/948 (+25). Saf `searchArchive` tek giriş noktası (arşiv süzmesi içeride), `orderDay` yerel güne `deliveryDateFromPicker` ile (saat dilimi kaymıyor), `foldTurkish` dışa açıldı (kopya yok). Arşivden çıkarma `src/store/restoreFromArchive.ts`, kalıcı yazım + yedek testli. Dev notları 1–5 kabul (telefon kuralının yalnız telefon biçimli sorguda işlemesi "salon 1" yanlış eşleşmesini önlüyor; Siparişler bölümünde müşteri düzeyinde eşleşen müşterinin siparişleri A-b'ye uygun). Push edildi.

### A2 sonucu (PM denetimi, 2026-10-13, `4a57db3`)
tsc temiz, jest 951/951. `ar-s-tul.png`: iki bölüm, satır dili `OrderTable` ile aynı, eşleşme metni "Salon 1: Tül, Fon · Mutfak: Tül", rozetler dört durumlu. Dev notları 1, 4, 5, 6 kabul (aşırı dar kapsayıcıda Durum kırpılması mevcut `OrderTable` ile aynı sınır; SM-X210 1442 dp'de oluşmuyor).
**Tur A2b (PM, cihaz öncesi, dev notları 2–3 + ekran görüntüsü):**
1. Arama kutusunun ipucu **"Ad, telefon, sipariş no, oda veya kumaş ara"** (kutu artık bunları arıyor; eski "İsim veya telefon ara" yanıltıcı).
2. Boş sonuç metni arama/tarih/çip ne olursa olsun **"Bu aramayla eşleşen kayıt yok."** ("Eşleşen müşteri bulunamadı." sipariş aramasında yanlış şey söylüyor). "Arşivde kayıt yok." ve "Aktif müşteri yok." yerinde kalır.
3. Siparişler bölümü sonuç gösterirken **Müşteriler bölümü 0 ise hiç çizilmez** (başlığı dahil; `ar-s-tul.png`'deki boş "MÜŞTERİLER · 0"). Müşteriler 0 ve Siparişler de 0 ise yalnız boş metin. Saf `searchArchive` sonucunda karar verilir (ekranda kural yazılmaz), testli.

### §5 cihaz doğrulaması, ilk geçiş (PM, 2026-10-13, `4a0146b`, SM-X210 release APK)
1. ✓ Kaldırmadan kurulum; Deniz + Fiyat Test yerinde; yeni ipucu "Ad, telefon, sipariş no, oda veya kumaş ara"; çipler Tümü · Bu ay · Arşivdekiler · Tarih.
2. ✓ "fiyat" → MÜŞTERİLER · 1; "tul" → yalnız SİPARİŞLER · 3 (#6, #5 "Oda 1: Tül, Güneşlik, Stor", #4 Deniz "Oda 1: Tül, Fon"), boş Müşteriler bölümü yok; "6" → #6; "0555 000" → Fiyat Test.
3. ✓ Tarih 12 → 13 Eki: çip "12.10 – 13.10", yalnız #7, #6 (yeniden eskiye), Müşteriler gizli; "×" temizliyor.
4. ✓ "6" → satır → #6 ölçü ekranı (Tamamlandı) → Sipariş Özeti'nde Müşteri Teklifi / İmalat Föyü.
5. ✗ **Kısmen.** #7 ⋮ → Arşivle → listeden kalktı. **Arşivdekiler'de boş aramayla #7 GÖRÜNMÜYOR**, yalnız arşivli müşteri Selin; "7" aranınca "Arşivlendi · 13.10.2026" ile çıkıyor; ⋮ → Arşivden Çıkar → Tamamlandı rozetiyle geri geldi. Kök neden PM'in A-b kuralı: Siparişler bölümü yalnız tarih ya da sipariş düzeyi eşleşmede açılıyor; arşiv görünümünde bu kural arşivli siparişleri gizliyor.
6. ✓ Force-stop sonrası #7 aktif, Tamamlandı.

### Tur A2c (PM): arşiv görünümünde arşivli siparişler boş aramada da listelenir
**A-e'ye ek kural:** "Arşivdekiler" seçiliyken Siparişler bölümü, metin ve tarih boş olsa da **bütün arşivli siparişleri** gösterir (metin/tarih varsa onlarla süzülür, A-a/A-d). Müşteriler bölümü arşivli müşterileri gösterir (bugünkü gibi). İkisi de 0 ise "Arşivde kayıt yok.". Sıralama A-b'deki gibi. Karar `searchArchive`'de, testli: arşiv görünümü + boş metin + tarih yok → `showOrders` true ve aktif müşterinin arşivli siparişi listede.

### §5 tekrar (PM, 2026-10-13, A2c `d5cc958`, SM-X210 release APK): 6/6
5. ✓ #7 ⋮ → Arşivle → Arşivdekiler **boş aramayla**: MÜŞTERİLER · 1 (Selin, arşiv 09.10.2026) + SİPARİŞLER · 4 (#7 "Arşivlendi · 13.10.2026", Selin'in #3, #2, #1) → #7 ⋮ → Arşivden Çıkar → SİPARİŞLER · 3; force-stop sonrası Fiyat Test'te #7 Tamamlandı.
Diğer maddeler ilk geçişte ✓ (yukarıda). tsc temiz, jest 952/952. Geçti; push, arşiv.
**Tablette kalan iz:** arşivli müşteri Selin (09.10, önceki testlerden; dokunulmadı).
