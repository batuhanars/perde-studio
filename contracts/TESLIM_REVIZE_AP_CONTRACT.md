# Teslim Revize AP: Fon Sabit Model — Contract

**Tarih:** 2026-11-12 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AO (kod 15 / 1.0.14). **Migration yok. Paket yok.** Kod `mobile/` altında.

Tek alt görev, tek commit (`Teslim AP1: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci videosu (2026-11-12): iki pencereye de 80 cm fon girmiş; 245 cm pencerede fon geniş, 427 cm pencerede dar görünüyor. "Kaç yazarsak o ölçüde olsun, biri büyük biri küçük olmasın." Sahibi kararı (2026-11-12): **perde çizimleri sabit model**; ölçü yalnız etikette, çizim ölçüye göre büyüyüp küçülmez. Gerekçe: aynı sayı her pencerede aynı görünür; ileride gelecek kıvrım asset'i gerilmez.

## 0. Değişmeyenler — KİLİTLİ
- Veri modeli, store, DB, yedek, fiyat ve miktar önerisi: değişmez. Fon genişliği verisi (`FonLayer.width`, `effectiveFonWidth`) aynen kalır; yalnız **çizim** onu kullanmaz.
- Fon etiketi (ad + ölçü metni) değişmez; girilen ölçü orada yazmaya devam eder.
- Tül çizimi değişmez (zaten sabit: tek tül tam gövde, çoklu tül eşit kanat, yükseklik gövde).
- Fon yüksekliği değişmez (zaten gövde boyu).
- Fon kökü (pencere kenarı ya da bağlı duvar parçasının çizilen ortası, M6/4), aynı yerdeki fonların `FON_STACK_OFFSET_DP` kayması, gövdeyi aşan kısmın kırpılması, toplama/bağ, desen: değişmez.
- Kural 7: piksel sabiti yok, oran.

## 1. Fon genişliği sabit oran (AP1)
Dosya: `mobile/src/drawing/productLayerGeometry.ts`.

1. Fon paneli genişliği **her zaman** `bodyWidth × FON_WIDTH_RATIO`, `FON_WIDTH_RATIO = 0.25` (bugünkü ölçüsüz fon görünümü; yeni değer uydurulmaz). Girilen fon genişliği ve pencere toplamı bu hesaba girmez.
2. `fonPanelWidthRatio`, `FON_UNKNOWN_WIDTH_RATIO`, `FON_MAX_WIDTH_RATIO` kalkar; yerine tek sabit `FON_WIDTH_RATIO`. Satır 886 çağrısı sadeleşir; `total` başka yerde kullanılmıyorsa o hesap için çekilmez.
3. Açıklama yorumları (satır ~118–131 ve ~735) yeni kurala göre güncellenir: "Fon sabit model (Revize AP): ölçüden bağımsız, gövdenin %25'i; ölçü yalnız etikette."
4. Tuval (Skia) ve PDF (`documents/windowSketch.ts`, `documents/sketchLayersSvg.ts`) aynı geometriyi okuduğu için ayrıca değişiklik beklenmez. Okuyarak doğrula: PDF tarafında fon genişliğini ölçüden hesaplayan ikinci bir yol varsa aynı sabite bağla ve raporda yaz.
5. Dokunma alanı (`productLayerHit.ts`) ve etiket yerleşimi (`fonLabelSpan`) geometriden okuyorsa kendiliğinden uyar; ayrı hesap varsa aynı sabite bağla.

## 2. Testler
6. `fonPanelWidthRatio` testleri (`productLayerGeometry.test.ts` ~68–81) dönüştürülür (silinmez): aynı fon genişliği (80) iki farklı pencere toplamında (245, 427) **aynı panel genişliği** verir; ölçüsüz fon, 60 cm fon ve 300 cm fon aynı genişliği verir; genişlik = `bodyWidth × 0.25`.
7. Duvar parçasına bağlı fon ve aynı yerdeki ikinci fon testleri (kök ve kayma) yeni genişlikle geçer; beklenen değerler değişiyorsa yeni kurala göre güncellenir, kök/kayma mantığı değişmez.
8. Geçen test sayısını ve değişen beklentileri raporda listele.

## 3. Kabul (PM emülatörde ölçer)
- Bir siparişte 245 cm ve 427 cm iki pencere, ikisine 80 cm fon: tuvalde iki fonun gövdeye oranı aynı (%25). Fona 150 yazınca çizim değişmez, etiket 150 olur.
- Duvar parçasına bağlı fon parçanın ortasından başlar (bugünkü gibi).
- Aynı sipariş teklif ve föy PDF'inde aynı görünür.
- Kilitli sipariş ve eski siparişler açılır, çizim yeni kurala göre çizilir (veri dokunulmadığı için migration yok).

## 4. Rapor
Commit hash, değişen dosyalar, test sayısı, §1/4–5 okuma sonucu (ikinci hesap yolu var mı), contract dışı gözlem.
