# Teslim Revize Z: Mekanik Çizimi (Boy, Etiket, Kanca) — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize Y. **Migration yok.** Kod `mobile/` altında.

Tek commit (`Teslim Z: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci, 2026-11-04: "Jaluzi aşağı kadar inebilir. Birde ölçü için yazan rakam daha belirgin gibi"; "Kancalı plise de kancalar alt üst olabilir". Sahibi 11-05: kanca seçeneği yok, her zaman altta ve üstte. PM gözlemi: PLİSE yazısı portray çerçevesi ve yapışkanlı dalgasının altında okunmuyor.

**Fon bu turda YOK** (ayrı contract, örnek çizim onayından sonra). Üst/alt cam ve çiftli ölçü de sonraki turda.

## 1. Kök nedenler
1. `mechanicalBox` boyu ölçüden okumuyor: tek satırda sabit `MECHANICAL_HEIGHT_RATIO = 0.6` (`src/theme/mechanicalRows.ts`). 260 boyda pencerede 260 boyda jaluzi %60'ta bitiyor.
2. Ölçü satırı soluk (`text-text-muted`, PDF'te `DOC_COLORS.muted`) ve jaluzi şeritlerinin üstünde kayboluyor.
3. `pliseDecoration` `hook` dalı yalnız üst köşelere çiziyor.
4. Kutu etiketinin arkası boş; portray ve yapışkanlı süsleri yazının üstünden geçiyor.

## 2. Kararlar — KİLİTLİ
**A. Orantılı kutu boyu (yalnız tek satır)**
1. Pencerede mekanik satır sayısı 1 ise (`rows.length === 1`) her kutunun boyu kendi ölçüsünden gelir: `oran = layer.height / max(leftHeight, rightHeight)`, `[0.3, 1]` aralığına sıkıştırılır. Sabit adla (`MECHANICAL_MIN_HEIGHT_RATIO = 0.3`).
2. Kutu üstü bugünkü gibi (`MECHANICAL_TOP_GAP_RATIO`). Kullanılabilir boy = üstten `MECHANICAL_BOTTOM_GAP_DP = 8` dp yukarısına kadar; kutu boyu = kullanılabilir boy × oran. Böylece ölçü pencereye eşitse kutu pencerenin altına iner, kanca çerçeveden taşmaz.
3. **Ölçü yoksa bugünkü gibi:** katman boyu `null`, iki pencere yüksekliği de `null` ya da yükseklik ≤ 0 ise kutu `MECHANICAL_HEIGHT_RATIO` kalır. Parmak izi aynı: ölçüsüz çizim değişmez.
4. Tek yükseklik doluysa onu kullan (`null` olmayanların en büyüğü).
5. **Çift (plise üst/alt, tül stor):** boy başlangıç bölmesinin (`owner`) ölçüsünden; iki yarı `pairPartBox` ile aynen bölünür.
6. **Satır sayısı ≥ 2:** değişmez (bant düzeni, gövde büyümesi aynı). Bu bilinçli sınır.
7. **Tül/güneşlik etiketi:** pencerede tek satırla birlikte tam genişlikli panel etiketi varsa kutu altı en fazla `body.bottom - 2 * LABEL_HEIGHT_DP` olur. `tulLabelTop` (tül etiketi) en uzun kutunun GERÇEK bittiği hizayı kullanır; sabit orandan okumaz.
8. Oran hesabı saf fonksiyon, geometri dosyasında (RN/Skia import yok). Tuval, PDF (`sketchLayersSvg`) ve dokunma (`productLayerHit`) aynı `productLayerPlacements` çıktısını kullanır, ikinci hesap yazılmaz. Pencere yükseklikleri yerleşime parametre olarak gelir; var olan çağıranlar (tuval, `sketchLayout`/belge) geçirir.
9. `mechanicalBox` üstündeki "çizilen boyut gerçek ölçüyü yansıtmaz" yorumu güncellenir.

**B. Ölçü yazısı ve etiket okunurluğu**
10. Ölçü satırı ve tek satır ölçü kısmı artık soluk değil: tuvalde `text-text`, PDF'te metnin ana rengi (var olan `DOC_COLORS` tokenı). Punto ve harf genişliği hesabı değişmez, sığma kararları (`productCanvasLabel`) aynı kalır. Fon etiketi rengi değişmez. Panel (tül, güneşlik) ölçüsü de aynı rengi alır.
11. **Yalnız kutu etiketlerinde** (`shape === 'box'`, yatay, iki satırlı ve dikey) yazının arkasında okunurluk zemini: tuvalde `LabelText` kapsayıcısına yarı saydam beyaz zemin (`rgba(255,255,255,0.85)`, küçük köşe yarıçapı). PDF'te aynı etiketin `<text>` öğelerine beyaz kontur: `stroke="#fff" stroke-width=... paint-order="stroke"`. Renk değeri `theme`/`documentColors` tokenı olarak tanımlanır, satır içi sabit dağılmaz.

**C. Kanca**
12. `pliseDecoration` `hook`: dört köşe. Mevcut üst çiftine ek olarak alt kenarda dikey aynası (kutunun altından aşağı taşar). Seçenek, veri ve metin değişmez. Çiftli sistemde süs yok kuralı aynen. PDF aynı `DrawOp`ları kullanır.

## 3. Testler
- Oran: eşit ölçü alta iner; yarı ölçü yarı boy; `0.3` alt sınırı; ölçü > pencere sıkışır; ölçü `null` ve pencere `null` bugünkü `0.6` (mevcut testler bozulmadan geçmeli, ölçüsüz düzen aynı).
- Eğimli pencere: `max(left, right)`. Tek dolu yükseklik.
- İki satırlı pencerede kutular değişmedi.
- Çift: iki yarı owner boyunu paylaşır.
- Tül etiketi: kutu uzayınca etiket kutunun altında, gövde içinde; kutu altı üst sınırı aşmıyor.
- Kanca: `hook` dört polyline, alttakiler kutunun altında. Diğer türler aynı.
- PDF: etiket `<text>` öğesinde `paint-order`; ölçü rengi muted değil.
- Geometri testi var olan bir beklentiyi değiştirmek zorundaysa nedeni §4'e yazılır.

## 4. Dev notları
**Değişen dosyalar** (hepsi `mobile/src/`): `drawing/productLayerGeometry.ts` (`mechanicalHeightRatio`, `MECHANICAL_MIN_HEIGHT_RATIO`, `MECHANICAL_BOTTOM_GAP_DP`, `MechanicalBoxFit`; `mechanicalBox` 4. parametre `fit`; `productLayerPlacements` 6. parametre `windowHeights`; `tulLabelTop` / `fullWidthLabelLayout` isteğe bağlı `mechanicalEndY`; yorum güncellendi), `drawing/sketchLayout.ts` (`windowHeights` parametresi, `PlacementSource.height?`), `drawing/layerDetails.ts` (kanca dört köşe), `domain/document.ts` (`SketchLayer.height?`, `WindowSketch.leftHeightCm?/rightHeightCm?`, `windowSketch()` doldurur), `documents/windowSketch.ts` (yükseklikleri yerleşime geçirir), `documents/sketchLayersSvg.ts` (ölçü rengi `DOC_COLORS.text`, kutu etiketine `paint-order` beyaz kontur), `documents/documentColors.ts` (`labelHalo`), `theme/labelBackdrop.ts` (YENİ: `LABEL_BACKDROP_COLOR`, yarıçap), `screens/measurement/components/ProductLayerLabels.tsx` (ölçü `text-text`, kutu etiketine zemin), `screens/measurement/components/WindowFrame.tsx` (yükseklikleri geçirir).
**Sapmalar / notlar:** (1) Yeni alanlar `SketchLayer` / `WindowSketch` üzerinde isteğe bağlı (`?`): eski test fixture'ları ve belge modeli testleri bozulmasın diye; `windowSketch()` her zaman doldurur. Alan yoksa ölçüsüz davranış. (2) Gerçek bitiş hizası (`measuredEnd`) yalnız tek satırda ve en az bir kutunun ölçüsü varsa devreye girer; hiç ölçü yoksa eski formül aynen çalışır (parmak izi aynı). Ölçüsüz komşu kutu sabit 0,6 oranıyla en uzun kutu hesabına katılır. (3) Kutu altı üst sınırı (`body.bottom - 2 × LABEL_HEIGHT_DP`) yalnız tül/güneşlik/duvar kağıdı etiket sütunu varsa uygulanır (fon etiketi sayılmadı, §2/7 "tam genişlikli panel etiketi"); fon tek başına ise 8 dp sınırı geçerli. (4) Zemin yarıçapı 3 dp ve PDF kontur kalınlığı yazı boyunun 0,35'i: PM değeri değil, dev seçimi, cihazda gözle bak.
**Değişen test beklentisi:** `layerDetails.test.ts` kanca testi 2 -> 4 polyline (alttakiler 130'dan 136'ya). Başka mevcut beklenti değişmedi. Yeni testler: `productLayerGeometry.test.ts` ("Teslim Z" bloğu, 9 test), `windowSketch.test.ts` (2 test).
**Sonuç:** `npx tsc --noEmit` temiz, `npx jest` 112 suite / 1823 test geçti.

## 5. PM doğrulaması (emülatör, release APK)
1. 260 boylu pencerede 260 × jaluzi: kutu pencerenin altına iniyor, tuval ve PDF.
2. 258 pencerede farklı boylu pliseler: boyları farklı, en az oran sınırı çalışıyor.
3. Ölçüsüz kutu ve iki türlü pencere: bugünkü gibi.
4. Jaluzi üstünde `170 × 260` okunuyor. Portray ve yapışkanlıda PLİSE okunuyor. Tuval ve PDF.
5. Kancalı plise: dört köşede kanca, çerçeveden taşmıyor.
6. Tül + jaluzi: TÜL yazısı kutunun altında görünüyor.
7. Kutuya dokunma doğru katmanı seçiyor.

## 6. PM sonucu (2026-11-05, emülatör, release APK, kod 8 / 1.0.7; sürüm artırılmadı)
tsc temiz, jest 112 suite 1823 test geçti.
Görüldü (test siparişi #17, 260 ve 258 boylu pencereler):
1. 170 × 260 jaluzi, 260 pencerede altına iniyor: tuval ve teklif PDF'i. Tek satırda 258 / 258 / 129 boylu pliselerin boyları farklı.
2. Ölçüsüz kutu (`?`) bugünkü oranda.
3. Ölçü yazısı koyu, kutu etiketinde zemin var (tuval), PDF'te beyaz kontur. Yapışkanlı ve portray üzerinde PLİSE okunuyor.
4. Kancalı plise dört köşede kancalı, çerçeveden taşmıyor.
5. Tül + iki fon + jaluzi: TÜL ve FON yazıları gövde içinde, tuvalde temiz.
Bakılmadı (yalnız birim testi): iki satırlı pencere bu derlemede, `0.3` alt sınırı, eğimli pencere, çift (üst/alt) orantı. Kutuya dokunarak seçim.
Kusur: PDF'te TÜL yazısı tülün kısa orta kutusunun alt çizgisine biniyor (tuvalde yok); okunuyor, sonraki çizim turunda düzeltilecek.
Açık gözlem: test sipariş kilitlendikten hemen sonra ilk Paylaş'ta bir kez "Belge hazırlanamadı ... An error occured while writing the PDF data" çıktı. Yeniden denemede belge üretildi. Soğuk açılış ve aynı adımlarla 3 denemede tekrar etmedi, nedeni bulunmadı, bu turun koduyla bağı gösterilmedi. Metin de teknik İngilizce.
