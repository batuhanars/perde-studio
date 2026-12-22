# Teslim Revize AY: Katalog Farkı · Çizim Sırası · Çıta Rengi — Contract

**Tarih:** 2026-12-22 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (sahibi 2026-12-22: "önerilerini onayladım, contract'ı yazıp devredebilirsin").
**Kaynak:** perdeci revizeleri 12-22, R1 hızlı düzeltmeler (vault notu yok; kararlar bu belgede). Rustik görünümü (R1'in 4. maddesi) bu turda DEĞİL: PM önce taslak gösterecek, ayrı tur (AZ).
**Önce:** D7g (tuvalde en üstteki perde doğrudan açılır, `contracts/D7G_PERDE_MENUSU_DOGRUDAN_CONTRACT.md`). Bu tur D7g'nin dokunma kararını KORUR.

**Migration yok. Paket yok. Bulut şeması değişmez** (katman seçenekleri tablette `TEXT` JSON, bulutta `jsonb`; yeni alan JSON'a eklenir). Kod `shared/`, `mobile/`, `panel/` altında. **Dev push etmez, emülatöre / adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Her alt görev ayrı commit (`Teslim AY1: ...`, `AY2`, `AY3`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz + `npx jest` tamamı geçer; panel dokunulduysa `panel/` içinde `npm run build` + `npm run lint` temiz.

Arayüz metinleri tam Türkçe; ürün adı **"Rustik"** yazılır ("Rüstik" değil).

---

## AY1 — Katalog değişince fiyat penceresinde "Katalogda değişti" satırı

### Sorun
Katalog kaydı seçilince birim ve birim fiyat satıra **kopyalanır** (`shared/domain/pricing.ts` `pricingForFabric` → `pricingWithSource`; birim `layer.pricing.unit`, `layerQuantityUnit`). Kayıt sonradan katalogda düzenlenirse (birim m² → adet, fiyat) satır eski kopyayı gösterir. Sahibi bunu hata sandı; kopya **bilerek** (verilmiş teklif katalog zammıyla sessizce değişmesin).

### Karar — KİLİTLİ
1. **Otomatik yansıma YOK.** Kopya modeli aynen kalır.
2. Fiyat penceresinin katalog adımında, satırın seçili kaydı varken kopya kayıttan **farklıysa** bilgi satırı görünür: `Katalogda değişti: <fabricPriceUnitText(kayıt)>` ve yanında **"Güncelle"** düğmesi. Ör. "Katalogda değişti: 450,00 TL / adet · Güncelle".
3. "Farklı" tanımı, yeni saf fonksiyon `shared/domain/pricing.ts` → `catalogDrift(layer, fabric): { unit: boolean; price: boolean } | null`:
   - `fabric === null` (kayıt yok, silinmiş, arşivde bulunamıyor) → `null`.
   - Rustik → `null` (rustiğin birim kuralı ayrı; bu turda kapsam dışı, rapora not).
   - `unit` = `layerQuantityUnit(layer) !== fabric.unit`.
   - `price` = `fabric.unitPrice !== null && fabric.unitPrice !== layer.pricing.unitPrice` (katalog fiyatı boşsa fark sayılmaz; F5 kuralı: boş katalog fiyatı satır fiyatını ezmez).
   - İkisi de `false` → `null`.
4. **"Güncelle"** = kaydı yeniden seçmekle BİREBİR aynı yol (tablette bugünkü katalog seçme eylemi; panelde `setLayerFabricInRooms` aynı `fabric.id` ile). Birim değişiyorsa bugünkü kural geçerli: miktar boşalır, öneri yeniden yazar (`pricingWithSource`). Yeni yazım yolu açılmaz.
5. **Kilitli siparişte (salt okunur)** satır görünmez, düğme yok.
6. Satır yalnız bilgi + düğme; uyarı rengi değil, mevcut ikincil metin stili. Kapatma/"bir daha gösterme" YOK (perdeci fiyatı elle değiştirdiyse satır kalır; bu kabul).
7. Katlı katalog adımı özeti (`catalogSummary`) değişmez.
8. **Panel** (`panel/src/views/records/measure/PricingSheet.vue`) aynı satırı aynı shared fonksiyonla gösterir; metin `tr.json`'a girer. Panel kilitli/salt okunurda göstermez.

### Testler
`catalogDrift`: kayıt yok → `null`; aynı birim + aynı fiyat → `null`; yalnız birim farkı; yalnız fiyat farkı; katalog fiyatı `null` → fiyat farkı yok; rustik → `null`; varsayılan birimde `unit` alanı olmayan satır (ör. tül mt) ile mt kayıt → fark yok.

---

## AY2 — Ölçü tuvalinde çizim sırası: arkada mekanik, önde fon

### Sorun
Çizim (üst üste binme) sırası bugün arkadan öne: duvar kağıdı → güneşlik → tül → mekanikler → fon → zincirler → rustik (`productLayerPlacements` dönüş sırası + `shared/drawing/patternGeometry.ts` `layerDrawList`). Perdeci tülü "en altta" görüyor, yanlış. Gerçekte stor/jaluzi/plise cama en yakın, önünde tül, en önde fon.

### Karar — KİLİTLİ (sahibi onayı 12-22)
1. **(ESKİ, aşağıdaki AY2b düzeltmesi geçerli) Yeni çizim sırası, arkadan öne:** duvar kağıdı → **mekanikler** (stor, dikey stor, zebra, tül stor, jaluzi, plise ve ileride gelecek mekanikler; `isMechanicalType`) → **tül** → **güneşlik** → **fon** → zincirler → rustik.
   - Güneşlik artık tülün **önünde** (C4-c "güneşlik tülün arkasında" kararı bununla değişir; sahibi onayı).
   - Zincirler ve rustik bugünkü gibi en sonda (şekillerin üstünde).
   - **DÜZELTME 2026-12-22 (AY2b, sahibi onayı):** güneşlik opak tam gövde dolgu; tülün önünde tülü ve mekanikleri tamamen örtüyordu (PM önerisi hatalıydı). **Geçerli sıra, arkadan öne:** duvar kağıdı → **güneşlik** → mekanikler → tül → fon → zincirler → rustik. Güneşlik C4-c'deki gibi en arkada (duvar kağıdının önünde).
2. **Yalnız görünüm değişir.** `productLayers` sırası, panel/tablet ürün listeleri, etiket yerleşimi (`fullWidthLabelLayout`, etiket sütunu sırası), geometri, veri değişmez.
3. **Tek kaynak `layerDrawList`.** Sıra orada uygulanır; tablet Skia (`ProductLayerShapes`), panel SVG (`windowScreenSvg.ts`) ve PDF çizimi (`windowSketch.ts`) hepsi bu listeyi okuduğu için üçü birlikte değişir. Bu bilerek: PDF ölçü ekranıyla birebir kuralı (Tur C). `productLayerPlacements` dönüş sırası DEĞİŞMEZ (tabletin dokunma sırası ondan okunur, aşağıda 4).
4. **Dokunma önceliği DEĞİŞMEZ** (D7g: dokunulan noktada en öndeki perde doğrudan açılır; tül tam gövdeyi kapladığı için yeni sırayla mekaniğe dokunan tülü açardı). Bugünkü öncelik, önce gelen kazanır: rustik → fon → mekanik → tül → güneşlik → duvar kağıdı.
   - Tablet `mobile/src/drawing/productLayerHit.ts` `layersAtPoint` placements'ı tersten okumaya devam eder; `productLayerPlacements` sırası değişmediği için davranış aynı kalır. Bunu test sabitlesin.
   - Panel `MeasureRoomCanvas.vue` `layersAtPoint` DOM sırasından (`elementsFromPoint`) okuyor; DOM sırası artık çizim sırası olduğundan **değişir**. Düzeltme: shared'e saf yardımcı (ör. `shared/drawing/productLayerGeometry.ts` → `HIT_PRIORITY` + `sortLayerIdsByHitPriority(ids, placements)`, tip önceliği yukarıdaki sıra, aynı tipte bugünkü `productLayerPlacements` sırasının tersi). Panel bulduğu id'leri bununla sıralar. Tablet de aynı yardımcıyı kullanabilir; davranış bugünküyle aynı kalmalı.
5. Tül %50, güneşlik ve fon bugünkü opaklıkla çizilir; opaklık sabitleri değişmez. Mekanik kutu tülün arkasında soluk görünebilir; etiketler RN/HTML katmanında olduğu için okunur kalır. Okunabilirlik PM'in emülatör doğrulamasında; sorun çıkarsa dev opaklığa dokunmaz, raporlar.
6. Dahil olmayan (kesik) katman görünümü değişmez.

### Testler
- `layerDrawList`: karışık pencerede (duvar kağıdı, güneşlik, tül, stor, jaluzi, fon, rustik) şekil sırası yeni sıra; zincir ve rustik sonda.
- Dokunma: stor kutusu + tül + fon üst üste gelen noktada sıra fon, stor, tül (bugünküyle aynı); yalnız tül alanında tül; `sortLayerIdsByHitPriority` DOM'un ters/karışık verdiği id'leri doğru sıraya koyar.
- Mevcut PDF/SVG snapshot ya da sıra testleri yeni sıraya göre güncellenir (beklenen değişiklik; rapora hangi testlerin güncellendiğini yaz).

---

## AY3 — Stor: Çıta Rengi

### Karar — KİLİTLİ (perdeci listesi, sahibi onayı)
1. `StorOptions`a (`shared/domain/productOptions.ts`) iki alan:
   - `slatColor: SlatColor | null`; `type SlatColor = 'white' | 'cream' | 'black' | 'gold' | 'gray' | 'anthracite' | 'other'`.
   - `slatColorOther: string | null` (yalnız `'other'` iken anlamlı; boş metin `null`, `normalizeOptionalText`).
   - Varsayılan ikisi de `null` (`defaultOptions`). `readOptions` eski kayıtları `null` okur (`oneOf`, `textOrNull`). Migration yok.
2. Etiketler `OPTION_LABELS`a: Beyaz, Krem, Siyah, Gold, Gri, Antrasit, Diğer (bu sırayla).
3. **Seçenek formu** (`shared/domain/optionsForm.ts`, stor): "Çıta Adedi" satırının **hemen altında**, yalnız `slatCount > 0` iken:
   - `chips` satırı, başlık **"Çıta Rengi"**, yedi seçenek. Seçili çipe yeniden basınca seçim kalkar (bugünkü `chips` davranışı neyse o; yeni davranış icat edilmez).
   - `slatColor === 'other'` iken altında `text` satırı: başlık "Çıta Rengi (Diğer)", placeholder "ör. Ceviz", `accessibilityLabel` "Diğer çıta rengi".
   - `'other'`dan başka renge geçince `slatColorOther` `null` olur.
   - Çıta adedi 0'a inince değerler **silinmez**, yalnız satır gizlenir ve metne basılmaz (geri artırınca seçim geri gelir).
4. **Metin** (`optionsSummary`, stor): `"<n> Çıta"`dan hemen sonra, yalnız `slatCount > 0` ve renk seçiliyken `Çıta: <etiket>`; `'other'`da `Çıta: <slatColorOther>`, metin boşsa `Çıta: Diğer`. Böylece özet ekranı, imalat föyü ve teklif aynı metni basar (yeni belge kodu yazılmaz).
5. **Çizim değişmez** (çıta çizgisi rengi bugünkü sabit; beyaz çıta beyaz zeminde görünmezdi).
6. Fiyat üretmez, ek kalem açmaz (`layerAddonBases` değişmez).
7. Tablet `ProductOptionsContent.tsx` ve panel `OptionsSheet.vue` `chips`/`text` satırlarını zaten çiziyor; yeni bileşen yazılmaz. Çalışmıyorsa dur, raporla.
8. **Eski istemci notu:** alanı tanımayan eski tablet sürümü katmanı yeniden yazarsa renk düşer (`readOptions` bilinmeyen alanı atar). Tek perdeci, güncelleme Play'den gelir; kabul. Rapora yazma gereği yok.

### Testler
`readOptions` eski kayıt → `null`/`null`; geçersiz değer → `null`; form satırları: adet 0 → renk satırı yok, adet > 0 → chips, `'other'` → ek text satırı; başka renge geçiş `slatColorOther`ı temizler; `optionsSummary` "3 Çıta · Çıta: Antrasit", "2 Çıta · Çıta: Ceviz", "2 Çıta · Çıta: Diğer", adet 0'da renk basılmaz.

---

## Değişmeyenler
Veri modeli dışında hiçbir şema; senkron sürüm kapısı (`app.min_client_schema()`); D7g menü davranışı; etiket yerleşimi; rustik görünümü (AZ'de); fiyat hesabı.

## Kabul (PM, emülatörde release APK + canlı panel)
1. Katalogda bir kaydın birimini m² → adet yap; o kaydı kullanan açık siparişte fiyat penceresinde "Katalogda değişti: … / adet · Güncelle" görünür; Güncelle → birim adet, miktar boşalmış; satır kaybolur. Kilitli siparişte satır yok. Panelde aynısı.
2. Stor + tül + fon olan pencerede çizim: stor tülün arkasında, fon en önde; güneşlik eklenince tülün önünde. Stora dokununca stor menüsü (tül değil); tülün boş alanına dokununca tül. PDF imalat föyünde aynı sıra. Panelde aynı.
3. Stor Seçenekler: çıta adedi 0 → renk satırı yok; 2 yap → Çıta Rengi çipleri; Diğer → metin alanı, "Ceviz" yaz; Sipariş Özeti ve imalat föyünde "2 Çıta · Çıta: Ceviz". Uygulamayı kapat-aç, değer duruyor. Panelde aynı seçenek görünüyor ve düzenlenebiliyor.

## Rapor
Her alt görev için commit hash, değişen dosyalar, test sayısı (önce → sonra), güncellenen mevcut testler ve nedeni, panel build/lint sonucu, contract dışı gözlemler (özellikle: rustik drift kapsam dışı bırakıldı, tül arkasında mekanik okunurluğu).
