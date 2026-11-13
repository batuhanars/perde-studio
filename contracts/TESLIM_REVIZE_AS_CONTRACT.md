# Teslim Revize AS: Renkli Fonda Etiket Zemini — Contract

**Tarih:** 2026-11-13 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AR. **Migration yok. Paket yok.** Kod `mobile/` altında.

Tek alt görev, tek commit (`Teslim AS1: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: AQ doğrulaması (2026-11-13): koyu renkli fonda (Bordo, Siyah, Lacivert) `FON` etiketi tuvalde ve PDF'te okunmuyor. Sahibi onayı (2026-11-13): tül/güneşlikteki beyaz zemin fona da verilir.

## 0. Değişmeyenler — KİLİTLİ
- Renksiz fon (`options.color === null`) bugünkü gibi: zeminsiz, yazı `fonEdge` renginde.
- Fon geometrisi, dolgu, kenar, kıvrım, toplama: değişmez.
- Yeni renk yok: mevcut etiket zemini (tuval `LabelText backdrop`) ve beyaz kontur (PDF `labelHalo`, Revize Z) kullanılır.

## 1. AS1
1. `drawing/layerDetails.ts` `panelLabelNeedsBackdrop`: `fon` da kapsanır (renk seçiliyse `true`). Yorum güncellenir (Revize AS).
2. Tuval (`ProductLayerLabels.tsx`) ve PDF (`documents/sketchLayersSvg.ts`) bu fonksiyonu okuyor; fon etiketi ayrı bir yoldan çiziliyorsa (ör. fon etiket yerleşimi `fonLabelSpan`, ayrı bileşen) aynı fonksiyona bağla. Okuyarak doğrula, raporda yaz.
3. Renkli fonda etiket yazı rengi: zemin beyaz olduğundan mevcut `fonEdge` kalır.

## 2. Testler
4. `panelLabelNeedsBackdrop`: renkli fon `true`, renksiz fon `false`; tül/güneşlik beklentileri aynen.
5. PDF SVG: renkli fon etiketinde `stroke="${labelHalo}"` var, renksizde yok.

## 3. Kabul (PM emülatörde)
- Bordo fonda `FON` etiketi tuvalde ve teklif PDF'inde okunur; renksiz fon bugünkü gibi.

## 4. Rapor
Commit hash, değişen dosyalar, test sayısı, §1/2 okuma sonucu.
