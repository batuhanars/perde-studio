# Telefonda ilk kurulum, Ayarlar ve Katalog (sahibi onayı, 2026-12-31)

Yalnız telefonu olan perdeci pile katsayısını ve kumaş payını giremiyor, kataloğunu yönetemiyor. Bu iş `ANDROID_TELEFON_CONTRACT.md` kapsam dışı satırındaki "katalog yönetimi" ile "pile ve tür ayarları"nı telefona alır; o satırın kalanı (marka birleştirme, tuval, muhasebe çıktısı) geçerlidir. Arşiv sonraki sürümde, ardından koyu tema (sahibi, 2026-12-31).

**Görünüş ve metin kaynağı:** `design/telefon/onboarding-prototip.html` (sahibi onaylı). Tarayıcıda aç, gez. Çelişkide bu belge kazanır. Renk, ölçü ve yazı mevcut token'lardan (`tailwind.config.js`, `theme/layout.ts`), prototipten kopyalanmaz.

**Değişmeyen:** tablet görünümü ve davranışı, veritabanı şeması, senkron, `shared/` hesap kuralları, tabletin ayar kartları. Yeni paket yok, migration yok. Uygulamada ödeme, fiyat, web adresi ya da kayıt yönlendirmesi yazılmaz.

**Ortak kurallar:** doğrulama ve kayıt yalnız mevcut shared işlevleri ve `catalogStore` eylemleriyle (`validatePleatType`, `buildFabricInput`, `findDuplicateFabric`, `resolveBrandChoice`, `validateProductVariant`, `setFabricAllowance` …). Prototipin kendi sınırları (katsayı 1–6 gibi) kural DEĞİLDİR. Sayı `parseNum`/`moneyTextError` ile okunur; boş = `null`, `0` değil; pay 0 geçerlidir. Hazır katsayı, pay ya da fiyat önerilmez; sayı alanına örnek yazı konmaz. Salt okunur hesap her sayfayı görür, yazan düğme çizilmez. Mevcut form kutuları (`FabricFormBox`, `PleatTypeFormBox`, `ProductVariantFormBox`, `PasswordFormBox`, `ReportPinModal`) kopyalanmaz, kullanılır.

## TK1 — Ayarlar, Katalog, Fiyat Ayarları
1. **Ayarlar sayfası** alttan açılan `AccountSheet`in yerine geçer. Dişli ve Bugün'deki senkron şeridinin "ayrıntı" yolu buraya gelir. Tam sayfa, geri düğmesi, sekme çubuğu yok. `/settings` ve `/catalog` telefonda telefon ekranını, tablette bugünkü ekranı açar.
   - Üstte firma adı, kişi, e-posta.
   - **Senkron satırı:** durum, son eşitleme, "Eşitle". Mevcut metin ve kurallar (`useSyncPanelLine`, `useSyncActions`). Sorun yokken yeşil/nötr tek satır; uyarı ve hatada kendi rengi. Gönderilemeyenler (`RejectionList`), "Buluta Gönder" ve çalışan bekleme metni satırın altında, yalnız gerektiğinde. Girişsiz derlemede satır yok.
   - **İşletme:** Katalog (`N ürün` / `Boş`), Fiyat Ayarları (pile türü yok ya da pay `null` ise `Eksik`), Sözleşme Metni.
   - **Uygulama:** Bildirimler (`Açık`/`Kapalı`; izin reddedildiyse `İzin kapalı`), Rapor PIN'i (`Açık`/`Kapalı`).
   - **Hesap:** Parolayı Değiştir, Çıkış Yap (mevcut akış ve onaylar). Altta sürüm.
