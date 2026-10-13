# Rozet düzeni + çizim kırpılması + sol menüde firma — Contract

**Tarih:** 2026-10-13 · **PM:** Opus · **Dev:** Sonnet
**Kaynaklar:** sahibi talebi (2026-10-13): "renk konusuna bir düzen getir · pencere sorununu düzelt · ayarlarda girdiğimiz firma bilgileri sol panelde görünsün". Tasarım `design/perde-siparis-ekranlari.pdf` s.2 Müşteri Detayı (render `%USERPROFILE%\AppData\Local\Temp\pdfr\out\p2.png`): DURUM sütununda **Eksik ölçü var** (kehribar), **Tamamlandı** (açık yeşil), **Taslak** (gri). "Ölçü alınıyor" tasarımda YOK; Sipariş Akışı Tur 1'de PM eklemişti ve yeşil verilmişti, kilit turunda "Tamamlandı" da aynı yeşil olunca ayrım kayboldu (`contracts/archive/SIPARIS_KILIT_CONTRACT.md` §8 L2 notu). Çizim bulgusu: `contracts/archive/PDF_BELGE_CONTRACT.md` §6 "Küçük gözlem".

Tek tur. `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatörde denendi. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru; ham kontrol karakteri yazma.

## 1. Ne, ne değil
**Var:** dört durumlu rozet (R1) · pencere çiziminde kenar kırpılması (R2) · sol menünün tepesi firma ayarından (R3).
**Yok:** hesap / giriş / çalışan sistemi (sahibi: "ileride kapsamlı bir sistem, birlikte düşünürüz") · sol menünün alttaki kişi bloğu ("Usta / Saha ekibi" olduğu gibi kalır) · logo · yeni renk token'ı.

## 2. Kararlar: KİLİTLİ

**R1. Sipariş durum rozeti: dört durum, dört görünüm.** Durum saf bir fonksiyondan türer (`domain/order.ts`, bugünkü `orderBadgeLabel`ın yerini alan ya da genişleten tek fonksiyon; metin + görünüm türü döner). Öncelik sırası yukarıdan aşağı, ilk tutan kazanır:
| # | Koşul | Metin | Görünüm (mevcut token'lar) |
|---|---|---|---|
| 1 | kilitli (`isOrderLocked`) | **Tamamlandı** | zemin `primary-light`, 1px `primary-border`, metin `primary-dark` (tasarım s.2, bugünkü değer) |
| 2 | kilitsiz ve eksik ölçü > 0 (`roomMissing` toplamı, mevcut sayım; eksik ölçü şeridiyle aynı sayı) | **Eksik ölçü var** | zemin `eksik-bg-alt`, 1px `eksik-border`, metin `eksik-dark` (`MissingPill` ile aynı aile; tasarım s.2) |
| 3 | `status === 'measuring'` | **Ölçü alınıyor** | zemin **beyaz**, 1px `primary-border`, metin `primary` (dolgusuz teal; "süren iş") |
| 4 | `draft` | **Taslak** | bugünkü gri (`surface-alt`, `line-soft`, `#5A6A6B`) |
- Fiyatı eksik satır rozeti etkilemez (rozet ölçü durumudur; fiyat eksikliği özet şeridinde).
- Rozet boyutu/biçimi bugünkü gibi (14/700, köşe 999, iç boşluk 6/12).
- **Ölçü ekranı üst çubuk alt satırı** (`measurementSubtitle`) aynı fonksiyonun metnini kullanmaya devam eder (L2 kararı: rozetle tutarlı), yani eksik ölçülü açık siparişte "Sipariş #N · Eksik ölçü var · Oda 1".
- Eski `orderStatusLabel` / `orderBadgeLabel` kullanımları tek fonksiyona iner; ekranda başka durum metni kalmaz.

**R2. Pencere çiziminde kırpılma.** Kök neden (PM ölçtü): `windowSketch.ts` altta "Toplam ? cm" kehribar kutusu boyut 11 → kutu yüksekliği alanın içinde ama 1px kenar çizgisinin yarısı `viewBox` dışına taşıyor (kutu alt kenarı `BODY_BOTTOM + 15,85`, çizgiyle `+16,35`; alan `TOTAL_H = 16`); SVG `viewBox` dışını kırpar, raster yuvarlamasına göre bazı pencerelerde görünür. Düzeltme: alt bölüm yüksekliği içerik + çizgi payını kapsayacak şekilde (sabit sayıyı büyütmek değil, kutu ölçüsünden ve çizgi kalınlığından türetilmiş); üst ölçü satırı ve yan yükseklik kutuları aynı gözle kontrol edilir. **Test (zorunlu):** üretilen SVG'deki her `rect`'in (çizgi yarı kalınlığı dahil) ve her metnin yaklaşık kutusunun `viewBox` içinde kaldığı; boş ölçülü, dolu ölçülü ve parçasız pencere için.

