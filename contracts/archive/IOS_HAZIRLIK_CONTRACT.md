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
11. (I-d 1) Tarih seçici iOS modalı: `inline` takvim iPad'de sığıyor, Türkçe (`tr-TR`) ay/gün adları, hafta başlangıcı; "Vazgeç"/"Tamam" kapatıyor (modal dışına dokunmak kapatmaz, yalnız düğmeler). Müşteri tarih aralığında İleri -> Tamam iki adım çalışıyor.
12. (I-d 2) Klavye: iOS'ta `keyboardDidShow`/`keyboardDidHide` ile alt boşluk veriliyor (`KeyboardAvoidingView` yok). iPad'de klavye açılınca kutu kayıyor mu, kapanınca boşluk sıfırlanıyor mu; harici/yüzen/bölünmüş klavyede boşluk yanlış kalıyor mu; `revealFocusedInput` iOS'ta doğru kaydırıyor mu.
13. (I-d 3) PDF: iOS'ta `@page { margin }` uygulanıyor mu belirsiz; `printToFileAsync` iOS'ta ayrıca `margins` seçeneği alıyor (varsayılan 0). Çıktıda kenar boşluğu yoksa ya da iki katıysa PM karar verir. `Print.printAsync({ html })` yazdırma penceresi iPad'de açılıyor, iptalde hata fırlatmıyor; fırlatırsa mesaj eşlemesi (`/cancel|did not complete|dismiss/i`) tutuyor mu.
14. (I-d 4) Yedek paylaş: `UTI: 'public.database'` ile iOS paylaşım sayfasında "Dosyalar'a Kaydet" görünüyor mu (belirsiz: dosya uzantısı ile UTI uyuşmazlığı seçenekleri kısıtlayabilir). Geri yükleme: `getDocumentAsync({ type: '*/*' })` iOS'ta Dosyalar'daki yedeği seçtiriyor mu, iCloud'daki dosya iniyor mu.
15. (I-d 5) `decimal-pad` alanları iPad'de: ondalık ayracı iPad klavyesinde cihaz bölgesine göre gelir, hiç gelmeyebilir. Katalog, pile, aksesuar alanlarında ayraç yazılabiliyor mu.
16. (I-d 6) Gölge: iOS'ta `elevation` etkisiz; yalnız `shadow*` verilen yerlerde gölge çıkar (ActionMenu, NumericKeypad, TopBar'lar, chip'ler). Menü ve tuş takımı kenarlarının ayırt edildiğine bakılır.

## 5. Açık sorular: dev karar VERMEZ

(Dev buraya yazar: I-a izin taraması, I-b `cli.version` kaynağı, I-c lockfile farkı, I-d bulguları 1–6, I-e çıktıları.)

### Notlar (dev, 2026-10-14)

**I-a.** `app.json` iOS: `isTabletOnly: true`, `requireFullScreen: true`, `config.usesNonExemptEncryption: false` eklendi; başka alan değişmedi. İzin taraması (`UsageDescription` arayan grep: expo-print, expo-sharing, expo-document-picker, expo-sqlite, expo-font, expo-file-system, datetimepicker, expo-dev-client/launcher/menu): hiçbirinde yok, `infoPlist` izin metni **gerek yok**. Not: `expo config --type public` çıktısında `ios.config.usesNonExemptEncryption` görünmez (Expo `ios.config`i public çıktıdan süzüyor); `--type introspect` çıktısında `config: { usesNonExemptEncryption: false }` görünüyor.

**I-b.** `eas.json` contract'taki şekilde yazıldı. `cli.version`: `">= 12.0.0"`. Kaynak: docs.expo.dev/build-reference/app-versions: "The `remote` version source is the recommended behavior from EAS CLI version `12.0.0`". Belge kesin bir alt sınır vermiyor (eas.json şema sayfası da örnek vermiyor); `eas-cli` kurulu değil, çalıştırılmadı. PM isterse alt sınırı değiştirir.

**I-c.** `expo-dev-client@~6.0.21` (kaynak: `node_modules/expo/bundledNativeModules.json`), `npm install expo-dev-client@~6.0.21 --force`. `package.json`: +1 satır. `package-lock.json`: +118 satır, **0 silinen satır**; eklenen paketler: expo-dev-client, expo-dev-launcher, expo-dev-menu, expo-dev-menu-interface, expo-json-utils, expo-manifests, expo-updates-interface, ajv, fast-uri, json-schema-traverse. Başka paketin sürümü değişmedi. Emülatör (AVD `Perde_Tablet`, emulator-5554): `npx expo run:android --device Perde_Tablet` debug derlemesi kuruldu, uygulama `perdeapp://expo-development-client/?url=http://192.168.1.50:8081` ile açıldı, Metro'ya bağlandı (2022 modül bundle), Müşteriler ekranı geldi; ilk açılışta dev-client "developer menu" bilgi sayfası çıkıyor ("Continue" ile kapanır). Ekran görüntüsü: scratchpad `ios-emulator-devclient.png`. Release APK denenmedi. Fiziksel tablet (R92X70CN2AY) USB'de bağlıydı, dokunulmadı.

