# Fiyat Düzeltme Turu — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** `contracts/archive/FIYAT_CONTRACT.md` §10 gözlemleri 1–4 (emülatör + SM-X210 §8). Sahibi kararları 2026-10-12.

Tek tur (R). Kapsam yalnız aşağıdaki dört madde. Sipariş Özeti bu turda YOK.

---

## 1. Kararlar: KİLİTLİ

### D1. Yedek onayında çevrimdışı uyarısı (sahibi: "uyarı metni")
**Sorun:** tablet internetsizken Drive yüklemeyi kuyruğa alıyor ("Bağlantı yok"); usta "Yedek dosyası kaydedildi mi?" sorusuna Evet deyince "Son yedek" yazılıyor ama dosya tabletin dışına çıkmamış. 10-10 yedekleri 10-12'ye kadar kuyrukta bekledi.

**Çözüm:** yalnız metin. `src/screens/backup/useBackupActions.ts` onay penceresinin gövde metni şu olur (başlık ve düğmeler aynı):

> Dosyayı Drive'a, iCloud'a ya da bilgisayara kaydettiysen Evet'e dokun. Drive'a yüklediysen önce dosyayı Drive'da gör: internet yoksa yükleme bekler, yedek henüz tabletin dışında değildir.

- İnternet kontrolü, yeni paket, yeni ekran YOK (sahibi seçmedi).
- Test: `useBackupActions.test.ts`'teki metin beklentisi güncellenir.

### D2. Otomatik miktar yalnız girdisi değişen katmanda yeniden hesaplanır (sahibi: "yalnız değişen satır")
**Sorun:** pencerede herhangi bir eylem (ör. güneşlik eklemek) `recomputeWindowQuantities` ile penceredeki BÜTÜN otomatik katmanları o anki ayarla yeniden yazıyor. Cihazda: pay 30 iken 9,30 olan tül, pay 20'ye dönüldükten sonra aynı pencereye güneşlik eklenince kendiliğinden 9,20 oldu. F4 ("ayar değişikliği geriye işlemez") dolaylı yoldan deliniyor. P1'de kabul edilen "bütün otomatik katmanlar" davranışı bu kararla **değişir**.

**Kural:** otomatik moddaki bir katmanın `quantity`'si yalnız **o katmanın miktar girdisi** değiştiğinde yeniden hesaplanır. Miktar girdisi (F2 ile aynı):

| Ürün | Girdi |
|---|---|
| tül, güneşlik | `effectiveWidth` (kendi genişliği ya da pencere toplamı) |
| fon | katmanın `width`i |
| stor, jaluzi, plise | `width`, `height` |
| tül, fon | + `pricing.pleatTypeId` |

- Pay ve katsayı **girdi sayılmaz** (ayardır, F4). Pile türünün kimliği girdidir; o pile türünün katsayısı ayardır.
- Yeni eklenen katman: ilk hesap yapılır (bugünkü gibi).
- `resetLayerQuantity` ("Önerilene dön"): o katmanı her zaman o anki ayarla hesaplar (bugünkü gibi).
- Tül/güneşlik kendi genişliği boşken pencere parçası değişirse `effectiveWidth` değişir → o katman yeniden hesaplanır (doğru; girdisi değişti). Kendi genişliği doluysa pencere parçası onu etkilemez.

**Uygulama (öneri, dev uyarlayabilir ama davranış bu):** `recomputeAutoQuantities(before, after, pleatTypes, settings)` — `after`taki her otomatik katman için `before`daki aynı `id`li katmanla miktar girdisi karşılaştırılır; `before`da yoksa ya da girdi farklıysa hesaplanır, aynıysa dokunulmaz. Hiçbir şey değişmezse aynı pencere nesnesi döner (bugünkü kural). `quantity.ts` / çağıran eylemler `before` penceresini geçirir. Yeni store eylemi yazılmaz.

