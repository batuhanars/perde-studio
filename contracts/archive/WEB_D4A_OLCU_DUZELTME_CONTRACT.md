# Web D4a: Panelde ölçü düzeltme ve fiyat (var olan pencerelerde) — Contract

**Tarih:** 2026-12-19 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-19). PM doğrulaması: tablet regresyonu release APK ile emülatörde (ölçü + "180+5", Tül/Jaluzi ekleme, Seçenekler koşullu satırlar, fiyat 4,50×100=450, geri al/yinele, force-stop sonrası veri yerinde); panel gerçek sunucuyla (devral, "180+10", virgüllü ölçü, not, tablete senkron, bağlantı kopukken Kaydedilemedi → Tekrar Dene → sunucuda yazılı). Dev sapmaları (markFabricUsed yok, parça notu yok, sade katalog seçici, Devam Et birleştirmez) D4b/cila turuna not.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9.10 "Dilim 2 sırası" (4) web ölçü düzenleyicisi; 2026-12-19 beyin fırtınası. Önceki: `archive/WEB_D3_PARA_CONTRACT.md` (tutuş, `orderChangeRows`, shared'a taşıma deseni), `archive/WEB_D2_FORMLAR_CONTRACT.md` (Düzenlemek için aç).

Dev push etmez, uzağa uygulamaz. Bu turda **sunucu değişikliği beklenmez** (tutuş tazeleme = aynı istemcinin `order_edit_claim` çağrısı; yazma = `orderChangeRows` + mevcut yazma yolu). Gerekirse dur, PM'e dön. Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Panelde sipariş sayfasının **Ölçü** sekmesinde "Ölçüyü Düzenle" ile tabletteki ölçü ekranının **var olan pencereler üzerindeki** işleri yapılır: genişlik parçası ve yükseklik sayıları, parça tipi (duvar/cam), ürün katmanları (ekle, kaldır, tüm ayarları), fiyat paneli (kumaş, varyant, pile, miktar, birim fiyat, hepsine uygula), ölçü notu.

**Kapsam dışı (sahibi onaylı, 2026-12-19):**
- **D4b (sonraki tur):** oda ekle/sil/adlandır, pencere ekle/sil/taşı, genişlik parçası ekle/sil/sırala. D4a'da oda listesi yalnız seçim içindir.
- **Geri al** (tablette var): sonraki bir tura kalır.
- Katalog yönetimi (yeni kumaş tanımlama), pile türü ayarları: kapsam dışı; editör mevcut katalogdan seçer.
- Rol kısıtı: şimdilik her kullanıcı (D3 ile aynı açık soru).

## 1. Kararlar (sahibi onaylı, 2026-12-19)

1. **İki tur:** D4a düzeltme + fiyat, D4b yapı.
2. **Kendiliğinden kaydetme:** sayı kutusu odaktan çıkınca ya da Enter'da, seçim/anahtar değişince hemen yazılır. Ekranın üstünde durum göstergesi: "Kaydediliyor…" / "Kaydedildi" / "Kaydedilemedi" + **Tekrar Dene**. Pencere başına Kaydet/Vazgeç yok.
3. **Tutuş ekrana girişte bir kez:** "Ölçüyü Düzenle" tutuşu alır; kullanıcı çalıştıkça (yazma ya da alan odağı) süre tazelenir; "Düzenlemeyi Bitir" ve sayfadan çıkış bırakır.
4. **Geri al yok** (D4a).
5. **Giriş:** normal sayı kutuları, Tab/Enter ile gezinme, Türkçe virgül ve satır içi toplama ("180+5") tabletle aynı fonksiyonla (`shared/domain/measurement.ts` `parseNum` + toplama). Boş = `null`, otomatik `?` (kural 1–2).
6. **Yerleşim tabletteki üç parça:** sol oda listesi (pencereleriyle) · orta çizim · sağ özellik paneli. Çizimde parçaya tıklayınca sağda ilgili kutu seçilir ve odaklanır. Çizim `shared/drawing` ile, her değişiklikte canlı.

## 2. Ortak kod (`shared/`) — işin büyük kısmı

Tabletin ölçü store'u (`mobile/src/store/measurement/`) eylemleri `mutate((state) => …)` içinde `roomTree.ts` yardımcıları + shared domain fonksiyonlarıyla yapıyor. D3'teki desenle:

- **Taşınacaklar:** `roomTree.ts` (D4a'nın kullandığı kısımlar, gerekirse tamamı), `quantity.ts` (`recomputeWindowQuantities`), ve aşağıdaki eylemlerin **saf çekirdekleri** `(order | rooms, args) → yeni değer` biçiminde, ör. `shared/domain/windowEdits.ts`, `shared/domain/layerEdits.ts`:
  - pencere: `setWindowHeight`, `setSegmentWidth`, `setSegmentKind`;
  - ürün (`productActions.ts`'in tamamı): `addTul`, `addFon`, `addFonPair`, `addGuneslik`, `addWallpaper`, `addRustik`, `setRustikAttachments`, `setLayerFabric`, `setLayerVariant`, `applyPricingToPeers`, `setLayerPleat`, `setLayerQuantity`, `resetLayerQuantity`, `setLayerUnitPrice`, `addMechanical`, `addMechanicalToEmptyGlasses`, `setMechanicalSegment`, `setProductSize`, `setLayerChainSide`, `setLayerOptions`, `addLayerComponent`, `addLayerAddon`, `updateLayerAddon`, `removeLayerAddon`, `setLayerIncluded`, `removeProductLayer`, `setNote`.
- Seçim, modal açma (`selectWindow`, `openNote` vb.) ve geri alma geçmişi **tablette kalır** (arayüz durumu, iş mantığı değil).
- **Tablet store'u taşınan fonksiyonları kullanır, davranış değişmez.** Otomatik miktar kuralı (D2 arşiv kararı: yalnız girdisi değişen katman yeniden hesaplanır) ve kilit korumaları (`isOrderIdLocked`) aynen.
- **Arayüz kuralları da shared'da olmalı:** hangi ürün türünde hangi alanlar görünür, hangi ürün hangi pencereye eklenebilir, ürün ekle pasif nedeni, fiyat satırı modeli. Tablet bileşenlerinde (`pricingRowModel.ts`, `panelSections.ts`, `quickModalSteps.ts`, `ProductPicker` vb.) saf olan ve panelin de ihtiyaç duyduğu kural shared'a taşınır; panel kural yazmaz, tekrar etmez.
- **Testler (mobile jest):** taşınan her fonksiyon için eşdeğerlik (eski store davranışıyla aynı sonuç) + kilitli sipariş + miktar yeniden hesap kuralı. Mevcut store testleri değişmeden geçer.

## 3. Panel

### 3a. Giriş ve tutuş
- Ölçü sekmesinde **"Ölçüyü Düzenle"** düğmesi. Tamamlanmış siparişte D2'deki "Düzenlemek için aç" akışı önce gelir (tabletle aynı). Tutuş başkasındaysa düğme pasif, D1 tutuş satırı görünür.
- Düzenleme görünümü rota: `/orders/:id/measure` (URL İngilizce kuralı). Girişte `order_edit_claim`; alınamazsa salt okunur görünüm + tutuş satırı.
- **Tazeleme:** son tazelemeden 5 dk geçtiyse ve kullanıcı yazdıysa ya da bir alana odaklandıysa claim yeniden çağrılır. Mevcut `useOrderEditHold`'un "sayfa açıkken 10 dk'da bir" zamanlayıcısı bu ekranda **etkinliğe bağlanır**: 30 dk hareketsiz sekme tutuşu tutmaz (sunucuda düşer).
- Tutuş düştüyse ya da devralındıysa (yazma reddi / durum sorgusu): editör salt okunura geçer, üstte "Düzenleme başka bir cihaza geçti." ya da "Süre doldu." + (mümkünse) **Düzenlemeye Devam Et** (yeniden claim). Kaydedilmemiş değişiklik varsa metin bunu söyler.
- **Düzenlemeyi Bitir:** bekleyen yazma bitince bırakır, salt okunur Ölçü sekmesine döner. Sayfadan çıkış (rota değişimi, sekme kapama) en iyi çabayla bırakır.

### 3b. Kendiliğinden kaydetme
- Düzenleme yerel bir taslak `Order` üzerinde anında uygulanır (çizim ve hesap hemen güncellenir), dönüşüm §2'deki shared fonksiyonlarla.
- **Yazma kuyruğu tek sıra:** her yazma `orderChangeRows(lastSaved, draft)`; uçuşta yazma varken yeni değişiklikler bekler, bitince tek seferde yeni farkla gider. Başarıda `lastSaved = draft` anı, sorgu önbelleği D3'teki gibi güncellenir.
- Geçersiz sayı (parseNum `NaN`): kutu hatalı görünür, yazılmaz, girilen metin kaybolmaz.
- Hata: gösterge "Kaydedilemedi" + Tekrar Dene; taslak korunur, sonraki düzenlemeler taslağa eklenmeye devam eder.
- Kaydedilmemiş değişiklikle çıkış: rota koruması onay ister (AlertDialog, Türkçe), sekme kapamada tarayıcının `beforeunload` uyarısı.

### 3c. Ekran
- **Sol:** odalar ve pencereleri (seçim). Eksik ölçü işareti tabletteki gibi (`shared/domain/missing.ts`).
- **Orta:** pencere çizimi (`shared/drawing`), parçaya tıkla → seç. Seçili parça vurgulu.
- **Sağ:** tabletteki `PropertiesPanel` bölümleri: genişlik parçaları (sayı + duvar/cam), yükseklik(ler), ürünler listesi (ekle, kaldır onaylı, durum dahil değil: o D3'te), her ürünün fiyat/ayar penceresi (tabletteki `PricingModal` / `ProductOptionsModal` / `RustikAttachmentsPicker` / bileşen-ek akışı karşılığı; panelde Sheet ya da Dialog, mevcut D3 desenleri), ölçü notu.
- Alan etiketleri, ürün adları, uyarı ve pasif nedenleri tabletteki metinlerle aynı.
- **Esnek yerleşim:** oranlar sabit piksel değil; dar pencerede (< 1024 px) sağ panel çizimin altına iner, sol liste daralır. Yeni tasarım turu yok; mevcut shadcn bileşenleri ve panel çizim zemini.
- Mock katmanında uçtan uca çalışır (yazma, tutuş, hata, devralma benzetimi).

## 4. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` tamamı; panel `npm run build` + `npm run lint`.
2. Panel yazma kuyruğu ve tutuş tazeleme mantığı saf parçalara ayrılır ve test edilir (panelde test altyapısı yoksa mantık shared'a konur, mobile jest'le test edilir; panel test altyapısı kurmak gerekiyorsa dur, PM'e sor).
3. Mock modda (`VITE_USE_MOCKS=true`, `.env.local` değişmez): her pencere işlemi ve her ürün türü bir kez; kilitli sipariş; tutuş başkasında; yazma hatası + Tekrar Dene; kaydedilmemişle çıkış.
4. pgTAP gerekmez (sunucu değişmez).

## 5. Alt görevler (ayrı commit)
- **D4a1** shared: `roomTree` + `quantity` + pencere sayı eylemleri; tablet bağlantısı + eşdeğerlik testleri.
- **D4a2** shared: ürün eylemleri + arayüz kuralları (§2 son madde); tablet bağlantısı + testler.
- **D4a3** panel: rota, üç parça, tutuş yaşam döngüsü, kendiliğinden kaydetme kuyruğu, pencere sayıları.
- **D4a4** panel: ürünler, fiyat/ayar pencereleri, not.

## 6. PM doğrulaması
1. Canlı (sahibinin hesabı, D2 Test siparişi): panelde her pencere işlemi ve her ürün türü → tablette ölçü ekranı, çizim, miktarlar ve Sipariş Özeti aynı; tablette değiştir → panelde görünür. Panel düzenlerken tablet salt okunur (D1); tablet devralınca panel salt okunura geçer. 30 dk hareketsiz → tutuş düşer. İnternet kesik → "Kaydedilemedi", geri gelince Tekrar Dene yazar.
2. **Tablet regresyonu (store taşındığı için şart):** emülatörde release APK, ölçü ekranında pencere sayıları, her ürün türü ekle/ayarla/kaldır, fiyat penceresi, hepsine uygula, otomatik miktar, not, geri al; force-stop → aç, veri yerinde.
3. Sonra push. Tablet kodu değiştiği için D4a, sonraki AAB'ye girer (1.0.21 ile ya da sonraki; PM sıraya göre karar verir).
