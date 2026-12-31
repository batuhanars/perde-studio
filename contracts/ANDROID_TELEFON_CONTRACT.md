# Android telefon uygulaması (AT)

**Durum:** 2026-12-29 sahibi onayladı; AT1 ve AT2 bitti ve onaylandı, AT3 devredildi.
**Karar (sahibi, 2026-12-28 gece):** aynı Expo uygulaması telefonda telefon düzeniyle açılır. iPhone ve iPad şimdilik panelden devam eder.
**Ekran referansı:** panelin canlıdaki telefon görünümü (`panel/src/views/light/`, kuralları `PANEL_SADE_CONTRACT.md` ve ekleri). Sahibi denedi ve onayladı; yeniden tasarlanmaz. Çelişkide bu belge kazanır.
**Yerine geçtiği:** `TELEFON_T0_CONTRACT.md` (çizimden giriş, T1–T4 turları).

## 1. Neden
İnternetsiz çalışır, Play'den iner, belge gerçek PDF'tir (yazısı seçilir). Ekranlar ileride iPhone'a da taşınır.

## 2. Genel kurallar
1. **Tek uygulama, tek veri.** Aynı paket, hesap, SQLite ve senkron. Ayrı veri modeli ya da telefon tablosu yok. İşe tabletten, panelden ya da telefondan devam edilir.
2. **Düzeni cihaz belirler:** `IS_PHONE` (`src/lib/deviceLayout.ts`, kısa kenar < 600 dp). Mod düğmesi yok. Telefon dik, tablet yatay.
3. **Tablet değişmez.** Ortak dosyaya dokunan her turda tablet emülatöründe açılış, ölçü ve özet yeniden denenir.
4. **Derleme anahtarı `EXPO_PUBLIC_PHONE_LAYOUT`.** Kapalıyken telefon bugünkü gibi davranır. Bütün turlar bitene kadar Play derlemelerinde **kapalıdır**; böylece arada tablet güncellemesi çıkabilir. T0'ın `EXPO_PUBLIC_PHONE_PROTOTYPE` anahtarı silinir. **2026-12-29: turlar bitti, anahtar kaldırıldı;** telefon düzeni yalnız cihaz ölçüsüne bakar.
5. **Yazma tek yoldan:** mevcut store eylemleri. Hesap ve kural `shared/`dan (`quickMeasure`, `quickProducts`, `quickProductRows`, `orderMissing`, `accounting`, `supplyTracking`, `report`). Paneldeki Vue kodunda kalmış bir kural gerekiyorsa kopyalanmaz; dev durur, PM'e yazar.
6. **İnternetsiz taslak mantığı taşınmaz.** Panelin `measureDrafts` / `usePendingMeasureSender` yapısına burada gerek yok: SQLite ve senkron bu işi zaten yapıyor.
7. **Uygulamada ödeme yok** (CLAUDE.md kural 6). Paneldeki Paketler ve Ödemeler sayfaları, "Tam Panel" düğmesi, web sitesi bağlantısı ve kayıt yönlendirmesi telefona **girmez**. Salt okunur şeridin metni tabletle aynı.
8. Dokunma alanı en az 44 dp, piksel sabiti yok; 360–430 dp genişlik ve büyük sistem yazısı bozulmaz. Android geri tuşu önce açık pencereyi kapatır.
9. Yeni dosyalar `mobile/src/screens/phone/`. Rotalar aynı kalır (`/orders/[id]/summary`, `/orders/[id]/measurement` …), ekran cihaza göre seçilir; bildirim yönlendirmesi böylece iki düzende de çalışır.

## 3. Turlar
Her tur sonunda sahibinin telefonuna deneme APK'sı kurulur; onaylanmadan sonraki tura geçilmez.

| Tur | İş | Paneldeki karşılığı |
|---|---|---|
| **AT1** | Telefon kabuğu (dik kilit, alt sekmeler, giriş ekranı), İşler listesi, Yeni İş, **Ölçü** | `JobsView`, `NewJobView`, `MeasureView` |
| **AT2** | **Perdeler:** ürün sayfası (ölçü, kumaş/model, pile, fiyat, seçenekler), katalogdan seçme ve ekleme, diğerlerine uygula | `MeasureProduct`, `MeasureCatalog` |
| **AT3** | **İş sayfası:** ara / WhatsApp / yol tarifi, para ve ödeme, teslim, ürün durumu, eksikler, İşi Tamamla, teklif + föyler (önizleme, gönder, yazdır) | `JobView` ve parçaları |
| **AT4** | Bugün, Ürünler (takip + sipariş föyü), Bildirimler listesi, Rapor, hesap menüsü | `TodayView`, `SupplyView`, `NotificationsView`, `ReportView` |
| **AT4b** | Takvim sekmesi (randevu ekleme), zil, telefon ve tablet ikonları | `CalendarView`, `EntrySheet` |
| **AT5** | Anlık bildirim, mağaza görselleri ve metni, yayın | `usePush`, SD3 |

Olmayan sekme ya da düğme pasif gösterilmez, hiç çizilmez. AT1'de yalnız İşler sekmesi vardır.

## 4. Telefonda olmayanlar (ilk sürüm)
Tuval, muhasebe çıktısı, arşiv, katalog ve marka yönetimi, firma bilgileri, sözleşme metni, pile ve tür ayarları, Yedek Al. Tablet ve panelde durur. **2026-12-31 (sahibi):** arşiv telefona alındı: iş sayfasının altında "İşi Arşivle", Ayarlar > Arşiv (İşler / Müşteriler), arşivdeki iş salt okunur açılır, "Arşivden Çıkar" üstte, "Kalıcı Olarak Sil" altta ve yalnız arşivde. Müşteri arşivleme tablet ve tam panelde. Panelin telefon görünümü aynı. Sözleşme imzalama 2026-12-29'da telefona alındı (AT6, §6h).  **2026-12-31:** katalog yönetimi ile pile, pay ve tür ayarları telefona alındı (`TELEFON_KURULUM_CONTRACT.md`).
Hesap menüsü: ad, firma, senkron durumu, bildirimler, parola değiştir, Çıkış Yap.