**I-d bulguları.**
1. Tarih seçiciler (`DateRangeChip`, `DeliveryDateBox`): iOS dalı `DateTimePicker mode="date" display="inline" locale="tr-TR"`. `datetimepicker@8.4.4` tiplerinde `locale?: string` var, `inline` iOS için geçerli `display` değeri. `onChange(event, date)` iOS API'siyle uyumlu; `date` taslağa yazılıyor, onay "Tamam" düğmesiyle, kapatma yolu `Modal` içindeki Vazgeç/Tamam (+ `onRequestClose`). Kesin hata yok. Belirsiz: iPad'deki görünüm, Türkçe, hafta başlangıcı (§4 madde 11).
2. `KeyboardAvoidingView`: **hiçbir yerde kullanılmıyor** (yalnız yorumlarda; Android'de Modal içinde etkisiz çıktığı için bilerek). `FormModal` ve `NewCustomerBox` `Keyboard.addListener('keyboardDidShow'/'keyboardDidHide')` ile alt boşluk veriyor; bu olaylar iOS'ta da var. Kesin hata değil; belirsiz: yüzen/harici klavye (§4 madde 12). Düzeltme yok.
3. `expo-print`: kod `printToFileAsync({ html, width, height })`, `margins` vermiyor, `@page { margin }` CSS'ine güveniyor. expo-print 15 tipleri `margins`i `@platform ios` işaretliyor, iOS yerel kodu (`PrintOptions.swift`) varsayılanı 0 alıyor ve sayfa dikdörtgenini `margins`le daraltıyor. `@page`ın iOS'ta uygulanıp uygulanmadığı kurulu belgede yok: **belirsiz**, düzeltilmedi, `PAGE_MARGIN` dokunulmadı (§4 madde 13).
4. Yedekleme: `shareAsync(uri, { mimeType, UTI: 'public.database', dialogTitle })`; `Sharing.d.ts`de `UTI` iOS alanı var, `mimeType` Android; iOS için UTI veriliyor. Yedek uzantısı ile `public.database` uyumu belirsiz (§4 madde 14). `getDocumentAsync({ type: '*/*' })` tüm dosyaları gösterir; kesin hata yok.
5. `decimal-pad`: yalnız bilgi, değişiklik yok (§4 madde 15).
6. Diğer tarama (`Platform.OS`, `BackHandler`, `ToastAndroid`, `PermissionsAndroid`, `android_ripple`, `UIManager`, `NativeModules`): yalnız iki tarih bileşeninde `Platform.OS` dalı var, diğerleri yok. `elevation` ~12 yerde: iOS'ta etkisiz, gölge yalnız `shadow*` verilen yerde çıkar (§4 madde 16). Kesin hata değil, görsel fark.

**Düzeltme:** hiçbiri yapılmadı (kesin hata bulunmadı).

**I-e.** `npx expo config --type public`: `ios.isTabletOnly: true`, `ios.requireFullScreen: true` görünüyor (`ios.config` süzülüyor, bkz. I-a). `npx expo-doctor` (18 kontrol): 17/18 geçti. Başarısız: "Check that required peer dependencies are installed", expo-router için `expo-constants` ve `expo-linking` `package.json`da doğrudan yok (ikisi `node_modules`ta geçişli duruyor). **Önceden var olan** (HEAD `package.json`ında ikisi de yok, bu turda dokunulmadı). Doctor "Your app may crash outside of Expo Go" diyor: ilk EAS derlemesinden önce PM karar versin (aynı `--force` yoluyla `expo-constants`/`expo-linking` SDK 54 sürümleri eklenebilir).

**Doğrulama:** `npx tsc --noEmit` temiz; `npx jest` 61 suite, 1120 test geçti.

### PM denetimi + Android tablet regresyonu (2026-10-14, `0e695d0`, SM-X210 release APK)
tsc temiz, jest 1120/1120. Fark denetlendi: `app.json` yalnız `ios` bölümü; `eas.json` contract'taki şekil; lockfile +118/-0, yalnız dev-client ağacı. Kod dosyası değişmedi.
1. ✓ Release APK kaldırmadan kuruldu, soğuk açılış 1,19 sn (`am start -W`); geliştirme menüsü çıkmıyor (dev-client release'e girmiyor).
2. ✓ Müşteriler (Deniz, Fiyat Test) ve sipariş listesi yerinde; #5 ölçü ekranı açıldı, Skia tuval + ölçü çipleri + `?` normal.

**PM kararları (§5):**
- `cli.version` `">= 12.0.0"` kabul (remote sürüm kaynağının başladığı sürüm; ilk `eas build`te CLI zaten günceli ister).
- `expo-constants` + `expo-linking` doğrudan bağımlılığı: **ilk EAS derlemesinden önce** eklenir (aynı `--force` yolu, SDK 54 sürümleri, lockfile farkı kontrol). Bugün ikisi geçişli olarak kurulu, Android release'te sorun yok; iPad turuna kadar bekler. §4'ün başına "madde 0" olarak sayılır.

Geçti; push. iPad listesi (§4, madde 0 + 1–16) Apple hesabı + iPad gelince bu contract'tan yürür.
