# iOS Hazırlığı (Windows'ta yapılabilen) — Contract

**Tarih:** 2026-10-14 · **PM:** Opus · **Dev:** Sonnet
**Kaynaklar:** CLAUDE.md "Stack" (hedef iPad yatay, önce iOS; Windows'ta Xcode yok, iOS derlemesi EAS bulutunda; esnek yerleşim şart), isterler §4b (uygulamada ödeme/kayıt yok), `contracts/archive/PDF_BELGE_CONTRACT.md` B-i (`PAGE_MARGIN` Android'de ölçüldü), `contracts/archive/YEDEKLEME_CONTRACT.md` (yedek paylaş menüsünden Drive'a, geri yükleme dosya seçiciden).

**Sahibi kararları (2026-10-14):**
- **Yalnız iPad.** iPhone'a kurulmaz (üç parçalı düzen telefona göre değil).
- **İki derleme türü:** geliştirme (bilgisayardaki Metro'ya bağlanır) + dağıtım (kod içinde, perdeci tek başına kullanır). İkisi de `eas.json`'da.
- **Apple Developer hesabı şahıs adına.** Bundle ID `com.batuhanars.perdeapp` aynen kalır.

Tek tur. `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · **Android emülatörde uygulama eskisi gibi açılıyor ve çalışıyor.** Dev push etmez, tablete dokunmaz, `eas login` / `eas build` ÇALIŞTIRMAZ (hesap yok). Satır sonlarını koru; ham kontrol karakteri yazma.

## 1. Ne, ne değil

**Var:** iOS yapılandırması (`app.json`, `eas.json`), `expo-dev-client`, koddaki iOS dallarının **okunarak** denetimi, iPad gelince yapılacak test listesinin kesinleşmesi.

**Yok:** iOS davranışını tahminle "düzeltmek" (ölçmeden düzeltme yok, §2 I-d) · App Store gönderimi / `production` profili / mağaza metinleri · ikon ve açılış ekranı yeniden tasarımı · Android yapılandırmasında değişiklik (§2 I-c'deki dev-client hariç) · iPhone yerleşimi · giriş ekranı.

**Bu turun sınırı:** Apple hesabı ve iPad yok; iOS derlemesi alınamaz. Bu turun iOS tarafı **iPad'de doğrulanamaz**. Kabul ölçütü: yapılandırma Expo'nun kendi araçlarıyla geçerli + Android bozulmadı. iOS davranışları §4'teki listeye yazılır, iPad gelince PM ölçer.

## 2. Kararlar: KİLİTLİ

**I-a. `app.json` iOS bölümü.**
- `ios.supportsTablet: true` kalır, **`ios.isTabletOnly: true`** eklenir (yalnız iPad).
- **`ios.requireFullScreen: true`**: uygulama yalnız yatay. iPad'de yön kısıtlı uygulama, tam ekran zorunlu tutulmazsa (UIRequiresFullScreen) App Store'da reddedilir. Bunun bedeli Split View / Slide Over'ın kapanması; kabul.
- **`ios.config.usesNonExemptEncryption: false`** (uygulama standart dışı şifreleme kullanmıyor; her yüklemede sorulan soruyu kapatır).
- `ios.buildNumber` **eklenmez**; sürüm numarası EAS'ta uzaktan tutulur (I-b `appVersionSource: "remote"`).
- `orientation: "landscape"`, `userInterfaceStyle: "light"`, bundle ID, `scheme`: değişmez.
- İzin metinleri (`infoPlist` `NS…UsageDescription`): uygulama kamera, konum, fotoğraf kütüphanesi kullanmıyor. **Dev paketleri tarar**: bir paket (ör. `expo-document-picker`, `expo-print`, `expo-sharing`) iOS'ta izin anahtarı istiyorsa §5'e yazar, kendisi metin uydurmaz. İstemiyorsa §5'e "gerek yok" yazar.

**I-b. `eas.json` (yeni dosya).**
```json
{
  "cli": { "version": ">= <kurulu eas-cli değil, Expo SDK 54 belgelerinin önerdiği alt sınır>", "appVersionSource": "remote" },
  "build": {
    "development": { "developmentClient": true, "distribution": "internal", "ios": { "simulator": false } },
    "preview": { "distribution": "internal" }
  }
}
```
- `development`: `expo-dev-client` ile, iPad Metro'ya bağlanır.
- `preview`: kod gömülü, perdecinin iPad'ine "internal distribution" (ad hoc) ile kurulur.
- `production` profili **yazılmaz** (mağaza turu ayrı).
- Android profili eklenmez: Android derlemesi yerelde (`expo run:android` / release APK) devam eder.
- `cli.version` alt sınırını dev Expo belgesinden alır, kaynağı §5'e yazar. Uydurma sürüm yazılmaz.

**I-c. `expo-dev-client`.** SDK 54 uyumlu sürüm (`npx expo install expo-dev-client --check` ile sürüm öğrenilir). **Kurulum tuzağı:** `npx expo install` ERESOLVE ile düşüyor; `--legacy-peer-deps` KULLANMA (lockfile'dan `expo-linking`'i siliyor). Çalışan yol: expo'nun seçtiği sürümle `npm install expo-dev-client@<sürüm> --force`, sonra `package-lock.json` farkını kontrol et: yalnız dev-client ve kendi bağımlılıkları eklenmiş olmalı, başka paket silinmemiş/sürüm değiştirmemiş olmalı. Değişmişse dur, §5'e yaz.
- Dev-client Android debug derlemesini de etkiler (açılışta geliştirme başlatıcısı). Emülatörde `expo run:android` sonrası uygulama Metro'ya bağlanıp açılmalı. Release APK'yı etkilemez; dev bunu §5'e gözlem olarak yazar.
- Metro önbelleği: paket kurulduktan sonra `npx expo start --clear` (eski bundler haritası "dosya yok" hatası verir).

**I-d. Koddaki iOS dalları: OKUMA denetimi, tahminle düzeltme yok.** Dev aşağıdakileri **okur** ve her biri için §5'e bulgu yazar: (1) kodda ne var, (2) kütüphanenin kurulu sürümünün belgesine göre iOS'ta ne beklenir, (3) kesin hata mı, belirsiz mi.
1. `DateRangeChip.tsx` ve `DeliveryDateBox.tsx` iOS dalı: `@react-native-community/datetimepicker@8.4.4` iOS API'sine uygun mu (`display` değeri, `onChange` olay şekli, iOS'ta seçici kendiliğinden kapanmadığı için kapatma yolu var mı, Türkçe yerel ayar `locale`).
2. `KeyboardAvoidingView` kullanımları (`FormModal`, `NewCustomerBox`): iOS için `behavior` ne veriliyor? Verilmiyorsa iOS'ta etkisiz kalır.
3. `expo-print` iOS yolu: `printToFileAsync` / `printAsync` iOS'ta `@page` kenarını uyguluyor mu, yoksa `margins` seçeneği mi gerekiyor (expo-print 15 belgesi). `PAGE_MARGIN` değeri **değiştirilmez**.
4. Yedekleme (`backupFiles.ts`): `shareAsync` iOS'ta `mimeType` / `UTI` ister mi; `getDocumentAsync({ type: '*/*' })` iOS'ta yedek dosyasını seçtirir mi.
5. `decimal-pad` alanları (katalog, pile, aksesuar): iPad'de ayrı sayı klavyesi yok. Bilgi olarak yazılır, değişiklik yok.
6. Dev'in taramada bulduğu başka `Platform.OS` / Android'e özel API (`BackHandler`, `ToastAndroid`, `android_ripple`, yalnız-Android prop).

**Düzeltme kuralı:** Yalnız **kütüphane belgesine göre kesin hata olan ve Android davranışını değiştirmeyen** satır düzeltilir (ör. iOS dalında belgede olmayan bir prop değeri). Her düzeltme `Platform.OS === 'ios'` arkasında kalır ve §5'e kaynağıyla yazılır. Belirsiz olan her şey **düzeltilmez**, §4 listesine madde olur.

**I-e. Doğrulama araçları.**
- `npx expo config --type public`: çıktıda `ios.isTabletOnly`, `ios.requireFullScreen`, `ios.config.usesNonExemptEncryption` görünür.
- `npx expo-doctor`: çıktısı §5'e yapıştırılır. Yeni çıkan uyarıyı dev düzeltmez, yazar (önceden var olanlar ayrılır).
- `npx expo prebuild --platform ios --no-install` **çalıştırılmaz** (`/ios` gitignore'da ama gereksiz iş, CNG EAS'ta yapılır).

## 3. Testler

Yeni birim testi beklenmez (davranış değişmiyor). I-d'de bir düzeltme yapılırsa ve test edilebilir saf mantık içeriyorsa test yazılır. `npx jest` tamamı geçer.

## 4. iPad gelince ilk test listesi (PM, cihazda)

Dev bu listeyi I-d bulgularıyla **tamamlar** (madde ekler, mevcut maddeyi silmez):

1. `preview` derlemesi kurulur, açılır; yalnız yatay, tam ekran; Barlow fontları yüklü.
2. Üç parçalı ölçü ekranı: oran yerleşimi bozulmuyor (iPad çözünürlüğü belli değil, hangisi alınırsa).
3. Ölçü girişi: kendi `NumericKeypad` açılıyor, "180+5" toplama, "Sil" boşaltır (`?`).
4. Tarih seçiciler (müşteri tarih aralığı, teslim tarihi): açılıyor, Türkçe, seçince kapanıyor/kapatılabiliyor.
5. Form kutuları klavye açılınca görünür kalıyor (yeni müşteri, firma bilgileri, katalog).
6. PDF: teklif + föy paylaş ve yazdır; kenar boşluğu Android'deki `PAGE_MARGIN` ölçümüyle karşılaştırılır, çizim kırpılmıyor, Barlow gömülü.
7. Yedek al → Dosyalar'a / Drive'a kaydet; uygulamayı sil-kur → geri yükle; veri tam.
8. Kalıcılık: veri gir, uygulamayı kapat (çoklu görevden kaydır), aç → yerinde.
9. Hız: açılış ve arama, Android ölçümleriyle (`archive/ARAMA_HIZI_CONTRACT.md` §8) karşılaştırılır.
10. `development` derlemesi: iPad aynı ağdaki Metro'ya bağlanıyor.

## 5. Açık sorular: dev karar VERMEZ

(Dev buraya yazar: I-a izin taraması, I-b `cli.version` kaynağı, I-c lockfile farkı, I-d bulguları 1–6, I-e çıktıları.)
