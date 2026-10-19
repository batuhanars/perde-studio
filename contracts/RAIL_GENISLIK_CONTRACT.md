# RAIL GENİŞLİK CONTRACT — menü geçişinde sol menünün titremesi

**Tarih:** 2026-10-19 · **Durum:** AKTİF · **Bildiren:** sahibi ("müşteriler ekranından katalog ekranına geçince sidebar yatayda kısalıp uzuyor", 2026-10-19).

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
