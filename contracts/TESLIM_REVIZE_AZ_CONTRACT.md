# Teslim Revize AZ: Rustik Tuvalde Belirgin — Contract

**Tarih:** 2026-12-22 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-22, sahibi Öneri A'yı seçti). AY ve AY2b düzeltmesinden SONRA yapılır (aynı çizim ve dokunma dosyaları).
**Kaynak:** perdeci revizeleri 12-22: "ölçü ekranında Rustik belirgin olsun". PM taslağı iki öneri gösterdi; sahibi **Öneri A**yı seçti (kalın çubuk + uçlarda yuvarlak başlık + etiket).
**Önce:** Teslim H7 (rustik iki nokta + çizgi, `placeRustiks`), J7 (rustik dokunma payı), AY (çizim sırası; rustik en önde kalır).

**Migration yok. Paket yok. Veri modeli değişmez.** Kod `shared/`, `mobile/`, `panel/`. **Dev push etmez, emülatöre / adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön. Ürün adı **"Rustik"** ("Rüstik" değil); tuval etiketi büyük harf "RUSTİK" (Türkçe büyük İ, diğer etiketlerin büyük harf kuralı neyse o).

Commit: `Teslim AZ: ...` (bir ya da iki). Commit öncesi `mobile/` içinde `npx tsc --noEmit` + `npx jest`, `panel/` içinde `npm run build` + `npm run lint` temiz.

## Bugün
`ProductLayerShapes.tsx` rustik: `rustikLine` ince çizgi (`RUSTIK_RADIUS / 3`) + `rustikCenters` iki nokta (`RUSTIK_RADIUS_DP = OUTLINE_STROKE × 3`), renk `SKIA_COLORS.frame` (çerçeveyle aynı, karışıyor). Tuvalde yazı yok (`productCanvasMeasure` rustikte `null`, `labelWidth: 0`). Kat aralığı `RUSTIK_ROW_GAP_DIAMETERS = 2`. PDF `shared/documents/sketchLayersSvg.ts`, panel `shared/drawing/windowScreenSvg.ts` aynı geometriden çizer.

## Karar — KİLİTLİ
1. **Renk:** yeni ortak renk `rustik` = `#5B3A1E` (koyu ahşap), iç halka `rustikInner` = `#D9B98C`. `mobile/src/theme/skiaColors.ts` ve `shared/documents/documentColors.ts` ikisine de (panel SVG hangi renk tablosunu kullanıyorsa ona da). Dahil olmayan rustik bugünkü gibi `EXCLUDED_OPACITY` + kesik desen kuralı neyse o.
2. **Çubuk (atanmış, `rustikLined`):** iki başlık merkezi arasında yuvarlak uçlu kalın çubuk, kalınlık `RUSTIK_RADIUS_DP × 1,2` (sabit adla, `patternGeometry.ts`). Geometri (uçlar, kat) bugünkü `rustikLine` / `rustikCenters`ten; yeni ölçü uydurulmaz.
3. **Başlıklar:** her uçta dolu daire, yarıçap `RUSTIK_KNOB_RADIUS_DP = RUSTIK_RADIUS_DP × 1,5`, `rustik` rengi; ortasında `rustikInner` renginde daire, yarıçap başlığın %40'ı. Başlıklar gövde kenarında yarım kesilmez: `rustikCenters`in "yarıçap kadar içeride" kuralı yeni yarıçapla çalışır.
4. **Atanmamış rustik** (çizgisiz): bugünkü gibi yalnız iki köşe başlığı (yeni görünümde), çubuk ve etiket YOK.
5. **Etiket (yalnız atanmış rustikte):** çubuğun hemen altında, çubuğun ortasına hizalı, `rustik` zeminli yuvarlak köşeli küçük kutu, beyaz kalın yazı: `RUSTİK <uzunluk>`; uzunluk `formatMeasurement(layer.width)` (cm, diğer tuval ölçüleri gibi, birim yazılmaz), boşsa `?` (boş ölçü kuralı). Yazı boyu ve yükseklik mevcut etiket sabitlerinden (`LABEL_HEIGHT_DP` vb.), yeni piksel sabiti yok.
   - Etiket metni çubuk genişliğine sığmıyorsa yalnız `RUSTİK`, o da sığmıyorsa etiket gizlenir (`labelLength` / `labelFits` ile, yeni ölçüm yazılmaz).
   - Etiket tablette RN etiket katmanında mı Skia'da mı çizilir: mevcut desene uyan seçilir (diğer etiketler RN katmanında, `ProductLayerLabels`). Dev seçer, rapora yazar.
