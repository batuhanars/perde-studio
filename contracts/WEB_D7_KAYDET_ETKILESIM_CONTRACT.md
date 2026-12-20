# Web D7: Açık Kaydet + geri al, tuval etkileşimi — Contract

**Tarih:** 2026-12-20 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK, sahibi onayı bekliyor ("devret" gelmeden dev başlamaz).
**Kaynak:** 2026-12-19 sahibi önerisi ve onayı: "Tuvalde düzenleme yaparken Kaydet butonu olsun, kaydedene kadar buluta göndermesin, böylece geri alınabilir olur." PM korumaları onaylı: kaydedilmemiş göstergesi + Ctrl+S, çıkışta sor, tarayıcı yedeği + Geri Yükle, tutuş düşerse taslak kaybolmaz. Önceki: `archive/WEB_D6_TUVAL_GORUNUMU_CONTRACT.md` (D7'ye devredilen: ürün kartlarının içi eski görünümde). Bkz. `archive/WEB_D4A_OLCU_DUZELTME_CONTRACT.md` (tutuş, yazma kuyruğu), `archive/WEB_D5_OLCU_TUVALI_CONTRACT.md` (kısayollar).

Dev push etmez, uzağa uygulamaz. **Sunucu değişikliği yok.** **Tablet değişmez** (tablet zaten yerel + oda başına geri al; `shared/` değişikliği tablet davranışını değiştirmez). Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç

Panel ölçü ekranında (`/orders/:id/measure`):
1. **Açık Kaydet modeli:** değişiklikler Kaydet'e basılana kadar yalnız tarayıcıda (taslakta) durur, buluta gitmez. Geri al / ileri al bu taslakta çalışır. Kaydedince geçmiş silinir.
2. **Tuval etkileşimi tablete denk:** ürün katmanına tıklayınca hızlı menü, pencereyi sürükleyerek taşıma.
3. **Ürün kartlarının içi** tablet görünümüne gelir (D6'dan kalan).

**Kapsam dışı:** panelin diğer formları (müşteri, sipariş başlığı, para: D2/D3) **otomatik kayıtta kalır**. Bu model yalnız ölçü ekranı içindir. Ölçü ekranındaki fiyat/seçenek sayfaları (Fiyat Gir, Seçenekler) ölçü taslağının parçasıdır, Kaydet'e tabidir.

## 1. Açık Kaydet modeli

### 1a. Kural
- Ekran açılınca tutuş alınır (D4a gibi). Taslak = sunucudaki sipariş.
- Her düzenleme taslağa uygulanır, **ağa gitmez**. Yazma yalnız **Kaydet** ile olur: `orderChangeRows(lastSaved, draft)` farkı tek seferde yazılır (bugünkü kuyruk mantığı, otomatik tetik kapalı).
- Kaydet başarılı: `lastSaved = draft`, geri al/ileri al geçmişi **temizlenir**, tarayıcı yedeği silinir, gösterge "Kaydedildi".
- Kaydet başarısız: taslak ve geçmiş korunur, gösterge "Kaydedilemedi" + **Tekrar Dene**. Sunucu "başkası düzenliyor" derse salt okunura geçilir (D4a kuralı), taslak korunur.
- Tutuşun tazelenmesi bugünkü gibi etkinliğe bağlı kalır (düzenleme = etkinlik). Yazma olmadığı için tutuş yalnız tazelemeyle tutulur, bu zaten öyle.

### 1b. Üst şerit
- Sağda kayıt durumu: temizken "Kaydedildi" (ya da hiç yazı yok, ilk açılışta), kirliyken belirgin bir **"Kaydedilmemiş değişiklik var"** göstergesi (renk + metin, yalnız renk değil).
- **Kaydet** düğmesi birincil, taslak temizken pasif. **Ctrl+S** (Mac'te Cmd+S) aynı işi yapar, tarayıcının "sayfayı kaydet"i engellenir. Kaydederken düğme "Kaydediliyor…" ve pasif.
- **Düzenlemeyi Bitir** ikincil düğmeye iner. Taslak kirliyse §1d penceresi açılır, temizse D4a'daki gibi tutuşu bırakıp sipariş sayfasına döner.

### 1c. Geri al / ileri al
- **Saf geçmiş modülü `shared/`da** (ör. `shared/domain/editHistory.ts`, Vue'suz, jest'li): `past` / `future` yığınları, her kayıt = `{ order, selection }` (sipariş anlık görüntüsü + o anki seçili oda/pencere). Sınır tabletinki gibi **50** (`HISTORY_LIMIT`; aynı sabit shared'a taşınır ya da aynı değer shared'da tanımlanır, tablet importu değişmezse kopya değil import tercih edilir, dev seçer, gerekçe raporda).
- **Tek geçmiş, sipariş düzeyinde** (tabletteki gibi oda başına değil). Gerekçe: panelde bir işlem birden çok odaya dokunabilir ("Hepsine uygula" gibi), oda başına yığın bunu yanlış bölerdi. Geri al seçimi de geri getirir: geri alınan değişiklik başka odadaysa o oda ve pencere seçilir, kullanıcı neyin geri alındığını görür.
- **Bir adım = bir tamamlanan işlem:** ölçü kutusunda yazılan değer Enter / Tab / odak kaybıyla bir adım olur (her tuş değil); sürükleme bırakınca bir adım; ekle/sil/sırala/tür değiştir/not/fiyat/seçenek her biri bir adım. Değişiklik yapmayan işlem (aynı değer) geçmişe girmez.
- Yeni düzenleme `future`'ı siler.
- Düğmeler tuval başlığında, tabletteki yerde: **Geri Al · İleri Al · ayraç**, sonra (§3) Katalog, sonra "Ölçüler cm". Pasifken soluk ve tıklanmaz (tablet `HistoryButton`). Salt okunurda yok.
- Kısayollar: **Ctrl+Z** geri al, **Ctrl+Shift+Z** ve **Ctrl+Y** ileri al. Açık bir yazı kutusunun içindeyken kısayol tarayıcıya bırakılır (kutunun kendi geri alı); kutu dışında uygulamanın geri alı çalışır. Kısayollar yardım penceresine (D5) eklenir.
- **Silinmiş kaydı diriltme riski bu modelde yok:** silme Kaydet'e kadar sunucuya gitmez; geri alınırsa fark hiç oluşmaz. Kaydedince geçmiş silindiği için sunucuda silinmiş bir satırı geri getiren adım kalmaz. Dev bunu bir testle sabitler: "sil → geri al → kaydet" farkı boş; "sil → kaydet" sonrası geri al pasif.

### 1d. Çıkış
- Kirli taslakla ekrandan çıkışta (geri oku, Düzenlemeyi Bitir, sol menüden başka sayfa, tarayıcı geri tuşu: router guard) pencere: **"Kaydedilmemiş değişiklikler var."** düğmeler **Kaydet** (birincil; kaydedip çıkar, kayıt başarısızsa çıkmaz ve hata görünür) · **Kaydetmeden Çık** (taslak ve tarayıcı yedeği silinir, tutuş bırakılır) · **Vazgeç** (ekranda kalır).
- Sekme kapatma / yenileme: tarayıcının kendi uyarısı (bugünkü `beforeunload`, kirliyken). Tarayıcı yedeği (§1e) bu durum için.

### 1e. Tarayıcı yedeği
- Kirli taslak her düzenlemeden sonra (kısa gecikmeyle, ör. 1 sn, dev seçer) `localStorage`'a yazılır. Anahtar: kullanıcı + firma + sipariş. İçerik: taslak, taslağın dayandığı `lastSaved`ın sürüm imzası (ör. sipariş `updated_at` ya da içerik özeti; dev seçer, gerekçe raporda), kayıt zamanı, şema sürümü.
- Serileştirme ve doğrulama **saf ve shared'da** (bozuk/eski şemalı yedek sessizce atılır, uygulama çökmez; testli).
- Ekran açılınca o sipariş için yedek varsa ve sunucudakinden farklıysa üstte şerit: **"Kaydedilmemiş bir taslak bulundu (tarih saat)."** düğmeler **Geri Yükle** · **Sil**. Geri Yükle taslağı yükler (kirli, Kaydet bekler); geçmiş boş başlar.
- Sunucudaki sipariş yedeğin dayandığı sürümden sonra değişmişse şerit bunu da söyler: "Bu sipariş taslaktan sonra başka bir cihazda değişti. Geri yüklerseniz o değişikliklerin üstüne yazılabilir." Geri Yükle yine seçilebilir (karar kullanıcının), Sil varsayılan değil ama yanında.
- Yedek şu durumlarda silinir: başarılı Kaydet, Kaydetmeden Çık, Sil, **Çıkış Yap** (paylaşılan bilgisayarda müşteri verisi kalmasın; çıkışta o kullanıcının tüm ölçü yedekleri silinir).
- Salt okunurda ve kilitli siparişte yedek yazılmaz.

### 1f. Tutuş düşerse
- Salt okunura geçişte taslak ve geçmiş **bellekte kalır**, tarayıcı yedeği durur. Uyarı metni bugünkü `holdLostText` (kaydedilmemiş değişiklik varsa söyler).
- **Düzenlemeye Devam Et** tutuşu yeniden alırsa: taslak kirliyse sunucudaki sipariş `lastSaved` ile karşılaştırılır.
  - Değişmemişse: düzenleme kaldığı yerden sürer (kirli, Kaydet bekler).
  - Değişmişse (ara verilirken tablet düzenleyip bırakmış): kendiliğinden yazılmaz, pencere: "Bu sipariş siz yokken başka bir cihazda değişti." düğmeler **Taslağımı Kaydet** (üstüne yazar) · **Değişiklikleri Al** (taslak bırakılır, sunucudaki yüklenir; taslak önce tarayıcı yedeğine yazılır ki kaybolmasın) · **Vazgeç** (salt okunurda kalır).
- Bu karşılaştırma saf işlev olarak shared'da (`orderChangeRows(lastSaved, serverOrder).length > 0` ya da eşdeğeri), testli.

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

## 3. Katalog (ayrı alt görev, en sonda)

- Tuval başlığında **Katalog** düğmesi (tablet `CanvasHeader`): tabletteki katalog yönetimi (kumaşlar, pile türleri, tür farkları; ekle / düzenle / kaldır) panelde açılır pencere olarak.
- **Katalog ölçü taslağına girmez:** katalog siparişe ait değil (tablet K4: kilitli siparişte de açılır). Katalog değişiklikleri **hemen** yazılır (D2/D3 gibi otomatik), Kaydet'e ve geri al'a tabi değildir. Pencerede bunu söyleyen tek satır olur.
- Bulguya göre panelde bugün katalog yazma yolu yok (yalnız `CatalogPicker` seçimi). Bu alt görev yeni bir yazma yolu ve tabletin ~850 satırlık katalog ekranının karşılığıdır. **PM önerisi: D7'den ayrılıp D8 olsun** (D7 Kaydet modeli ve tuval etkileşimiyle kalır). Sahibi D7'de isterse D7d olarak burada yapılır.

## 4. Ortak kod (`shared/`)
- `editHistory` (saf geçmiş), tarayıcı yedeği serileştirme/doğrulama, "sunucu değişti mi" karşılaştırması: hepsi saf, Vue'suz, jest'li.
- `writeQueue`: otomatik yazma kapatılabilir olur (ör. `autoWrite: false`; `edit` yalnız taslağı değiştirir, yazmayı `save()`/`flush()` başlatır). Mevcut testler geçer, yeni mod için testler eklenir. Tablet `writeQueue` kullanmıyorsa tablete etkisi yok (dev doğrular, raporda yazar).
- Hızlı menü satır yardımcıları gerekiyorsa §2a'daki gibi taşınır.

## 5. Korunanlar
Tutuş alma/tazeleme/devral (D1/D4a), salt okunur, kilitli sipariş ("Düzenlemek için aç"), D4b yapı işlemleri ve onay pencereleri, D5 kısayolları ve yerinde yazma, D6 görünümü, mock mod, PDF çizimi.

## 6. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` (shared testleri dahil; tablet testleri değişmeden geçer). Panel `npm run build` + `npm run lint`.
2. Jest en az: geçmiş (adım, sınır 50, yeni düzenleme future'ı siler, seçim geri gelir, aynı değer adım değil); "sil → geri al → kaydet" fark boş; kaydet sonrası geri al pasif; yazma kuyruğu el modu (düzenleme yazmaz, kaydet yazar, hata taslağı korur); yedek serileştirme (bozuk/eski şema atılır); sunucu değişti karşılaştırması.
3. Mock modda elle: düzenle → gösterge → Ctrl+Z / Ctrl+Y → Ctrl+S → gösterge temiz, geri al pasif; kirli çıkışta üç düğme; sayfa yenile → Geri Yükle şeridi; ürüne tıkla → menü; pencere sürükle → tek geri al adımı. Ekran görüntüsü yolları rapora.

## 7. Alt görevler (ayrı commit)
- **D7a** shared: `editHistory`, yazma kuyruğu el modu, yedek serileştirme, sunucu değişti karşılaştırması; testler.
- **D7b** panel: açık Kaydet (gösterge, Kaydet, Ctrl+S), geri al/ileri al düğmeleri + kısayollar, çıkış penceresi, tarayıcı yedeği + Geri Yükle, Çıkış Yap'ta yedek silme, tutuş dönüşünde değişti penceresi.
- **D7c** panel: ürün katmanına tıklama + hızlı menü, pencere sürükleme, ürün kartları tablet görünümü.
- **(D7d ya da D8)** Katalog, §3 kararına göre.

## 8. PM doğrulaması
1. Canlı panel (D2 Test #4), gerçek sunucuda: düzenle → kaydetmeden başka sekmede/tablette sipariş değişmemiş (ağa gitmedi, DB'den okunarak) → Kaydet → DB'de fark var. Sil → geri al → Kaydet: DB'de silme yok.
2. Kirli taslakla sekmeyi kapat → aç → Geri Yükle → Kaydet.
3. Tutuşu tabletten devral → panel salt okunur, taslak durur; tablette değiştir, bırak → panelde Devam Et → "siz yokken değişti" penceresi.
4. Ürün menüsü ve sürükleme canlıda; tablet regresyonu (shared değiştiyse release APK): ölçü ekranı, hızlı menü, sürükleme + geri al önceki gibi. PDF anlık görüntüleri değişmedi.
5. Sonra push.
