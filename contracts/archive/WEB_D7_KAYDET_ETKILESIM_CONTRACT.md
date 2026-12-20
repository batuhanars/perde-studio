# Web D7: Açık Kaydet + geri al, tuval etkileşimi — Contract

**Tarih:** 2026-12-20 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-20). D7a `e3d1e6b` + D7b `a301178` + D7c `ac4d2aa` + D7d `85eb72b`. PM doğrulaması: mobile tsc temiz, jest 2867/2867, PDF anlık görüntüleri (4) aynı, panel build + lint temiz. Canlı panel gerçek sunucuda (D2 Test #3/Salon), gerçek fare/klavye, DB okumasıyla: değişiklik kaydedilmeden DB değişmedi; Ctrl+Z / Ctrl+Y; Ctrl+S yalnız o pencereyi yazdı, geçmiş temizlendi; pencere sil → Ctrl+Z → DB'de silme yok, oda temiz; kirli odadan Oda 1'e geçişte soru, Enter kaydetti (DB doğrulandı); ürüne tıklayınca hızlı menü; pencere sürükleme tek Ctrl+Z ile geri alındı; tutuş başkasındayken "düzenliyor" engeli; Geri Yükle şeridi + Sil. Karanlık temada çevre okunur, tuval açık. Tablet release APK regresyonu yapılmadı (gerekçe: tablet kodunda yalnız `HISTORY_LIMIT` re-export; PDF yolu anlık görüntülerle bayt bayt aynı). Gözlemler (sonraki tura): (1) değer girip Tab'dan sonra oda kartına ilk tıklama bir kez yok sayıldı, ikinci tıklamada soru çıktı; (2) silmeyi geri alınca seçim silinen pencereye değil Pencere 1'e döndü (§1c seçim geri gelir); (3) dev testi sırasında D2 Test siparişine gerçek sunucuda bir yazım gitti (sol 250), PM testi sağı 260'a geri yazdı. Elle denenmedi: Kaydetmeden Geç, Oda Ekle sorusu, tutuş dönüşünde "siz yokken değişti", Çıkış Yap'ta yedek silme. Sahibinin 2026-12-20 kararları: oda = dosya, Katalog D8, karanlıkta tuval temadan bağımsız (§2d).
**Kaynak:** 2026-12-19 sahibi önerisi ve onayı: "Tuvalde düzenleme yaparken Kaydet butonu olsun, kaydedene kadar buluta göndermesin, böylece geri alınabilir olur." PM korumaları onaylı: kaydedilmemiş göstergesi + Ctrl+S, çıkışta sor, tarayıcı yedeği + Geri Yükle, tutuş düşerse taslak kaybolmaz. Önceki: `archive/WEB_D6_TUVAL_GORUNUMU_CONTRACT.md` (D7'ye devredilen: ürün kartlarının içi eski görünümde). Bkz. `archive/WEB_D4A_OLCU_DUZELTME_CONTRACT.md` (tutuş, yazma kuyruğu), `archive/WEB_D5_OLCU_TUVALI_CONTRACT.md` (kısayollar).

Dev push etmez, uzağa uygulamaz. **Sunucu değişikliği yok.** **Tablet değişmez** (tablet zaten yerel + oda başına geri al; `shared/` değişikliği tablet davranışını değiştirmez). Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç

Panel ölçü ekranında (`/orders/:id/measure`):
1. **Açık Kaydet modeli, oda bazlı:** odadaki değişiklikler Kaydet'e basılana kadar yalnız tarayıcıda (taslakta) durur, buluta gitmez. Geri al / ileri al o odanın taslağında çalışır. Kaydedince o odanın geçmişi silinir.
2. **Tuval etkileşimi tablete denk:** ürün katmanına tıklayınca hızlı menü, pencereyi sürükleyerek taşıma.
3. **Ürün kartlarının içi** tablet görünümüne gelir (D6'dan kalan).

**Kapsam dışı:** panelin diğer formları (müşteri, sipariş başlığı, para: D2/D3) **otomatik kayıtta kalır**. Bu model yalnız ölçü ekranı içindir. Ölçü ekranındaki fiyat/seçenek sayfaları (Fiyat Gir, Seçenekler) ölçü taslağının parçasıdır, Kaydet'e tabidir.

## 1. Açık Kaydet modeli — oda = dosya (sahibi kararı 2026-12-20)

Sahibinin modeli: **her oda bir dosya / çalışma alanıdır.** Geri al ve kayıt oda bazlıdır. Tablette bu yapı yoktur ve gerekmez (tablet her değişikliği anında yerel veritabanına yazar, senkron sonra gönderir); panel doğrudan buluta yazdığı için Kaydet panelin tek ek adımıdır.

### 1a. Kural
- Ekran açılınca tutuş alınır (D4a gibi). Taslak = sunucudaki sipariş.
- Oda içindeki her düzenleme taslağa uygulanır, **ağa gitmez**.
- **Kaydet yalnız seçili odanın değişikliklerini yazar:** `lastSaved` içinde yalnız o oda taslaktaki hâliyle değiştirilir, `orderChangeRows(lastSaved, lastSavedWithRoom)` farkı tek seferde yazılır (saf yardımcı shared'da, ör. `withRoomFromDraft(lastSaved, draft, roomId)`; testli).
- **Aynı anda en fazla bir odada kaydedilmemiş değişiklik olur** (oda değiştirmek §1d sorusundan geçer). Yedek, çıkış sorusu ve "siz yokken değişti" penceresi hep tek odayla ilgilenir.
- Kaydet başarılı: o odanın `lastSaved` hâli güncellenir, **o odanın geçmişi temizlenir**, tarayıcı yedeği silinir, kısa bir "Kaydedildi" onayı görünür (alışkanlık geri bildirimi).
- Kaydet başarısız: taslak ve geçmiş korunur, "Kaydedilemedi" + **Tekrar Dene**. Sunucu "başkası düzenliyor" derse salt okunura geçilir (D4a kuralı), taslak korunur.
- **Oda listesindeki işler dosyanın içi değil, dosyanın kendisidir: hemen kaydedilir, geri al'a girmez.** Oda Ekle, Odayı Sil (içi doluysa onaylı, D4b), Adını Değiştir. Bunlardan önce seçili odada kaydedilmemiş değişiklik varsa §1d sorusu gelir (Oda Ekle dahil). Odayı Sil seçili odanın kendisiyse ve odada kaydedilmemiş değişiklik varsa soru sorulmaz: silme onayı yeterlidir, taslak atılır.
- Tutuşun tazelenmesi bugünkü gibi etkinliğe bağlı kalır.

### 1b. Üst şerit
- Kayıt durumu: seçili odada kaydedilmemiş değişiklik varsa belirgin **"Bu odada kaydedilmemiş değişiklik var"** göstergesi (renk + metin, yalnız renk değil); oda listesinde o odanın kartında küçük bir işaret.
- **Kaydet** birincil düğme, oda temizken pasif. Düğmede kısayol ipucu görünür (**"Ctrl+S"**, Mac'te "⌘S"): sahibinin hedefi perdecinin Ctrl+S alışkanlığı, sorular ancak unutulunca çıksın. Ctrl+S (Cmd+S) tarayıcının "sayfayı kaydet"ini engeller. Kaydederken "Kaydediliyor…" ve pasif.
- **Düzenlemeyi Bitir** ikincil düğmeye iner; kirliyse önce §1d sorusu, sonra D4a'daki gibi tutuşu bırakıp sipariş sayfasına döner.

### 1c. Geri al / ileri al
- **Saf geçmiş modülü `shared/`da** (ör. `shared/domain/editHistory.ts`, Vue'suz, jest'li): **oda başına** `past` / `future` yığınları (tabletin `historyByRoom` mantığı), kayıt = `{ room, selectedWindowId }`. Sınır **50** (`HISTORY_LIMIT`; tabletin sabiti shared'a taşınır ve tablet oradan import eder ya da shared'dan okunur, kopya değil; dev seçer, gerekçe raporda).
- **Geri al yalnız seçili odada çalışır**, başka odaya atlamaz. Oda değiştirince yeni odanın geçmişi boştur (önceki oda kaydedildi ya da atıldı).
- **Bir adım = bir tamamlanan işlem:** ölçü kutusunda yazılan değer Enter / Tab / odak kaybıyla bir adım (her tuş değil); sürükleme bırakınca bir adım; pencere/parça ekle-sil-sırala, tür değiştir, not, fiyat, seçenek her biri bir adım. Değişiklik yapmayan işlem geçmişe girmez. Yeni düzenleme `future`'ı siler.
- Düğmeler tuval başlığında, tabletteki yerde: **Geri Al · İleri Al · ayraç · "Ölçüler cm"**. Pasifken soluk ve tıklanmaz (tablet `HistoryButton`). Salt okunurda yok.
- Kısayollar: **Ctrl+Z** geri al, **Ctrl+Shift+Z** ve **Ctrl+Y** ileri al. Açık bir yazı kutusunun içindeyken kısayol tarayıcıya bırakılır; kutu dışında uygulamanın geri alı çalışır. Kısayollar yardım penceresine (D5) Ctrl+S ile birlikte eklenir.
- **Silinmiş kaydı diriltme riski bu modelde yok:** silme Kaydet'e kadar sunucuya gitmez, kaydedince geçmiş silinir. Testle sabitlenir: "pencere sil → geri al → kaydet" farkı boş; "sil → kaydet" sonrası geri al pasif.

### 1d. Odadan çıkış sorusu
- Seçili odada kaydedilmemiş değişiklik varken **başka odaya geçiş, Oda Ekle, Adını Değiştir (başka oda), Düzenlemeyi Bitir, geri oku, sol menüden başka sayfa, tarayıcı geri tuşu** (router guard) şu pencereyi açar: **"Bu odada kaydedilmemiş değişiklikler var."** düğmeler **Kaydet** (birincil, **Enter varsayılan**; kaydedip işleme devam eder, kayıt başarısızsa durur ve hata görünür) · **Kaydetmeden Geç** (o odanın değişiklikleri ve yedeği atılır, işleme devam edilir) · **Vazgeç** (Esc; hiçbir şey olmaz).
- Sekme kapatma / yenileme: tarayıcının kendi uyarısı (bugünkü `beforeunload`, kirliyken). Tarayıcı yedeği (§1e) bu durum için.
- **Gözlem (PM):** kağıttan aktarma süre provasında bu soru akışı yavaşlatırsa alternatif "odadan çıkınca sormadan kaydet"tir; bu turda yazılmaz, prova sonucuna göre karar verilir.

### 1e. Tarayıcı yedeği
- Kirli taslak her düzenlemeden sonra (kısa gecikmeyle, ör. 1 sn, dev seçer) `localStorage`'a yazılır. Anahtar: kullanıcı + firma + sipariş. İçerik: kirli odanın kimliği ve taslak hâli, dayandığı `lastSaved` odasının imzası (içerik özeti ya da eşdeğeri; dev seçer, gerekçe raporda), kayıt zamanı, şema sürümü.
- Serileştirme ve doğrulama **saf ve shared'da** (bozuk/eski şemalı yedek sessizce atılır, uygulama çökmez; testli).
- Ekran açılınca o sipariş için yedek varsa ve sunucudakinden farklıysa üstte şerit: **"‹Oda adı› odasında kaydedilmemiş bir taslak bulundu (tarih saat)."** düğmeler **Geri Yükle** (o oda seçilir, taslak yüklenir, kirli, Kaydet bekler, geçmiş boş) · **Sil**.
- Sunucudaki oda yedeğin dayandığı hâlden sonra değişmişse şerit bunu da söyler: "Bu oda taslaktan sonra başka bir cihazda değişti. Geri yüklerseniz o değişikliklerin üstüne yazılabilir." Karar kullanıcının. Oda sunucuda silinmişse yedek "oda artık yok" der ve yalnız Sil sunulur.
- Yedek şu durumlarda silinir: başarılı Kaydet, Kaydetmeden Geç, Sil, **Çıkış Yap** (paylaşılan bilgisayarda müşteri verisi kalmasın; o kullanıcının tüm ölçü yedekleri).
- Salt okunurda ve kilitli siparişte yedek yazılmaz.

### 1f. Tutuş düşerse
- Salt okunura geçişte taslak ve geçmiş **bellekte kalır**, tarayıcı yedeği durur. Uyarı metni bugünkü `holdLostText`.
- **Düzenlemeye Devam Et** tutuşu yeniden alırsa ve oda kirliyse sunucudaki oda `lastSaved` odasıyla karşılaştırılır.
  - Değişmemişse: düzenleme kaldığı yerden sürer.
  - Değişmişse (sahibi onayı 2026-12-20): kendiliğinden yazılmaz, pencere: **"Bu oda siz yokken başka bir cihazda değişti."** düğmeler **Taslağımı Kaydet** (üstüne yazar) · **Değişiklikleri Al** (taslak önce tarayıcı yedeğine yazılır, sonra sunucudaki yüklenir) · **Vazgeç** (salt okunurda kalır).
- Karşılaştırma saf işlev olarak shared'da, testli.
## 2. Tuval etkileşimi

### 2a. Ürün katmanına tıklama (tablet `ProductQuickModal`, Teslim J7)
- Pencere gövdesinde bir ürün katmanına tıklanınca pencere seçilir ve **hızlı menü** açılır. Üst üste birden çok perde varsa önce **"Hangi perde?"** listesi (tablet etiketleriyle, `productLayerLabels`).
- Menü: **Ölçü Gir** (ürün ölçüsü; satırda geçerli ölçü yazılı) · **Fiyat Gir** (mevcut `PricingSheet`; satırda kumaş + hızlı hesap ya da "Girilmedi") · **Seçenekler** (yalnız seçeneği olan türde; mevcut `OptionsSheet`). Satır metinleri tabletteki saf yardımcılardan (`productSizeChips`, `pricingRowModel`, `optionsSummary`); bunlar shared'da değilse saf olanlar taşınır, tablet importu değişir, davranışı değişmez.
- Ölçü Gir panelde **klavyeyle** yazılır (numpad yok, D5 kuralları: `parseNum`, "180+5", boş = null, Tab sıradaki alana).
- Menü fareye yakın açılır (popover), Esc ve dışarı tıklama kapatır. Salt okunurda menü açılmaz, yalnız pencere seçilir (tablet L2).
- Etkileşim kimliği: ekran çizimi katmanlara `data-layer-id` (ya da eşdeğeri) verir; PDF çizimi (`document`) **değişmez**, anlık görüntüler bayt bayt geçer.

### 2b. Pencere sürükleme (tablet `useWindowDrag`, G10f)
- Pencere gövdesinden fareyle basılı tutup sürükleyince pencere taşınır. Tıklama ile sürüklemeyi bir eşik ayırır (tabletin eşiği/sabiti; yoksa küçük sabit, adı ve gerekçesi kodda).
- Sürükleme sırasında yalnız görüntü kayar, taslağa yazılmaz; **bırakınca tek** `moveWindowInRooms` (shared) çağrısı = geçmişte tek adım. Esc sürüklemeyi iptal eder (yazmadan).
- Zoom altında fare deltası ölçeğe bölünür (pencere imlecin altında kalır). Boşluk + sürükle (D5 kaydırma) ve ölçü kutusuna tıklama bozulmaz.
- Panelin çakışma itmesi (`roomCanvasLayout`, yalnız gösterim) olduğu gibi kalır.
- Salt okunurda sürükleme yok.

### 2c. Ürün kartları tablet görünümünde
- Sağ paneldeki ürün kartlarının içi tablet `ProductRow` / `ProductsSection` / `LayerCalcCard` görünümüne gelir (D6'da dış kabuk uyarlanmıştı). Değerler tablet sabitlerinden, göz kararı değil (CLAUDE.md kural 8). İşlevler (D4b) aynen kalır.

### 2d. Karanlık tema (sahibi kararı 2026-12-20)
- **Tuval hiçbir şekilde temadan etkilenmez:** ızgaralı zemin, pencere çizimi, ölçü baloncukları, "?" kutuları, not işareti, seçim vurgusu, ürün katmanları ve etiketleri, zoom düğmeleri her temada tabletteki açık (kâğıt) görünümde kalır. Renkler tablet sabitlerinden, tema değişkeninden değil (12-18 kâğıt zemini kararıyla aynı mantık: çizim = PDF).
- **Tuvalin çevresi panelin temasına uyar:** üst şerit, sol oda listesi (kartlar, seçili kart, "+ Oda Ekle"), tuval başlığı (Pencere Ekle, Geri Al / İleri Al), sağ panel (parça satırları, + Duvar / + Cam, yükseklikler, toplam, not, ürün kartları ve içleri, ölçü kutuları), açılır pencereler ve hızlı menü. Sabit açık renk (beyaz kart, koyu yazı) yerine panel tema değişkenleri; aynı kartta sabit renk ile tema rengi karışmaz.
- Bilinen bozukluk (sahibinin 12-20 ekran görüntüsü, karanlık tema): seçili olmayan oda kartı ve "+ Oda Ekle" okunmuyor; sağ panelde beyaz kart içinde beyaz yazı ("Duvar", "Cam", "Sol/Sağ yükseklik", "Toplam genişlik"); + Duvar / + Cam ve geri al düğmeleri soluk.
- Doğrulama: ekran iki temada (aydınlık + karanlık) görüntülenir, her metin okunur; tuval iki temada piksel olarak aynı görünür.

## 3. Katalog → D8 (sahibi onayı 2026-12-20)

Bu turda **yok.** Panelde katalog yazma yolu yok (yalnız `CatalogPicker` seçimi); tabletin katalog yönetimi (~850 satır) ayrı bir tur olur: D8. Katalog siparişe ait olmadığı için Kaydet modeline girmez, değişiklikleri hemen yazılır (tablet K4: kilitli siparişte de açılır). D7'de tuval başlığına Katalog düğmesi **konmaz** (işlevsiz düğme yok).
## 4. Ortak kod (`shared/`)
- `editHistory` (oda başına saf geçmiş), `withRoomFromDraft` (oda bazlı kayıt farkı), tarayıcı yedeği serileştirme/doğrulama, "sunucudaki oda değişti mi" karşılaştırması: hepsi saf, Vue'suz, jest'li.
- `writeQueue`: otomatik yazma kapatılabilir olur (ör. `autoWrite: false`; `edit` yalnız taslağı değiştirir, yazmayı `save()`/`flush()` başlatır). Mevcut testler geçer, yeni mod için testler eklenir. Tablet `writeQueue` kullanmıyorsa tablete etkisi yok (dev doğrular, raporda yazar).
- Hızlı menü satır yardımcıları gerekiyorsa §2a'daki gibi taşınır.

## 5. Korunanlar
Tutuş alma/tazeleme/devral (D1/D4a), salt okunur, kilitli sipariş ("Düzenlemek için aç"), D4b yapı işlemleri ve onay pencereleri, D5 kısayolları ve yerinde yazma, D6 görünümü, mock mod, PDF çizimi.

## 6. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` (shared testleri dahil; tablet testleri değişmeden geçer). Panel `npm run build` + `npm run lint`.
2. Jest en az: oda başına geçmiş (adım, sınır 50, yeni düzenleme future'ı siler, seçili pencere geri gelir, aynı değer adım değil, başka odanın yığınına dokunmaz); oda bazlı kayıt farkı yalnız o odanın satırlarını içerir; "sil → geri al → kaydet" fark boş; kaydet sonrası geri al pasif; yazma kuyruğu el modu (düzenleme yazmaz, kaydet yazar, hata taslağı korur); yedek serileştirme (bozuk/eski şema atılır, oda silinmişse tanınır); sunucudaki oda değişti karşılaştırması.
3. Mock modda elle: düzenle → gösterge → Ctrl+Z / Ctrl+Y → Ctrl+S → gösterge temiz, geri al pasif; kirli odadan başka odaya geçişte üç düğme, Enter kaydeder; Oda Ekle'de soru; sayfa yenile → Geri Yükle şeridi; ürüne tıkla → menü; pencere sürükle → tek geri al adımı. Ekran görüntüsü yolları rapora.

## 7. Alt görevler (ayrı commit)
- **D7a** shared: oda başına `editHistory`, `withRoomFromDraft`, yazma kuyruğu el modu, yedek serileştirme, sunucudaki oda değişti karşılaştırması; testler.
- **D7b** panel: oda bazlı açık Kaydet (gösterge, oda kartı işareti, Kaydet + Ctrl+S ipucu, Kaydedildi onayı), geri al/ileri al düğmeleri + kısayollar, odadan çıkış sorusu, oda listesi işlerinin hemen kaydı, tarayıcı yedeği + Geri Yükle, Çıkış Yap'ta yedek silme, tutuş dönüşünde değişti penceresi.
- **D7c** panel: ürün katmanına tıklama + hızlı menü, pencere sürükleme, ürün kartları tablet görünümü.
- **D7d** panel: karanlık tema (§2d): tuval temadan bağımsız, çevresi tema değişkenleriyle; iki temada ekran görüntüsü.

## 8. PM doğrulaması
1. Canlı panel (D2 Test #4), gerçek sunucuda: düzenle → kaydetmeden DB değişmemiş (DB'den okunarak) → Ctrl+S → DB'de yalnız o odanın farkı var. Pencere sil → geri al → Kaydet: DB'de silme yok. Kirli odadan başka odaya geçiş: soru, Enter kaydeder.
2. Kirli taslakla sekmeyi kapat → aç → Geri Yükle → Kaydet.
3. Tutuşu tabletten devral → panel salt okunur, taslak durur; tablette aynı odayı değiştir, bırak → panelde Devam Et → "siz yokken değişti" penceresi.
4. Ürün menüsü ve sürükleme canlıda; tablet regresyonu (shared değiştiyse release APK): ölçü ekranı, hızlı menü, sürükleme + geri al önceki gibi. PDF anlık görüntüleri değişmedi.
5. Sonra push.
