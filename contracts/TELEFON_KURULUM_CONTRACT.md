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

## TK3 — Panelin telefon görünümü (iPhone) (sahibi onayı, 2026-12-31)
Yalnız sade görünüm (`usePanelView().isLight`, firma ekranları açık telefon). Bilgisayar, tablet ve Tam Panel'in görünümü ve davranışı **değişmez**. Android telefon kuralı (`/get-app`) aynı. Sunucu, migration ve yeni paket yok. Görünüş ve metin: Android'deki ekranlar (`mobile/src/screens/phone/settings`, `catalog`, `setup`, `today/StartCard`) ile `design/telefon/onboarding-prototip.html`; bölüm adı "Pile, Pay ve Türler".

### TK3a — Ayarlar, Katalog, Pile Pay ve Türler
1. Dişli alttan menü (`AccountMenu`) yerine **Ayarlar sayfasını** açar: tam sayfa, geri düğmesi, sekme çubuğu yok. `/settings` ve `/catalog` `switchedView` deseniyle: sadede telefon ekranı, tam panelde bugünkü. Alt sayfalar yalnız sadede, İngilizce adresli (`/settings/shop`, `/settings/rates`, `/settings/variants`, `/settings/rules`, `/settings/contract`); tam panelde `/settings`'e gider. `?tab=notifications` yönlendirmesi çalışmaya devam eder.
   - Üstte firma, kişi, e-posta. Senkron satırı yok.
   - **İşletme:** Firma Bilgileri, Katalog (`N ürün`/`Boş`), Pile, Pay ve Türler (`Eksik`), Sözleşme Metni.
   - **Uygulama:** Bildirimler (bugünkü tercih yeri), Koyu tema, Ana Ekrana Ekle (yalnız `canInstall`), Tam Panel.
   - **Hesap:** Hesabım, Paketler, Ödemeler, Destek, Çıkış Yap. `AccountMenu`daki Tam Panel ve çıkış davranışı (bekleyen ölçü sorusu, geçmiş kaydı) aynen taşınır.
   - Firma Bilgileri panelde bugün neredeyse (Ayarlar ya da Hesabım) aynı form ve yetkiyle açılır; ikinci form yazılmaz.
2. Katalog, pile, pay, tür, en az m² ve yuvarlama, sözleşme: panelin mevcut form, doğrulama ve kayıt yolları kullanılır, kopyalanmaz. Satıra dokun → düzenle, kaldırma formun içinde, mevcut onayla. 600 üründe akıcı (mevcut sayfalama ya da parça parça çizim).
3. Ölçüde ürün sayfası (`MeasureProduct`): Android'deki gibi yerinde "Pile Türü Ekle", "Kumaş Payını Gir", "Tür Ekle"; kaydedince seçilir ve sıradaki bölüm açılır. Kaydedilmemiş ölçü taslağı ve düzenleme tutuşu bundan etkilenmez, girilen ölçü kaybolmaz. "Ayarlar'da … yok" metinleri sadede kalkar. Firma adı eksikse belge sayfasında `Firma Bilgilerini Gir`.
4. Tarayıcı geri düğmesi/kaydırması bir önceki sayfaya; açık form önce kapanır (mevcut `overlay` deseni). Salt okunurda yazan düğme yok.

### TK3b — İlk kurulum ve Başlangıç kartı
1. Koşul, kart durumu ve örnek hesabın saf kısmı (`mobile/src/screens/setup/setupState.ts`, `setupExample.ts`) `shared/domain/`e taşınır, mobil oradan okur; mobil davranış ve testler aynı kalır. Kural iki kez yazılmaz.
2. `/setup` yalnız sadede, sekme çubuğu yok. Bugün açılınca, **firma verisi ve hesap durumu sunucudan geldikten sonra** (yüklenirken ve hatada asla), yazabilen hesapta ve üçü de boşsa bir kez açılır. Kapatma üye başına `localStorage`da. Bildirimden gelinen sayfa kesilmez. Safari ile Ana Ekran uygulamasının kaydı ayrıdır: firma hâlâ boşsa orada bir kez daha görünmesi kabul.
3. Akış, metin ve "her Devam hemen kaydeder" Android ile aynı. Kayıt sunucuya gider: sürerken düğme bekler, çift dokunuş ikinci kayıt açmaz, hata sayfada görünür ve yazılan kaybolmaz.
4. **Başlangıç kartı** Bugün'de sadede `WelcomeSteps`in yerini alır: üç adım + mevcut video bağlantısı + Ana Ekrana Ekle (yalnız `canInstall`). Video ve Ana Ekrana Ekle sayaca girmez. Tam paneldeki ve Paketler'deki `WelcomeSteps` aynı kalır.
5. iPhone: alanlar ≥ 16 px (Safari yakınlaştırması), klavye açıkken etkin alan ve "Devam" görünür, alt güvenli alan payı var.

