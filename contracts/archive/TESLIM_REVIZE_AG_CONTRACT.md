# Teslim Revize AG: Küçük Revizeler, Tür Birimi, İskonto Böleni, Kurdele — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AE. **Migration var: v20** (§1). Kod `mobile/` altında.

Sekiz commit (§1–8), her biri bir bölüm, sırayla (`Teslim AG: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru; dosyanın var olan satır sonunu değiştirme. Çalışma kopyasında yalnız satır sonu farkıyla `M` görünen test dosyalarını commit'e katma: `git add` dosya adıyla yapılır, değiştirmediğin dosya eklenmez. Contract dosyaları commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci, sahibi 11-05.

Kapsam dışı: Ürün Ekle'de seçenekler (ayrı tur) ve tül (perdeci cevabı bekleniyor). Fon renk paleti değişmez.

## 1. Migration v20
Tek migration, `MIGRATIONS` sonuna `SCHEMA_V20`. Yayınlanmış migration'lara dokunulmaz.
1. `ALTER TABLE orders ADD COLUMN discount_divisor REAL CHECK (discount_divisor > 1);` Mevcut satırlar `NULL`.
2. `ALTER TABLE product_variants ADD COLUMN unit TEXT NOT NULL DEFAULT 'm2' CHECK (unit IN ('mt', 'm2', 'adet'));`
3. `layer_addons`: `source = 'option' AND name = 'Kurdele' AND unit_price IS NULL` olan canlı satırlar silinmiş sayılır (`deleted = 1`, var olan tombstone temizliği ne istiyorsa, v18/v19 deseni). Fiyatlı satıra dokunulmaz.
Bu commit yalnız şemayı, `rows`, `loadAll`, `persister` ve `diff` tarafını ve domain alanlarını (`Order.discountDivisor`, `ProductVariant.unit`) getirir. Davranış sonraki commit'lerde.

## 2. Özet metni
1. `optionsSummary` jaluzide `Zıgıl Yok` yazmaz; `Zıgıl` yazmaya devam eder.
2. Kurdele rengi metne girmez: renk seçilmiş olsa da yalnız `Kurdele`. Kurdele rengi yalnız çizimde görünür, hiçbir listede ve belge metninde yoktur (sahibi 11-05). `fonColorName` ölü kalırsa kaldırılır.
3. PDF çizimi ölçü ekranıyla bire bir kalır, değişmez.

## 3. Kurdele ek kalem değil
1. `DECORATION_ADDON_NAMES.ribbon` ve `layerDecorationNames`teki jaluzi dalı kalkar. Kurdele açılınca `option` kalem açılmaz, özetteki `Kurdele 1 Adet` satırı oluşmaz.
2. Bordür, Saçak, Bulyon aynen kalır. Fiyatı girilmiş eski Kurdele kalemi durur, toplam değişmez, elle silinebilir.
3. Motor kalemi değişmez.

## 4. Kelime başı büyük harf
Yazı alanlarında `autoCapitalize="words"`:
- Müşteri ad ve adres (`NewCustomerBox`), firma adı ve adres (`ShopInfoFormBox`, var olan `sentences` dahil adres alanı), kalem adı (`LineItemFormBox`), pile adı (`PleatTypeFormBox`), katalog marka, model, renk (`FabricFormBox`), tür adı (`ProductVariantFormBox`), oda adı (`RoomRow`), plise kasa rengi (`ProductOptionsContent`).

Değişmeyenler: sipariş notu (`OrderNoteCard`), ürün notu (`NoteSheet`), sözleşme (`ContractPanel`, `ContractClauseFormBox`), arama kutuları, sayı, telefon, e-posta, vergi numarası alanları. Listede olmayan bir yazı alanı bulursan §10'a yaz, karar verme.

## 5. Tür birimi
1. `ProductVariantFormBox`: Ad → Birim çipleri (`mt`, `m²`, `adet`; yeni türde `m²` seçili) → Fiyat. Fiyat etiketi seçili birimden: `Fiyat (TL / mt)`. Var olan `Fiyat (TL / m²)` kalıbı.
2. `addProductVariant`, `updateProductVariant`, `validateProductVariant` birimi taşır. Birim değişikliği de "değişti" sayılır. Yalnız birim farklı aynı ad yine yineleme hatasıdır (kural değişmez).
3. `variantPriceText`: `950 TL / mt`, `950 TL / adet`, `950 TL / m²`. Katalog Türler listesi ve seçici buradan okur.
4. `pricingForVariant`: türün birimi satıra işlenir. Ürünün varsayılan birimiyle aynıysa `pricing.unit` yazılmaz, farklıysa yazılır (`pricingForFabric` deseni). Birim değiştiyse miktar boşalır, `quantityManual: false`. Var olan `usesDefaultUnit` kuralı geçerli: varsayılan dışı birimde öneri yok, miktar elle. En az m² kuralı yalnız m²'de.
5. Tür kaldırılınca bugünkü gibi yalnız `variantId` kalkar. Türün birimi sonradan değişirse var olan satırlar değişmez (fiyat gibi anlık kopya).

## 6. İskonto böleni
Perdeci 11-05: yüzde değil, ondalıklı değer. Örnek: `35.000 / 1,2 = 29.166,67`.
1. Alana bölen yazılır. `1`'den büyük olmalı.
2. `orderMoney`: `discountDivisor` doluysa `discount = Math.round((base − base / bölen) × 100) / 100`. Taban var olan `discountIncludesItems` kuralıyla. 35.000 ve 1,2 için iskonto `5.833,33`, sonuç `29.166,67`.
3. Üç alandan (`discount`, `discountPercent`, `discountDivisor`) en fazla biri dolu. `setOrderDiscountDivisor(orderId, value)` öbür ikisini temizler; `null` üçünü de boşaltır, bugünkü gibi kilit korumalı. `1` ve altı yok sayılır. Yüzde ve eski tutar hesabı eski siparişler için aynen çalışır, veri dönüşmez.
4. `MoneyCard`: `İskonto` satırı tuş takımı açar. Alan etiketi `İskonto (bölen)`, birim eki yok ama ondalık girilebilir. Kayıtlı bölen açılır; eski yüzdeli ya da tutarlı siparişte boş açılır (A-d deseni). Canlı ipucu bugünkü biçimde: `= −5.833,33 · Genel Toplam 29.166,67`.
5. `NumericKeypad`e isteğe bağlı `min` ve `minMessage` (`max` deseni; `min` hariç, değer `min`den büyük olmalı). Mesaj: `1'den büyük olmalı`.
6. `discountDisplay`: bölenli siparişte etiket yalnız `İskonto`, değer `formatDiscount(money.discount)`. Bölen müşteri belgesine yazılmaz. Yüzdeli eski sipariş `İskonto %10` kalır. `accessoriesLabel` üçünü de görür.
7. `setOrderDiscountPercent` arayüzde kullanılmaz; başka tüketicisi yoksa kaldırılır, testleri bölene taşınır, yüzde hesabının testleri kalır.
8. `order.ts`te yeni sipariş `discountDivisor: null`. Tuş takımının `unitSuffix` verilince birimsiz davranması bölende bozulursa dur, PM'e dön.

## 7. Kurdele çizgi sayısı
1. Tek sabit `RIBBON_SPACING_CM = 20` (geçici, perdeciden gerçek değer bekleniyor, yorumda yazsın).
2. `n = max(2, floor(genişlik / RIBBON_SPACING_CM))`; `x = box.x + box.width × (i + 1) / (n + 1)`. 250 cm: 12 çizgi. Genişlik `null` ya da sıfırsa bugünkü `RIBBON_POSITIONS`.
3. Genişlik santim olarak katmanın kendi `width` alanından gelir; `layerDetailOps` girdisine var olan yerleşim verisi yolundan taşınır. Tuval ve PDF aynı işlemlerden çizer. Çizgi kalınlığı ve renk kuralı aynı.
4. Oranlar hep yukarıdaki formülden; sabit ikinci kez yazılmaz.

## 8. Kurdele renk seçici
1. Yeni saf yardımcılar `theme/colorMath.ts`: `hsvToHex`, `hexToHsv`; çıktı büyük harf `#RRGGBB`. Testli, sınırlar dahil.
2. Yeni `ColorPickerModal`: doygunluk-parlaklık alanı (Skia gradyan), renk tonu şeridi, önizleme, `Temizle`, `Tamam`. Paket yok; dokunma RN responder ile (`onResponderTerminationRequest` false), konum alan içine sıkıştırılır. Ölçüler ekrandan ve `TOUCH`tan türer, piksel sabiti yok. Var olan modal ve düğme kalıpları kullanılır.
3. `ProductOptionsContent` jaluzide `Kurdele Rengi` satırı: renk örneği ve `Seç` düğmesi, pencereyi açar. Var olan palet değeri doğru konumda açılır. `Temizle` `ribbonColor: null` yapar. Kilitli siparişte seçenekler nasıl davranıyorsa aynı.
4. `ColorDots` fon renginde aynen kalır. Saklama alanı aynı (`ribbonColor`), eski kayıtlar okunur. Renk adı yok.

## 9. Testler
- Migration: v19'dan v20; bölen `NULL`, tür birimi `m2`, fiyatsız Kurdele kalemi silinmiş, fiyatlı duruyor, başka `option` kalemi duruyor.
- Özet: `Zıgıl Yok` yok, renkli kurdele yalnız `Kurdele`.
- Ek kalem: kurdele aç ve kapa kalem üretmez; Bordür aynı.
- Tür: üç birim için kaydet, oku, `variantPriceText`, satıra birim işlenmesi, miktar boşalması, m²'de öneri, mt'de öneri yok.
- İskonto: 35.000 / 1,2; iki kapsam kuralı; `1` ve altı reddedilir; yazınca öbür alanlar boşalır; eski yüzde ve tutar aynı; `discountDisplay`; rows gidiş-dönüş.
- Tuş takımı: `min` uyarısı.
- Kurdele çizgisi: 250 → 12; 30 → 2; `null` → eski konumlar; simetri; SVG aynı sayıda.
- `colorMath`: gidiş-dönüş, siyah, beyaz, griler.

## 10. Dev notları
Dev (Sonnet), sekiz commit (bölüm başına bir; §1…§8). Son durum: `npx tsc --noEmit` temiz, `npx jest` 1939/1939. Emülatör, adb, Gradle çalıştırılmadı; hiçbir şey cihazda doğrulanmadı.

- **§4 listede olmayan yazı alanı:** bulunmadı. `ShopInfoFormBox` Vergi Dairesi alanı zaten `words` idi, dokunulmadı. Adres alanları (`NewCustomerBox`, `ShopInfoFormBox`) `words` oldu (ShopInfo'daki `sentences` kalktı).
- **§5 imza kararı:** mevcut çağrı yerlerini bozmamak için birim sona isteğe bağlı eklendi: `addProductVariant(type, ad, fiyatMetni, birim = 'm2')`, `updateProductVariant(id, ad, fiyatMetni, birim?)` (verilmezse türün birimi kalır), `validateProductVariant(..., editingId?, birim = 'm2')` sonuca `unit` koyar. `variantPriceText` artık `{ unit, unitPrice }` ister.
- **§5 satıra işleme:** `pricingForVariant` `pricingForFabric` desenini izler (varsayılan birimle aynıysa `pricing.unit` yok). Tür seçili iken kayıt seçimi (`setLayerFabric`) birimi ve fiyatı değiştirmez (V2 kuralı aynen).
- **§6:** `setOrderDiscountPercent` kaldırıldı (başka tüketici yoktu); yerine `setOrderDiscountDivisor`. Üç alanın önceliği hesapta bölen > yüzde > tutar. Testlerde setter'ı kullanan üç yer (contractRevizeP, orderLock, orderSummaryActions) bölene çevrildi; `orderMoney` yüzde/tutar testleri duruyor.
- **§6 tuş takımı:** `unitSuffix=""` (boş metin) birimsiz kipi açıyor (`unitSuffix !== undefined`), ondalık ve değer olduğu gibi dönüyor; contract'taki "dur" koşulu oluşmadı. `min` denetimi saf yardımcıya çıkarıldı: `keypadLimitViolation` (`keypadNote.ts`), testli. Başlangıç değeri bölen; yüzdeli/tutarlı eski siparişte boş açılır.
- **§7:** placement'a yalnız jaluzide `widthCm` eklendi (`productLayerGeometry`); başka tipte alan yok, çünkü "ürün ölçüsü çizim boyutunu değiştirmez" testi stor için alanın bulunmamasını bekliyor. PDF aynı `productLayerPlacements`/`layerDetailOps` yolundan çiziyor, yeni PDF kodu yok. `RIBBON_POSITIONS` yalnız genişlik yokken geri dönüş; sayı yazılı sabit olarak ikinci kez tekrarlanmıyor.
- **§8:** renk seçici `Tamam`ı renk seçilmeden pasif tutar (boş açılışta beyaz yazmasın diye); bu contract'ta yazılı değil, küçük bir ek karar. `Temizle` `ribbonColor: null` yazar ve kapatır. İmleçler ve alan ölçüleri `TOUCH` ve ekran boyundan türer. Kilitli sipariş davranışı `ProductOptionsContent`in mevcut yoluyla aynı (`setLayerOptions` store korumasından geçer); bu bileşende ayrıca kilit denetimi yoktur.
- **§2:** `fonColorName` başka kullanıcısı olmadığından kaldırıldı.
- **§9 test notu:** migration testi `migrationV20.test.ts`. Eski migration testlerindeki sabit `19` sürüm beklentileri `20`ye çevrildi; V18/V19 testlerinin "canlı satır aynen" karşılaştırması yeni `discount_divisor` sütununu hariç tutacak şekilde güncellendi. `Order` literali taşıyan test dosyalarına `discountDivisor: null` eklendi.
- **Satır sonu:** kaynak dosyalar LF; CRLF olan test dosyalarında satır sonu korunarak yalnız ilgili satırlar değiştirildi. `catalog.test.ts` ve `newProducts.test.ts` (yalnız satır sonu farkıyla M) commit edilmedi.

## 11. PM doğrulaması (emülatör, release APK)
1. v19 verisiyle açılış: eski siparişler, yüzdeli iskonto, türler aynen; force-stop sonrası.
2. Jaluzi: zıgıl Hayır özette yok; kurdele özette tek kelime; kalem yok, eski fiyatsız kalem yok.
3. Yeni müşteri ve katalog alanlarında boşluktan sonra klavye büyük harfe geçiyor; notta geçmiyor. Tablette de sahibi bakar.
4. Tür: adet, mt, m² ile kaydet; satırda birim ve miktar davranışı; özet ve belge birimi.
5. İskonto 1,2: 35.000 örneği özette ve teklifte; kilitli siparişte düzenlenemez; force-stop.
6. 80, 250, 400 cm jaluzi: çizgi sayısı ölçülür, tuval ve PDF. Sıklık sahibine gösterilir.
7. Renk seçici: renk seç, tuval ve PDF çizimi; temizle; kilitli.
