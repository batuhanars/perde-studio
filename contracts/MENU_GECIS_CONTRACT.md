# MENÜ GEÇİŞ CONTRACT — sol menüden bölüm değişimi animasyonsuz

**Tarih:** 2026-10-19 · **Durum:** AKTİF · **Karar sahibi:** sahibi ("Olur", 2026-10-19; PM önerisi aşağıda).

Önceki tur: `archive/RAIL_GENISLIK_CONTRACT.md`. Rail artık sabit; içerik alanı geçiş animasyonunu kendi içinde kırpıyor. Sahibi gözlemi: tasarım bir panel gibi davranıyor (sol menü + içerik), ama gezinme telefon yığını gibi: menüden bölüm seçince yeni sayfa kayarak geliyor. İkisi çakışıyor.

## 1. Karar

iPadOS kenar çubuklu uygulamaların (Ayarlar, Notlar, Dosyalar) ayrımı:

| Geçiş | Davranış |
| --- | --- |
| Rail'den bölüm değişimi: Müşteriler ↔ Kumaş Kataloğu ↔ Ayarlar | **Animasyonsuz.** İçerik anında değişir (sekme gibi). |
| Bölüm içinde derine inme: müşteri listesi → müşteri detayı, geri dönüş | **Mevcut kayan animasyon kalır.** |
| Menüsüz tam ekranlar (ölçü, Sipariş Özeti, sözleşme) | **Dokunulmaz.** Kök yığının davranışı aynı. |

Gezinme yapısı, `railItems.ts`, `AppRail` `onPress` mantığı (`dismissAll` + `replace`), geri tuşu davranışı **değişmez**.

## 2. İş (`app/(shell)/_layout.tsx`)

- Rail'in üç kök ekranı (`customers/index`, `catalog/index`, `settings/index`) `Stack.Screen` ile tanımlanır, `options={{ animation: 'none' }}`. `customers/[id]` için ayar **yazılmaz** (varsayılan kayma kalır).
- Gerekçe (native-stack): `replace`/`push` gelen ekranın animasyonunu, `pop` çıkan ekranınkini kullanır. Kökler `none` olunca rail geçişi anında olur; detaya giriş ve detaydan geri dönüş detayın animasyonunu kullanır, kayar.
- `_layout.tsx` JSDoc'una paragraf: iki tür geçiş, neden kökler `none`, bu contract, sahibi kararı.
- Başka dosyaya dokunulmaz. `AppShell`deki `overflow-hidden` kalır (detay geçişinde hâlâ gerekli).

**Durma koşulu:** Müşteri detayındayken rail'den başka bölüme basınca `dismissAll` detayı kayarak geri çekip sonra bölümü anında açıyorsa (iki aşamalı, göze batan geçiş), bunu düzeltmeye **çalışma**: kaydı ve kare tablosunu yaz, PM'e dön.

## 3. Doğrulama (dev, emülatörde)

- Animasyon ölçekleri açık (`transition_animation_scale`, `window_animation_scale` 0 değil).
- Her geçiş `adb shell screenrecord` ile kaydedilir (Git Bash'te `MSYS_NO_PATHCONV=1`), `ffmpeg -vsync 0` ile karelere bölünür. Ölçüt: dokunuştan sonra **ara kare** (iki ekranın üst üste / yarı saydam / kaymış göründüğü kare) var mı. Yöntem serbest: ör. içerik alanında sabit bir satırın piksel imzası, ya da ara karelerin ilk ve son kareden farklı olması.
- Geçişler: Müşteriler → Kumaş Kataloğu, Kumaş Kataloğu → Ayarlar, Ayarlar → Müşteriler (ara kare **olmamalı**); Müşteriler → müşteri detayı ve detaydan geri (donanım/ekran geri) (ara kare **olmalı**, kayma); müşteri detayı → rail'den Kumaş Kataloğu (sonucu yaz, §2 durma koşulu). Test için emülatörde müşteri yoksa bir test müşterisi eklenebilir.
- Sonuç tablosu §4'e yazılır.

## 4. Kabul

- `npx tsc --noEmit` temiz, `npx jest` tamamı geçer.
- §3 tablosu dolu, beklenenle uyumlu.
- PM tablette (SM-X210, release APK): aynı geçişler kare kare; rail geçişlerinde ara kare yok, detay geçişinde kayma var, rail her karede sabit (298 px).

## 5. Sonuç

(dev ve PM doldurur)