## 5. Teknik notlar
- **Takvim:** uygulamada takvim verisi yok, sunucuda. AT4'te `calendar_list` ile okunur, son görülen liste telefonda saklanır; internet yokken "son güncelleme" saatiyle gösterilir. Senkron tablolarına eklenmez, migration yok.
- **Bildirim çakışması (AT5):** üç kaynak aynı haberi verebilir: panelin web bildirimi, uygulamanın bugünkü yerel teslim hatırlatması, yeni anlık bildirim. Telefonda anlık bildirim açılınca yerel hatırlatma kurulmaz. Aynı telefonda panel bildirimi de açıksa ne olacağı AT5 başında ayrı karara bağlanır.
- **Anlık bildirim altyapısı (AT5):** `push_subscribe` yalnız web aboneliği kabul ediyor, uygulama için sunucuda ek ister. `c2dm.permission.RECEIVE` bugün `blockedPermissions`ta. Araç seçimi (Firebase ya da Expo bildirim servisi) sahibine sorulur; gizlilik metni ve Play Veri güvenliği formu ona göre güncellenir.
- **Tutuş ve canlı sinyal:** sunucu yalnız `tablet` ve `web` türünü tanıyor; telefon `tablet` olarak gider. Yönetimde telefon/tablet ayrımı istenirse AT5'te ele alınır.
- **T0 kodu** (`screens/measurement/phone/`): AT1'de liste biçimindeki ölçü ekranı sahibinden onay alınca silinir (git'te durur); `lockPortrait` ve `phoneFields`tan işe yarayan taşınır.