### TK3 kabul
- [ ] `panel` içinde `npm run lint`, `npm run build`; `mobile` içinde `npx tsc --noEmit`, `npx jest`
- [ ] `verify` temel akışı `"ok": true` (yalnız mock mod)
- [ ] 360 ve 390 px, açık + koyu tema: taşma yok, dokunma alanı ≥ 44, konsol temiz
- [ ] Boş firma: kurulum → iş → tutar; atlayan aynı tutara varır. Dolu firma ve salt okunur: kurulum ve kart bir an bile görünmez (yavaş yanıtla denenir)
- [ ] Bilgisayar genişliğinde Ayarlar, Katalog, ana sayfa, Paketler önce/sonra aynı

## TK4 — Tablette ilk kurulum (sahibi onayı, 2026-12-31). **Sıra değişti: TK3'ten ÖNCE**, 1.0.44 AAB'sine girer
Görünüş: `design/tablet/onboarding-prototip.html`. Tablette bunun dışında değişiklik yok; telefon aynı kalır.
1. Koşul, kayıt, adımlar ve "her Devam hemen kaydeder" TK2'nin aynısı (`mobile/src/screens/setup`), ikinci kez yazılmaz. Açılış mantığı (yolu bekleme, yeniden deneme, bildirimden gelince araya girmeme) `TodayScreen`den ortak kancaya alınır; telefonda `/today`, tablette `/customers` üstünde çalışır. `/setup` tablette tablet ekranını açar; sol menü görünmez.
2. **Yatay iki bölüm:** solda lacivert zeminde perde resmi, Pencere/Kumaş çubukları ve hesap satırları (Pile, Kumaş payı, Kumaş miktarı, ürün/birim fiyat, Tutar) baştan sona durur; sağda soru, alanlar, altta düğmeler. Hesap **yazılırken** dolar: kaydedilmemiş geçerli taslak da hesaba girer, eksik bilgi `?`. Mekanikte pile/pay satırları yerine m² satırı. Bunun için `exampleBill` taslak değer kabul eder; formül shared'da kalır.
3. Son sayfa: "Hazırsınız" / "Başlayabilirsiniz"; `Müşteriler'e Git` ve `Yeni Müşteri` (yeni müşteri kutusu açık gelir).
4. **Başlangıç kartı** Müşteriler'in üstünde, üç kutu yan yana: Pile ve kumaş payı → Ayarlar · Kataloğa ilk ürün → Katalog · İlk müşteri ve ölçü → yeni müşteri kutusu. Kurallar TK2 madde 4. Bitince tek satır "Kurulum tamam" + "Kapat". Metin tabletin menü adlarını söyler (Ayarlar, Katalog).
5. Klavye açıkken etkin alan, "Devam" ve **Tutar** görünür: yer daralınca önce resim, sonra çubuklar kalkar. Alanlar `useFieldChain` ile bağlı; adım değişince klavye kapanır.
6. Esnek yerleşim: 1280×800, 1024×768 dp ve 960×600 dp yatayda taşma yok; piksel sabiti yok, oranlar `theme/layout.ts`ten. Tablet dikey tutulursa bugün uygulama ne yapıyorsa o.
7. Kabul: testler + tablette boş firma (dolduran, atlayan), dolu firmada kurulum ve kart görünmez, force-stop → aç, telefonda kurulum önce/sonra aynı.

## Kabul
- [ ] `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. Yeni testler: kurulum koşulu (senkron öncesi/sonrası, kısmi veri, salt okunur, üye değişimi), kart durumu, adım kaydı ve geri dönüş, Ayarlar satır özetleri, ürün sayfasında pile/pay ekleme, kurallar örneği
- [ ] 360 ve 411 dp, koyu cihaz ayarı, ekran klavyesi: taşma yok, dokunma alanı ≥ 44
- [ ] Boş firma: kurulum → örnek hesap → iş → tutar; atlayan: ölçüde pile, pay, kumaş ekleyip aynı tutara varır
- [ ] Dolu firma: kurulum ve kart hiç görünmez (temiz kurulum + giriş, yavaş ağ)
- [ ] force-stop → aç: girilenler durur, kurulum yeniden açılmaz
- [ ] 600 ürünlü katalogda arama takılmaz
- [ ] Tablet: Ayarlar, Katalog, fiyat penceresi önce/sonra aynı
- [ ] PM denetimi, sonra sahibinin telefonu, sonra AAB
