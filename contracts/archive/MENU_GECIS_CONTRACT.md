# MENÜ GEÇİŞ CONTRACT — sol menüden bölüm değişimi animasyonsuz

**Tarih:** 2026-10-19 · **Durum:** BİTTİ (`ff55b87`, tablette doğrulandı) · **Karar sahibi:** sahibi ("Olur", 2026-10-19; PM önerisi aşağıda).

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

**Dev, emülatör `Perde_Tablet` (2560x1600), 2026-10-19.** Animasyon ölçekleri `transition`/`window` 1.0 (`animator` ayarsız = varsayılan 1.0). `screenrecord` + `ffmpeg -vsync 0`; içerik alanında (rail dışı, üst şerit ve durum çubuğu hariç, çünkü emülatörde "Enable Google Play services" bildirimi kareleri kirletiyordu) ilk/son kareye göre piksel farkı. Rail bölgesi her karede ilk kareyle aynı (fark 0), yani rail sabit.

| Geçiş | Beklenen | Gözlenen | Ara kare |
| --- | --- | --- | --- |
| Müşteriler → Kumaş Kataloğu | anında | tek karede değişti | 0 |
| Kumaş Kataloğu → Ayarlar | anında | tek karede değişti | 0 |
| Ayarlar → Müşteriler | anında | tek karede değişti | 0 |
| Kumaş Kataloğu → Müşteriler | anında | tek karede değişti | 0 |
| Müşteriler → müşteri detayı | kayma | yatay kayma + çapraz geçiş, ara kareler görüldü | ~7 (kare 49–55, ardından oturma) |
| Detaydan geri (ekran geri tuşu) | kayma | kayma görüldü | ~6 (kare 4–9, ardından oturma) |
| Detay → rail'den Kumaş Kataloğu | durma koşulu testi | detay kayarak geri çekilmedi; rail anında Katalog'a geçti, bir kare boş içerik zemini, sonra Katalog. İki aşamalı kayma YOK | 1 (boş zemin karesi, kayma değil) |

Durma koşulu **oluşmadı**. Not: detay → Katalog geçişinde tek karelik boş zemin (içerik arka planı) görüldü; kayma/üst üste binme değil, ekran bağlanırken tek kare. Ölçülü değil, göz kararı: PM tablette bakmalı.

**PM tablet sonucu (2026-10-19, SM-X210, release APK `ff55b87`, üstüne kurulum).** `screenrecord --size 1280x800` (yalnız ekran değişince kare yazar: animasyonsuz geçiş az kare, animasyonlu geçiş ~45 kare). İçerik alanı (rail sağı) her karede ilk ve son kareyle karşılaştırıldı; ikisinden de farklı kare = ara kare. Rail sağ kenarı y = %45/%75'te ölçüldü.

| Geçiş | Kare | Ara kare | Rail kenarı (1280 ölçek) |
| --- | --- | --- | --- |
| Müşteriler → Kumaş Kataloğu (2 kez) | 7 / 7 | 0 / 0 | 198 |
| Kumaş Kataloğu → Ayarlar | 7 | 0 | 198 |
| Ayarlar → Müşteriler | 7 | 0 | 198 |
| Kumaş Kataloğu → Müşteriler (2 kez) | 7 / 6 | 0 / 0 | 198 |
| Müşteriler → müşteri detayı (2 kez) | 44 / 44 | 7 / 7 (kayma) | 198 |
| Detaydan geri, ekrandaki ← | 46 | 11 (kayma) | 198 |
| Detaydan geri, donanım geri tuşu | 45 | 10 (kayma) | 198 |
| Detay → rail'den Kumaş Kataloğu | 7 | 0 | 198 |

Rail geçişleri anında, detay geçişleri kayıyor, rail her karede sabit (198 × 1,5 = 298 px). Dev'in emülatörde gördüğü detay → Katalog tek boş karesi tablette **yok**. Test için tablete "Test" müşterisi eklendi (silme yok, yalnız arşiv); sahibi kararıyla uygulama verisi sıfırlandı (`pm clear`), tablet boş açılıyor.

tsc temiz, jest 70 paket / 1228 test (dev).