## 6. AT1 ayrıntısı
**Kabuk:** açılışta dik kilit (tablette dik kare görünmez), üst ve alt güvenli alan, telefonda durum çubuğu görünür. Giriş ekranı aynı kalır, 360 dp'de sığdığı denetlenir.
**İşler:** arama (`useArchiveSearch`, arşivliler hariç) + durum çipleri; satırda müşteri, iş no, tarih, durum, kalan tutar ya da "Ödendi". `FlatList`.
**Yeni İş:** müşteri ara/seç ya da ekle (ad, telefon; adres isteğe bağlı) → iş açılır → doğrudan Ölçü. Vazgeçilirse boş iş kalmaz.
**Var olan işe girince:** kural özet önce (`IS_GIRISI_OZET_CONTRACT.md`); iş sayfası AT3'te geldiğinden AT1 ve AT2 denemelerinde geçici olarak ölçü açılır.
**Ölçü:** oda sekmeleri (ekle, ad değiştir, sil), pencere kartları, Duvar/Cam satırları, + Duvar / + Cam, toplam, sol ve sağ yükseklik ("Solla aynı"), not, "Aynısından", + Pencere, Geri Al, altta sabit tuş takımı. Alan sırası `nextQuickField`. Boş ölçü `null`, ekranda `?`.
- Telefonda eklenen pencere tablet tuvalinde üst üste binmez: `addWindow` sabit yerleşim referansıyla çağrılır (T0'daki test korunur).
- Kilitli, iptal ve salt okunur işte alanlar görünür, yazılamaz, nedeni üstte yazar. İş başka birindeyse tabletteki tutuş davranışı aynen.

**AT1 kabul**
- [x] `npx tsc --noEmit` temiz, `npx jest` tamamı geçer; yeni testler: anahtar + cihaz ayrımı, Yeni İş'ten vazgeçme, alan sırası, tablet yerleşimi
- [x] Telefon emülatörü 360 ve 412 dp: müşteri + iş + 3 odada 6 pencere; force-stop → aç sonrası yerinde
- [x] Virgüllü ölçü tabletle aynı sonucu verir
- [x] Uçak modunda girilen iş, bağlantı gelince panelde görünür (deneme firmasıyla)
- [x] Aynı iş tablet emülatöründe açılır, pencereler üst üste değil
- [ ] Anahtar kapalı derlemede telefon ve tablet bugünküyle aynı
- [x] Sahibi kendi telefonunda dener (2026-12-29, onaylı)

**PM denetimi 2026-12-29:** tsc temiz, jest 3528/3528. Telefon ölçüsüne getirilmiş 4 GB emülatörde (411 ve 360 dp) denendi; Pixel_9a AVD 2 GB bellekle uygulamayı kapatıyor, kullanılmaz. Çevrimdışı düzeltme, bağlantı dönünce uygulama açıkken kendiliğinden gitti. Anahtar kapalı telefon cihazda denenmedi (yalnız test). Başka birinin tutuşu denenmedi.
**Deneme sonrası (sahibi, 2026-12-29):** parça sırası telefonda tek yukarı okla değişir; ölçü ekranında (tablet + telefon) "Düzenlemeye Aç" menüsü yok; boş ad/yazı alanında örnek metin (`mobile/src/lib/placeholder.ts`), fiyat, ölçü ve katsayıda yok.
**Kabul edilenler:** `jobBalance` ve hazır oda adları `shared/`de kalır, panel de oradan okuyacak (AT3 ile); parça sayısı sınırı konmaz; Yeni İş onaylandıktan sonra ölçüsüz çıkılırsa iş "Taslak" kalır (panelle aynı).

## 6b. AT2 ayrıntısı: Perdeler
**Önce temizlik:** T0 kodu (`mobile/src/screens/measurement/phone/`) kullanılmıyorsa silinir; kullanılan parça varsa taşınır. Tablet dosyasına dokunulmaz.

**Pencere kartı:** ürün satırları (`quickProductRows`: ad, ölçü, kumaş, tutar ya da eksik işareti) ve ekleme çipleri (`quickProductChips`). Çip ürünü ekler ve ürün sayfasını açar. Referans `MeasureWindowCard.vue`, `MeasureView.vue`.

**Ürün sayfası** (`MeasureProduct.vue`): aynı ölçü ekranının içinde tam sayfa, yeni rota yok; geri tuşu tuş takımı → katalog → ürün sayfası → pencere sırasıyla kapatır. En çok bir bölüm açık; ilk açılan bölüm kuralı panelle aynı (eksik ölçü → fiyat → ek kalem).
1. Ölçü: genişlik/uzunluk, yükseklik; pencereden gelen değer soluk; öneriler `quickSizeSuggestions`.
2. Kumaş ya da Model: katalog sayfasını açar.
3. Tür (`secondStepOf` = variant) ya da Pile (= pleat).
4. Fiyat: miktar (önerilen soluk, "önerilene dön"), birim fiyat, katalog fiyatı değiştiyse güncelle. Hesap `shared/`dan; ham sayı çevirme yok.
5. Ek kalemler, rustikte Perdeler, Seçenekler, Diğer (not, işe dahil, hangi cam, aynısından bir tane daha).
6. Çiftli üründe parça seçici. "Diğerlerine uygula" (`applyPricingInJob`, sayı `jobPricingPeerIds`), ardından Geri Al.
7. Altta tutar ve Tamam; tuş takımı açıkken onun yerini alır. Tuş takımı ölçü ekranındakiyle aynı bileşen, alan sırası `nextProductField`.
8. Sil → pencereye döner, Geri Al çıkar.

**Katalog** (`MeasureCatalog.vue`): arama (`searchFabrics`), marka çipleri, tek dokunuşla seçim, seçimi kaldır, katalogda yoksa ekle (tabletin form alanları, doğrulaması ve store eylemi; yeni kural yok). Kapsam `pricingCatalogScope`. 600 üründe donmaz: `FlatList`; sıralama ve arama mevcut yardımcılarla, Hermes'te `localeCompare` yok.

**Ortak:** yazma yalnız store eylemleriyle; eksik eylem `shared/` kuralını saran küçük eylem olarak eklenir. Tabletin parçaları (hesap kartı, seçenek satırları) genişliğe uyuyorsa yeniden kullanılır, uymuyorsa mantığı `shared/`da kalır, yalnız görünümü yazılır; tablet görünümü değişmez. Salt okunurda sayfa açılır, yazılamaz. Boş ad/yazı alanına `placeholder()`, sayı alanlarına konmaz. Metinler paneldekiyle aynı. Dosya 400 satırı geçmesin.

**AT2 kabul**
- [x] tsc temiz, jest tamamı geçer; yeni testler: çipten ekleme, kumaş seçince pile/fiyata geçiş, miktar elle ve önerilene dönüş, diğerlerine uygula + Geri Al, salt okunur
- [ ] 360 ve 411 dp: tül (pileli), fon çifti, stor (türlü), tül stor ve rustik girilir; tutarlar tablette aynı işte aynı
- [ ] 600 ürünlü katalogda arama ve açılış takılmaz
- [x] force-stop → aç sonrası her şey yerinde; uçak modundaki ürün bağlantı gelince buluta gider
- [x] Tablet: ölçü ekranı, fiyat penceresi, özet bugünküyle aynı
- [x] Sahibi kendi telefonunda dener (2026-12-29, onaylı)

**PM denetimi 2026-12-29:** tsc temiz, jest 3518/3518 (silinen T0 testleri düşülmüş). Emülatörde karanlık modda tül (kumaş, pile, elle fiyat), tül stor, rustik ve diğerlerine uygula denendi; tutarlar tablette aynı, kayıt bulutta. Fon ve stor ayrı girilmedi, uçak modunda ürün ve 600 ürünlü katalog denenmedi. Klavye açıkken katalogun alt düğmeleri gizlenir.
**Kabul edilenler:** çipler "+ Ürün" ile açılır; panelin ürün sayfası `shared/domain/quickProductPage.ts`i AT3 turunda okuyacak.

## 6c. AT3 ayrıntısı: İş sayfası ve belgeler
**Referans:** `panel/src/views/light/JobView.vue`, `components/JobContent.vue` ve parçaları; kurallar `PANEL_SADE_CONTRACT.md` "Ek: Yeni İş + Hızlı Ölçü" 4. madde. Sıra ve metinler panelle aynı.

**Giriş:** işe dokununca iş sayfası açılır (`/orders/[id]/summary`), ölçü oradan. Yeni İş'ten sonra doğrudan ölçü açılır, oradan geri dönünce iş sayfası gelir. AT1'deki geçici yönlendirme kalkar.

**Sayfa, yukarıdan aşağı:**
1. Durum rozeti, tamamlanma/iptal satırı, tutuş şeridi. Tamamlanmış işte "İşi Düzenlemeye Aç" (tabletteki onayla). ~~İş iptali telefonda yok.~~ **2026-12-31 (sahibi):** iş iptali sayfanın en altında, onayla; geri alma üstte.
2. Ara, WhatsApp, Yol Tarifi (`Linking`, tabletteki bağlantı yardımcıları; telefonu ya da adresi olmayanda o düğme çizilmez).
3. Ölçü düğmesi; "İşi Tamamla ve Teklifi Gönder". Eksik varsa önce liste (`orderMissingRows`), satıra dokununca o pencere ya da ürün açılır; "yine de tamamla" vardır. Tamamlanınca teklif önizlemesi açılır; firma adı yoksa açılmaz, uyarı görünür.
4. Para: Kalan büyük, diğer satırlar, ödenen pay çubuğu; ödeme ekle, dokununca düzelt/sil (tabletin ödeme kuralı ve store eylemleri). ~~İskonto ve kapora yalnız gösterilir.~~ **2026-12-31 (sahibi):** iskonto ve kapora telefonda da girilir. Tutar hesaplanamıyorsa sıfır uydurulmaz.
5. Belgeler: Müşteri Teklifi, İmalat Föyü, Sipariş Föyü (marka seçimi, gönderince "Sipariş verildi yapılsın mı"), imzalıysa Satış Sözleşmesi. Koşul panelle aynı; değilse tek satır açıklama. Üretim, paylaşma ve yazdırma `documents/exportDocument`, önizleme `DocumentPreviewModal`. **PDF çıktısı değişmez.**
6. Teslim tarihi: göster, değiştir, temizle, kalan gün.
7. Odalar ve ürünler: ad, ölçü, kumaş/model, seçenekler, ürün durumu (değiştirilebilir), "Dahil değil" grubu, aksesuarlar. ~~Aksesuar ekleme telefonda yok.~~ **2026-12-31:** aksesuar eklenir, düzeltilir, silinir.
8. İş notu: **2026-12-31** telefonda da yazılır (onaylı işte kapalı).

**Firma adı eksikse:** telefonda firma bilgisi ekranı yok; "Firma adını tabletten ya da bilgisayardan girin." yazar. Web adresi, bağlantı ya da kayıt yönlendirmesi konmaz.
**Salt okunur, tutuş başkasında, iptal, arşivli:** sayfa görünür, yazan düğmeler tabletteki kuralla kapanır. Belge gönderme salt okunurda da çalışır.

**Teknik:** tablet dosyalarının görünümü ve davranışı değişmez; ortak form/önizleme 360 dp'ye sığıyorsa yeniden kullanılır. Yazma yalnız store eylemleriyle. Kural Vue'da kalmışsa `shared/`a alınır, panel de oradan okur. Yeni paket ve migration yok. Sabit renk kodu yok. Dosya 400 satırı geçmez.
**Ayrı commit, panel:** `quickProductPage`, `jobBalance` ve `ROOM_NAME_PRESETS` panelin kopyaları yerine `shared/`dan okunur; panelde görünen hiçbir şey değişmez.

**AT3 kabul**
- [x] tsc (mobil + panel) temiz, jest tamamı ve panel testleri geçer; yeni testler: eksik listesi ve yönlendirme, tamamla → teklif, firma adı yok, ödeme ekle/düzelt/sil, ürün durumu, salt okunur, geri tuşu sırası
- [ ] 360 ve 411 dp, karanlık modda: ölçüden teklife baştan sona bir iş; teklif, föy ve sipariş föyü önizlenir, paylaşma penceresi açılır
- [ ] Aynı işin tutarları ve PDF'i tablettekiyle aynı
- [x] İnternetsiz tamamlama ve teklif PDF'i çalışır, bağlantı gelince buluta gider
- [ ] Tablet İş Özeti ve belgeler bugünküyle aynı; bildirime dokununca telefonda iş sayfası açılır
- [x] Sahibi kendi telefonunda dener (2026-12-29, onaylı)

**PM denetimi 2026-12-29:** tsc temiz, jest 3539/3539; panelde test komutu yok, `vue-tsc` ve lint temiz. Emülatörde 360 dp karanlık modda ödeme, eksik listesi, tamamlama, teklif, imalat ve sipariş föyü, paylaşma penceresi, düzenlemeye açma; uçak modunda tamamlama, teklif ve ürün durumu, sonra buluta gidiş görüldü. 411 dp: yeni işten dönüş. Tutarlar tabletle aynı.
**Denenmedi:** arama/WhatsApp/harita bağlantıları, yazdırma, bildirime dokunma, başkasının tutuşu, PDF'in tabletle yan yana karşılaştırması, panelin sade iş sayfası tarayıcıda.
**Kabul edilenler:** tamamlanmış işte "Ölçü" düğmesi kalır (bakmak için, tabletteki gibi); ödeme tutarı sistem klavyesiyle yazılır.

## 6d. AT4 ayrıntısı: Bugün, Ürünler, Bildirimler, Rapor, hesap menüsü
**Referans:** `panel/src/views/light/` içinde `TodayView`, `SupplyView`, `SupplySheetView`, `NotificationsView`, `ReportView` ve parçaları, `layouts/light/LightTabBar.vue`, `AccountMenu.vue`; kurallar `PANEL_SADE_CONTRACT.md`. Sıra ve metinler panelle aynı.

**Alt sekmeler:** Bugün, İşler, Ürünler, Rapor; Bildirimler sağ üstteki zilden açılır (2026-12-29 sahibi kararı, §6e). Uygulama Bugün'le açılır; İşler `/customers`ta kalır. Sekmeler arası geçiş animasyonsuz. İş ve ölçü sayfalarında sekme çubuğu yok (bugünkü gibi). Bugün'den başka sekmede Android geri tuşu Bugün'e döner, Bugün'de uygulamadan çıkar. Yeni rotalar `/today` ve `/notifications`; tablette bu adresler `/customers`a gider. Hatırlatmayla soğuk açılışta (`canOpenReminderRoute`) yine iş açılır.

**Bugün**
1. Başlık: gün, firma adı; Yeni İş düğmesi, hesap menüsü (firma logosu ya da baş harfler). Güncelleme şeridi (`AppUpdateBanner`) ve senkron uyarısı tablette hangi koşulla çıkıyorsa öyle.
2. Bugünün randevuları: saatliler sırayla, saatsizler sonda, yapılanlar soluk; satırda Ara. Dokununca alttan pencere: tür, saat, not, adres, Ara / WhatsApp / Yol Tarifi, müşterinin açık işleri. AT4'te yalnız okunur; ekleme ve "Yapıldı" AT4b'de.
3. Yaklaşan teslimler (14 gün, gecikenler üstte, dükkânda olmayan ürün sayısı) ve en büyük 3 alacak + toplam. Satır iş sayfasını açar.
4. Paneldeki ödeme, paket, deneme süresi, hesap silme ve kurulum kartları telefonda YOK. Abonelik şeridi bugünkü gibi.
5. Rapor PIN'i konmuşsa (ya da durumu daha okunmadıysa) alacaklar bölümü hiç çizilmez: PIN'in gizlediği para ana sayfadan görünmesin.

**Takvim verisi:** `mobile/src/remote/calendar.ts` → `calendar_list(p_from, p_to)`, yanıt `parseCalendarEntries`. Bugün + 7 gün okunur; açılışta, öne gelince ve elle yenileyince. Son liste `expo-sqlite/kv-store`da, okunduğu zamanla. İnternet yokken saklanan liste "Son güncelleme: …" ile gösterilir; hiç yoksa "Randevular için internet gerekir." Hata boş gün gibi gösterilmez. Gün değişince liste yeni güne göre süzülür. **Çıkış Yap'ta silinir** (müşteri verisi sonraki hesaba kalmaz), test şart; çıkış anında süren istek geç dönüp yeniden yazamaz. Senkron tablolarına ve yedeğe girmez.

**Ürünler:** tabletin mantığı (`useSupplyList`, `useSupplyMarking`, `SupplySheetFlow`) aynen, görünüm telefona göre. Durum çipleri, "yalnız acil" ve arama panelin sade ekranındaki gibi (`filterSupply`). Marka başlığında Sipariş Föyü, Ara, Tümünü Seç; pasif düğmenin nedeni yazıyla. Satırda müşteri, iş no, ürün, durum değiştirme; seçim çubuğu ve Geri Al altta. Liste `FlatList`. Firma adı eksikse AT3'teki cümle; Ayarlar'a yönlendirme yok.

**Bildirimler:** `notificationStore`, tam ekran liste, "Tümünü okundu yap", aşağı çekip yenileme. İş bildirimi iş sayfasını açar; destek cevabı ve duyuru metnini satırda tam gösterir. Randevu hatırlatmaları bugünkü bir randevuysa Bugün'ü açar. İş yoksa "Bu iş bu cihazda bulunamadı." Abonelik bildirimleri gösterilmez (`shownOnTablet` kuralı).

**Rapor:** panelin sade raporu: Bu Ay / Geçen Ay, dört rakam, eksik fiyat uyarısı, son 6 ay sütunları, ödeme türleri. `ReportPinGate` aynen. Grafik `View` ile çizilir, paket yok. Paneldeki "ayrıntı" cümlesi web'e yönlendiriyorsa konmaz.

**Hesap menüsü (alttan):** ad, firma; senkron durumu (son eşitleme, bekleyen kayıt, "Şimdi Eşitle", `SyncPanel` mantığı); teslim hatırlatması gün sayısı; Rapor PIN'i koy/değiştir/kaldır; Parolayı Değiştir; sürüm; Çıkış Yap (engel ve onay `AccountCard`la aynı). E-posta gösterilir. Paket, ödeme, destek, web bağlantısı YOK.

**Teknik:** yazma yalnız store eylemleriyle. Çıkış akışı iki yerde yazılmaz: `AccountCard`taki mantık bir hook'a alınır, ikisi kullanır. Vue'da kalmış kural `shared/`a alınır, panel de oradan okur (ayrı commit, panelde görünen hiçbir şey değişmez). Telefonda görünen metinde "tablet" geçmez; tablet metni aynı kalır. Yeni paket ve migration yok. Sabit renk kodu yok. Dosya 400 satırı geçmez. Tablet görünümü ve davranışı değişmez.

**AT4 kabul**
- [x] tsc (mobil + panel) temiz, jest tamamı geçer; yeni testler: sekmeler ve geri tuşu, takvim önbelleği (çevrimdışı, gün değişimi, çıkışta silinme, geç dönen istek), PIN varken alacakların gizlenmesi, bildirim yönlendirmesi, ürün işaretleme, çıkış engeli
- [x] 360 ve 411 dp, karanlık modda sekmeler, zil ve hesap menüsü; rakamlar tablet Rapor ve Ürün Takibi ile aynı
- [ ] Panelde eklenen randevu telefonda görünür; uçak modunda son liste ve güncelleme saati kalır
- [ ] Bildirime (uygulama kapalıyken de) dokununca iş açılır
- [ ] Çıkış yapıp başka hesapla girince eski randevu, PIN ve bildirim kalmaz
- [x] Tablet bugünküyle aynı
- [ ] Sahibi kendi telefonunda dener

**PM denetimi 2026-12-29:** tsc temiz, jest 3562/3562, panel tip denetimi temiz. Emülatörde karanlık modda dört sekme, zil, hesap menüsü, geri tuşu; PIN koy/kaldır ve alacakların gizlenmesi; uçak modunda yeniden açılış; ürün işaretleme + Geri Al; Sipariş Föyü. Rakamlar tablet Rapor ve Ürün Takibi ile aynı. Bulunup düzeltilen: kesilen işaretleme düğmesi, seçimi kapatan eski sonuç kutusu, kesilen teslim tarihi, çıkışta geç dönen takvim cevabı.
**Denenmedi:** gerçek randevuyla Bugün listesi (deneme firmasında randevu yok, AT4b'de telefondan eklenince), kapalıyken bildirime dokunma, çıkış ve başka hesapla giriş (yalnız birim test), panel tarayıcıda.

## 6e. AT4b ayrıntısı: Takvim sekmesi, zil, ikonlar (sahibi onayı 2026-12-29)
**Alt sekmeler (son hâl):** Bugün, İşler, Takvim, Ürünler, Rapor. Bildirimler sekme değil: beş sekme sayfasının sağ üstünde zil (okunmamış sayısıyla), dokununca §6d'deki tam ekran liste. İş, ölçü ve ürün sayfalarında zil yok. Zil ve liste AT4'te, Takvim sekmesi AT4b'de gelir; o ana kadar dört sekme vardır.

**Takvim (`/calendar`; tablette `/customers`a gider)**
1. Üstte pazartesi başlayan hafta şeridi: yedi gün, kaydırınca ya da okla önceki/sonraki hafta, "Bugün" düğmesi. Kaydı ya da teslimi olan günde nokta. Ay tablosu yok.
2. Altta seçili günün listesi: teslim edilecek işler (`deliveryCalendar`, dokununca iş sayfası) ve takvim kayıtları (`entriesByDay`, saatliler önce). Yapılanlar soluk.
3. **Randevu Ekle:** tür (Ölçü / Montaj), müşteri (telefonun müşteri seçicisi, yeni müşteri eklenebilir), gün (seçili gün dolu gelir), saat (isteğe bağlı), not. Kural `normalizeCalendarEntry`, metinler ve hata sözleri panelle aynı. "Ürün gelişi" ve "Diğer" telefonda eklenmez; panelde eklenenler görünür, Yapıldı denebilir, silinebilir.
4. Kayda dokununca: ayrıntı penceresi (Bugün'dekiyle aynı bileşen) + Yapıldı / Geri Al, Düzenle (yalnız ölçü ve montaj), Sil (onaylı). Bugün sayfasından açılınca da aynı düğmeler vardır.
5. Yazma `calendar_save`, `calendar_set_done`, `calendar_delete`; kimliği telefon üretir, aynı form yeniden denenince aynı kimlik gider (çift kayıt olmaz). Başarı bildirimle söylenir, hata formu kapatmaz, yazılan kaybolmaz.
6. **İnternetsiz yazılmaz:** "Randevu için internet gerekir." Kuyruk yok. Görülen haftalar §6d önbelleğinde kalır, güncelleme saatiyle gösterilir. Telefonda yeni açılan müşteri buluta gitmeden randevu kaydedilemez (sunucu tanımaz): önce senkron beklenir, olmazsa nedeni yazılır.
7. Salt okunur hesapta yazan düğmeler çizilmez. Yetki reddi (PY403) düz sözle gösterilir.

**İkonlar, telefon:** `PhoneButton`a isteğe bağlı ikon. Ara, WhatsApp, Yol Tarifi, Ödeme Ekle, Ölçü, belgeler, teslim, Randevu Ekle, hesap menüsü satırları.
**İkonlar, tablet:** aynı eylemlerin düğmelerinde aynı ikon (İş Özeti belge ve ödeme düğmeleri, iletişim, Ürün Takibi, Ayarlar sekmeleri). Yalnız ikon eklenir; yerleşim, metin, düğme boyu ve davranış değişmez, dar tablette metin kırpılmaz.
**Kural:** yazı her zaman yanında kalır; aynı eylem her yerde aynı ikon (tek eşleme dosyası); ikon süs içinse ekran okuyucuya okunmaz; hesap ve tutar satırlarına ikon konmaz. WhatsApp markasının logosu yoksa genel sohbet ikonu; yeni paket yok.

**AT4b kabul**
- [x] tsc temiz, jest tamamı geçer; yeni testler: hafta geçişi, form kuralı, aynı kimlikle yeniden deneme, çevrimdışı ret, senkronlanmamış müşteri, salt okunur
- [ ] 360 ve 411 dp, karanlık modda: telefonda eklenen, düzeltilen, yapılan ve silinen randevu panelde aynı görünür, tersi de
- [x] Tablet: ikonlu ekranlar 1280x800'de, düğme yerleri ve metinler bugünküyle aynı
- [ ] Sahibi kendi telefonunda dener

**Sonraki iş:** panelin sade (telefon) görünümünde aynı sekme düzeni ve Takvim; sahibi uygulamayı onaylayınca.

**Düzen değişikliği (sahibi onayı 2026-12-29):** Yeni İş üst alandan ve Randevu Ekle alt şeritten kalktı. Sağ altta ekleme düğmesi: Bugün'de `+` (üstünde Yeni İş ve Randevu Ekle belirir), İşler'de "+ Yeni İş", Takvim'de "+ Randevu" (`PhoneFab`). Üstte beş sekmede de zil ve en sağda dişli (hesap menüsü); avatar ve firma adı kalktı.
**PM denetimi 2026-12-29:** jest 3579/3579. Emülatörde 360 dp: randevu ekleme, düzenleme, yapıldı/geri al, silme, çevrimdışı ret ve yeniden kaydetme; geri tuşu ekleme düğmesini kapatır. Tablet 1280x800 ikonları görüldü.
411 dp ve hafta şeridini kaydırma da görüldü. **Denenmedi:** panelde aynı randevunun görünmesi, yeni müşteriyle randevu.

## 6f. AT4c ayrıntısı: tablette Takvim, telefonda kayan hafta şeridi (sahibi onayı 2026-12-29)

**Kim neyi girer:** panel ve tablet dört türü de ekler (Ölçü, Montaj, Ürün gelecek, Diğer). Telefon hepsini görür, yalnız randevu (Ölçü, Montaj) ekler.

**Tablet (dev):**
- Sol menüde Müşteriler'in hemen altında `Takvim` (`/calendar`). Telefon düzeni bugünkü gibi kendi ekranını açar.
- Solda ay tablosu (panelin `CalendarMonthGrid` ve `calendarItems` davranışı: pazartesi başlar, teslimler + kayıtlar, sığmayan için "+N"), sağda seçili günün teslimleri ve kayıtları. Ay değiştirme okları, başka aya ya da güne gidince `Bugün`. Teslime dokununca iş özeti.
- Kayıt ekle / düzenle / Yapıldı / Geri Al / Sil: panelin `CalendarEntrySheet` alanları (Ürün gelecek: marka ve/veya ne geleceği; Diğer: başlık). Sözler panelle aynı. Tabletin mevcut pencere kalıbı (`FormModal`), 1366x1024'e göre oran, dar tablette bozulmaz.
- Veri aynı `calendarStore`; ay aralığı en çok 42 gün okunur (sunucu sınırı 62). Çevrimdışı görülen günler okunur, yazılmaz. Salt okunur hesapta yazma düğmesi yok. Girişsiz derlemede yalnız teslimler.
- Randevu bildirimi tablette de kaydı takvimde açar. Bugün tablet bildirimden nereye gidiyorsa ve bozulmuyorsa önce onu raporla.
- Şema, RPC, panel değişmez; yeni paket yok.

**Telefon (PM):** hafta şeridi parmakla kayar ve haftaya oturur, oklar kalkar, `Bugün` yalnız başka gündeyken görünür; hafta başlığına dokununca sistemin ay takvimi açılır (sahibi, 2026-12-29); komşu haftalar önceden okunur. Sağ alttaki `+` yalnız Bugün'de; İşler ve Takvim'de ekleme düğmesi listenin başında, listeyle kayar (sahibi, 2026-12-29).

**Yayından sonra (sahibi onayı):** ürün "Sipariş verildi" yapılırken isteğe bağlı "Ne zaman gelecek?"; tarih takvimde kendiliğinden görünür, "Mağazada" yapılınca kapanır. Elle "Ürün gelecek" kaydı bununla birlikte kalır.

- [x] tsc temiz, jest tamamı geçer; yeni testler: ay ızgarası sınırları, dört türün form kuralı, salt okunur, telefon formunda yalnız iki tür
- [x] Tablet 1280x800: ay, gün, dört tür ekleme, düzenleme, Yapıldı, silme, çevrimdışı
- [x] Telefon 360 dp: şerit parmağı izler, ekleme düğmesi liste başında
- [x] Sahibi tablet görünümünü ve telefonunu dener (2026-12-29)

**PM denetimi 2026-12-29:** jest 3589/3589. Tablette ay tablosu, ürün gelişi ekleme, Yapıldı, silme, internetsiz ret görüldü; tabletten girilen kayıt telefonda göründü; şerit parmağı izliyor. Düzeltilen: kesilen "Ürün gelecek" düğmesi, formun altında kalan hata. **Denenmedi:** tablette yeni müşteriyle randevu, zilden randevuyu açma, salt okunur hesap (yalnız test).

## 6g. AT5 ayrıntısı: uygulama kapalıyken bildirim (sahibi onayı 2026-12-29)

**Sahibi kararları:** servis Firebase (FCM), aracı şirket yok. Bildirimde **müşteri adı, telefon, adres, not yazmaz**; amacı yalnız hatırlatmak. Düğme, avatar, cevap yok. Ad, dokununca açılan ekranda görünür.

**Sunucu (dev; canlıya PM + sahibi koyar):**
- Yeni migration, yalnız ekleme: `app_push_devices` (üye, FCM kaydı `token` tekil, `created_at`, `seen_at`; RLS açık, politika ve grant yok; üye başına en çok 10), `push_app_subscribe(p_token)`, `push_app_unsubscribe(p_token)`. Aynı cihazda başka hesap açılırsa kayıt yeni hesaba geçer. Yetki kuralı `push_subscribe` ile aynı.
- `app.push_pending` uygulama cihazı olan üyeyi de sayar. `push_claim` her bildirime `app_devices` ve sunucuda üretilen adsız `app_title`, `app_body` ekler; mevcut alanlar değişmez (canlıdaki eski işlev bozulmaz). `push_forget` ölü FCM kayıtlarını da silebilir (ayrı işlev de olur).
- Adsız metin **yapısal alanlardan** üretilir (tür, `ref_date`, `ref_id` ile takvim kaydı); başlıktan ad ayıklanmaz:

| Tür | Başlık | Metin |
|---|---|---|
| `delivery_due` | Teslim bugün / Teslim yarın / Teslime N gün kaldı | bugünkü `body` (ürün sayıları) |
| `items_missing` | Teslim yarın | bugünkü `body` |
| `delivery_overdue` | Teslim günü geçti | bugünkü `body` |
| `agenda_today` | bugünkü başlık (Bugün N randevunuz var) | Takvimi açmak için dokunun. |
| `appointment_soon` | 14:00 Ölçü randevusu / Montaj randevusu / Ürün gelecek / Takvim kaydı | Ayrıntı için dokunun. |
| `support_reply` | Destek talebiniz cevaplandı | boş |
| `announcement` | duyuru başlığı | duyuru metni (kısaltılır) |

- Abonelik türleri (`subscription_*`) uygulamaya **gitmez** (kural 6). Tanınmayan tür de gitmez.
- `functions/push`: FCM HTTP v1. Hizmet hesabı `FCM_SERVICE_ACCOUNT` gizli değerinden okunur (JSON), JWT WebCrypto ile imzalanır, yeni paket yok, erişim anahtarı işlev ömründe önbellekte. Gizli değer yoksa ya da bozuksa web bildirimi aynen çalışır. Yalnız "kayıt artık yok" cevabı (`UNREGISTERED`) kaydı siler; başka hata silmez. TTL web ile aynı. `data`: `id`, `kind`, `orderId`, `refId`, `refDate`. Kayda token, metin ya da anahtar yazılmaz.

**Uygulama (dev), telefon ve tablet (tablet: sahibi, 2026-12-29):**
- `mobile/google-services.json` depoya girmez (`.gitignore`). Dosya yoksa derleme bozulmaz, bildirim kapalı kalır. `c2dm.permission.RECEIVE` engeli kalkar. FCM kendiliğinden kayıt açmaz (`auto_init` kapalı), kayıt yalnız kullanıcı bildirimi açınca alınır; açılmazsa bugünkü yerel hatırlatma sürer. Kayıt `expo-notifications` `getDevicePushTokenAsync` ile; Expo bildirim servisi kullanılmaz, yeni paket yok.
- İzin açılışta istenmez. `Bugün` listesinin üstünde bir kez görünen kart: `Teslim ve randevuları hatırlatalım` / `Uygulama kapalıyken de haber veririz.` / `Bildirimleri Aç`, `Şimdi Değil`. Aynı ayar dişlideki menüde `Bildirimler` anahtarı. İzin cihazda kapatılmışsa `Ayarları Aç`. **Tablette** kart yok; aynı anahtar Ayarlar'daki `Bildirimler` kartının üstünde, gün ayarı yerinde kalır. Yerel hatırlatma izni daha önce verilmiş olsa da anahtar kendiliğinden açılmaz.
- Açıkken her açılışta ve kayıt değişince sunucuya yazılır (günde bir kez yeter). Kapatınca ve **çıkışta** kayıt silinir; çıkışta internet yoksa cihazdaki FCM kaydı da geçersiz kılınır ki eski hesabın bildirimi gelmesin.
- Sunucu kaydı başarılıysa yerel teslim hatırlatması iptal edilir ve kurulmaz; kapatılınca ya da kayıt yoksa yerel olan geri gelir.
- Dokununca: iş türleri iş sayfası (tablette iş özeti), takvim türleri kaydın günü (`calendarNoticeHref` ile aynı karar), diğerleri Bildirimler ekranı (tablette zil paneli). Kapalı uygulamada da çalışır; iş o cihazda yoksa Bildirimler açılır. Dokunulan bildirim okundu olur.
- Uygulama açıkken bildirim gelirse gösterilir, zil sayısı yenilenir. Kanal adı `Hatırlatmalar`, küçük ikon mevcut tek renkli simge, renk marka lacivertidir. Ses açıkken de iki kez uzun titrer (sahibi, 2026-12-29).
- Aynı telefonda panelin bildirimi de açıksa ikisi de gelir; sunucu aynı telefon olduğunu bilemez. Otomatik kapatma yapılmaz, sahibine söylenir.

**Kabul:**
- [x] pgTAP: her tür için adsız metin (müşteri adı, telefon, adres, not hiçbirinde yok; virgüllü müşteri adı dahil), abonelik türü gitmez, başka firmanın kaydı alınamaz, web gönderimi değişmez
- [x] İşlev denetimi: gizli değer yokken web çalışır, `UNREGISTERED` siler, 5xx silmez
- [x] tsc temiz, jest tamamı geçer; `google-services.json` yokken derleme geçer
- [ ] PM: canlıya kurulum sonrası uygulama kapalıyken bildirim gelir, dokununca doğru yer açılır (görüldü); çıkıştan sonra gelmez (denenmedi)
- [x] Sahibi kendi telefonunda dener

**Sonra (PM):** gizlilik ve KVKK metni, Play Veri güvenliği formu, telefon görselleri, AAB (telefon düzeni açık).

## 6h. AT6: Telefonda sözleşme ve imza (sahibi, 2026-12-29; 1.0.39'dan önce)
Kural, kayıt ve PDF tabletteki gibi: `shared/domain/contract`, `signature`, `signContract`, `setOrderPaymentTerms`. Sunucu, `shared/` kuralları ve PDF çıktısı değişmez, migration ve yeni paket yok. Tablet ekranı ve imza penceresi bugünküyle aynı görünür ve çalışır.

**Giriş:** İş sayfası > Belgeler'de `Sözleşme` satırı (imza tamamsa `İmzalı Sözleşme`). Satır, belgelerin açıldığı koşulda (iş tamamlanmış, firma adı var) görünür; iki durumda da sözleşme ekranını açar (`/orders/[id]/contract`, telefonda telefon ekranı; route'un bugünkü doğrulaması aynen). Arşivdeki işte route açılmaz: imzalı belge yerinde önizlenir, imzasızda satır yoktur. Hiç imza yokken yaşayan sözleşme maddesi yoksa ekran açılmaz, `Sözleşme maddelerini tabletten ya da bilgisayardan girin.` yazar. İmza eksikse satırın ipucu `contractStatus` metnidir.

**Sözleşme ekranı:** `PhoneHeader` (geri, `Sözleşme`, alt satır müşteri · iş no) · durum kutusu ve varsa `contractReopenNotice` · Ödeme Şartları alanı (tabletteki taslak kuralı: odak kaybında, imzadan önce, çıkarken yazılır; ilk imzadan sonra salt okunur) · sözleşme metninin tamamı, dar ekrana göre alt alta (taraf kutuları, özet, tutarlar, maddeler, teyit cümlesi, imzalar) · altta sabit düğme. Belge metni tabletle aynı `ContractDocument`tan gelir; imza varsa kayıttaki görüntüden.
- Alt düğme: iki imza da yoksa `İmzala`; biri eksikse `Müşteri İmzası Al` / `Satıcı İmzası Al`; tamamsa `Paylaş` (birincil), `Önizle`, `Yazdır`.
- İmzalı kutuya dokununca o tarafın imzası yenilenir (tabletteki gibi, tek adım).

**İmza penceresi:** alttan açılan tek pencere, iki adım: `Satıcı İmzası` (1/2), sonra kapanmadan `Müşteri İmzası` (2/2). Adım geçişinde alan temiz gelir ve üstte `Telefonu müşteriye verin` görünür. Eksik tek imza ya da yenileme tek adımdır, sayaç yazmaz.
- İçerik: ad · iş no · tutar satırı (`signaturePadSubtitle`), müşteri adımında `T.C. Kimlik No (isteğe bağlı)`, geniş beyaz imza alanı (taban çizgisi ve ipucuyla), `Temizle`, birincil düğme (1. adımda `Devam`, sonda `Bitir`). Birincil düğme imza geçerli değilken ve kimlik no yarımken pasif.
- **Her adımın imzası o adım onaylanınca kaydedilir.** İkinci adımda vazgeçilirse satıcı imzası kalır, ekran `Satıcı imzaladı, müşteri imzası bekleniyor` der.
- Pencere yalnız kapat düğmesi ve Android geri tuşuyla kapanır; boşluğa dokunma ve aşağı kaydırma kapatmaz, içerik imza atarken kaymaz. Telefon dik kalır.
- Klavye açılınca imza alanı ölçüsü bozulmaz, klavye açıkken dokunuş yalnız klavyeyi kapatır (tablet kuralı, `SignaturePad` notu).
- İmza alanı ve belge her zaman beyaz zemin, koyu çizgi.

**Yetki:** salt okunur hesapta, işi başkası düzenlerken ve iptal edilmiş işte imza ve ödeme şartları düğmesi çizilmez; tabletteki kural neyse o. Belge okuma, önizleme ve paylaşma açık kalır.

**Teknik:** çizim ve klavye mantığı (`SignaturePadBody` içindeki ink, ölçü kilidi, dokunma) ortak bir hook'a alınır, tablet ve telefon onu kullanır; ikinci kopya yazılmaz. `ContractScreen`deki belge/taslak/imzalama/dışa aktarma mantığı da aynı biçimde ortak hook olur. `BottomSheet` gerekirse yeni, varsayılanı bugünkü davranış olan bir özellik alır. İkon adı yalnız eylem kayıtlarından, sabit renk kodu yok, dosya 400 satırı geçmez.

**Kabul:**
- [x] tsc temiz, jest tamamı geçer; testler: satırın görünme koşulları, madde yok uyarısı, iki adım sırası, ikinci adımda vazgeçince satıcı imzasının kalması, tek eksik imza, yenileme, kimlik no yarımken pasif, salt okunur, imza sonrası ödeme şartlarının kilitlenmesi
- [x] PM, emülatör: 360 ve 411 dp'de baştan sona imza, kapat-aç sonrası yerinde, PDF tablettekiyle aynı, tablette görünür; tablet imza akışı bugünküyle aynı
- [ ] Sahibi kendi telefonunda imza atar

## 7. Yayın
- Telefonlara AT1–AT5 bitince ve sahibi onaylayınca açılır.
- Play uygulaması bugün telefona da kuruluyor (sahibi, 2026-12-29). Kapatılmayacak: konsolda bütün telefonları dışlama yok, çözüm telefon sürümü.
- Play'e telefon ekran görüntüleri konur (sahibi, 2026-12-29); bugün telefon bölümünde tablet görselleri var.
- **Android'de panelin telefon sürümü kapanır (sahibi, 2026-12-29):** o yalnız uygulama gelene kadarki boşluk içindi. Uygulama Play'de telefonlara açıldıktan sonra, önce değil: Android telefonda `Ana Ekrana Ekle`, panel bildirimi ve sade görünüm kalkar, yerine `Uygulamayı indirin` gelir; Android telefonların panel bildirimi kayıtları sunucudan silinir, kullanıcı ayarla uğraşmaz. Hesap ve paket işleri telefonun tarayıcısından açık kalır (uygulamada ödeme yok). iPhone ve bilgisayar değişmez. Ayrı küçük panel turu.
- Site, mağaza metni ve videolardaki "Android tablet" ifadeleri yayınla birlikte değişir, önce değil.

### Yayından sonra: koyu tema (sahibi, 2026-12-29)
- **Önce telefon:** cihazın kendi ayarını izler, uygulamada düğme yok. AT5 yayınından hemen sonra, ayrı contract.
- **Sonra tablet:** yalnız tuval dışı ekranlar (liste, özet, katalog, ayarlar). Tuval paneldeki gibi kâğıt zemininde açık kalır. Kapsam telefon turu bitince yazılır.
- PDF belgeler ve imza alanı her zaman beyaz.
- O güne kadar yeni telefon ekranında sabit renk kodu yazılmaz, renk tema adlarından gelir.

## 8. Çalışma kuralı
Dev push etmez, canlıya bağlanmaz, `.env*` dosyalarına dokunmaz, contract dışı ihtiyaçta durur. Denetim, cihaz denemesi ve push PM'de.

## 9. Müşteri sayfası ve iş silme (sahibi onayı, 2026-12-31)
- Ayrı sekme yok. Müşteri sayfası iki yerden açılır: iş sayfasında müşteri adı, Ayarlar > Müşteriler. Rotalar `/jobs/customers` ve `/jobs/customers/:id`.
- Sayfada bilgiler, Ara / WhatsApp / Yol Tarifi, müşterinin işleri, Yeni İş; başlıkta Düzenle ve Sil, altta Müşteriyi Arşivle.
- İş silme iş sayfasının başlığındaki çöp kutusudur (arşivdeki işte de). Kaydırarak silme yok. Salt okunurda bu düğmeler çıkmaz.
- Yeni İş'te müşteriye dokunmak eskisi gibi iş açma onayını getirir.