**R3. Sol menünün tepesi firma ayarından.** `AppRail`'deki sabit `COMPANY_NAME = 'Diamond Perde'` kalkar; ad `useCatalogStore` → `settings.shopName`'den okunur, Ayarlar'da kaydedilince menü hemen değişir.
- Baş harfler **tek fonksiyondan**: `shopInitials` (`domain/document.ts`'te) firma ayarının yanına, `domain/catalog.ts`'e taşınır; sol menü, Ayarlar firma kartı ve PDF başlığı üçü de onu kullanır (Rule of Three: üçüncü kullanım). Müşteri baş harfleri (`initialsFromName`) değişmez; firma ve müşteri kuralı farklı (tek kelimede firma 2 harf, müşteri 1 harf, ikisi de contract'lı).
- **Firma adı boşken:** logo yuvası boş (baş harf yok), yanında "Firma adı girilmedi" (rail'in %60 beyazı, `RAIL_WHITE.role`). Dokunulmaz; yönlendirme yok.
- Uzun ad tek satırda "…" ile kesilir (bugünkü davranış).
- Alttaki kişi bloğu ("Usta" / "Saha ekibi") ve "temsili" notu olduğu gibi kalır.

## 3. Testler (zorunlu)
1. Rozet fonksiyonu: dört durum ve öncelik (kilitli + eksik ölçü → Tamamlandı; kilitsiz + eksik → Eksik ölçü var; measuring + eksik yok → Ölçü alınıyor; draft → Taslak); fiyat eksikliği etkilemez; `measurementSubtitle` metni rozetle aynı.
2. R2 viewBox testi (yukarıda).
3. `shopInitials` taşındıktan sonra mevcut testleri geçer; `null` / boş → "".

## 4. Emülatör
Müşteri detayında dört rozet yan yana görülebilecek veri (taslak, eksiksiz ölçü alınıyor, eksik ölçülü, kilitli); ekran görüntüsü. Ölçü ekranı alt satırı. Ayarlar'da firma adı değiştir → sol menü hemen değişir; firma adını boşalt → "Firma adı girilmedi". Eksik ölçülü pencereli belge PDF'i → çizim kenarları tam (PNG). Ekran görüntüleri ve PNG yolları rapora.

## 5. PM cihaz doğrulaması (SM-X210, release APK)
1. Kaldırmadan kurulum; veri yerinde.
2. Fiyat Test detayında rozetler: #6/#7 Tamamlandı (yeşil dolgu), açık siparişler durumlarına göre; renkler birbirinden ayırt ediliyor.
3. Sol menü "DP · Diamond Perde Dekorasyon"; Ayarlar'da ad değiştir → menü anında; geri al.
4. #7 föyü (9 pencere, hepsi `?`): "Toplam ? cm" kutularının hiçbiri kırpık değil (PDF yazdırma yolundan çekilir, 200 dpi raster).

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

**Notlar (dev, 2026-10-13), karar gerektirmeyen, bilgi:**
- R2 kök neden yalnız alt kutu değildi: üst ölçü satırındaki 11 punto `?` kutusunun da çizgisi üstten ~0,9 birim taşıyordu (`LABEL_H` 16, gereken 16,9). İkisi de türetilen ölçüye bağlandı (`LABEL_H` 17, `TOTAL_H` 17).
- R3: "Firma adı girilmedi" metni 15 punto ile rail genişliğinde "…" ile kesiliyordu; 13 puntoya indirildi, sığıyor.
- Emülatörde Android print yolundan (Yazdır, PDF olarak kaydet) 200 dpi raster alındı, 3 pencerelik hepsi `?` föyde kutular tam.

### PM denetimi + §5 cihaz doğrulaması (2026-10-13, `7dbc724` + `b892532`, SM-X210 release APK): 4/4
tsc temiz, jest 923/923. `orderStatusLabel`/`orderBadgeLabel`/`COMPANY_NAME` kodda kalmadı. Emülatör görüntüsü `rz-badges.png`: dört rozet ayırt ediliyor. R2'de dev üst ölçü satırındaki ikinci taşmayı da (LABEL_H 16 → türetilen 17) buldu, kabul.
1. ✓ Kaldırmadan kurulum; veri yerinde.
2. ✓ Fiyat Test: #5 "Eksik ölçü var" (kehribar), #6 ve #7 "Tamamlandı" (açık yeşil dolgu); Deniz #4 "Eksik ölçü var". Tablette eksiksiz açık sipariş olmadığından "Ölçü alınıyor" emülatörde görüldü (beyaz zemin, teal çerçeve).
3. ✓ Sol menü "DP · Diamond Perde Dekorasyon" ayardan; ad "Mavi Zeytin Perde" yapılınca menü anında "MZ · Mavi Zeytin Perde"; geri alındı.
4. ✓ #7 föyü (9 pencere, hepsi `?`) yazdırma yolundan çekildi, 200 dpi: üst, yan ve "Toplam ? cm" kutularının hiçbiri kırpık değil (pencere 3–6 bakıldı).
Geçti; push, arşiv.