2. **Alt sayfalar:** Bildirimler (`PushSwitch` + hatırlatma günü), Rapor PIN'i, Sözleşme Metni (bugünkü maddeler, tam sayfa ya da mevcut pencere). `ClausesSheet`in işten açılan yolu bozulmaz.
3. **Katalog:** beş grup çipi, arama, marka çipleri (birden çok marka varsa), satırda model + renk, marka, fiyat/birim. Satıra dokununca düzenleme; kaldırma mevcut onay ve `archiveFabric` ile, düzenleme formunun içinden erişilir. Altta "Yeni …" (`newLabel`), seçili grup hazır gelir. 600 üründe donmaz: `FlatList`, `useDeferredValue`, mevcut arama yardımcıları. Ölçüdeki `CatalogPage` ile satır ve arama ortaklaşır, davranışı değişmez.
4. **Fiyat Ayarları** (2026-12-31: ekrandaki adı "Pile, Pay ve Türler"): Pile türleri (ekle, düzenle, kaldır), Kumaş payı, Perde türleri, En az m² ve yuvarlama.
   - **Perde türleri:** Jaluzi | Plise. Jaluzide ekle/düzenle/kaldır; plisede altı sabit tür, yalnız birim ve tutar. Satırda `+ tutar / birim` ya da `Ücretsiz`. Düzenleme alttan açılan formda.
   - **En az m² ve yuvarlama:** üç alan + canlı örnek (prototipteki üç satır). Örnek `roundUpToStep` ve shared'daki sıra (yuvarla, sonra en az) ile hesaplanır, formül yeniden yazılmaz; gerekiyorsa shared'dan saf işlev dışa açılır. "Kaydet" üçünü birden yazar.
5. **Ürün sayfasında çıkmaz kalkar:** pile bölümünde "Pile Türü Ekle" (kaydedince seçilir ve fiyata geçilir); pay boşsa fiyat bölümünde "Kumaş payı girilmemiş, bu yüzden miktar hesaplanamıyor." + "Kumaş Payını Gir"; jaluzide tür yoksa/varsa "Tür Ekle". Telefonda "Ayarlar'da … yok" metni kalmaz. `missingReasonText` tablet ve panelde değişmez.
6. Geri düğmesi ve Android geri tuşu her sayfada bir önceki sayfaya; açık form ya da pencere önce kapanır.

## TK1b — Firma Bilgileri (sahibi onayı, 2026-12-31; aynı sürüm, TK2'den sonra yapılır)
1. Ayarlar > İşletme'nin ilk satırı **Firma Bilgileri**. Sayfa tabletteki kartın alanlarını gösterir, düzenleme `ShopInfoFormBox` ve onun doğrulaması/kaydıyla. Yeni alan yok. Logo tablette nasılsa öyle: tablette değiştirilebiliyorsa telefonda da, değilse yalnız görünür.
2. Yetki ve salt okunur kuralı tablettekiyle aynı.
3. "Firma adını tabletten ya da bilgisayardan girin." metni telefonda kalkar: "Firma adı girilmemiş." + `Firma Bilgilerini Gir` (Belgeler ve Sipariş Föyü). Dönüşte aynı işe gelinir. "Sözleşme maddelerini tabletten…" türü başka çıkmaz kaldıysa rapora yaz.
4. 360 dp'de uzun adres ve klavye ile denenir; tablet kartı ve formu değişmez.

## TK2 — İlk kurulum ve Başlangıç kartı
1. **Kim görür:** telefon düzeni, yazabilen hesap ve üçü birden boş: yaşayan pile türü yok, pay `null`, yaşayan katalog kaydı yok. **İlk senkron bitmeden karar verilmez** (`initialSyncDone`, `awaitingInitialUpload`): buluttaki ayarı henüz inmemiş firmaya kurulum açılmaz, bir an bile görünmez. Senkron internetsiz bitmediyse açılmaz, bitince karar verilir. Girişsiz derlemede hemen karar verilir.
2. **Ne zaman:** Bugün ilk açıldığında bir kez, tam sayfa. "Şimdi Değil" ya da son sayfadaki düğmeler sonrası bu cihazda bu üyeye yeniden açılmaz; kayıt cihazda durur (bildirim seçimi deseni, `pushState`). Bildirimden ya da başka sayfaya doğrudan girildiyse o sayfa kesilmez. Kurulum açıkken veri dolunca kendiliğinden kapanmaz.
3. **Akış:** Hoş geldiniz → pile → pay → bir ürün → örnek hesap. Metinler prototipten. Her soruda "Sonra". Her "Devam" o anda kaydeder; geri dönünce kaydedilen görünür, ikinci kez kayıt açılmaz. Uygulama ortada kapanırsa kaydedilen kalır; açılışta koşul (madde 1) artık tutmuyorsa kurulum açılmaz, kart devralır.
   - Pile resmi ve pencere/kumaş çubukları yazdıkça değişir. Kıvrım sayısı sınırlıdır: çok büyük katsayı ekranı yormaz.
   - Örnek hesap `suggestedQuantity`/mevcut biçimleyicilerle yapılır (200 × 260 cm pencere; kumaşta tül, mekanikte stor); eksik bilgi `?`.
   - Klavye açıkken etkin alan ve "Devam" görünür.