6. **Kat aralığı:** iki kat üst üste gelince (fon rustiği kat 0, tül rustiği kat 1) etiket bir alttaki çubuğa binmemeli. Kat aralığı = başlık çapı + etiket yüksekliği + `LABEL_TOP_OFFSET`. `RUSTIK_ROW_GAP_DIAMETERS` bu formüle dönüşür (adı değişebilir), `rustikCenters`/`rustikLine` onu kullanır.
7. **Dokunma:** çubuk, başlıklar ve etiket kutusu rustiği seçer (`productLayerHit.ts` `hits`, rustik dalı; J7 payı `RUSTIK_HIT_PAD_DP` korunur). Panelde etiket kutusu `data-layer-id` taşır. D7g/AY dokunma önceliği değişmez (rustik en önce).
8. **PDF ve panel** aynı görünümü çizer (tek geometri, tek renk tablosu). PDF etiketi aynı metin.
9. Değişmeyen: `placeRustiks` uç hesabı, rustik verisi, sağ panel/ürün listesi, fiyat.

## Testler
- Geometri: atanmış rustikte çubuk uçları başlık merkezleri; yeni kat aralığı formülü; başlık gövde kenarında kesilmiyor (merkez kenardan ≥ başlık yarıçapı).
- Etiket metni: uzunluk 240 → "RUSTİK 240"; boş → "RUSTİK ?"; dar çubuk → "RUSTİK" ya da gizli; atanmamışta etiket yok.
- Dokunma: etiket kutusunun içi rustik id verir; çubuk ve başlık verir; uzak nokta vermez.
- PDF/SVG çıktı testleri yeni görünüme göre güncellenir (rapora yaz).

## Kabul (PM, emülatör release APK + canlı panel + PDF)
1. Tül + iki fon olan pencerede fona atanmış Rustik: koyu kalın çubuk, uçlarda halkalı başlık, altında "RUSTİK 240"; çerçeveden ayırt ediliyor.
2. Aynı pencereye tüle atanmış ikinci Rustik: bir kat aşağıda, etiketler çubuklara binmiyor.
3. Uzunluk boş Rustik: "RUSTİK ?".
4. Atanmamış Rustik: yalnız köşe başlıkları.
5. Etikete dokununca Rustik menüsü açılıyor.
6. Üstte stor kutusu olan pencerede etiket okunurluğu ölçülür (çakışırsa not, ayrı karar).
7. İmalat föyü PDF'inde ve panel tuvalinde aynı görünüm.

## Rapor
Commit hash, değişen dosyalar, test sayısı (önce → sonra), etiketin tablette hangi katmanda çizildiği, güncellenen mevcut testler, contract dışı gözlemler.

## AZ2 — Etiket sola hizalı (2026-12-22, sahibi onayı: PM önerisi A)
**Bulgu (PM, emülatör):** kat 0 Rustik etiketi çubuğun ortasına hizalı olduğu için üstteki mekanik kutusunun ortalı etiketine (ör. "JALUZİ") biniyor.

**Karar — KİLİTLİ:**
1. Etiket dikeyde aynı yerde kalır (çubuğun hemen altı, `top = rod.p1.y + radius`).
2. Yatayda **sola hizalanır**: `left` = sol başlığın sol kenarı (`rod.p1.x - radius`, yani `placement.x`), `right = left + labelLength(text)`. Ortalama kalkar.
3. Sığma kuralı değişmez (`RUSTİK <cm>` → `RUSTİK` → gizli, aynı `space`).
4. Tek kaynak `rustikLabel`; tablet (RN etiket katmanı), dokunma, PDF ve panel bu dikdörtgeni kullandığı için hepsi kendiliğinden kayar. Ayrı hesap yazılmaz.
5. Değişmeyen: kat aralığı, renkler, çubuk, başlıklar, mekanik etiketleri.

**Testler:** `rustikLabel` dikdörtgeni sola hizalı (left = placement.x); dokunma testi yeni dikdörtgenin içinden; etkilenen PDF/SVG çıktı testleri güncellenir.

**Kabul (PM):** jaluzi + tül + iki fon + fona atanmış Rustik olan pencerede "RUSTİK 240" solda, "JALUZİ" etiketiyle çakışmıyor; etikete dokununca Rustik menüsü; PDF ve panelde aynı.

Commit: `Teslim AZ2: Rustik etiketi sola hizalı`.

