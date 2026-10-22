# Play Yayını: Paket Adı, Release İmzası, AAB — Contract

**Tarih:** 2026-10-21 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize turları A–E bitti (`1f076ba`). Perdeciye son WhatsApp APK'sı (`tur-e4-483bf0a`, eski paket adı) sahibi tarafından gönderilir.
**Sonra:** Play Console kapalı test (sahibi yürütür; kişisel hesap, 12 test kullanıcısı × 14 gün, sahibi biliyor). Faz 2 tasarımı.

Her commit öncesi `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz.** Satır sonlarını koru. Commit başlıkları `Play P1: ...`, `Play P2: ...`.

## 1. Ne var, ne yok
**Var:** P1 kimlik (paket adı, slug, scheme, sürüm), P2 release imzası config plugin ile + AAB derlemesi.
**Yok:** ~~EAS Build / EAS hesabı bağlama~~ (**2026-10-22 değişti, P4**) · uygulama içi güncelleme ekranı · ödeme / abonelik (CLAUDE.md kural 6) · mağaza metinleri ve görseller (PM işi, §4) · anahtar dosyası üretimi (sahibi yapar, §3) · sürüm numarasını otomatik artıran araç.

## 2. Kararlar: KİLİTLİ

### P1 · Kimlik (sahibi, 2026-10-21)
Uygulamanın adı Perde Studio; "perdeapp" iç kimlikte kalmıştı ve Play'de mağaza adresinde görünür, ilk yüklemeden sonra değişmez.
- `app.json`: `android.package` ve `ios.bundleIdentifier` → **`com.perdestudio.app`** (P1b, 2026-10-21 sahibi: alan adı perdestudio.com bizde, kişi adı paket adında olmaz; önce `com.batuhanars.perdestudio` yazılmıştı) · `slug` → `perde-studio` · `scheme` → `perdestudio` · `version` → `1.0.0` · `android.versionCode` → `1` (açıkça yazılır; her Play yüklemesinde PM elle artırır).
- Kodda eski kimliğe (`perdeapp`, `perde-app`, `com.batuhanars.perdeapp`) başka bağımlılık varsa (deep link, dosya sağlayıcı, test) aynı commit'te güncellenir; yoksa raporda "yok" yazılır. `package.json` `name` alanı değişmez (yalnız npm).
- Görünen ad (`name: "Perde Studio"`) ve ikonlar değişmez.
- Veri: yedek dosyası (`Perde-Yedek-*.db`) paket adına bağlı değil; yeni paketli uygulamaya Yedekleme ekranından geri yüklenir. Migration yok.

### P2 · Release imzası + AAB
`android/` git'te değil (`expo prebuild` üretir); `build.gradle`'a elle yazılan her şey silinir. Bu yüzden:
- Yerel bir config plugin (`plugins/withReleaseSigning.js`, `app.json` `plugins` listesine eklenir): `android/app/build.gradle`'a `signingConfigs.release` ekler ve `buildTypes.release.signingConfig`'i ona bağlar.
- Değerler Gradle özelliklerinden okunur, depoya hiçbir sır yazılmaz: `PERDE_UPLOAD_STORE_FILE`, `PERDE_UPLOAD_STORE_PASSWORD`, `PERDE_UPLOAD_KEY_ALIAS`, `PERDE_UPLOAD_KEY_PASSWORD` (sahibinin kullanıcı düzeyi `~/.gradle/gradle.properties` dosyasında durur).
- **Özellikler yoksa release eskisi gibi debug anahtarıyla imzalanır** (PM'in emülatör doğrulaması ve dev makinesi bozulmaz). Varsa upload anahtarı kullanılır. Derleme ikisinde de hata vermez.
- AAB: `cd android && ./gradlew bundleRelease` → `android/app/build/outputs/bundle/release/app-release.aab`. `package.json`'a kısa script'ler eklenebilir (dev karar verir, raporlar); `prebuild` sonrası plugin'in uygulandığı doğrulanır.
- Test: plugin'in ürettiği gradle metnini kontrol eden küçük jest testi (plugin saf bir dönüştürme fonksiyonu dışa açar: gradle metni girer, imzalı metin çıkar; iki kez uygulanınca ikinci kez eklemez).
- `.gitignore`: `*.jks` zaten var; `*.keystore` (debug.keystore hariç gerekmez, `android/` zaten yok sayılıyor) ve `gradle.properties` içinde sır yazılmaz notu contract'ta kalır.

## 3. Sahibinin işi (dev değil)
Upload anahtarı bir kez üretilir, depo dışında durur, **yedeği sahibinde** (parola yöneticisi + ayrı bir disk). Play App Signing açık olacağı için kaybolursa Google'dan sıfırlatılabilir ama gün sürer.
```
keytool -genkeypair -v -storetype PKCS12 -keystore %USERPROFILE%\.perde-studio\upload.jks -alias perde-studio-upload -keyalg RSA -keysize 2048 -validity 10000
```
`%USERPROFILE%\.gradle\gradle.properties`:
```
PERDE_UPLOAD_STORE_FILE=%USERPROFILE%/.perde-studio/upload.jks
PERDE_UPLOAD_STORE_PASSWORD=...
PERDE_UPLOAD_KEY_ALIAS=perde-studio-upload
PERDE_UPLOAD_KEY_PASSWORD=...
```

## 4. PM'in işi (kod değil)
Mağaza girdileri taslağı: kısa/uzun açıklama, gizlilik politikası metni (yayın adresi sahibiyle netleşir), veri güvenliği formu cevapları (veri cihazda; Drive yedeği kullanıcının kendi paylaşımı; logo için fotoğraf seçici), içerik derecelendirmesi, 512×512 ikon ve 1024×500 tanıtım görseli (mevcut logodan), tablet ekran görüntüleri (emülatör, 2560×1600).

## 5. PM doğrulaması
- Özellikler yokken `assembleRelease` debug imzalı APK verir; emülatöre **eski uygulamanın yanına** ayrı uygulama olarak kurulur (`com.perdestudio.app`), adı ve ikonu Perde Studio.
- Geçiş provası: eski uygulamada yedek al → yeni uygulamada geri yükle → müşteri, sipariş, katalog, pile, firma ayarları, logo, imzalar tam.
- Özellikler varken `bundleRelease` AAB verir; `keytool -printcert -jarfile app-release.aab` sertifikası upload anahtarı (CN Android Debug DEĞİL); `aapt2`/bundletool ile paket adı, `versionCode 1`, `targetSdk` okunur.

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### 5a. PM doğrulaması sonucu (2026-10-21, emülatör, `6a31d3a`)
Kod: diff temiz, tsc temiz, jest 1372/1372. Özellikler yokken release APK (debug imzalı) eski uygulamanın yanına ayrı uygulama olarak kuruldu: `com.batuhanars.perdestudio`, `versionName 1.0.0`, `versionCode 1`, `targetSdk 36`, başlatıcıda "Perde Studio", boş veriyle açılıyor; eski `perdeapp` verisiyle yerinde. `bundleRelease` AAB üretti (dev, ~114 MB).
**Kalan:** (1) geçiş provası (eski → yedek → yeni → geri yükle): emülatörde Google hesabı yok, paylaşım sayfasında cihaza kaydetme hedefi yok, release derleme debuggable değil → dosya dışarı alınamadı. Geri yükleme kodu paket adına bağlı değil (dosya seçici); prova perdeci geçişinden önce Google hesaplı emülatörde ya da sahibinin cihazında yapılır. (2) upload anahtarıyla imzalı AAB'nin sertifika kontrolü, sahibi anahtarı üretince.

### P1b · Paket adı düzeltmesi (sahibi, 2026-10-21)
`android.package` ve `ios.bundleIdentifier` → `com.perdestudio.app` (kankaverse `com.kankaverse.app` kalıbı). Play'e henüz yükleme yok, bedeli yok. `mobile/` içinde prebuild ile android yeniden üretilir; tsc, jest, assembleRelease geçer.

### P3 · Kullanılmayan izinler kalkar (PM bulgusu, 2026-10-21)
Release manifest'inde uygulamanın kullanmadığı izinler var: `CAMERA`, `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` (paket varsayılanları; `expo-image-picker` `cameraPermission: false` olsa da). Play veri güvenliği formunda gerekçe ister, gizlilik politikası "kamera, mikrofon kullanmaz" diyor.
- `mobile/app.json` → `android.blockedPermissions` ile bu beşi engellenir. `INTERNET` ve `VIBRATE` kalır (RN/Expo gereği).
- Logo seçimi (fotoğraf seçici) ve yedek geri yükleme (dosya seçici) sistem seçicileriyle çalıştığı için izin gerektirmez; dev bunu kodda doğrular, raporlar.
- Kabul: prebuild sonrası `mobile/android/app/src/main/AndroidManifest.xml` içinde bu beş izin yok (ya da `tools:node="remove"`); tsc, jest, assembleRelease geçer. PM emülatörde logo seçimi + yedek geri yükleme dosya seçicisini dener, `dumpsys package` ile izin listesini okur.

### P4 · Play derlemesi EAS'ta (sahibi, 2026-10-22)
Sahibi: "Benim EAS hesabım var. ... EAS'tan devam edelim." "EAS yok" kararı PM'in 10-21'de gerekçesiz yazdığı bir karardı, sahibi görmemişti; geri alındı. Sahibinin önceki Play uygulamaları da EAS akışıyla çıktı.
- **Anahtar EAS'ta.** İlk `eas build` "Generate a new Android Keystore?" sorusuna evet; anahtar Expo hesabında (`azeroth`) durur, `eas credentials` ile indirilip yedeklenir. §3'teki `keytool` + `gradle.properties` adımı **yapılmaz**.
- **Bağlama (sahibi, kendi terminalinde, `mobile/` içinde):** `npx eas-cli init` → `app.json`'a `extra.eas.projectId` + `owner` yazılır; bu değişiklik dev'in P4 commit'ine girer.
- **`eas.json` (dev):** `build.production` eklenir: `{ "autoIncrement": true, "android": { "buildType": "app-bundle" } }`. `appVersionSource: "remote"` zaten var → `versionCode` EAS'ta tutulur, her production derlemesinde kendiliğinden artar; `app.json` `android.versionCode` artık belirleyici değil (silinmez, ilk uzak değer 1'den başlatılır). `preview` profiline `"android": { "buildType": "apk" }` eklenir (emülatör/cihaz denemesi için EAS'tan APK). `development` ve iOS alanlarına dokunulmaz. `submit` bölümü **yok** (ilk AAB Play'e elle yüklenir; servis hesabı ayrı karar).
- **`withReleaseSigning` kalır.** Yerel `assembleRelease` (PM emülatör doğrulaması) özellik yoksa debug imzasına düşmeye devam eder; EAS kendi imzasını derleme sırasında bağlar. Plugin EAS imzasını ezerse (AAB sertifikası `CN=Android Debug` çıkarsa) dev değil PM durur, karar sahibiyle verilir.
- Kabul: `mobile/` içinde tsc temiz, jest tamamı geçer, `npx eas-cli config --platform android --profile production` hatasız. Commit `Play P4: EAS production profili (AAB, versionCode uzakta)`. Dev `eas build` çalıştırmaz.
- **PM doğrulaması:** sahibi `npx eas-cli build -p android --profile production` (kendi terminalinde, anahtar sorusu etkileşimli) → AAB indirilir → `keytool -printcert -jarfile` sertifikası EAS anahtarı (Android Debug DEĞİL) · paket `com.perdestudio.app` · `versionCode` · `targetSdk`. Aynı derlemeden bundletool ile APK üretilip emülatörde açılış denenir.

### P4b · Anahtar EAS'ta, derleme yerelde (sahibi, 2026-10-22)
EAS bulut derlemesi (`df0a37f4`, versionCode 4, `ed263ea`) çalıştı ama AAB Expo sunucusunda kalıyor. Sahibinin alışkanlığı (Kankaverse: yerel `./gradlew bundleRelease`, AAB proje içinde) yerel derleme; P4'teki "EAS'tan devam" isteği anahtar yönetimi içindi. Karar:
- **Anahtar EAS'ta kalır** (asıl yedek Expo hesabı `azeroth`, SHA-256 `EC:03:A2:05:…:57:15`). Bir kez `eas credentials` ile indirilir → `%USERPROFILE%\.perde-studio\upload.jks`; parolalar `~/.gradle/gradle.properties` `PERDE_UPLOAD_*` (P2 plugin'i zaten bunu okur). İndirilen `credentials.json` depoda bırakılmaz.
- **Play derlemesi yerelde:** `mobile/android` içinde `./gradlew bundleRelease` → `mobile/android/app/build/outputs/bundle/release/app-release.aab`. EAS bulut `production` profili yedek yol olarak kalır.
- **versionCode:** `appVersionSource: "remote"` yerel Gradle'ı etkilemez; yerel derleme `app.json` `android.versionCode`'u kullanır. Play'e versionCode 4 yüklendiyse sonraki yerel derleme ≥ 5 olmalı; PM her yüklemeden önce `app.json`'u artırır (dev işi değil, tek satır).
- PM doğrulaması: yerel AAB'nin sertifikası EAS AAB'siyle aynı SHA-256.