4. **Başlangıç kartı** Bugün'de: Pile ve kumaş payı · Kataloğa ilk ürün · İlk iş ve ölçü. Durum veriden okunur (iş = yaşayan en az bir iş). Satır Fiyat Ayarları, Katalog ve Yeni İş'i açar. Üçü bitince "Kurulum tamam" + "Kapat"; kapatılınca bu cihazda dönmez. Kart, bu cihazda bir kez eksik görülmediyse hiç çizilmez (oturmuş firma "Kurulum tamam" görmez). Kart koşulu da ilk senkronu bekler; salt okunurda yok.
5. `PushCard` ile üst üste binmez: Başlangıç kartı dururken bildirim daveti gösterilmez, seçim kaybolmaz.
6. Çıkışta cihazdaki kurulum kaydı sonraki üyeyi etkilemez.

## TK3 — Panelin telefon görünümü (iPhone); TK1 + TK2 onayından sonra
Aynı düzen; ayrıntı o zaman yazılır. Farklar: senkron satırı yok; Uygulama'da tema, Ana Ekrana Ekle, Tam Panel; Hesap'ta Hesabım, Paketler, Ödemeler, Destek. Kurulum kararı sunucudaki veriden; "Başlamak için" kartının yerini alır, video ve Ana Ekrana Ekle adımı korunur. Bilgisayar ve tam panel değişmez.

## TK4 — Tablette ilk kurulum (sahibi onayı, 2026-12-31); TK3'ten sonra
Görünüş: `design/tablet/onboarding-prototip.html`. TK2'nin koşulu, kaydı ve mantığı aynen; yalnız yatay yerleşim. Solda perde resmi ve baştan sona canlı hesap, sağda soru. Başlangıç kartı Müşteriler'in üstünde, satırları bugünkü Ayarlar, Katalog ve Yeni Müşteri'yi açar. Klavye açıkken alan, "Devam" ve tutar görünür; yer yetmezse resim küçülür. Telefon denemesinden çıkan düzeltmeler buraya da işlenir. Tablette başka değişiklik yok.

## Kabul
- [ ] `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. Yeni testler: kurulum koşulu (senkron öncesi/sonrası, kısmi veri, salt okunur, üye değişimi), kart durumu, adım kaydı ve geri dönüş, Ayarlar satır özetleri, ürün sayfasında pile/pay ekleme, kurallar örneği
- [ ] 360 ve 411 dp, koyu cihaz ayarı, ekran klavyesi: taşma yok, dokunma alanı ≥ 44
- [ ] Boş firma: kurulum → örnek hesap → iş → tutar; atlayan: ölçüde pile, pay, kumaş ekleyip aynı tutara varır
- [ ] Dolu firma: kurulum ve kart hiç görünmez (temiz kurulum + giriş, yavaş ağ)
- [ ] force-stop → aç: girilenler durur, kurulum yeniden açılmaz
- [ ] 600 ürünlü katalogda arama takılmaz
- [ ] Tablet: Ayarlar, Katalog, fiyat penceresi önce/sonra aynı
- [ ] PM denetimi, sonra sahibinin telefonu, sonra AAB