## AZ3 — Mekanik etiketi Rustik bandının altına + PDF'te ölçüsüz etiket (2026-12-22, sahibi onayı)
**Bulgu (PM):** AZ2 (sola hizalı) yetmedi. Ölçüler girilince mekanik etiketi uzuyor ("JALUZİ · 200 × 100"); pencere küçük çizildiğinde (panel salt okunur görünüm, imalat föyü PDF'i) "RUSTİK 260" etiketiyle aynı yükseklikte buluşuyor. Tablette geniş tuvalde çakışmıyor ama dar pencerede çakışır.

**Karar — KİLİTLİ:**
1. **Rustik bandı (tuval, panel, PDF; tek kaynak `shared/drawing/productLayerGeometry.ts`):** pencerede atanmış (`rustikLined`) en az bir Rustik varsa, bandın alt sınırı = en alt kattaki Rustik etiketinin `bottom`u (`rustikLabel`; etiketi gizliyse o katın başlık alt kenarı). Atanmış Rustik yoksa bant yok, hiçbir şey değişmez.
2. **Mekanik kutu etiketi (box şekilli yerleşimler):** kutunun üstü bandın üstünde kalıyorsa etiketin üst kenarı `bandBottom + LABEL_TOP_OFFSET` olur (bugün `placement.y + LABEL_TOP_OFFSET`). Kutu çizimi, kutu konumu ve boyu DEĞİŞMEZ; yalnız etiket iner. Kutunun üstü zaten bandın altındaysa etiket bugünkü yerinde.
3. **Sığma:** etiket kararı (`productCanvasLabel` sırası: tek satır → iki satır → küçültülmüş → dikey → yalnız ad → gizli) kutunun etiket için KALAN yüksekliğiyle verilir (kutu boyu − iniş payı). Yeni kural, yeni piksel sabiti yok. Etiketin üst konumu ve kalan yükseklik tek yardımcıdan gelir; tablet RN etiketi (`ProductLayerLabels`), dokunma/`labelRect`, not işareti, panel SVG ve PDF SVG hepsi onu kullanır. `placement.y + LABEL_TOP_OFFSET` doğrudan yazılan yerler bu yardımcıya bağlanır (rapora liste).
4. **Tül / fon / güneşlik / panel şekilli etiketler** etkilenmez (zaten altta).
5. **PDF'te ölçüsüz etiket (yalnız `shared/documents/` belge çizimi):** çizimdeki ürün etiketleri yalnız ad yazar: "JALUZİ", "STOR", "TÜL", "FON", "GÜNEŞLİK", "RUSTİK" (Rustik'te uzunluk yazılmaz). Ölçüler tabloda var. Pencere ölçüleri (parça genişlikleri, yükseklikler, toplam) DEĞİŞMEZ, basılmaya devam eder. Kısa ad kuralı (V4, "PLİSE ÜST" → "ÜST") ve gizleme kuralı aynen geçerli. Tablet ölçü ekranı ve panel ekran çizimi ölçülü etiketi KORUR.
6. Değişmeyen: AZ/AZ2 Rustik görünümü ve etiketi (tuvalde "RUSTİK <cm>", sola hizalı), çizim sırası (AY2b), dokunma önceliği.

**Testler:** bant alt sınırı (tek kat, iki kat, etiketi gizli kat, Rustik yok → bant yok); mekanik etiket üstü bandın altında; kalan yükseklik kısaysa yalnız ad / gizli; tülde etiket değişmiyor; PDF etiket metni ölçüsüz (Rustik dahil); pencere ölçüleri PDF'te duruyor; etkilenen snapshot'lar güncellenir (rapora yaz).

**Kabul (PM, emülatör release APK + panel + PDF):** D7g Test #8 (jaluzi 200×100 + stor + tül + iki fon + iki Rustik):
1. Tablet ölçü ekranında "JALUZİ · 200 × 100" iki Rustik etiketinin altında, çakışma yok.
2. Panel salt okunur ve düzenleme görünümünde aynı, çakışma yok.
3. İmalat föyü PDF'inde etiketler yalnız ad ("JALUZİ", "RUSTİK"), çakışma yok, pencere ölçüleri duruyor.
4. Rustik olmayan bir pencerede mekanik etiketi eskisi gibi kutunun tepesinde.
5. Mekanik etikete dokununca kendi menüsü açılıyor.

Commit: `Teslim AZ3: ...` (bir ya da iki). Kurallar AZ ile aynı (push yok, emülatör/Gradle yok, paket yok, satır sonları korunur); commit öncesi `mobile/`: `npx tsc --noEmit` + `npx jest`, `panel/`: `npm run build` + `npm run lint`.
