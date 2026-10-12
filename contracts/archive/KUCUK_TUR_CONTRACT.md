# Küçük Tur: Tuvalde Perde Ölçüsü, Marka Gruplama, Temizlik — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** sahibi kararları (2026-10-12). Tek tur (T), üç madde.

---

## T1. Tuvalde perde ölçüsü etiketin yanında (sahibi fikri, PM onaylı)

**Neden:** ürün ölçüleri yalnız sağ panelde; ustanın gözü ölçüyü çizimde arar (CLAUDE.md kural 3, kağıtta stor ölçüsü çizimin yanına yazılır). Giriş **panelden kalır**; tuvalde yeni dokunma alanı YOK.

**Kural:**
- Her ürün katmanının tuval etiketi, katmanın **kendi** `width` / `height` alanlarıyla genişler: `STOR · 120 × 150`, `TÜL · 300 × ?`, `GÜNEŞLİK 1 · 370 × ?`, `FON · 140 × 260`.
  - Biçim: etiket + `" · "` + genişlik + `" × "` + yükseklik. Sayılar `formatMeasurement` (virgüllü; `null` → `?`). Birim yazılmaz (tuval "Ölçüler cm" diyor).
  - İkisi de `null` → yalnız etiket (bugünkü gibi).
  - Tül/güneşlikte kendi genişliği boşsa **pencere toplamı yazılmaz** (`effectiveWidth` DEĞİL, katmanın kendi alanı); toplam zaten tuvalin üstünde.
- **Aynı satırda**, yeni satır açılmaz (tül + güneşlik etiket sütunu satır sayısı değişmez).
- **Sığmazsa ölçü kısmı düşer, etiket kalır.** Bugünkü `labelFits` / `labelOrientation` mantığı: önce tam metin (etiket + ölçü) denenir; sığmazsa yalnız etiket; o da sığmazsa bugünkü kural (gizle / dikey). Mekanik kutularda dikey yönlenme bugün nasılsa öyle; tam metin dikeyde sığıyorsa dikey tam metin.
- **Görünüş:** ölçü kısmı kutusuz, mevcut tuval etiket stiliyle (aynı font ailesi ve boyut); rengi etiketten bir ton soluk olabilir **ama yalnız mevcut bir token** kullanılır (ör. etiketin bugünkü rengi ya da `text-label`/`text-muted` karşılığı), yeni renk/boyut değeri uydurulmaz (kural 8). Pencere ölçü kutularıyla (çerçeveli, dokunulabilir) karışmamalı; ölçü metni dokunulabilir değil.
- Not işaretlerinin (`noteMarkerGeometry`) etiket genişliğine bağlı konumları yeni metin uzunluğuyla doğru kalmalı (etiket uzunluğunu kullanan her hesap aynı metni kullanır; iki ayrı uzunluk hesabı olmasın).
- Saf fonksiyon (ör. `productCanvasLabel(layer, label)` ya da mevcut etiket üretimine ek), testli: dört ürün tipi, `null` kombinasyonları, tülde kendi genişlik boş → toplam yazılmaz, sığma/sığmama → ölçü düşer.

## T2. Marka gruplaması büyük/küçük harf duyarsız (sahibi: "tek marka sayılsın")

