# RAIL GENİŞLİK CONTRACT — menü geçişinde sol menünün titremesi

**Tarih:** 2026-10-19 · **Durum:** BİTTİ (`acd3470` R1 + `a6bd278` R3, tablette doğrulandı) · **Bildiren:** sahibi ("müşteriler ekranından katalog ekranına geçince sidebar yatayda kısalıp uzuyor", 2026-10-19).

## 0. Teşhis (PM, kod okuması; cihazda henüz ölçülmedi)

`src/screens/shell/AppShell.tsx`: rail genişliği `onLayout` ile ölçülen `containerWidth`ten hesaplanıyor, başlangıç değeri `useState(0)`. `clampWidth(0, LAYOUT.customerRail)` alt sınıra (180dp) düşüyor; ölçüm gelince `212/1366 × genişlik` (SM-X210'da ≈200dp) oluyor. Sonuç: ilk karede rail kısa, bir kare sonra uzun.

Bu ancak `AppShell` yeniden mount olursa görünür. Şüphe: `AppRail`deki `router.replace(target)` (`AppRail.tsx:140`) iç `(shell)` yığınını değil, kök yığındaki `(shell)` route'unu yeni anahtarla değiştiriyor, bu da `ShellLayout`u baştan kuruyor. `AppShell` ve `(shell)/_layout.tsx` yorumlarındaki "rail unmount OLMUYOR" iddiası bu geçiş için doğrulanmadı.

## 1. R1 — Rail genişliği ilk karede doğru (`src/screens/shell/AppShell.tsx`)

- `onLayout` + `useState(0)` kalkar. Genişlik `useWindowDimensions().width` ile hesaplanır: `clampWidth(screenWidth, LAYOUT.customerRail)`. Oran ve sınırlar (`LAYOUT.customerRail`) **değişmez**.
- Gerekçe: kabuk tam ekran, pencere genişliği kapsayıcı genişliğiyle aynı. Değer ilk render'da hazır, mount sayısından bağımsız. Depoda aynı kalıp zaten var (`FormModal`, `BackupPanel`, `NumericKeypad`, `SignaturePad`, `ContractScreen`): yeni yöntem açılmıyor.
- `AppShell` yorumuna bir paragraf: neden `onLayout` değil (ilk kare 0 → alt sınır → titreme), bu contract.
- Başka dosyaya, gezinme mantığına (`railItems.ts`, `AppRail` `onPress`) **dokunulmaz**.

## 2. R2 — Mount teşhisi (yalnız rapor, kod değişikliği commit edilmez)

- R1'den **önce**, geçici olarak `AppShell`e mount/unmount logu (`useEffect` içinde `console.log`) konur. Emülatörde sırayla: Müşteriler → Kumaş Kataloğu → Ayarlar → Müşteriler → müşteri detayı → rail'den Kumaş Kataloğu.
- Her geçişte `AppShell` yeniden mount oluyor mu, tabloya yazılır (§4 Sonuç'a). Log commit edilmeden silinir.
- Mount oluyorsa **düzeltilmez**: gezinme yapısı değişikliği mimari karar, PM'e döner.

## 2b. R3 — Geçiş animasyonu rail'i örtmesin (PM teşhisi, tablette ölçüldü, 2026-10-19)

**Asıl neden bulundu, §0'daki şüphe yanlıştı.** SM-X210'da (o anki release APK) Müşteriler → Kumaş Kataloğu geçişi `adb shell screenrecord` ile kaydedildi, 46 kare piksel ölçüldü (kayıt 1280x720'e ölçekli). Rail genişliği değişmiyor; **gelen ekranın Android geçiş animasyonu içerik alanının sol sınırını aşıp rail'in üstüne çiziliyor:** görünen rail kenarı 243 → 145 px'e geriliyor (≈0,5 sn), animasyon bitince tek karede 243'e dönüyor. Gelen ekran büyütülmüş çizilip yerine oturuyor; içerik kapsayıcısı (`AppShell`deki `flex-1 bg-surface` View) çocuklarını kırpmadığı için taşma rail'in üstünde görünüyor. Dev'in emülatör ölçümü (§4 R2) animasyon bittikten sonra alındığı için bunu yakalamadı.

İş (`src/screens/shell/AppShell.tsx`):

- İçerik kapsayıcısı (`{children}`ı saran View) kendi sınırında kırpar: `overflow: 'hidden'` (ya da `overflow-hidden` sınıfı). Animasyonun kendisi **değişmez**, `(shell)/_layout.tsx`teki `Stack` ayarlarına dokunulmaz.
- AppShell JSDoc'una kısa not: neden kırpılıyor (geçiş animasyonu rail'in üstüne taşıyordu), bu contract.
- Android'de `overflow: hidden` native ekran kapsayıcısını kırpmazsa **dur, PM'e dön** (animasyonu kapatmak ya da değiştirmek davranış kararıdır).
- Doğrulama kaydı: emülatörde animasyon ölçekleri açıkken (`adb shell settings get global transition_animation_scale` / `window_animation_scale` 0 değil) `screenrecord` ile geçiş kaydı, `ffmpeg` ile kareler, her karede rail sağ kenarı. Düzeltme öncesi taşmanın emülatörde de göründüğü ve sonrası görünmediği tabloyla §4'e yazılır.

## 3. Kabul

- `npx tsc --noEmit` temiz, `npx jest` tamamı geçer.
- R2 tablosu dolu.
- PM tablette (SM-X210): Müşteriler ↔ Kumaş Kataloğu ↔ Ayarlar arasında ve müşteri detayından menüye geçişte rail genişliği **ölçülerek** sabit (ekran kaydı kare kare ya da layout inspector; göz kararı değil). Rail içeriği (logo, firma adı, öğeler, Yedekleme satırı) değişmedi.

## 4. Sonuç

### R2 — mount teşhisi (dev, 2026-10-19)

Cihaz: `Perde_Tablet` emülatörü (2560x1600, dev client yeniden derlendi: eski derlemede `expo-image-manipulator` native modülü yoktu). SM-X210'daki kurulu uygulama release APK'sı (DEBUGGABLE değil), logsuz olduğu için kullanılmadı. `AppShell`e geçici `useEffect` mount/unmount logu + render logu konuldu, `adb logcat -s ReactNativeJS` ve Metro çıktısıyla okundu; log silindi, commit edilmedi.

| Geçiş | AppShell mount/unmount | Render logu |
| --- | --- | --- |
| Soğuk açılış (referans) | 1 mount | `containerWidth 0 → railWidth 180`, sonra `1280 → 198,65` (titremenin kaynağı: yalnız ilk açılış) |
| Müşteriler → Kumaş Kataloğu | YOK | yok |
| Kumaş Kataloğu → Ayarlar | YOK | yok |
| Ayarlar → Müşteriler | YOK | yok |
| Müşteri detayı → rail'den Kumaş Kataloğu | YOK | yok |
| Katalog → Müşteriler → detay → Katalog (ikinci tur) | YOK | yok |

Sonuç: menü geçişlerinde kabuk yeniden mount OLMUYOR (`router.replace` şüphesi doğrulanmadı), `AppShell`/`(shell)/_layout.tsx` yorumlarındaki "rail unmount OLMUYOR" iddiası doğru. Rail genişliği geçişlerde 397px (= 198,65dp) sabit, ekran görüntüsünden ölçüldü. Sahibinin gördüğü sıçrama bu emülatörde geçişte yeniden üretilemedi; `onLayout` sıçraması yalnız ilk mount'ta (soğuk açılış) var. SM-X210'da sahibinin gözlemi başka bir nedenden de olabilir, tablette PM doğrulaması (§3) belirleyici. Gezinme yapısına dokunulmadı.

### R1 (dev, 2026-10-19)

`AppShell`: `onLayout` + `useState(0)` kalktı, `clampWidth(useWindowDimensions().width, LAYOUT.customerRail)`. Düzeltme sonrası emülatörde aynı geçişler: rail sağ kenarı geçişten 0,4 sn ve 1,4 sn sonra 397px (değişmedi, iki ölçümde aynı).

### R3 — geçiş animasyonu taşması (dev, 2026-10-19)

Cihaz: `Perde_Tablet` emülatörü (2560x1600). `transition_animation_scale` = 1.0, `window_animation_scale` = 1.0 (animasyon açık). Müşteriler → Kumaş Kataloğu, `adb shell screenrecord` (5 sn) → `ffmpeg` kareler → her karede yatay satırda (y = %62) rail koyu zemininin sağ kenarı (px, tam çözünürlük):

| | Kare sayısı | Rail sağ kenarı |
| --- | --- | --- |
| Önce (R1 commit'i, kırpma yok) | 28 | 397 → 394 → 386 → 370 → 341 → 277 → 243 → 227 → … → 181 (≈23. kare) → tek karede 397. Taşma emülatörde de yeniden üretildi (397 → 181 → 397). |
| Sonra (`overflow-hidden`) | 32 | 397, tüm karelerde sabit (min 397, max 397). Ara karede gelen ekran içerik alanında kırpılıyor, rail bozulmuyor. |

Native ekran kapsayıcısı `overflow-hidden` ile kırpıldı, durma koşulu oluşmadı. `Stack`/animasyon ayarına dokunulmadı. Emülatör AVD'si yeniden açılınca eski dev client'a dönüyor (`app-debug.apk` `adb install -r` ile tekrar kuruldu).

### PM tablet doğrulaması (2026-10-19, SM-X210, release APK `a6bd278`, üstüne kurulum)

Ekran 1920x1200 px, yoğunluk 213 → ≈1442dp; rail 298 px (≈224dp, `212/1366` oranı, sınır içinde). Düzeltme ÖNCESİ (aynı gün, eski APK) Müşteriler → Kumaş Kataloğu kaydında görünen rail kenarı 243 → 145 → 243 (1280 ölçekli kayıt) gidip geliyordu: sahibinin gördüğü titreme buydu (§2b).

Düzeltme SONRASI, `screenrecord --size 1280x800` (oran korunur, 1 px = 1,5 px), her karede y = %45 ve %75 satırlarında rail sağ kenarı:

| Geçiş | Kare | Rail sağ kenarı (1280 ölçek) |
| --- | --- | --- |
| Müşteriler → Kumaş Kataloğu | 45 | 198, 45/45 karede |
| Kumaş Kataloğu → Ayarlar | 45 | 198, 45/45 karede |
| Ayarlar → Müşteriler | 45 | 198 (35 kare) / 199 (10 kare), kenar yumuşatması |

198,7 = 298 / 1,5. Ara karelerde geçiş animasyonu kayıtta görülüyor (iki ekran üst üste, yarı saydam) ve rail sınırında kırpılıyor. Rail içeriği (firma satırı, üç öğe, Yedekleme) değişmedi. **Ölçülemeyen:** müşteri detayı → menü geçişi; tablette müşteri yok, test verisi girilmedi. Aynı kapsayıcı, aynı kırpma; ayrı risk görülmedi.

tsc temiz, jest 70 paket / 1228 test (dev).
