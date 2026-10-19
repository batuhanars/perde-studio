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

(dev ve PM doldurur)
