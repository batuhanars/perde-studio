# Teslim Revize AJ: Sol Menüde Logo Üstte, Firma Adı Altta — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AI. **Migration yok.** Kod `mobile/` altında.

Tek commit (`Teslim AJ: sol menude logo ustte firma adi altta`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz (sahibi emülatörü kullanıyor), Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. `git add` dosya adıyla. Contract dosyası commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: sahibi 11-05. Yan yana düzende logo küçük, uzun ad sıkışık.

## 1. Düzen (`screens/shell/AppRail.tsx`)
1. Üst blok dikey ve ortalı: logo yuvası, altında firma adı. `flex-row` kalkar.
2. Logo yuvası kare, menü genişliğinden türer: saf yardımcı `railLogoSize(railWidth)` (`theme/layout.ts`, `railBadgeSize` yanında): `clamp(railWidth × 0.4, LOGO_MIN, LOGO_MAX)`, `LOGO_MIN = 56`, `LOGO_MAX = 96`. `railWidth` henüz ölçülmediyse (0) `LOGO_MIN`. Köşe yarıçapı boyutla orantılı (`boyut × 10 / 44`). `LOGO_SIZE = 44` kalkar.
3. Logo varken zemin ve `resizeMode="contain"` aynı. Logo yoksa baş harfler; yazı boyutu yuvayla orantılı (`boyut × 17 / 44`, en az bugünkü 17).
4. Ad: ortalı (`textAlign: 'center'`), bugünkü `font-sans-bold text-[17px] text-white`, en çok 2 satır, sığmazsa üç nokta (R5b kuralı, küçültme yok). Logo ile ad arası var olan aralık ölçeği. `Firma adı girilmedi` de ortalı.
5. Menü öğeleri, Yedekleme ve rozet aynı; rozet zaten kalan yüksekliğe göre küçülür ya da gizlenir, bu kural değişmez. Rail genişliği değişmez, menü geçişinde rail yeniden mount olmaz.
6. Bileşen yorumundaki "Rail tepesi" ve `companyName` notları yeni düzene göre düzeltilir.

## 2. Testler
- `railLogoSize`: 0 → 56; 180 → 72; 240 → 96; aşırı dar ve geniş sınırlar.

## 3. Dev notları
Uygulandı. `railLogoSize` + sabitler `theme/layout.ts`te; `AppRail` üst bloğu dikey ortalı, `LOGO_SIZE` kalktı. `railWidth` dış kabın ölçüsü (px-5 dahil). Emülatör doğrulanmadı.

## 4. PM doğrulaması (emülatör, release APK)
1. Logo yokken baş harf, altta ad; uzun ad iki satır ve üç nokta. Logo yüklü hali.
2. Menü geçişlerinde rail titremiyor, öğeler konum değiştirmiyor (ölçülür).
3. Menü öğeleri ekrana sığıyor; rozet küçülse de öğelere binmiyor. Yedekleme satırı erişilebilir.
4. Firma adı boş: `Firma adı girilmedi`.
