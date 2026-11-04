# Teslim Revize R: Katalogda Serbest Birim — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize Q. **Migration v17.** Kod `mobile/` altında. Tablette gerçek veri var: migration veriyi korur, eski yedek açılır.

Her iş ayrı commit (`Teslim R1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Arayüz metni tam Türkçe.

## 1. Sorun ve karar (sahibi onayı, 2026-11-04)
Perdeci kumaş ve mekanik kayıtta üç birimi de seçmek istiyor: "onlar biliyor ne gireceğini". Bugün Kumaş yalnız mt, Mekanik yalnız m²; ölçü ekranı formu birimi kilitliyor. Miktar da kayıttan değil ürün tipinden hesaplanıyor: jaluzi kaydı "adet" olsa sistem m² önerir, tutar yanlış çıkar.

**Karar:** kayıtta birim serbest, satırın birimi seçilen kayıttan gelir. Ürünün varsayılan biriminde (kumaş mt, mekanik m²) öneri aynen çalışır; başka birimde miktar önerilmez, perdeci elle yazar. **Kural uydurulmaz** (kural 4). Rustikte bu altyapı var (H4), genişletilir.

## 2. Kararlar — KİLİTLİ

### R1 · Veri
1. **Migration v17:** `product_layers.quantity_unit` CHECK'i `('mt','m2','adet')` olur. SQLite ALTER ile değişmez; tablo v15'teki yeniden kurma deseniyle kurulur, bütün sütunlar, indeksler ve satırlar aynen taşınır. Rustikte değer aynen; diğerlerinde `NULL`.
2. **`Pricing.unit?: FabricUnit`.** Anlam: rustikte bugünkü gibi. Diğer ürünlerde alan yoksa ya da `NULL` ise ürünün varsayılan birimi; yalnız varsayılandan farklıysa dolu. Eski kayıtlar böylece hiç değişmez.
3. `layerQuantityUnit`: rustik bugünkü gibi; diğerleri `pricing.unit ?? quantityUnit(type)`. Yeni saf yardımcı `usesDefaultUnit(layer)`: rustikte `true` sayılmaz, rustik kendi kuralıyla kalır.
4. `rows.ts`: yazarken rustik bugünkü gibi, diğerleri `pricing.unit ?? null`. Okurken diğerlerinde `NULL` ise alan eklenmez.

### R2 · Katalog
1. `allowedUnits`: Kumaş `['mt','m2','adet']`, Mekanik `['m2','mt','adet']`. İlk eleman formun varsayılanı. Duvar Kağıdı değişmez (m²), Yan Ürün ve Aksesuar değişmez.
2. `PricingModal` yeni kayıt ve düzenleme formu: `lockedUnit` yalnız rustikte (I2). Diğerlerinde birim seçilebilir, katalog ekranı ile ölçü ekranı aynı.
3. Seçici: rustik dışında birim süzmesi kalkar, grubun bütün kayıtları görünür (arama ve son kullanılanlar dahil). Listede kaydın birimi fiyatıyla okunur; okunmuyorsa ekle.

### R3 · Satır ve miktar
1. `setLayerFabric`: rustik dışında birim eşleşme koruması kalkar. Kayıt varsayılan birimdeyse `unit` alanı kaldırılır, farklıysa kopyalanır (birim fiyat gibi; sonradan katalogda değişse satır bozulmaz).
2. **Birim değişince eski miktar taşınmaz:** kayıt seçimi ya da kaldırılması satırın birimini değiştiriyorsa `quantityManual = false` ve miktar yeniden hesaplanır (varsayılan birimde öneri, diğerinde `null`). 2,40 m² hiçbir zaman 2,40 adet olmaz. Birim aynıysa bugünkü davranış. Rustik bugünkü gibi.
3. Kayıt kaldırılınca rustik dışında `unit` kalkar, satır varsayılan birime döner.
4. `suggestedQuantity`: rustik dışında varsayılandan farklı birimde `null`. `suggestedQuantityMissing`: `'quantity'`. `sameQuantityInputs` bütün dallarda birimi de karşılaştırır.
5. `quantityBoxState`: varsayılan dışı birim adet gibi davranır: etiket yok, "Önerilene dön" yok, boşken "Miktar girin". Rustikte `adet` davranışı aynen.
6. `PricingModal`: varsayılan dışı birimde pile seçimi gizlenir, saklı `pleatTypeId` silinmez. Kayıt seçilmemişse satır varsayılan birimdedir.
7. Birimi `layerQuantityUnit`tan okuyan yerler (panel, özet, teklif, föy, sözleşme eki) ekstra iş istemez; birimi tipten varsayan başka yer varsa düzelt ve §5'e yaz.
8. Hesap formülü aynı: `miktar × birim fiyat`. Yuvarlama, minimum, dönüşüm yok. Metraj toplamı gibi birime güvenen toplamlar farklı birimleri toplamaz.

## 3. Testler
1. Migration v17: satırlar, rustik birimi, ek kalemler korunur; `m2` yazılabilir; geçersiz değer reddedilir; ikinci migrate no-op; v16 yedeği açılır.
2. Kalıcılık gidiş-dönüş: varsayılan (alan yok), farklı birim, rustik.
3. Jaluzi + m² kayıt: öneri genişlik × yükseklik, `unit` yok.
4. Jaluzi + adet kayıt: `unit: 'adet'`, öneri `null`, miktar elle, tutar miktar × fiyat.
5. Tül + m² ya da adet kayıt: öneri yok, pile miktarı etkilemez.
6. m² → adet → m² geçişi: miktar taşınmaz, dönüşte öneri geri gelir. Elle miktar da birim değişince temizlenir, birim aynıysa korunur.
7. Kayıt kaldırma: varsayılana dönüş.
8. Rustik testleri aynen geçer.
9. Seçici: rustik dışında bütün birimler; rustikte yalnız mt.
10. `quantityBoxState`: varsayılan dışı birim.
11. Mevcut testleri yeni karara göre güncelle, gerekçesiz silme.

## 4. PM doğrulaması (dev yapmaz)
Release APK, v16 verisinin üstüne. Eski siparişler ve tutarlar aynı. Katalog ekranı ve ölçü ekranı formunda üç birim. Jaluziye adet kayıt: miktar boş, elle yaz, tutar doğru, özet ve PDF'te "adet". m² kayda dönüş. Tül + m² kayıt. Force-stop.

## 5. Dev notları
Commit'ler: R1 `6412dc4`, R2 `63b4a79`, R3 `99d7f0b`. Her commit öncesi `npx tsc --noEmit` temiz, `npx jest` tamamı geçti (son: 105 suite, 1716 test). Cihazda doğrulanmadı (PM'in işi, §4).

- **Migration v17** (`migrations.ts`): v15 desenine birebir. `rustik_attachments` VE `layer_addons` (ikisi de `product_layers`a FK) geçici tabloya alınıp silinir, tablo yeniden kurulur, geri konur; 23 sütunun hepsi adıyla taşınır, `idx_product_layers_window` yeniden yaratılır. Testte sütun kümesi/sırası ve her satır birebir karşılaştırıldı (silinmiş satırlar dahil), `foreign_key_check` boş, v16 yedeği `inspectBackup` + `restoreFromFile` ile açılıyor. Eski sürüm testlerindeki `toBe(16)` assert'leri 17 yapıldı (yalnız `persistence/` altındaki sürüm assert'leri).
- **`Pricing.unit` tipi** `RustikUnit`ten `QuantityUnit`e genişledi. `RustikUnit` tipi artık kullanılmıyor, silinmedi (contract kapsamı dışı; PM isterse temizler).
- **`quantityBoxState` imzası değişmedi.** Varsayılan dışı birimi ayırt etmek için yeni parametre eklemek yerine mevcut `missing === 'quantity'` sinyali kullanıldı (`suggestedQuantityMissing` rustik adet ve varsayılan dışı birim için `'quantity'` döner). Yani `unit === 'adet' || missing === 'quantity'`.
- **`sameQuantityInputs`**: rustik dışında bütün dallar için tek ön kontrol (`layerQuantityUnit(before) !== layerQuantityUnit(after)` → girdi aynı değil). Rustik kendi birim karşılaştırmasıyla kaldı.
- **Birim değişince** `setLayerFabric` (`pricingForFabric`) `quantity = null`, `quantityManual = false` yazar; sonra `updatePricing`in mevcut yeniden hesabı varsayılan birimde öneriyi yazar, diğerinde `null` bırakır. Birim aynıysa miktar ve elle/otomatik durum aynen. Kayıt kaldırılınca fiyat kalır (bugünkü gibi), `unit` kalkar.
- **Seçici** (`PricingModal`): rustik dışında `searchFabrics`/`recentFabrics` birim süzmesiz (`recentFabrics` birim parametresi `undefined` kabul eder). "Listede kaydın birimi fiyatıyla okunur" maddesi için ekledim: Renk/Varyant satırlarına ve Son Kullanılan kartlarına `670 TL / mt` (fiyat yoksa yalnız birim) yazılıyor (yeni küçük metin, `fabricPriceUnitText`). Düzeni cihazda görmedim; dar sütunda sığmazsa PM söylesin.
- **Birimi tipten varsayan başka yer bulunmadı.** Panel, özet (`summaryRow`), teklif/föy, sözleşme eki, `pricingRowModel`, `PricingModal`, `quantityFormula` hepsi zaten `layerQuantityUnit`ı okuyor. `rustikTally` yalnız rustikte ve `mt` olanları topluyor, farklı birimleri toplamıyor. Başka bir toplam miktar/metraj yok.
- **Açık gözlem:** `Pricing.unit` alanı `NULL` yazılan varsayılan birim için yok; ama katalogda bir kaydın birimi sonradan değişirse (kayıt düzenleme) eski satırlar kendi kopyasını korur (birim fiyat gibi), bilinçli. Katalogda `FabricFormBox` hâlâ düzenlemede kaydın birimini değiştirmeye izin veriyor; bu davranışa dokunulmadı.