**Testler (zorunlu):**
1. Cihaz senaryosu: tül 300 + 3lü, pay 30 ile otomatik 9,30 → pay 20 → aynı pencereye güneşlik ekle → tül **9,30 kalır**; güneşlik pay 20 ile hesaplanır.
2. Pay 20'ye döndükten sonra tülün kendi genişliği 310 yapılır → tül 310 × 3 + 20 = 9,50 (yeni ayarla, çünkü kendi girdisi değişti).
3. Kendi genişliği boş tül + pencere parçası değişir → tül yeniden hesaplanır; aynı penceredeki genişliği dolu güneşlik hesaplanmaz.
4. Stor yüksekliği değişir → yalnız stor yeniden hesaplanır.
5. Pile seçimi değişir → yalnız o katman.
6. Geri al / ileri al bugünkü gibi çalışır (mevcut testler geçer).
7. Var olan F4 testleri: "bütün otomatik katmanlar yeniden hesaplanır" varsayan test varsa bu karara göre güncellenir; güncellenen her test P-notlarında adıyla yazılır.

### D3. Katalogda aynı kumaş ikinci kez kaydedilmez (sahibi: "engelle")
**Kural:** aktif (arşivsiz) kayıtlar arasında **marka + model + renk + birim** aynıysa yeni kayıt ve düzenleme reddedilir.
- Karşılaştırma: kırpılmış, Türkçe küçük harfe çevrilmiş metin (`toLocaleLowerCase('tr-TR')`; mevcut `searchFabrics`'in normalizasyonu varsa o kullanılır, ikinci normalizasyon yazılmaz). Renk boş ile `null` aynı sayılır.
- Birim fiyat anahtarın parçası **değil**.
- Arşivli kayıt çakışma sayılmaz (pile türlerindeki `validatePleatType` kuralının aynısı). Düzenlemede kaydın kendisi çakışma sayılmaz (`editingId`).
- Hata metni formda, pile formundaki gibi inline: **"Bu kumaş katalogda zaten var."** Kayıt oluşmaz, form açık kalır.
- Saf fonksiyon (`domain/catalog.ts`, ör. `findDuplicateFabric` ya da `validateFabric`), testli: büyük/küçük harf + Türkçe harf ("İpek"/"ipek"), boş renk/`null`, farklı birim çakışmaz, arşivli çakışmaz, düzenlemede kendisi çakışmaz.
- Mevcut çift kayıtlar (emülatördeki 3 "Tac Gold V2") **temizlenmez**, migration yok. Yalnız yeni kayıt/düzenleme engellenir.

### D4. `AppText` renk çakışması (gözlem 1)
**Sorun:** `AppText` varyantı bir renk sınıfı taşıyor (`body`: `text-text`, `subtitle`: `text-text-secondary`, `label`: `text-text-label`, …). Çağıran `className`'de başka renk verince (`text-primary`, `text-danger-fg`) hangisinin kazanacağı belirsiz; "Önerilene dön" koyu çıkıyor. P2'de üç yere inline `#B3453F` yaması kondu.

**Çözüm:** `src/components/ui/textClassName.ts` `mergeTextClassName`, boyut için yaptığını renk için de yapar: çağıran bir **yazı rengi** sınıfı veriyorsa varyantın renk sınıfı elenir.
- Yazı rengi sınıfı = `text-` ile başlayan, boyut (`TEXT_SIZE_CLASS`) **ve** hizalama (`text-left|center|right|justify|start|end`) olmayan sınıf. Başka `text-` kullanımı varsa (ör. `text-ellipsis`) dev tarar, listeye ekler.
- Testler `textClassName.test.ts`'te: renk ezme, boyut + renk birlikte, hizalama sınıfı rengi elemez, className yokken varyant aynen.
- Üç inline yama (`ActionMenu.tsx`, `FabricFormBox.tsx`, `PleatTypeFormBox.tsx`'teki `DANGER_FG = '#B3453F'`) kaldırılır, `text-danger-fg` sınıfına döner.
- **Yan etki listesi zorunlu:** bu değişiklik, bugün rengi sessizce kaybeden HER `AppText` çağrısının rengini değiştirir. Dev, `AppText` çağrılarında `className` içinde renk sınıfı olup varyant rengiyle farklı olan yerleri tarar ve P-notlarına **dosya:satır + varyant rengi → className rengi** listesi olarak yazar. Liste PM'in emülatör kontrolünün girdisidir. Rengi değişen yerlerden biri tasarıma aykırı görünürse dev ona dokunmaz, listeye "şüpheli" diye işaretler.

---

## 2. Tur R

Her şey tek turda. `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatör (dev deneyebilirse; Perde_Tablet AVD, 8081 boş). **Dev push etmez, tablete dokunmaz.**

Emülatör (dev ya da PM):
1. Yedek Al → onay penceresinde yeni metin.
2. D2 test 1'in ekranda karşılığı: pay 30 → tül 9,30 → pay 20 → aynı pencereye güneşlik → tül satırı 9,30 ve pencerede "Ayarlar değişmiş · şimdiki ayarla: … = 9,20 mt".
3. Katalogda var olan bir kumaşı küçük harfle yeniden gir → "Bu kumaş katalogda zaten var.", kayıt oluşmaz. Aynı kumaş başka birimle → kaydedilir.
4. "Önerilene dön" teal; pile "Kaldır" ve form hata metinleri kırmızı; D4 listesindeki ekranlar gözle taranır.

## 3. PM cihaz doğrulaması (SM-X210, release APK)
1. Güncelleme kaldırmadan kurulur; veriler yerinde.
2. Emülatör 1–4 tablette.
3. Geçerse push, contract arşive.

## 4. Açık sorular: dev karar VERMEZ
Açık soru yok. Contract'ın cevaplamadığı karar çıkmadı.

### R notları (dev, 2026-10-12)

**D1.** `useBackupActions.ts` gövde metni contract'taki gibi; `useBackupActions.test.ts` "Yedek dosyası kaydedildi mi?" beklentisi güncellendi.

**D2.** Uygulama contract'ın önerisi: `recomputeAutoQuantities(before, after, pleatTypes, settings)` (`domain/pricing.ts`). Girdi karşılaştırması `sameQuantityInputs`: tül/güneşlik `effectiveWidth`, fon `width`, mekanik `width`+`height`, tül/fon ayrıca `pleatTypeId`. `quantity.ts` `recomputeWindowQuantities(before, after, windowId)` oldu (eylem öncesi oda dizisi ilk parametre); altı çağıran (`updatePricing`, `addGuneslik`, `setProductSize`, `setSegmentWidth`, `addSegment`, `removeSegment`) `rooms`u `before` olarak geçirir. Yeni store eylemi yok. `addTul`/`addFon` bugünkü gibi hesaplamaz (tül/fon pile seçilene kadar `null`, pile seçimi `updatePricing` ile hesaplatır). Eylem öncesi pencere bulunamazsa (`before`da yok) `after` aynen döner.
- Güncellenen mevcut testler: `domain/pricing.test.ts` `describe('recomputeAutoQuantities (F4)')` yeniden yazıldı (imza değişti): "otomatik katmanın miktarı yazılır; elle katmana dokunulmaz" → "yeni (öncesinde olmayan) otomatik katmanın miktarı yazılır; …", "değişen bir şey yoksa aynı pencere nesnesi döner", "girdi eksikleşince otomatik miktar null olur" (before/after ile). Üstüne D2/1–5 testleri eklendi. `store/measurementPricing.test.ts`'te mevcut hiçbir test değişmedi (hepsi geçiyor: geri al/ileri al, "ayar değişince mevcut katmanlar yeniden hesaplanmaz", girdi eksikleşme dahil); cihaz senaryosu için "D2: pay 30 -> 20 …" testi eklendi.
- D2 test 6 (geri al/ileri al) için yeni test yazılmadı; mevcut "geri al / ileri al fiyat eylemlerini kapsar" geçiyor.

**D3.** `domain/catalog.ts`: `findDuplicateFabric(existing, candidate, editingId?)`, `DUPLICATE_FABRIC_ERROR`, tip `FabricIdentity`; normalizasyon mevcut `foldTr` (`toLocaleLowerCase('tr')`; contract 'tr-TR' diyor, `searchFabrics` ile aynı kalsın diye ikincisi yazılmadı). Savunma olarak `catalogStore.addFabric` (`null`) ve `updateFabric` (`false`) de çakışmada reddeder; form hata metnini kendi gösterir (`FabricFormBox`: Kaydet'e basınca, alanlara yazınca/birim değişince kalkar, form açık kalır). Testler: `catalog.test.ts` `findDuplicateFabric` (büyük/küçük + "İpek"/"ipek", "IPEK"≠"İpek", renk boş/null, birim, birim fiyat, arşivli, editingId), `catalogStore.test.ts` D3 testi. Mevcut çift kayıtlara dokunulmadı.

**D4.** `mergeTextClassName` renk ezmeyi yapıyor. Not: eski `TEXT_SIZE_CLASS` her `text-[...]` değerini boyut sayıyordu, yani `text-[#5A6A6B]` gibi rastgele RENK değeri yanlışlıkla boyut sanılıyordu; regex `[#`, `[rgb`, `[hsl` ile başlayanları boyut saymayacak şekilde daraltıldı (bu, `OrderStatusBadge.tsx:35` ve benzeri tek yeri etkiler; orada zaten `text-sm` var). Hizalama (`text-left|center|right|justify|start|end`) renk değil. Projede başka `text-` ile başlayan boyut/renk/hizalama dışı sınıf yok (taradım; `text-transform` yalnız yorum metninde). Üç inline `DANGER_FG` yaması (`ActionMenu`, `FabricFormBox`, `PleatTypeFormBox`) kalktı, `text-danger-fg` sınıfına döndü. Yeni testler `textClassName.test.ts`'te; eski "renk sınıfı text- ile başlasa da elenmez" testi yeni kurala göre yeniden yazıldı (iki mevcut test güncellendi: "className boyut taşımıyorsa …" → "yalnız font ağırlığı taşıyorsa …", "className RASTGELE boyut taşıyorsa …" beklenen çıktısı renk sınıfı çıkarılarak).
- Kalan inline renkler (bu tur kapsamı dışı, dokunulmadı): `RoomRow.tsx` `rgba(255,255,255,0.78)` ve `AppRail.tsx` `text-white/62` yamaları; artık gereksiz olabilirler, PM kararı.

**D4 yan etki listesi.** `AppText` çağrılarında `className`'de varyant renginden FARKLI yazı rengi sınıfı olan yerler (script taraması: `<AppText ...>` açılış etiketi + `className` içindeki `text-*` renk sınıfları; koşullu/üçlü ifadelerde birden çok renk görünür, o zaman hepsi yazıldı). Bu yerlerde bugünkü derlemede çakışan iki sınıftan hangisinin kazandığı belirsizdi; artık className rengi kesin kazanır. Ekranda değişen: yalnız bugün varyant rengiyle (çoğunlukla `text-text` koyu) çizilen yerler. `text-white` beyaz üstü koyu zemin yerlerinde zaten çalıştığı görülüyor (rail, butonlar); asıl risk `text-primary`, `text-primary-dark`, `text-danger-fg` ve `text-text-muted/label` yerleri. 106 yer; ilk üçü (ActionMenu, FabricFormBox, PleatTypeFormBox) bu turda yamadan sınıfa dönenlerdir.
Şüpheli (tasarımla karşılaştırılmalı, dokunulmadı): `OrderStatusBadge.tsx:35` (`text-[#5A6A6B]` ilk kez renk sayılıyor), `PricingModal.tsx:195` ve `WidthSegmentsSection.tsx:86` ve `WindowFrame.tsx:193` (measurement varyantı `text-primary`), `WindowFrame.tsx:256` (label varyantı `text-text-secondary`, `text-text-label` yerine), `NumericKeypad.tsx:232/253` (çok renkli koşullu ifadeler).

- `src/components/shared/ActionMenu.tsx:116` body text-text → text-danger-fg
- `src/components/shared/FormModal.tsx:85` body text-text → text-white
- `src/components/shared/MissingPill.tsx:35` measurement text-text → text-white
- `src/components/shared/MissingPill.tsx:39` body text-text → text-eksik-dark
- `src/components/shared/NumericKeypad.tsx:232` measurement text-text → text-eksik-text / text-text-muted / text-text
- `src/components/shared/NumericKeypad.tsx:248` body text-text → text-text-muted
- `src/components/shared/NumericKeypad.tsx:253` subtitle text-text-secondary → text-eksik-hint / text-text-label
- `src/components/shared/NumericKeypad.tsx:274` body text-text → text-white / text-text-secondary
- `src/components/shared/NumericKeypad.tsx:286` body text-text → text-white / text-text-secondary
- `src/components/shared/NumericKeypad.tsx:309` body text-text → text-white / text-text-secondary / text-text
- `src/screens/backup/components/BackupPanelContent.tsx:34` body text-text → text-eksik-text
- `src/screens/backup/components/BackupPanelContent.tsx:38` body text-text → text-text-muted
- `src/screens/backup/components/BackupPanelContent.tsx:44` body text-text → text-text-secondary
- `src/screens/backup/components/BackupPanelContent.tsx:63` body text-text → text-white
- `src/screens/catalog/CatalogScreen.tsx:113` body text-text → text-text-muted
- `src/screens/catalog/CatalogScreen.tsx:75` body text-text → text-white
- `src/screens/catalog/CatalogScreen.tsx:98` body text-text → text-white / text-text-secondary
- `src/screens/catalog/FabricFormBox.tsx:127` body text-text → text-danger-fg
- `src/screens/catalog/FabricFormBox.tsx:178` body text-text → text-white / text-text
- `src/screens/catalog/FabricFormBox.tsx:199` body text-text → text-danger-fg
- `src/screens/catalog/FabricTable.tsx:79` body text-text → text-text-secondary
- `src/screens/catalog/FabricTable.tsx:82` body text-text → text-text-muted
- `src/screens/catalog/FabricTable.tsx:95` measurement text-text → text-text-label
- `src/screens/customers/CustomerDetailScreen.tsx:127` body text-text → text-text-muted
- `src/screens/customers/components/BackupReminderBar.tsx:20` body text-text → text-eksik-dark
- `src/screens/customers/components/BackupReminderBar.tsx:30` body text-text → text-white
- `src/screens/customers/components/CustomerActionButtons.tsx:48` body text-text → text-text-label
- `src/screens/customers/components/CustomerCard.tsx:48` body text-text → text-primary-dark
- `src/screens/customers/components/CustomerCard.tsx:57` measurement text-text → text-text-muted
- `src/screens/customers/components/CustomerCard.tsx:63` measurement text-text → text-text-secondary
- `src/screens/customers/components/CustomerCard.tsx:67` body text-text → text-primary-dark
- `src/screens/customers/components/CustomerDetailTopBar.tsx:67` body text-text → text-white
- `src/screens/customers/components/CustomerGrid.tsx:61` body text-text → text-text-muted
- `src/screens/customers/components/CustomerInfoCard.tsx:112` body text-text → text-text-secondary
- `src/screens/customers/components/CustomerInfoCard.tsx:93` body text-text → text-primary-dark
- `src/screens/customers/components/CustomerOrdersSection.tsx:49` body text-text → text-text-label
- `src/screens/customers/components/CustomerOrdersSection.tsx:57` body text-text → text-text-muted
- `src/screens/customers/components/CustomerOrdersSection.tsx:68` body text-text → text-primary-dark
- `src/screens/customers/components/CustomerSearchBar.tsx:67` body text-text → text-white / text-text
- `src/screens/customers/components/EmptyCustomersState.tsx:27` body text-text → text-text-muted
- `src/screens/customers/components/EmptyCustomersState.tsx:40` body text-text → text-primary-dark
- `src/screens/customers/components/NewCustomerBox.tsx:329` body text-text → text-white
- `src/screens/customers/components/OrderStatusBadge.tsx:35` body text-text → text-primary-dark / text-[#5A6A6B]
- `src/screens/customers/components/OrderTable.tsx:108` measurement text-text → text-text-secondary
- `src/screens/customers/components/OrderTable.tsx:115` measurement text-text → text-text-secondary
- `src/screens/customers/components/OrderTable.tsx:122` body text-text → text-text-muted
- `src/screens/measurement/components/AddRoomButton.tsx:48` body text-text → text-primary-dark
- `src/screens/measurement/components/AddRoomButton.tsx:51` body text-text → text-primary-dark
- `src/screens/measurement/components/CanvasHeader.tsx:71` body text-text → text-white
- `src/screens/measurement/components/CanvasHeader.tsx:82` body text-text → text-text-muted
- `src/screens/measurement/components/EmptyCanvasState.tsx:51` body text-text → text-text-muted
- `src/screens/measurement/components/EmptyCanvasState.tsx:64` body text-text → text-primary-dark
- `src/screens/measurement/components/GlassPicker.tsx:91` body text-text → text-text-secondary
- `src/screens/measurement/components/NoteMarker.tsx:40` body text-text → text-white
- `src/screens/measurement/components/NoteSheet.tsx:106` body text-text → text-danger-fg
- `src/screens/measurement/components/NoteSheet.tsx:116` body text-text → text-text-secondary
- `src/screens/measurement/components/NoteSheet.tsx:125` body text-text → text-white
- `src/screens/measurement/components/PanelSectionHeader.tsx:53` body text-text → text-eksik-text
- `src/screens/measurement/components/PanelSectionHeader.tsx:59` body text-text → text-hint-muted
- `src/screens/measurement/components/PricingModal.tsx:171` body text-text → text-text-muted
- `src/screens/measurement/components/PricingModal.tsx:189` body text-text → text-text-secondary
- `src/screens/measurement/components/PricingModal.tsx:192` body text-text → text-text-muted
- `src/screens/measurement/components/PricingModal.tsx:195` measurement text-text → text-primary
- `src/screens/measurement/components/PricingModal.tsx:253` body text-text → text-primary
- `src/screens/measurement/components/PricingModal.tsx:289` body text-text → text-white / text-text-secondary
- `src/screens/measurement/components/PricingModal.tsx:310` body text-text → text-text-muted
- `src/screens/measurement/components/PricingModal.tsx:324` body text-text → text-text-label
- `src/screens/measurement/components/PricingModal.tsx:338` subtitle text-text-secondary → text-text-label
- `src/screens/measurement/components/PricingModal.tsx:350` body text-text → text-primary
- `src/screens/measurement/components/PricingModal.tsx:358` body text-text → text-text-muted
- `src/screens/measurement/components/PricingModal.tsx:371` body text-text → text-text-label
- `src/screens/measurement/components/PricingModal.tsx:412` body text-text → text-text-muted
- `src/screens/measurement/components/PricingModal.tsx:421` body text-text → text-white
- `src/screens/measurement/components/PricingModal.tsx:468` body text-text → text-text-muted
- `src/screens/measurement/components/ProductPicker.tsx:123` body text-text → text-text-secondary
- `src/screens/measurement/components/ProductPicker.tsx:166` body text-text → text-text-label / text-text
- `src/screens/measurement/components/ProductRow.tsx:122` body text-text → text-text-label
- `src/screens/measurement/components/ProductRow.tsx:142` body text-text → text-primary
- `src/screens/measurement/components/ProductRow.tsx:153` body text-text → text-text-secondary
- `src/screens/measurement/components/ProductRow.tsx:170` body text-text → text-text-secondary
- `src/screens/measurement/components/ProductRow.tsx:89` body text-text → text-text-secondary
- `src/screens/measurement/components/ProductsSection.tsx:77` body text-text → text-white
- `src/screens/measurement/components/RoomRow.tsx:192` body text-text → text-white / text-text
- `src/screens/measurement/components/RoomRow.tsx:201` body text-text → text-text-label
- `src/screens/measurement/components/TopBar.tsx:76` body text-text → text-text-muted
- `src/screens/measurement/components/WidthSegmentRow.tsx:84` body text-text → text-text-secondary
- `src/screens/measurement/components/WidthSegmentsSection.tsx:72` body text-text → text-text-secondary
- `src/screens/measurement/components/WidthSegmentsSection.tsx:83` body text-text → text-primary-dark
- `src/screens/measurement/components/WidthSegmentsSection.tsx:86` measurement text-text → text-primary
- `src/screens/measurement/components/WindowFrame.tsx:193` measurement text-text → text-eksik-text / text-primary
- `src/screens/measurement/components/WindowFrame.tsx:256` label text-text-label → text-text-secondary
- `src/screens/measurement/components/ZoomControls.tsx:48` body text-text → text-text-secondary
- `src/screens/measurement/components/ZoomControls.tsx:53` body text-text → text-text-secondary
- `src/screens/measurement/components/ZoomControls.tsx:58` body text-text → text-text-secondary
- `src/screens/settings/AllowanceCard.tsx:34` subtitle text-text-secondary → text-text-muted
- `src/screens/settings/AllowanceCard.tsx:47` body text-text → text-text-muted
- `src/screens/settings/PleatTypeFormBox.tsx:88` body text-text → text-danger-fg
- `src/screens/settings/PleatTypesCard.tsx:28` measurement text-text → text-primary-dark
- `src/screens/settings/PleatTypesCard.tsx:71` body text-text → text-text-muted
- `src/screens/settings/PleatTypesCard.tsx:86` body text-text → text-primary-dark
- `src/screens/shell/AppRail.tsx:105` body text-text → text-white
- `src/screens/shell/AppRail.tsx:109` body text-text → text-white
- `src/screens/shell/AppRail.tsx:132` body text-text → text-white
- `src/screens/shell/AppRail.tsx:145` body text-text → text-white
- `src/screens/shell/AppRail.tsx:163` body text-text → text-white
- `src/screens/shell/ScreenTopBar.tsx:59` body text-text → text-white

### R sonucu (PM denetimi + emülatör, 2026-10-12, `21924fd` + `6e276ed`)
tsc temiz, jest 771/771. D1–D4 contract'a uygun. Denetimde bulunan: `catalog.ts`'te ham NUL ayırıcı + dosyanın CRLF'e dönmesi (git binary sayıyordu) → dev düzeltti (`6e276ed`, `'\u0000'`, LF). Dev kararları kabul: `foldTr` (`'tr'`) normalizasyonu, store'da savunma reddi, `TEXT_SIZE_CLASS`'ın `[#…]`/`[rgb…]`/`[hsl…]` renk değerlerini boyut saymaması.
**Emülatör (release APK `6e276ed`):**
1. ✓ (dev) Yedek onayında yeni metin.
2. ✓ Tül pay 30 ile 9,81 iken pay 20 → aynı pencereye güneşlik → tül **9,81 kaldı**; pencerede `Ayarlar değişmiş · şimdiki ayarla: … + 20 cm pay = 9,71 mt`.
3. ✓ "tac / GOLD / v2" mt → "Bu kumaş katalogda zaten var." (kırmızı, form açık); aynısı m² → kaydedildi.
4. ✓ "Önerilene dön" teal; pile "Kaldır" kırmızı; form hatası kırmızı. Şüpheliler tasarımla karşılaştırıldı: Toplam değeri teal (`design/dc` `#0E7C73`), "tuvalden düzenle" soluk (`#A5B1B2`), tuş takımı eksik ipucu kehribar (`#C97708`), tuval `(317)` teal, yan `?` kutuları kehribar: hepsi tasarıma DÖNDÜ (önceden çakışma yüzünden siyahtı). Müşteri listesi/detayı, katalog, ayarlar, ölçü ekranı, fiyat penceresi, tuş takımı gözle tarandı; bozulan yok.

**Yeni gözlem (bloklamaz):** marka çipleri ve "N marka" sayısı büyük/küçük harfe duyarlı: "Tac" ile "tac" iki marka sayılıyor (D3 yalnız birebir tekrar kaydı engelliyor, aynı markanın farklı yazımını değil). Sahibine sorulacak.

### §3 sonucu (PM, 2026-10-12, SM-X210, release APK `6e276ed`): geçti
1. ✓ Kaldırmadan kuruldu; Deniz, Fiyat Test ve siparişler yerinde.
2. ✓ §2/1 yeni onay metni (HAYIR dendi, yedek kaydı oluşmadı). §2/2 pay 30 → tül Önerilene dön 9,30 → pay 20 → güneşlik eklendi → tül **9,30 kaldı**, pencerede "Ayarlar değişmiş · … + 20 cm pay = 9,20 mt". §2/3 "tac / gold / V2" mt → "Bu kumaş katalogda zaten var.", katalog 3 kumaşta kaldı. §2/4 "Kaldır" kırmızı, "Önerilene dön" teal, Son Kullanılanlar fiyatı ve Toplam teal (tasarım).
Push edildi, contract arşive.
