# Teslim Revizeleri E: Tuş Takımı Kayması, Hediye Emojisi, Kanat Etiketi / Zincir — Contract

**Tarih:** 2026-10-21 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Tur C bitmiş (C4 dahil, `0c336e0`). **Migration yok.**
**Sonra:** Faz 2 tasarımı.

Üç küçük, birbirinden bağımsız iş. Her biri ayrı commit (`Teslim E1: ...` …). Her commit öncesi `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz.** Satır sonlarını koru.

## 1. Ne var, ne yok
**Var:** E1, E2, E3.
**Yok:** tuş takımının görünüm/düzen değişikliği (yalnız kayma giderilir) · başka yerlere emoji · zincir uzunluğu veya konumu değişikliği (C-d aynı).

## 2. Kararlar: KİLİTLİ

### E1 · Ölçü tuş takımı ilk tuşta kayıyor
**PM ölçümü (emülatör, 2560×1600, release `301082d`):** Sağ yükseklik (251) çipinden tuş takımı açıldı. İlk tuştan (`1`) ÖNCE `1` tuşu `[1680,322][1703,408]`, `Tamam` `[2329,834][2459,887]`; SONRA `1` `[1680,331][1703,417]`, `Tamam` `[2329,843][2459,896]`. **Bütün tuşlar 9 px aşağı kayıyor.** Önce başlıkta soluk mevcut değer (`251`) + iki satırlık açıklama ("Yeni bir değer yazın — …"); sonra büyük yeni değer. Muhtemel kök neden: başlık alanının yüksekliği içeriğe göre değişiyor. **Dev kök nedeni bulur** (tahmin değil, ölçüyle), düzeltir.
- Kural: tuş ızgarası, başlık içeriği ne olursa olsun (boş, mevcut değer + açıklama, yazılan değer, satır içi toplama "180+5", mt birimi) **aynı yerde durur**. Başlık alanı en büyük içeriğine göre sabit yükseklik alır ya da ızgara başlıktan bağımsız konumlanır; dev hangisini seçtiğini raporlar.
- Aynı tuş takımı fiyat penceresinde (Miktar, Birim Fiyat) ve başka yerlerde kullanılıyorsa orada da aynı kural; Tur A'daki keypad kayması düzeltmeleri (`ecb1004`, `4e22f7b`) bozulmaz.
- Test: başlık yüksekliğini veren saf bir fonksiyon/sabit varsa onun testi; yoksa bileşen testinde iki durumda ızgara üst konumunun eşitliği.

### E2 · Hediye emojisi (sahibi, 2026-10-21)
- `GIFT_LABEL` (`src/domain/orderSummary.ts`) `'Hediye'` → **`'Hediye 🙂'`**. Tek sabit; özet ve teklif PDF'i buradan okur. Başka yerde "Hediye" kopyası varsa bu sabite bağlanır.
- PDF'te emoji sistemin emoji yazı tipiyle basılır (Barlow'da yok); yazı tipi eklenmez. PM yazdırma önizlemesinde ölçer.
- Testlerde `'Hediye'` beklentisi sabitten okunur, metin kopyalanmaz.

### E3 · Kanat etiketi zincirin altında kalıyor
**PM bulgusu (C4 doğrulaması):** iki tüllü pencerede `TÜL 1` kanat etiketi, aynı taraftaki jaluzinin sol zincirinin çizgisi ve noktasıyla çakışıyor (tuvalde ve teklif PDF'inde).
- Kural (`src/drawing/`, tuval ve PDF ortak): kanat etiketinin dikdörtgeni bir zincirin çizgisi ya da noktasıyla kesişirse etiket **kendi dilimi içinde zincirden uzağa** kaydırılır (yatay). Dilimde kesişmeyen yer yoksa etiket bir alt satıra iner. Zincir kısalmaz, yeri değişmez.
- Tam genişlik etiket sütunu (C4-d) için de aynı kesişme kuralı geçerli.
- Test: sol zincirli mekanik + iki tül → `TÜL 1` etiket dikdörtgeni zincir çizgisi/noktasıyla kesişmez; zincirsiz pencerede etiket yeri C4 ile aynı.

### E4 · Ekran zemini tek renk (sahibi onayı, 2026-10-21)
**PM ölçümü (emülatör):** Müşteriler, Arşiv, Ayarlar ve müşteri detayı zemini `#F2F2F2` (token değil: expo-router `Stack`'in React Navigation varsayılan teması; `app/_layout.tsx` ve `app/(shell)/_layout.tsx`'te `screenOptions` zemin vermiyor). Kumaş Kataloğu `bg-surface` = `#F8FAFA`. Sahibi farkı gördü.
- Karar: bütün ekranların varsayılan zemini **`surface` token'ı (`#F8FAFA`)**. İki `Stack`'in `screenOptions`'ına `contentStyle: { backgroundColor: <surface> }`; renk değeri `tailwind.config.js`'teki token'dan tek kaynaktan okunur ya da tek bir tema sabitinde durur, `#F8FAFA` kod içinde ikinci kez yazılmaz.
- Kendi zeminini veren ekranlar (ölçü `bg-page`/`bg-canvas`, özet `bg-page`, sözleşme `bg-page`, Katalog `bg-surface`) değişmez.
- Ekran geçişinde (animasyonsuz menü geçişi, 10-19 kararı) titreme ya da renk sıçraması olmaz.
- Test: zemin sabitinin token değeriyle aynı olduğunu gösteren küçük test (varsa tema sabiti üstünde).
- PM doğrulaması: Müşteriler, Arşiv, Ayarlar, Katalog, müşteri detayı zemini aynı piksel değeri.

