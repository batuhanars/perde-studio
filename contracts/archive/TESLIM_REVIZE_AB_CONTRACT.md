# Teslim Revize AB: Plise Çiftli Ölçü ve Üst/Alt Cam — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AA. **Migration yok** (seçenekler var olan `options` JSON'unda). Kod `mobile/` altında.

Tek commit (`Teslim AB: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci, 2026-11-04: "Cam balkonlar bazen alt üst 2 parça ... Plisede ilk seçenek üst cam, alt cam ... Alt cam dediğimizde ölçü alta atabilirse süper olur"; "Çiftli sistem ölçü yazdığımızda alt üst otomatik ölçüleri atsa". Sahibi 11-05: perdeci en/boy sorusuna cevap vermedi, kendi mantığımızla yapıyoruz, geri dönüşe göre düzeltiriz.

## 1. Kararlar — KİLİTLİ
**A. Çiftli ölçü**
1. Çiftli plisenin bir bölmesine en ya da boy yazılınca, öbür bölmenin AYNI alanı boşsa (`null`) aynı değer ona da yazılır. Dolu alanın üstüne yazılmaz, bölmeler farklı ölçü alabilir.
2. Değer boşaltılırsa ("Sil") öbür bölme değişmez.
3. Tek geri al adımı. Otomatik miktar var olan kuralla iki bölmede de hesaplanır. Yalnız `plise` çifti; tül stor değişmez. Var olan kayıtlar kendiliğinden değişmez. Kural saf fonksiyon, store onu çağırır. Kilitli sipariş koruması aynen.

**B. Üst / alt cam**
4. `PliseOptions` yeni alan: `pane: 'upper' | 'lower' | null`. `null` = Tam, bütün eski kayıtlar böyle okunur (`readOptions` / `normalizeOptions`). Varsayılanda JSON kaydı `null` kalır.
5. Arayüz: plise seçeneklerinde **ilk bölüm** "Cam" başlığı, üç çip: `Tam`, `Üst Cam`, `Alt Cam`. Tam seçimi `null` yazar; `null` iken Tam seçili görünür. Tam çipine yeniden dokunmak bir şey değiştirmez.
6. Çiftli Sistem'de "Cam" bölümü görünmez; tür Çiftli olunca `pane` `null` olur (`normalizeOptions`).
7. Özet ve belge metni `optionsSummary`: `Üst Cam` / `Alt Cam` türden önce gelir. Tam yazılmaz.
8. Her cam ayrı plisedir: kendi eni, boyu, kaydı, fiyatı. Ölçü kopyalanmaz. Miktar kuralı değişmez.

**C. Çizim**
9. **Aynı cam parçasındaki** `upper` ve `lower` plise tek dilimi paylaşır: sıralarına göre n'inci üst ile n'inci alt eşleşir, eşi olmayan ve Tam plise kendi dilimini alır. Saf yardımcı `src/theme/mechanicalRows.ts` içinde; `mechanicalSlice` ve `mechanicalSlotNeeds` ikisi de onu kullanır (dilim sayısı iki yerde hesaplanmaz).
10. **Tek satırda (`rows.length === 1`):** `upper` kutu üstten başlar (bugünkü üst), `lower` kutunun altı kullanılabilir boyun altına oturur (Revize Z `MECHANICAL_BOTTOM_GAP_DP`). Boy Revize Z orantısıyla. Ölçü yoksa bugünkü `0.6`. Eşli iki kutunun oranları toplamı `1`i geçerse ikisi orantılı küçültülür, araya `MECHANICAL_PANE_GAP_DP = 4` konur; çakışmaz.
11. **İki ve daha çok satırda:** eşli kutular bandı ikiye böler (`pairPartBox` mantığı: üst yarı, alt yarı). Eşsiz üst ya da alt tam bant kalır.
12. Tül etiketi kuralı (Revize Z §2.7) aynı: en uzun kutu bitişi. `lower` kutu gövde altına indiğinden sınır geçerliyse uygulanır.
13. Etiket adı değişmez. Kanca, portray, yapışkanlı süsleri kutuda aynen. Dokunma aynı yerleşimden.

## 2. Testler
- Çiftli: boş bölmeye yazılır, dolu korunur, Sil yaymaz, tek geri al, iki yönde (üstten alta, alttan üste); tül stor etkilenmez.
- Seçenek: eski JSON `pane: null`; Çiftli'ye geçişte temizlenir; özet metni; `serialize` varsayılanı.
- Yardımcı: dilim sayısı (2 üst + 1 alt = 2 dilim; farklı camlarda paylaşım yok; Tam ayrı).
- Geometri: alt kutu altta, üst kutu üstte, aynı dilim; toplam oran > 1 çakışmıyor; iki satırda yarı bant; ölçüsüz.
- Var olan plise çizimleri (`pane: null`) değişmez.
- PDF aynı yerleşimi alır.

## 3. Dev notları
- Çiftli ölçü yayılımı: saf `fillPairedSize` (`domain/product.ts`), `setProductSize` içinde yalnız alan gerçekten değiştiyse çağrılır (tek `mutate` = tek geri al; otomatik miktar `recomputeWindowQuantities` ile iki bölmede). Yalnız `plise` çifti.
- `PliseOptions.pane` (`'upper' | 'lower' | null`); `normalizeOptions` Çiftli'de `null`a çeker; `optionsSummary` "Üst Cam / Alt Cam"ı türden önce yazar. UI: `PliseRows`ta ilk bölüm "Cam" (Tam / Üst Cam / Alt Cam), Çiftli'de gizli.
- Dilim paylaşımı: `assignSlices` + `layerPane` `theme/mechanicalRows.ts`te; `mechanicalSlotNeeds` ve `mechanicalSlice` ikisi de bunu kullanır.
- Geometri: `productLayerGeometry.ts`te `ownerBox` (önbellekli). Tek satırda üst kutu üstten, alt kutu `bottomLimit`e oturur; eşli iki kutu sığmazsa orantılı küçülür, `MECHANICAL_PANE_GAP_DP = 4`. Çok satırda `pairPartBox` mantığı. `measuredEnd` alt cam varken de tanımlı (ölçüsüz alt cam dahil).
- Yorum: eşsiz `lower` (eşi olmayan alt cam) de tek satırda alta oturur; eşsiz `upper` bugünkü yerinde. Contract bunu açıkça yazmıyordu.
- PDF ayrı kod almadı: `sketchLayout` aynı `productLayerPlacements`i çağırır ve `SketchLayer.options` zaten `pane`i taşır; PDF için ayrı test eklenmedi.
- Mevcut testlerde `PliseOptions` literalleri `pane: null` aldı (5 dosya).

## 4. PM doğrulaması (emülatör, release APK)
1. Çiftliye `60 × 140` yaz: alt bölme doldu, tek geri al ikisini de geri alıyor; alt bölme elle değişiyor.
2. Plise seçeneklerinde Cam ilk bölüm; çiftlide yok.
3. Aynı camda üst + alt: tek sütunda üst üste, alt olan altta; tuval ve PDF.
4. Özet ve föyde `Alt Cam`.
5. Eski siparişin çizimi değişmedi.
