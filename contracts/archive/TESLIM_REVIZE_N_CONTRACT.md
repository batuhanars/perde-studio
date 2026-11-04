# Teslim Revize N: Tül Stor Bölmeleri ve Kurdele Rengi — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize M. **Migration yok:** tül stor zaten iki katman (`pairPart`), seçenekler JSON. Kod `mobile/` altında.

Her iş ayrı commit (`Teslim N1: ...`, `Teslim N2: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz.** Satır sonlarını koru. Kod İngilizce, arayüz metni tam Türkçe. Kural 7: ölçüler oran ya da dp sabiti.

Kaynak: 2026-11-04 sahibiyle emülatör testi. **İlke:** ilk sürüm, perdeciye gösterilip revize edilecek; aşağıdaki değerlerle yap, kusursuzlaştırma.

## 1. Ne var, ne yok
**Var:** N1 tül stor iki ayrı bölme · N2 jaluzi kurdele rengi.
**Yok:** yeni tablo · yeni palet · diğer ürünlere renk · fiyat etkisi · başka bulgular (`Tamamlandı` + eksik ölçü, boş sağ panel, bordo fonda etiket okunurluğu; bunlar açık, dokunma).

## 2. Kararlar — KİLİTLİ

### N1 · Tül stor iki ayrı bölme
Bugünkü durum yanlış: M contract'ındaki "ikisi aynı kutuda, üst üste binmiş" kararı tek bir ızgara çiziyor, iki perde olduğu anlaşılmıyor. Sahibi: çiftli plise gibi, biri tül gibi biri stor gibi.

1. **Yerleşim** (PM varsayımı, perdeciye gösterilecek): üst yarı tül, alt yarı stor. `productLayerGeometry.ts` `pairPartBox`: `tul` = `upper` ile aynı kutu, `stor` = `lower` ile aynı kutu. Aralarında boşluk yok. JSDoc güncellenir.
2. **Zemin:** `layerDetails.ts` `boxBase`: `tul` → `plainFill`, `stor` → `storFill`. Stor artık dolgusuz değil.
3. **Desen:** değişmez. `tul` → `verticalPattern`, `stor` → `storPattern`. Yeni kutuda kendiliğinden yarıya sığmalı.
4. **Zincir:** iki bölmenin de kendi zinciri kalır, `chainShape` kendi kutusundan okur.
   - Bölmeler ayrıldığı için `TUL_STOR_CHAIN_INSET_FACTOR`, `chainInsetFactor` ve `productLayerGeometry.ts`teki koşullu atama gereksiz. Başka kullanan yoksa kaldır (`LayerPlacement`, `chainShape` dahil).
   - Tül zinciri stor bölmesinin üstüne sarkar, kabul.
5. **Etiket ve dokunma:** çiftli plise neyse o. Tek etiket (başlangıç bölmesi), izleyici bölmede etiket yok. Dokunma davranışını değiştirme.
6. **PDF:** tuvalle aynı kaynaktan geldiği için kendiliğinden değişmeli; `sketchLayersSvg.ts` ve `ProductLayerShapes.tsx`te tül stora özel kalan dal varsa uyumla. İki çizici de aynı sonucu vermeli.
7. **Veri:** hiçbir saklı alan değişmez, eski tül storlar yeni biçimde çizilir.

### N2 · Jaluzi kurdele rengi
1. **Veri:** `JaluziOptions`a `ribbonColor: string | null`, `ribbon`ın hemen ardından (anahtar sırası sabit). Saklanan hex, fon gibi. `defaultOptions`: `null`. `readOptions`: `textOrNull`. Eski JSON'da alan yok → `null`, migration yok.
2. **Geçerlilik:** `normalizeOptions` jaluzide `ribbon === false` ise `ribbonColor: null` (`mergeOptions` buradan geçer). Kurdele kapanınca renk gider.
3. **Palet:** `theme/fonColors.ts`teki `FON_COLORS`, aynı 16 renk. Yeni palet açılmaz, dosya ve isim yeniden adlandırılmaz.
4. **Arayüz:** `ProductOptionsContent.tsx`, jaluzide `Kurdele` anahtarının hemen altında, **yalnız kurdele açıkken**, başlığı **"Kurdele Rengi"** olan renk daireleri.
   - `FonRows`taki renk bloğu ortak bir bileşene çıkarılır (`value`, `onChange`, `title`), iki yer onu kullanır, fonun görünümü ve davranışı değişmez.
   - Seçili daireye tekrar dokununca boşalır.
5. **Özet metni:** `optionsSummary`: renk varsa `Kurdele: Bej` (`Kasa: ...` gibi, ad `fonColorName`), yoksa bugünkü `Kurdele`. Belge ve özet aynı metni basar.
6. **Çizim** (`layerDetails.ts` `ribbonLines`, `options` alır):
   - Renk seçilmemişse bugünkü çizim, birebir.
   - Renk seçilmişse her kurdele iki çizgi: altta `'ribbon'` rengi, `RIBBON_WIDTH_DP + 2` kalınlıkta; üstte seçilen hex, `RIBBON_WIDTH_DP` kalınlıkta. Beyaz ve krem kurdele de görünsün diye.
   - `line` işlemine isteğe bağlı `hex?: string` eklenir. `DetailColor` listesi genişlemez.
   - `DrawBatch` toplaması `hex`i de karşılaştırır, farklı `hex` ayrı toplu çizim olur; `strokes` toplusu `hex` taşır.
   - `DetailOps.tsx` ve `detailOpsSvg.ts`: `batch.hex ?? <palet rengi>`. Yalnız `line` için; `polyline`, `rect`, `circle` değişmez.

## 3. Testler
1. `pairPartBox`: `tul` üst yarı, `stor` alt yarı, `upper`/`lower` ve çiftsiz davranış aynı.
2. `boxBase`: tül stor iki bölmesinin zemini.
3. Tül stor yerleşimi: iki bölme çakışmıyor, birleşimleri satır kutusu; aynı tarafta iki zincir farklı noktalarda.
4. PDF SVG: tül stor iki bölme, iki ayrı dikdörtgen sınırı üretir.
5. Eski tül stor kaydı (`options` yok, `pairPart` dolu) hatasız çizilir. Mevcut tül stor testlerini yeni karara göre güncelle, gerekçesiz silme.
6. `parseProductOptions`: `ribbonColor` içermeyen eski jaluzi JSON'u → `null`, diğer alanlar korunur.
7. `serializeProductOptions`: gidiş-dönüş; varsayılan jaluzi yine `null` metin.
8. `mergeOptions`: kurdele kapanınca `ribbonColor` `null`; malzeme değişince korunur.
9. `optionsSummary`: `Kurdele`, `Kurdele: Bej`.
10. `layerDetailOps`: renksiz kurdele bugünkü işlemler; renkli kurdele kurdele başına iki `line`, üstteki `hex` taşır. Toplama farklı `hex`leri birleştirmez. SVG çıktısında seçilen hex var.

## 4. PM doğrulaması (dev yapmaz)
Release APK, mevcut sürümün üstüne kurulur, veri korunur. Tuvalde ve teklif + föy PDF'inde ölçülerek: eski #4 tül stor; yeni tül stor; iki zincir aynı ve farklı tarafta; dahil değil soluk. Jaluzi: kurdele aç, renk seç, Beyaz ve Bordo; kapat ve aç; force-stop sonrası renk duruyor; eski jaluzi siparişi bozulmuyor.

## 5. Dev notları
- **N1:** `pairPartBox` `tul` -> üst yarı, `stor` -> alt yarı. `boxBase` stor bölmesi `storFill`. `chainInsetFactor`, `TUL_STOR_CHAIN_INSET_FACTOR` ve `chainShape`teki çarpan kaldırıldı (başka kullanan yoktu). PDF ve tuval aynı placement'tan geldiği için tül stora özel ayrı dal gerekmedi.
- **N1 yan etki (sapma değil, davranışı değiştirme):** `layersAtPoint` isabeti geometriden okunduğu için tül storda artık her dokunuş kendi yarısındaki bölmeyi verir (eskiden iki bölme birlikte dönerdi). `pairs.test.ts`teki iki test buna göre güncellendi (gerekçeli). Izleyici (stor) bölmenin not işareti kendi kutusunun üstünde, artık tül bölmesinin alt yarısıyla çakışmıyor; yalnız yorum güncellendi.
- **N2:** `FonRows`taki renk bloğu `ColorDots` (`ProductOptionsContent.tsx` içinde, dosyadan ayrı bileşen dosyası açılmadı) olarak çıkarıldı, fon ve jaluzi kullanıyor. Eski testlerdeki `JaluziOptions` literallerine `ribbonColor: null` eklendi (`catalogPersistence.test.ts`, `migrationV15.test.ts`).
- Açık gözlem: renkli kurdele toplu çizimde 4 ayrı `Path` (kurdele başına 2), bilinçli, performans etkisi ihmal edilebilir. Cihazda doğrulanmadı.
