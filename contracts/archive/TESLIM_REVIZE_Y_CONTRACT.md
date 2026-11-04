# Teslim Revize Y: Özet Satırları ve Önizleme — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize X. **Migration yok.** Kod `mobile/` altında.

Tek commit (`Teslim Y: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci, 2026-11-04 (WhatsApp, #21 numaralı sipariş ekran görüntüleri):
- "Aynen ek kalem yazıyor ya ürün soldaki aslında"
- Fon rengi için: "görüntü belli olsun diye boyadım ... Onu yazmasın bence"
- Önizleme: büyütme var, küçültme yok.

## 1. Kök nedenler
1. `summaryAddonRow` (`src/domain/orderSummary.ts`) kalem adını etikete ekliyor (`Stor 1 · Motor · Şarjlı`), `fabricName` boş. `RoomGroupCard.tsx:48` ürün sütununa sabit "Ek kalem" basıyor. Belge (`addonLines`, `src/domain/document.ts`) kumaş sütununa "—" basıyor.
2. `optionsSummary` (`src/domain/productOptions.ts:513`) fonun çizim rengini ("Bej") metne ekliyor. Bu renk ürün rengi değil, tuvalde görünüm için seçiliyor. Özet ve iki belge aynı metni basıyor.
3. `DocumentPreviewModal.tsx`: `minScale={1}`, başlangıç ölçeğinin altına inilemiyor.

## 2. Kararlar — KİLİTLİ
1. **Ek kalem satırı:** `summaryAddonRow` çıktısında `label = layerLabel`, `fabricName = addon.name`. Örnek: sol sütun `Jaluzi 1`, ürün sütunu `Motor · Şarjlı AOK 16 NMW`. `addonId`, tutar, miktar ve sıra değişmez.
2. **Ekran:** `RoomGroupCard.tsx` içindeki `row.addonId !== null ? 'Ek kalem' : ...` dalı ve üstündeki yorum kalkar; `row.fabricName ?? catalogNoun(...)` yeterli. Arayüzde "Ek kalem" metni bu satırda kalmaz.
3. **Belgeler:** `addonLines` içinde `fabric: row.fabricName ?? NONE`. Teklif ve föy aynı modeli kullanır. Ölçü sütunları "—" kalır. "Siparişe dahil değil" bölümündeki `Oda · etiket` biçimi korunur (kalem adı ürün sütununa geçer).
4. **Fon rengi metinden kalkar:** `optionsSummary` `fon` dalındaki `options.color` satırı silinir; fonun diğer parçaları (Toplama, Bordür, Saçak, Bulyon) aynen. Özet ve iki belgede görünmez. `fonColorName` ve palet kalır: renk seçimi, tuval ve belge çizimi, kurdele metni (`Kurdele: Gri`, gerçek ürün bilgisi) değişmez. `options.color` verisi silinmez.
5. **Önizleme:** `DocumentPreviewModal` `minScale={0.5}`. `maxScale`, `fitPolicy`, açılış ölçeği değişmez. Yorum satırına küçültme eklenir.
6. **İskonto kodu değişmez.** Yeni siparişte aksesuar zaten iskontoya dahil (`discountIncludesItems: true`). Eski siparişler bu turda dönüştürülmez.
7. Kapsam dışı: çizim, ölçü ekranı, miktar kuralları, migration, ayar ekranları. Bunlar sonraki turlarda.

## 3. Testler
- `src/store/layerAddons.test.ts`: yeni etiket ve kumaş beklentileri (`['Stor 1', 'Stor 1']`, belge satırında `label: 'Stor 1'`, `fabric: 'Motor · Şarjlı'`).
- Fon `optionsSummary` için: renk seçili fonda renk adı metinde yok, Toplama/Bordür duruyor. Var olan testi güncelle, yoksa ekle.
- Kurdele rengi testi aynen geçmeli.

## 4. Dev notları
Değişen: orderSummary.ts, document.ts, productOptions.ts, RoomGroupCard.tsx, DocumentPreviewModal.tsx; testler layerAddons.test.ts, productOptions.test.ts (fon renk beklentisi güncellendi, renk seçili fonda renk adı yok, Toplama/Bordür/Saçak duruyor). Sapma yok. tsc temiz, jest 1812/1812.

## 5. PM doğrulaması (emülatör, release APK)
1. Motorlu jaluzi: Özet'te sol `JALUZİ 1`, ortada motor adı, "Ek kalem" yok; tutar aynı.
2. Teklif ve föy önizlemesi: kalem adı ürün sütununda, ölçü "—".
3. Rengi seçili fon: Özet ve belgelerde renk adı yok; tuvalde ve PDF çiziminde renk duruyor.
4. Kurdeleli jaluzi: `Kurdele: ...` duruyor.
5. Önizleme açılıyor, çift dokunuş çalışıyor. **İki parmakla küçültme emülatörde denenemiyor** (`sendevent` izni yok); sahibi veya perdeci tablette dener, sonuç buraya yazılır.

## 6. PM sonucu (2026-11-05, emülatör, release APK, kod 8 / 1.0.7; sürüm artırılmadı)
tsc temiz, jest 112 suite 1812 test geçti.
Görüldü (test siparişi #8):
1. Özet: `JALUZİ 2` + ürün sütununda `Motor · Elektrikli`, `DİKEY STOR 1` + `Motor · Otomasyon`, `SOL FON` + `Bordür`. "Ek kalem" yok.
2. Teklif ve föy önizlemesi: kalem adı Kumaş sütununda, ölçü "—", miktar `1 adet`.
3. Sol Fon'a Lacivert verildi: panel, Özet ve föyde renk adı yok (`Bordür Sol`), tuvalde ve föy çiziminde lacivert duruyor.
4. Jaluzi 2: `Kurdele: Haki` duruyor.
5. Önizlemede çift dokunuş döngüsü yakınlaştırıp sonda yarı ölçeğe iniyor: sayfa ortalı, gri kenarlı, tamamı görünür; kaydırma çalışıyor. Yan etki: çift dokunuş artık açılış ölçeğine değil yarı ölçeğe döner.
Bakılmadı: iki parmakla küçültme (emülatörde denenemiyor, yarı ölçek sınırı çift dokunuşla görüldü); "Siparişe dahil değil" bölümünde ek kalem satırı (yalnız birim testi); teklif çiziminde lacivert fon (föyle aynı model).
Test verisi: #8 imzalar korunarak açılıp yeniden kilitlendi, "imzadan sonra düzenlemeye açıldı" bandı duruyor.
