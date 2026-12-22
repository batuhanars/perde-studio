# Teslim Revize BA — Panel salt okunur pencere çizimi: ölçülü etiket + büyük çizim — 2026-12-22

**Durum:** DEVREDİLDİ (sahibi onayı 2026-12-22).
**Kaynak:** sahibi, AZ3 doğrulamasından sonra: panelin sipariş sayfasındaki ölçü sekmesi (salt okunur, `OrderMeasureTab` → `WindowSketchView`) PDF belge çizimini kullanıyor; AZ3 ile etiketler ölçüsüz oldu. Orada yanda tablo yok, ölçülü etiket gösterilsin; PDF ölçüsüz kalsın. Çizim beyaz kutuyu kaplayacak kadar büyüsün.
**Önce:** AZ3 (`contracts/archive/TESLIM_REVIZE_AZ_CONTRACT.md`: Rustik bandı, PDF'te ölçüsüz etiket).

**Migration yok. Paket yok. Tablet davranışı değişmez.** Kod `shared/documents/` ve `panel/`. Dev push etmez, emülatöre/Gradle'a dokunmaz, sürüm artırmaz. Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

## Karar — KİLİTLİ
1. **Seçenek:** `windowSketchSvg` (`shared/documents/windowSketch.ts`) ikinci, isteğe bağlı parametre alır: `{ measureLabels?: boolean }`, varsayılan `false`. `false` → bugünkü PDF çıktısı BİREBİR aynı (snapshot değişmez). `true` → ürün etiketleri ölçülü: AZ3 öncesindeki gibi `productCanvasMeasure` ölçüsü `productCanvasLabel`e verilir (tek satır / iki satır / küçültülmüş `PDF_MEASURE_SCALE` / dikey / yalnız ad sırası aynen), Rustik etiketi `RUSTİK <cm>` (`rustikLabel` ölçülü yol; boşsa `?`). AZ3 Rustik bandı ve mekanik etiket inişi iki modda da geçerli. Ayrı çizim/hesap yazılmaz.
2. **Panel:** `panel/src/views/records/components/WindowSketchView.vue` `measureLabels: true` ile çağırır. PDF çağıranları (tablet belge, panel PDF varsa) hiçbir şey geçmez.
3. **Boyut:** beyaz kâğıt kutusu (`WindowSketchView` kökü) kartın tüm genişliğini kaplar (`max-w-2xl` kalkar). SVG kutunun genişliğini doldurur, yüksekliği oranla gelir; üst sınır bugünkü `max-h-[60vh]` yerine görünür ekran yüksekliğine yakın bir sınır (dev seçer, ör. `calc(100vh - <üst çubuk + başlık>)`, sabit piksel uydurmadan Tailwind/rem ile; rapora yaz). Sınıra takılan uzun pencere ortalanır, taşmaz, yatay kaydırma çıkmaz. Kâğıt zemini her temada beyaz kalır (mevcut kural).
4. Değişmeyen: PDF (tablet imalat föyü, müşteri teklifi), panel ölçü düzenleme ekranı (`windowScreenSvg`), tablet tuvali, çizim sırası, AZ3 kuralları.

## Testler
- `windowSketchSvg(sketch)` çıktısı değişmez (mevcut snapshot ve ölçüsüz testler yeşil, güncellenmez).
- `windowSketchSvg(sketch, { measureLabels: true })`: mekanik etiketinde `data-label-part="measure"` / ölçü metni var ("200 × 100"); Rustik `RUSTİK 260`, boşsa `RUSTİK ?`; Rustik bandı altında mekanik etiket (AZ3 testinin ölçülü karşılığı); pencere ölçüleri duruyor.
- Panel: `npm run build` + `npm run lint` temiz.

## Kabul (PM, panel yerel/canlı veri)
1. D7g Test #8 sipariş sayfası ölçü sekmesi: "JALUZİ · 200 × 100", "STOR · 200 × 150", "TÜL · 260 × 250", fonlarda "100 × 250", "RUSTİK 260" / "RUSTİK 240"; çakışma yok.
2. Çizim beyaz kutuyu kaplıyor (bugünkü dar sütun değil), uzun pencere ekrandan taşmıyor, koyu temada kâğıt beyaz.
3. Tablet imalat föyü PDF'i değişmedi (etiketler ölçüsüz).

## Rapor
Commit hash, değişen dosyalar, test sayısı (önce → sonra), seçilen yükseklik sınırı, contract dışı gözlemler.

Commit: `Teslim BA: ...`. Commit öncesi `mobile/`: `npx tsc --noEmit` + `npx jest`; `panel/`: `npm run build` + `npm run lint` temiz.