- `src/domain/catalog.ts`: `brandsOf`, "N kumaş · N marka" sayımı, `filterFabricsByBrand`, `fabricColumns` (marka ve model sütunları) karşılaştırmayı `foldTr(trim(...))` ile yapar (D3'teki normalizasyonun aynısı; ikinci normalizasyon yazılmaz).
- Çipte / sütunda görünen yazılış: o gruptaki **ilk eklenen** kaydın yazılışı (oluşturma zamanı alanı varsa en eskisi; yoksa dev mevcut sırayı kullanır ve notlara yazar).
- Çipe basınca o gruptaki bütün yazılışlar listelenir ("Tac" çipi "tac" kaydını da getirir). Seçicide marka → model → renk zinciri de aynı şekilde gruplanır.
- Kayıtların kendisi değiştirilmez (migration yok, yazılış korunur).
- Testler: "Tac"/"tac"/"TAC" tek çip ve tek sayım; "İpek"/"ipek" model sütununda tek; süzme her yazılışı getirir; görünen yazılış ilk eklenenin.

## T3. Temizlik

- `src/components/shared/FormModal.tsx` `footerExtra` prop'u ve doc yorumu kalkar (artık çağıran yok; KATALOG_FORM sonucu). Davranış değişmez.

---

## Tur T
- `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor (şu an 771).
- Emülatör (Perde_Tablet, release APK; dev deneyebilirse): Test siparişinde stor `120 × 150` tuvalde "STOR · 120 × 150"; tül etiket satırında "TÜL" (kendi ölçüsü boş) ve güneşlik satırlarında girilen ölçüler; katalogda "Tac"/"tac" tek çip, sayım düşer.
- **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru, ham kontrol karakteri yazma.

## PM cihaz doğrulaması (SM-X210)
Kaldırmadan kurulum; Fiyat Test #6 tuvali (tül 300, güneşlikler 370/325, stor 120×150): ölçüler etiket yanında, üst üste binme yok; küçük pencerede sığmayan ölçü düşüyor; katalog sayımı. Geçerse push, arşiv.

## Açık sorular: dev karar VERMEZ
(Dev buraya yazar.) Açık soru yok.

### T notları (dev, 2026-10-12)
- T1 metin üretimi: `productLayerGeometry.ts` `productCanvasMeasure(layer)` ("G × Y", `formatMeasurement`, ikisi null -> null) ve `productCanvasLabel(placement, name, measure)` -> `{name, measure, text}`. Sığma önce tam metinle (panel: `labelFits(text, labelWidth)`, kutu: `labelOrientation(text, w, h) !== 'hidden'`), olmazsa yalnız ad. `WindowFrame` bu haritayı tek kez kurar; `ProductLayerLabels` sığma/yön, `labelRect` ve `productNoteMarkerCenter` hep `CanvasLabel.text` kullanır (ikinci uzunluk hesabı yok). Not işaretinin erişilebilirlik etiketi yalnız ad.
- Renk: ad mevcut `text-text-secondary`, ölçü kısmı mevcut `text-text-muted` token'ı; boyut/aralık aynı (12px, 0.1em). İç içe AppText, dokunulmaz.
- Kutuda tam metin yatayda sığmayıp dikeyde sığıyorsa dikey tam metin (contract'a uygun).
- T2: "ilk eklenen" = `createdAt` en küçük olan kayıt (eşitlikte girdideki ilk). `catalog.ts`'e `sameName(a, b)` (trim + `foldTr`) eklendi ve dışa açıldı; `CatalogScreen` ve `PricingModal` seçili/çip eşleştirmesinde bunu kullanır. `fabricColumns` marka ve model sütunlarını Türkçe alfabetik sıralar (gruplanınca ham yazılış sırası anlamsızlaştığı için); varyantlar girdi sırasında.
- T3: `footerExtra` ve doc yorumu kaldırıldı.

### Sonuç (PM, 2026-10-12, `6e90815`)
tsc temiz, jest 782/782 (+11). Etiket metni tek yerde (`CanvasLabel.text`), yerleşim/sığma/not işareti aynı metni kullanıyor; ölçü `text-text-muted`, ad `text-text-secondary` (mevcut token'lar). Dev kararı kabul: `fabricColumns` marka/model sütunlarını Türkçe alfabetik sıralıyor.
**SM-X210** (kaldırmadan kurulum, Fiyat Test #6): stor kutusunda `STOR · 120 × 150`; alt sütunda `TÜL · 300 × ?`, `GÜNEŞLİK 1 · 370 × ?`, `GÜNEŞLİK 2 · 325 × ?`, ölçüsüz `GÜNEŞLİK 3` yalnız ad; ölçü soluk, binme yok. **Emülatör:** katalog "15 kumaş · 12 marka" ("Tac"/"tac" tek; önce 13). Küçük pencerede ölçünün düşmesi birim testli, cihazda ayrıca denenmedi. Geçti; push, arşiv.
