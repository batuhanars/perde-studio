# Teslim Revize F: Fon Belirginliği — Contract

**Tarih:** 2026-10-21 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize E (`1f076ba`), Play P1b/P3, monorepo. **Migration yok.** Kod `mobile/` altında.

## 1. Sorun (perdeci isteği, sahibi aktardı)
Fon tuvalde neredeyse görünmüyor. PM ölçümü (emülatör, örnek sipariş Salon 60/244/60, tül + iki fon + stor): fon tülle aynı nötr dolgu ve aynı `CURTAIN_OPACITY = 0.5` ile çiziliyor, kıvrım çizgileri tülün dikey çizgilerine karışıyor; iki katman ayırt edilmiyor.

## 2. Karar — KİLİTLİ (sahibi, 2026-10-21: "fon rengiyle")
Fon, uygulamada FON rozetinin kullandığı renk çiftiyle çizilir (`mobile/tailwind.config.js` → `fon: { bg: '#EEF0F9', fg: '#3E4A8A' }`). Renk değerleri tek kaynaktan okunur (E4'teki gibi: token'dan ya da token'a testle bağlı tek sabit), kodda ikinci kez yazılmaz.
- **Dolgu:** `fon.bg`.
- **Kenar (dış hat):** `fon.fg`, kalınlık `EDGE_STROKE_DP` × 1,5.
- **Kıvrım çizgileri** (`fonFoldLines`, sayı/geometri aynı): `fon.fg`, opaklık ~0,45, ince (bugünkü kalınlık).
- **Opaklık:** fona ayrı sabit `FON_OPACITY = 0.75` (tül `CURTAIN_OPACITY = 0.5` kalır). Fon mekanik kutuların üstünde çizildiği için (C4-e sırası) alttaki stor/jaluzi kenarı ve etiketi okunur kalmalı; PM ölçer, yetmezse değer burada değişir.
- **Etiket** ("FON", "SOL FON" vb. tuval etiketi): `fon.fg`.
- **Dahil değil** fonda bugünkü kural aynen: soluk (0,35) + kesikli kenar, renk aynı aile.
- Tül, güneşlik, mekanikler, zincir, rüstik: **değişmez**.
- **PDF** (teklif ve föy çizimi) aynı geometri ve aynı sabitlerden okur (`sketchLayersSvg.ts`), tuvalle bire bir (C3 kuralı).

## 3. Test
Sabitlerin token'a bağlı olduğu test; SVG çıktısında fon grubunun `fon.bg` dolgu, `fon.fg` kenar ve `FON_OPACITY` taşıdığı test; tülün değişmediği test. `npx tsc --noEmit` temiz, `npx jest` tamamı geçer (`mobile/` içinden).

Tek commit `Teslim F1: fon rozet renkleriyle belirgin (tuval + PDF)`. **Dev push etmez, emülatöre dokunmaz.** Satır sonlarını koru.

## 4. PM doğrulaması
Emülatörde aynı örnek sipariş (Diamond Perde Tasarım / Elif Yılmaz / Salon): fon dolgu piksel değeri `fon.bg`'ye yakın (saydamlık hesabıyla), tülden ayırt ediliyor; stor kutusu kenarı ve "STOR" etiketi fon altında okunuyor; teklif PDF'inde aynı görünüm. Dahil değil fonu kesikli ve soluk.

## 5. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### 4a. PM doğrulaması sonucu (2026-10-21, emülatör, `13fabac`)
Geçti. tsc temiz, jest 1375/1375, release APK kuruldu (emülatör /data dolu → kullanılmayan Expo Go kaldırıldı). Tuvalde fon mor dolgu + koyu mor kenar/kıvrım, tülden ayrışıyor. Fon altındaki stor sol kenarı satır 1100'de zemin (241,242,249) → kenar (176–184 civarı), okunuyor; "STOR" etiketi okunuyor. Teklif PDF'inde (200 dpi) aynı görünüm. Dahil değil fon bu turda ayrıca çizilmedi (kod değişmedi, renk ailesi aynı).

## F2 · Teklif tablosu sıkışık (sahibi, 2026-10-21: "1. seçenek, görelim")
PM ölçümü (teklif PDF, 200 dpi): çizim sütunu %40 (C4) → tablo dar; kumaş adı 3–4 satıra bölünüyor, "2.567,50 TL" tutar sütununu dolduruyor. Seçilen: **yalnız Müşteri Teklifi'nde** çizim sütunu C4 öncesi **%26**'ya döner (`renderDocumentHtml.ts` `.win-sketch`). İmalat föyü %40 kalır (fiyat sütunu yok, sıkışma yok). PDF etiketinde ölçü yok kuralı (C4) aynen. Çizim SVG'si sütuna sığar, oranı korunur (`sketchLayout` bir sütun genişliği varsayıyorsa belge türüne göre okur). Test: teklif HTML'inde çizim sütunu %26, föyde %40. Commit `Teslim F2: teklifte cizim sutunu %26 (foy %40 kalir)`.
Sahibi PDF'i görüp karar verir; beğenmezse seçenek 2 (çizim üstte, tablo tam genişlik) açılır.

### F2 sonucu (PM, emülatör, `8c88add`)
Çalışıyor: tutar sütunu rahatladı; kumaş adı 3–4 → 2–3 satır; çizim küçüldü, etiketler zor okunuyor. Sahibi 2. seçeneği de görmek istedi; F2 push edilmedi.

## F3 · Teklifte çizim üstte, tablo altta (sahibi, 2026-10-21: "ikinci seçeneği görelim")
F2'nin üstüne, **yalnız Müşteri Teklifi**: pencere bloğunda çizim üstte, tablo altında **sayfanın tam genişliğinde**. Çizim sola dayalı, genişliği sayfanın ~%50'si (C4'teki %40'tan biraz büyük; etiketler okunur), yüksekliği oranından; çizim + tablo başlığı aynı sayfada kalır (`break-inside: avoid` çizim bloğunda). Föy (%40 yan yana) değişmez. F2'nin `win-sketch-quote` sınıfı bu düzene dönüşür (ayrı ikinci düzen bırakılmaz). Test: teklif HTML'inde dikey düzen sınıfı + tam genişlik tablo; föyde yan yana. Commit `Teslim F3: teklifte cizim ustte, tablo tam genislik`. Sahibi F2 ile karşılaştırıp seçer; seçilmeyen geri alınır.

### F3 sonucu (PM, emülatör, `0ac53c6`) — SEÇİLDİ
Teklif tek sayfa; çizim ~%50 üstte, etiketler okunuyor; tablo tam genişlik, tutarlar rahat. Kumaş adı 2 satıra bölünüyor (sütun oranları aynı); sahibi: "böyle iyi, talep çıkarsa bakarız" → kumaş sütunu ayarı yapılmadı. F2 (%26) F3 içinde kalktı. Föy %40 yan yana.
