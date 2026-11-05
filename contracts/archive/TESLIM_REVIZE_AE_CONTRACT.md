# Teslim Revize AE: Tül Stor Çalışma Şekli ve Çift Zincir — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AF. **Migration yok** (seçenek var olan `options` JSON'unda). Kod `mobile/` altında.

İki commit (§A–D, sonra §E; ikisi de `Teslim AE: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dosyaları commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci, 2026-11-05: tül storda motor, zincir yönü gibi bilgiler. Sahibi 11-05: "İki zincir var, biri tülü diğeri storu indirip kaldırıyor ama biri aşağıda biri yukarıda şeklinde değil. Üstten tek bir zincir sarkıtıp iki tane zincir varmış gibi göster. Motorda gene üstte bir tane olsun, yön seçilebiliyor zaten."

Kusur: Revize T3'te iki bölme tek karta alınınca tül stor zincir düğmelerini kaybetti (`ProductRow` çipleri yalnız seçeneksiz tek satırda; `ProductPairRow`da yok). Bugün yön girilemiyor.

## 1. Kararlar — KİLİTLİ
**A. Tek ayar, başlangıç bölmesinde**
1. Çalışma şekli ve yön tül storda **tektir**, bölme başına değildir. Başlangıç bölmesinde (`pairPart: 'tul'`) saklanır. Stor bölmesi bunları okumaz.
2. `TulStorOptions { drive: DriveOptions }`; `OptionsByType`, `hasOptions`, `defaultOptions`, `readOptions`, `normalizeOptions`, `layerDrive`, `driveChoices`, rows okuma ve yazmada `tul_stor` öbür mekaniklerle aynı yoldan gelir. `driveChoices` = `['manual', 'motor']`. Eski kayıtlar boş okunur.
3. Yön: var olan `chain_side` (manuel ya da seçimsiz) ve `drive.side` (motor), `DriveRows` aynen. Eski kayıtta başlangıç bölmesinin `chainSide` değeri kalır; stor bölmesindeki eski değer okunmaz, silinmez.

**B. Arayüz**
4. Tül stor kartındaki `Seçenekler` düğmesi başlangıç bölmesini açar; pencere içeriği `DriveRows`, başlık ürün adı. Var olan `ProductPairRow` bağlantısı kullanılır.
5. Tuvalden hızlı menüde (`ProductQuickModal`) stor bölmesine dokunulsa da `Seçenekler` satırı aynı tek ayarı gösterir ve açar (başlangıç bölmesi). Ölçü ve fiyat bölmeye özel kalır.
6. `ProductRow`daki seçeneksiz zincir çipleri artık hiçbir tipte görünmez: ölü kod, bağlı prop zinciriyle kaldırılır. Başka tüketici varsa dur, PM'e dön.

**C. Metin ve para**
7. `optionsSummary`: `tul_stor` başlangıç bölmesinde `driveParts`; stor bölmesinde `null`. Özet ve belgede yalnız başlangıç satırında görünür. Belgedeki "Zincir" eki de yalnız o satırda.
8. Motor ek kalemi başlangıç bölmesinde açılır (`syncDriveAddon`), iki kalem açılmaz. Fiyat kuralı yok.

**D. Çizim (tuval ve PDF, ortak geometri)**
9. **Motor:** silindir yalnız başlangıç bölmesinin üstünde, yani tül stor kutusunun tepesinde, seçilen yönde. Stor bölmesinde yok.
10. **Zincir:** seçili yönde çift çizgi. İki paralel çizgi arası `TUL_STOR_CHAIN_GAP_DP = 4`, ikisi de kutunun **tepesinden** başlar, stor bölmesinin altına kadar iner ve altından sarkar. Sarkma `CHAIN_LENGTH_RATIO × tam kutu boyu`, gövde altı sınırı var olan kuralla. İki ucunda da var olan nokta. Dış çizgi `CHAIN_INSET_DP` kuralıyla kutunun içinde kalır.
11. Bunun için `chainShape` dönüşüne isteğe bağlı ikinci x (`twinX`) eklenir ve üst başlangıç (`y1`) tam kutuya göre verilir. Skia ve SVG aynı alanı okur. Öbür mekaniklerin zinciri bire bir değişmez. Tam kutu `pairPartBox` mantığıyla türetilir, oran ikinci kez yazılmaz.
12. Stor bölmesi kendi zincirini çizmez. `chainObstacles` çift çizgiyi de görür, etiket binmez.
13. Motor seçiliyken zincir çizilmez (var olan kural).

**E. Öbür mekanikler — AYRI COMMIT, deneme** (sahibi 11-05: "güzel durursa diğer mekaniklerin zincirini de üstten sarkıt")
14. İkinci commit `Teslim AE: zincir kutunun tepesinden (tum mekanikler)`, tek başına geri alınabilir olmalı; birinci commit ona bağlı olmaz.
15. Stor, dikey stor, zebra, jaluzi: zincirin `y1`i kutunun tepesi olur. Tek çizgi kalır, `x`, sarkma ve nokta aynı. Çizim sırası aynı (zincirler kutuların üstünde).
16. Etiket: `chainObstacles` yeni çizgiyi görür; kutu içi etiket çizgiye biniyorsa var olan kaçış kuralı geçerli, yeni kural yazılmaz. Sorun çıkarsa §3'e yaz.

PM doğrulamasında görsel karar verilir: güzel durmazsa ikinci commit `git revert` edilir, tül stor kalır.

## 2. Testler
- §E: dört tipte `y1` kutu tepesi, `x` ve `y2` eski değer; plise ve motorlu kutuda zincir yok.
- Seçenek: eski JSON boş; `driveChoices`; `normalize`; serialize-parse döngüsü.
- Özet: başlangıç satırında metin, stor satırında `null`.
- Motor ek kalemi tek ve başlangıç bölmesinde; manuele dönünce siliniyor.
- Geometri: `twinX`, `y1` kutu tepesi, sarkma ve gövde sınırı; sol ve sağ aynası; motorda çizilmiyor; stor bölmesi `null`; diğer tiplerde `twinX` yok, değerler değişmedi.
- Silindir yalnız başlangıç bölmesinde.
- SVG'de iki çizgi; rows döngüsü; eski kayıt okunuyor.
- Hızlı menü: stor bölmesinden seçenek hedefi başlangıç bölmesi (saf yardımcı ile).

## 3. Dev notları
- Commit 1 `7002f5a` (§A-D), commit 2 `ae8722b` (§E; `git revert` ile tek başına geri alındığında tsc temiz, 1908 test geçiyor — denendi).
- `TulStorLayer.options: TulStorOptions { drive }`; `layerDrive` stor bölmesi için `null` döner (okumaz). Yardımcılar `product.ts`te: `optionsOwner` (hızlı menü hedefi), `optionsLabel` (pencere başlığında bölme adı düşer: "Tül Stor 1").
- `drawnChainSide` / `canHaveChain` / `effectiveChainSide` stor bölmesi için `null`/false (eski `chain_side` okunmaz, silinmez).
- Çizim: `pairFullBox` (`pairPartBox`ın tersi, `productLayerGeometry.ts`); `chainShape` tül bölmesinde tam kutudan çift çizgi (`twinX`, `TUL_STOR_CHAIN_GAP_DP = 4`), iki çizginin de ucunda nokta (ikinci nokta `twinX`, `dot.y`). Skia (`ChainView`) ve SVG (`layerChainSvg`) aynı alanı okur. `chainObstacles` tüketicisi (`panelLabelSpot`) iki çizgiyi de yasak aralığa katar.
- "İki ucunda da nokta" ifadesini her çizginin alt ucundaki nokta diye okudum (üst uçta nokta yok). Yanlışsa PM düzeltsin.
- ProductRow zincir çipleri ve `onSetChainSide` prop zinciri (ProductRow, ProductsSection, PropertiesPanel) kaldırıldı; başka tüketici çıkmadı. Store `setLayerChainSide` seçenekler penceresi için duruyor.
- Eski testler değişti: tül stor artık `driveChoices` dolu, `options` var, `chainSuffix` boş (yön özette), stor bölmesi zinciri yok, §E ile `chainShape` y1 kutu tepesi.
- §E etiket: yeni kural yazılmadı. Kutu içi etiketin dar kutuda tepeden inen çizgiye binme riski emülatörde (PM §4/7) bakılmalı; `chainObstacles` yalnız tam genişlik panel etiketlerine uygulanıyor (mevcut kural).
- Doğrulama: `npx tsc --noEmit` temiz, `npx jest` 114 suite / 1909 test geçiyor.

## 4. PM doğrulaması (emülatör, release APK)
1. Tül stor kartında Seçenekler: Manuel, Motor, yön. Tek ayar.
2. Zincir Sol ve Sağ: tepeden başlayan çift çizgi, altından sarkıyor; tuval ve PDF.
3. Motor Sağ: tepede tek silindir, zincir yok; tek motor kalemi; özet ve teklif tek satırda.
4. Tuvalde stor bölmesine dokun: Seçenekler aynı ayarı açıyor; ölçü ve fiyat bölmeye özel.
5. Aynı camda başka mekanikle iki satır: çizim bozulmuyor. Eski #7'deki tül stor açılıyor.
6. Force-stop sonrası seçim duruyor. Kilitli siparişte değişmiyor.
7. §E görsel karar: stor, dikey stor, zebra, jaluzide tepeden inen zincir; dar kutu, iki satır, etiketle çakışma; tuval ve PDF. Ekran görüntüsü sahibine gösterilir.
