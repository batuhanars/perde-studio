# Teslim Revize AM: Bitişik Çiftte Tek Ölçü — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AL. **Migration yok, paket yok.** Kod `mobile/` altında.

Tek commit (`Teslim AM: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: sahibi 2026-11-05. Revize AB'deki "boş bölmeye kopyala" kuralı yerine: bitişik çiftin (çiftli plise `upper` + `lower`, tül stor `tul` + `stor`) **iki bölmesi aynı en × boy'u taşır**. Farklı olan yalnız kumaş/katalog, fiyat, not, "Siparişe dahil" ve durum. Perdeciye AAB ile gösterilecek, geri bildirime göre düzeltilir.

## 1. Kararlar — KİLİTLİ
1. **Veri modeli değişmez.** İki katman kalır, her birinin kendi `width` / `height` alanı da. Tek ölçü, yazımda ikisine birden yazılarak sağlanır.
2. Çiftin herhangi bir bölmesine en ya da boy yazılınca **aynı değer öbür bölmenin aynı alanına da yazılır, dolu olsa bile**. "Sil" (`null`) de ikisini birden boşaltır. Revize AB/1–2'deki "yalnız boşsa" ve "Sil yaymaz" kuralları kalkar.
3. Kural **iki çift türünde de** geçerli: `plise` çifti ve `tul_stor` çifti. Çiftsiz katman değişmez.
4. Tek geri al adımı (tek `mutate`). Otomatik miktar var olan kuralla (`recomputeWindowQuantities`) iki bölmede de hesaplanır. **Miktar önerisi formülü değişmez** (her bölme en × boy m²). Elle düzeltilmiş miktar bugünkü kuralla korunur. Kilitli sipariş koruması aynen.
5. Kural saf fonksiyonda (`fillPairedSize` yerine ya da onun yeni hâli, ad dev'in seçimi, `domain/product.ts`). Store onu çağırır, kural iki yerde yazılmaz.
6. **Arayüz:** ölçü girişi çift için **tek yerde** görünür. Ölçü çipleri (Genişlik / Yükseklik) yalnız çiftin ilk bölmesinin (`isPairStart`: `upper`, `tul`) satırında olur. İkinci bölmenin (`isPairFollower`: `lower`, `stor`) satırında ölçü çipi yoktur. Kumaş/katalog, fiyat, not, dahil, durum gibi geri kalan her şey ikinci bölmede aynen kalır. Bu hem sağ paneldeki ürün satırlarında (`ProductsSection` / `ProductRow`) hem hızlı ürün penceresinde (`ProductQuickModal`) geçerli. Hızlı penceredeki "sonraki alan" gezintisi ikinci bölmenin ölçüsüne uğramaz.
7. **Eski kayıtlar kendiliğinden değişmez** (açılışta, yüklemede, migration'da eşitleme yok). İki bölmenin ölçüsü farklı olan eski bir çiftte ilk bölmenin çipine yazılan değer ikisini eşitler. O zamana kadar özet ve PDF her bölmenin kendi değerini gösterir.
8. Tuval, Sipariş Özeti ve PDF'te değişiklik yok: iki satır, her biri kendi (artık aynı) ölçüsüyle.

## 2. Testler
- Plise çifti: üstten yazınca alt doluysa da ezilir, alttan yazınca üst değişir, Sil ikisini boşaltır, tek geri al ikisini birden geri alır.
- Tül stor çifti: aynı üç durum.
- Çiftsiz plise ve çiftsiz katmanlar etkilenmez. Rüstik kuralı aynı.
- Otomatik miktar iki bölmede yeniden hesaplanır, elle düzeltilmiş miktar korunur.
- Kilitli siparişte no-op.
- Arayüz: ikinci bölme satırında ölçü çipi render edilmez (var olan bileşen test yapısıyla, yoksa saf yardımcıyla).
- Revize AB testleri yeni kurala göre güncellenir (silinmez, beklentisi değişir).

## 3. Dev notları
- Kural `syncPairedSize` (`domain/product.ts`, eski `fillPairedSize` yerine): bölmenin eşini `pairedLayer` ile bulur, eşin aynı alanı farklıysa (dolu, boş ya da Sil) değeri yazar; plise ve tül stor için tek kod yolu (`isPaired`), çiftsiz katman ve rüstik dokunulmaz. Eş zaten aynıysa AYNI dizi döner.
- Store `setProductSize`: kapı ("alan değişti mi") kalktı, kural her zaman çağrılır. Bu yüzden eski, ölçüleri farklı bir çiftte ilk bölmeye AYNI değeri yazmak da öbürünü eşitler (madde 7). Eşi de aynıysa no-op kalır. Tek `mutate`, otomatik miktar `recomputeWindowQuantities` ile, elle miktar korunur (testle doğrulandı).
- Arayüz: `showsSizeChips(layer)` ve `sizeEntryLayer(layers, layer)` saf yardımcıları (`domain/product.ts`). `ProductPairRow` ikinci bölmede (`lower`, `stor`) `SizeChips` çizmez; kumaş/fiyat, not, dahil durumu aynen. Sağ panel çiftleri yalnız bu kartla çizdiği için `PropertiesPanel`/`ProductsSection`te değişiklik gerekmedi.
- Hızlı pencere: ikinci bölme menüye girse bile "Ölçü Gir" adımı `sizeEntryLayer` ile ilk bölmenin çip ve tuş takımını açar; Genişlik -> Yükseklik gezintisi tek katmanda döner, ikinci bölmenin ölçüsüne uğramaz. Menüdeki ölçü özeti de ilk bölmeden okunur. Fiyat ve Seçenekler adımları etkilenmez.
- Testler: `pairs.test.ts` Revize AB bloğu AM bloğuna çevrildi (plise 3 durum + geri al, tül stor, eski farklı çift eşitleme, miktar, çiftsiz, kilit, arayüz yardımcıları); L3 testindeki ölçü beklentisi (120/130 -> 130/130) yeni kurala göre güncellendi. Yorum: contract arayüz testi istiyordu ama RN render test yapısı yok; saf yardımcı (`showsSizeChips`) testlendi, bileşen yalnız onu çağırır.
- Sapma yok. Jest 2086 -> 2089, tsc temiz.

## 4. PM doğrulaması (emülatör, release APK)
1. Çiftli pliseye `60 × 140` yaz: alt bölme aynı ölçüde, alt satırda ölçü çipi yok. Sonra `70` yaz: ikisi `70`.
2. Tül stora ölçü yaz: stor aynı ölçüde, stor satırında çip yok.
3. Sil: ikisi boş. Tek geri al: ikisi geri.
4. Özet ve föy: iki satır, aynı ölçü, ayrı kumaş ve fiyat.
5. Hızlı ürün penceresinde gezinti ikinci bölmenin ölçüsüne uğramıyor.
6. Eski siparişin (1.0.10 verisi) çizimi ve ölçüleri değişmedi.
