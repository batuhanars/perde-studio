# Android telefon uygulaması (AT)

**Durum:** 2026-12-29 sahibi onayladı; AT1 devredildi.
**Karar (sahibi, 2026-12-28 gece):** aynı Expo uygulaması telefonda telefon düzeniyle açılır. iPhone ve iPad şimdilik panelden devam eder.
**Ekran referansı:** panelin canlıdaki telefon görünümü (`panel/src/views/light/`, kuralları `PANEL_SADE_CONTRACT.md` ve ekleri). Sahibi denedi ve onayladı; yeniden tasarlanmaz. Çelişkide bu belge kazanır.
**Yerine geçtiği:** `TELEFON_T0_CONTRACT.md` (çizimden giriş, T1–T4 turları).

## 1. Neden
İnternetsiz çalışır, Play'den iner, belge gerçek PDF'tir (yazısı seçilir). Ekranlar ileride iPhone'a da taşınır.

## 2. Genel kurallar
1. **Tek uygulama, tek veri.** Aynı paket, hesap, SQLite ve senkron. Ayrı veri modeli ya da telefon tablosu yok. İşe tabletten, panelden ya da telefondan devam edilir.
2. **Düzeni cihaz belirler:** `IS_PHONE` (`src/lib/deviceLayout.ts`, kısa kenar < 600 dp). Mod düğmesi yok. Telefon dik, tablet yatay.
3. **Tablet değişmez.** Ortak dosyaya dokunan her turda tablet emülatöründe açılış, ölçü ve özet yeniden denenir.
4. **Derleme anahtarı `EXPO_PUBLIC_PHONE_LAYOUT`.** Kapalıyken telefon bugünkü gibi davranır. Bütün turlar bitene kadar Play derlemelerinde **kapalıdır**; böylece arada tablet güncellemesi çıkabilir. T0'ın `EXPO_PUBLIC_PHONE_PROTOTYPE` anahtarı silinir.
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
| **AT5** | Anlık bildirim, mağaza görselleri ve metni, yayın | `usePush`, SD3 |

Olmayan sekme ya da düğme pasif gösterilmez, hiç çizilmez. AT1'de yalnız İşler sekmesi vardır.

## 4. Telefonda olmayanlar (ilk sürüm)
Tuval, sözleşme imzalama, muhasebe çıktısı, arşiv, katalog ve marka yönetimi, firma bilgileri, sözleşme metni, pile ve tür ayarları, randevu ekleme, Yedek Al. Tablet ve panelde durur. İmzalı sözleşme telefonda görülür ve gönderilir.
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

## 7. Yayın
- Telefonlara AT1–AT5 bitince ve sahibi onaylayınca açılır.
- Play uygulaması bugün telefona da kuruluyor (sahibi, 2026-12-29). Kapatılmayacak: konsolda bütün telefonları dışlama yok, çözüm telefon sürümü.
- Play'e telefon ekran görüntüleri konur (sahibi, 2026-12-29); bugün telefon bölümünde tablet görselleri var.
- Site, mağaza metni ve videolardaki "Android tablet" ifadeleri yayınla birlikte değişir, önce değil.

## 8. Çalışma kuralı
Dev push etmez, canlıya bağlanmaz, `.env*` dosyalarına dokunmaz, contract dışı ihtiyaçta durur. Denetim, cihaz denemesi ve push PM'de.