## 3. PM doğrulaması (emülatör, release APK)
- E1: aynı ölçüm; ilk tuştan önce ve sonra `1` ve `Tamam` sınırları aynı (0 px). Fiyat penceresinde de.
- E2: Sipariş Özeti'nde ve teklif PDF'inde `Hediye 🙂`.
- E3: iki tül + sol zincirli jaluzi: `TÜL 1` zincirle çakışmıyor, tuvalde ve teklifte.

### 3a. PM doğrulaması sonucu (2026-10-21, emülatör, `fddc3ef`)
Geçti. E1: Sağ yükseklik tuş takımında ilk tuştan önce/sonra `1` `[1680,365][1703,451]`, `Tamam` `[2329,877][2459,930]`, **0 px** (önce 9 px). Fiyat penceresindeki tuş takımı ayrıca ölçülmedi (aynı `NumericKeypad` bileşeni). E2: Sipariş Özeti'nde ve teklif PDF'inde `Hediye 🙂` renkli basılıyor. E3: `TÜL 1` sol zincirin sağına kayıyor, tuvalde ve teklifte çakışma yok.

E4 (`483bf0a`): Müşteriler, Kumaş Kataloğu, Arşiv, Ayarlar, müşteri detayı zemini hepsi `(248, 250, 250)` = `#F8FAFA`. Geçti.

## 4. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

**E (dev) notlar:**
- E1 kök neden: `NumericKeypad` yalnız `hint`/`max` verilen keypad kullanımlarında değer satırı ve not alanı için sabit yükseklik ayırıyordu (A1-d/e). Ölçü, kapora ve fiyat keypadlerinde başlık içeriğe göre uzuyordu: boş referansta 28 punto değer + iki satırlık açıklama (12,5 punto, satır aralığı 1,3), ilk tuşta 44 punto değer ve açıklama yok; iki durumun başlık yükseklik farkı PM ölçümündeki 9 px. Çözüm: başlık alanı HER kullanımda sabit (değer satırı 56 dp, not alanı 2 x 18 dp); ızgara başlıktan bağımsız aynı yerde. `reservesKeypadNote` kalktı. Bunun yan etkisi: hint/max vermeyen keypad kutuları da sabit not alanı kadar (36 dp) yüksek açılır; emülatörde göz atılmalı. Cihazda ölçmedim (dev emülatöre dokunmaz), kök neden kod + PM ölçümünden.
- E3: kural `src/drawing/labelPlacement.ts` (`panelLabelSpot`); tuval etiketi, not işareti konumu ve PDF aynı fonksiyonu kullanır. Yalnız tül ve güneşlik etiketleri; fon etiketi değişmedi.
