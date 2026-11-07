# Teslim Revize AN: Tür Farkı (Pizza Modeli) — Contract

**Tarih:** 2026-11-07 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AM. **Migration v23.** Paket yok. Kod `mobile/` altında.

Alt görev başına bir commit (`Teslim AN1: ...`, `AN2`, `AN3`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: sahibi ↔ PM beyin fırtınası 2026-11-07. Vault `perde-app-urun-anatomisi.md` (B2, B3). Perdecinin pizza örneği: klasik pizza 1000, Napoliten seçilirse +500. Bugünkü kod **tür fiyatını katalog fiyatının yerine koyuyor** (`pricingForVariant`): katalog 500 + tür 300 seçilince birim fiyat 300 oluyor, tür kaldırılınca 500'e dönüyor. Yeni model: **tür fiyatı katalog fiyatının üstüne eklenen fark, ayrı ek kalem satırı.**

## 1. Kararlar — KİLİTLİ

### Model
1. **Taban fiyat = katalog kaydı.** Tür seçimi katmanın `pricing.unitPrice` ve `pricing.unit` alanlarına **artık dokunmaz** (`pricingForVariant`taki fiyat/birim kopyası kalkar; `variantId` yazımı kalır).
2. **Tür farkı = ek kalem.** Yeni kaynak `source: 'variant'`. Katmanda en çok bir tane. Satırın alanları:
   - `name` = tür adı (jaluzi: `variant.name`; plise: tür etiketi, `OPTION_LABELS.pliseKind[kind]`).
   - `unit` = türün birimi, `unitPrice` = türün tutarı (seçim anında **kopyalanır**; Ayarlar'da sonradan değişse kalem değişmez).
   - `quantity`: tür birimi katmanın miktar birimine (`layerQuantityUnit`) eşitse katmanın `pricing.quantity`si; tür birimi `adet` ise `1`; başka durumda `null` (usta girer).
3. **Tutarı boş (`null`) ya da `0` olan tür ücretsizdir:** kalem açılmaz. Ücretliden ücretsize geçişte var olan `variant` kalemi silinir.
4. **Geçiş kuralı** (`syncDriveAddon` / `syncOptionAddons` deseni, yalnız değişime bakar):
   - Tür seçilince/değişince eski `variant` kalemi silinir, yeni tür ücretliyse taze kalem açılır.
   - Tür kaldırılınca `variant` kalemi silinir.
   - Tür değişmediyse kalem olduğu gibi kalır: ustanın sildiği fark kalemi ilgisiz bir değişiklikle geri gelmez; ustanın düzelttiği miktar/fiyat korunur.
5. **Miktar takibi:** katmanın `pricing.quantity`si `q0`'dan `q1`'e değişince (otomatik öneri ya da elle), `variant` kaleminin birimi katmanın birimine eşit **ve** miktarı `q0`'a eşitse `q1` olur. Değilse (usta elle düzeltmiş) dokunulmaz. Toplama kalemindeki "eski değere eşitse güncelle" kuralının aynısı. Tek saf fonksiyonda; fiyat/miktar yazan her store yolu onu çağırır (dev bütün yolları bulur: `updatePricing`, `recomputeWindowQuantities`, elle miktar, birim değişimi).
6. Fark kalemi **katmanın ek kalemlerinin en başında** durur (özet ve teklifte perde satırının hemen altı). Toplamlara bugünkü ek kalemler gibi girer: `layerTotal`, liste toplamı, iskonto. Para zinciri değişmez.
7. **Eski siparişler dönüşmez.** Yüklemede, migration'da, açılışta hiçbir katmana `variant` kalemi eklenmez. Eskiden tür seçilmiş katmanın `unitPrice`ı (tür fiyatıyla ezilmiş hali) olduğu gibi kalır. Usta eski bir siparişte türü yeniden seçerse yeni kural işler, birim fiyata yine dokunulmaz.

### Hangi ürünler
8. `VARIANT_PRODUCT_TYPES` = `['jaluzi', 'plise']`.
9. **Jaluzi:** tür listesi perdecinin (bugünkü gibi ekle, adını değiştir, kaldır = arşiv). Seçim **Katalog ve fiyat penceresinde** ("1 · Tür" bölümü kalır). Seçim `pricing.variantId`'ye yazılır.
10. **Plise:** tür listesi **koddan** (`PliseKind`, 6 tür: Vidalı, Yapışkanlı, Slim, Çiftli Sistem, Kancalı, Portray). Perdeci yalnız **birim ve tutar** girer, ekleyemez, silemez, adını değiştiremez. Çünkü tür çizimi değiştiriyor (Çiftli Sistem iki bölme kurar). Seçim bugünkü gibi **ölçü ekranındaki seçeneklerde** (`options.kind`). Plisede fiyat penceresinde Tür bölümü yoktur, `variantId` kullanılmaz. Fark kalemi `kind` geçişinde açılır/silinir (madde 4, `syncOptionAddons`'un yanında, katman seçenekleri değişince çağrılan yol).
11. **Çiftli Sistem'de fark bir kez:** kalem yalnız çiftin ilk bölmesinde (`isPairStart`, `upper`) açılır, ikinci bölmede asla açılmaz. Miktar ilk bölmenin miktarını izler (AM'den beri iki bölmenin ölçüsü aynı).
12. **Plise tür fiyatlarının saklanması:** `product_variants` satırı, `product_type = 'plise'` ve yeni `option_key` (= `PliseKind` değeri) ile. **SQL'de hazır satır eklenmez.** Liste koddan gelir; satır, perdeci o türe ilk kez birim/tutar girince oluşur (upsert). Satırı olmayan tür: birim `m2`, tutar boş = ücretsiz. Böylece eski yedekten geri yükleme de bozulmaz.

### Ekranlar
13. **Ayarlar'a yeni sekme "Türler"** (`settingsTabList.ts`, Pile Türleri'nin yanında). Üstte ürün seçimi: **Jaluzi | Plise** (çip ya da seçim kutusu, mevcut desene uyan). Altında tek tablo, satır başına:
    - **Ad:** jaluzide düzenlenebilir metin, plisede sabit yazı.
    - **Birim:** satır üzerinde seçim kutusu (mt / m² / adet).
    - **Tutar:** satır üzerinde metin girişi, `parseNum` (virgül), boş = `null` = ücretsiz. Ayrıştırılamayan metin sessizce `null`a düşmez: satırın altında hata, kaydedilmez.
    - Jaluzide altta **"+ Tür Ekle"** ve satır menüsünde **Kaldır** (arşiv, bugünkü onay metniyle). Plisede ikisi de yok.
    - Jaluzi sırası bugünkü kural (en yeni üstte). Plise sırası koddaki sıra.
    - Ad tekrarı kuralı bugünkü `validateProductVariant` ile.
    - Kaydetme anı (odak kaybı / onay) dev'in seçimi, mevcut Ayarlar kartlarındaki desene uysun. Esnek yerleşim (kural 7), piksel sabiti yok.
14. **Katalog ekranından "Türler" sekmesi kalkar** (`CatalogTab` `'variants'`, `VariantsPanel`). Kullanılmayan bileşen silinir; `ProductVariantFormBox` fiyat penceresindeki "+ Yeni Tür" için gerekiyorsa kalır.
15. **Fiyat penceresi, jaluzi "1 · Tür" bölümü:** çipte tür adı ve fark metni: ücretliyse `+500 TL/m²` (birim etiketiyle), ücretsizse `Ücretsiz`. Bölümün altında bir satır açıklama: "Tür farkı katalog fiyatına eklenir." "+ Yeni Tür" kalır.

### Belgeler
16. **Müşteri teklifi:** fark kalemi bugünkü ek kalemler gibi ayrı satır basılır.
17. **İmalat föyü:** `source: 'variant'` kalemleri **basılmaz** (föyde fiyat yok, tür adı zaten satırın ürün alanında: `layerFabricLines` jaluzide tür adı + katalog; plisede seçenek özeti). Föyün satır sayısı garantisi (`buildOrderDocument`) buna göre güncellenir.
18. Sipariş Özeti ve ölçü ekranındaki ek kalem bölümü (`LayerAddonsSection`): fark kalemi diğer ek kalemler gibi görünür, düzenlenir, silinir, durum çipi alır.

### Kataloğa da kaydet (AN3)
19. `LineItemFormBox` (ek kalem ve aksesuar formu, tek yer): kalem **katalogdan seçilmeden** elle yazılıyorsa formda **"Kataloğa da kaydet"** kutusu görünür, **varsayılan kapalı**.
20. Kutu açılınca katalog kaydının zorunlu alanları görünür: **Marka*** (Ad ile ön dolu) ve **Model***. Kaydet'te forma göre katalog kaydı açılır: grup formun `category`si (ek kalem `side_product`, aksesuar `accessory`), birim ve birim fiyat formdan. Kalemin adı yeni kaydın `fabricLabel`ı olur (katalogdan seçilmiş kalemle aynı biçim).
21. Aynı kayıt zaten varsa (`findDuplicateFabric`) kayıt açılmaz, kutunun altında `DUPLICATE_FABRIC_ERROR`, Kaydet pasif. Düzenleme kipinde (var olan kalem) kutu görünmez.

### Para alanında binlik ayraç (AN5, PM denetimi 2026-11-07, sahibi onayı)
PM bulgusu: `parseNum("1.250")` = `1.25`. Perdeci fiyat alanına alışkanlıkla "1.250" yazarsa **1,25 TL sessizce kaydediliyor.** `"1.250,50"` de reddediliyor.
22. Yeni `parseMoney(text)` (`domain/measurement.ts` yanında ya da `domain/money.ts`, ad dev'in seçimi). **Türkçe biçim: nokta binlik, virgül ondalık.**
    - Geçerli: `1250` · `1250,5` · `1.250` · `1.250,50` · `12.500.000` · `0`.
    - Nokta yalnız **üçlü grupları** ayırabilir (`^\d{1,3}(\.\d{3})+(,\d+)?$` ya da noktasız `^\d+(,\d+)?$`). `12.5`, `1.25`, `1.2500`, `1,250.5` → `null` (hata gösterilir, sessizce başka sayıya dönmez).
    - Boş / yalnız boşluk → `null`; negatif → `null`; asla `NaN`. `parseNum`'ın sözleşme dili ve testleri örnek alınır.
23. **TL tutarı okuyan her alan** `parseNum` yerine `parseMoney` kullanır: katalog kaydı birim fiyatı (`buildFabricInput`), tür tutarı (`validateProductVariant`, plise satır kaydı), kalem birim fiyatı (`orderSummary.ts` kalem formu: ek kalem + aksesuar). Varsa başka TL girişi (iskonto tutarı, kapora) dev tarar; tuş takımından geliyorsa ve nokta üretemiyorsa dokunulmaz, raporda yazılır.
24. **Ölçü, miktar, pile katsayısı `parseNum`'da kalır** (santim, metre, m², katsayı; binlik yok). `parseNum` değişmez.
25. Form metnine geri yazım (`priceToText`) bugünkü gibi noktasız kalır (`1250`, `6,5`); bu turda biçim değişmez.

### Emülatör bulguları (AN6, PM doğrulaması 2026-11-07, sahibi onayı)
PM emülatörde release APK ile §5'in 1–3. adımlarını geçirdi (Ayarlar → Türler, binlik ayraç, pizza senaryosu, miktar takibi, Özet toplamı). Dört düzeltme:
26. **Satır adı (madde 17'deki "`layerFabricLines` değişmez" notu geri alınır).** Pizza modelinde ürünün kimliği katalog kaydıdır. `layerFabricLines`: `name` = katalog kaydının etiketi (kayıt yoksa `null` → "Kayıt seçilmedi"), `sub` = tür adı (jaluzide `variantId`'nin adı; yoksa `null`). Özet, hızlı ürün menüsü, teklif ve föy aynı fonksiyondan okur, hepsi birlikte düzelir. Bugün Özet'te ana satır ve fark satırı ikisi de "Kumas Picasso" yazıyor.
27. **Fark kaleminin adı** yeni açılışta `"<tür adı> farkı"` (ör. "Kumas Picasso farkı", "Slim farkı"). Var olan kalemlerin adı değişmez (eski veri dönüşmez).
28. **Perde toplamı görünür olur.** Fiyat penceresinin alt satırı (bugün `2,00 m² × 950 TL = 1.900 TL`) ve hızlı ürün menüsündeki "Fiyat Gir" kartı, katmanda tutarlı ek kalem varsa ek kalemler dahil toplamı (`layerTotal`) da gösterir; örnek biçim: `2,00 m² × 950 TL = 1.900 TL · Ek kalemlerle 4.400 TL`. Ek kalem yoksa bugünkü satır aynen. Biçim metni dev'in seçimi, iki yerde aynı yardımcıdan.
29. **Klavye alanı kapatıyor:** Ayarlar → Türler'de tutar/ad alanına dokununca açılan klavye alanın üstüne biniyor, yazılan görünmüyor. Odaklanan alan klavyenin üstünde kalacak şekilde sayfa kayar (Ayarlar ekranındaki mevcut kaydırma kabında; projede var olan bir desen varsa o, yoksa RN'nin `KeyboardAvoidingView`/`automaticallyAdjustKeyboardInsets` ya da odakta `scrollTo`; paket eklenmez).
30. **Küçükler:** (a) Tutar ayrıştırma hatası "Fiyat geçerli bir sayı olmalı" yerine: `Geçersiz tutar. Ondalık için virgül kullanın (12,5).` — `parseMoney`'den geçen bütün TL alanlarında aynı metin. (b) Türler satırında birim etiketi ("TL / mt", "TL / adet") genişliği değişince tutar kutusu daralıyor; etiket sütunu oranla sabit genişlikte olsun, kutular hizalı kalsın (piksel sabiti yok). (c) Birim seçici üç çip olarak kalır (PM kararı, sahibi itiraz etmedi).

## 2. Migration v23
- `layer_addons`: `source` CHECK'ine `'variant'` eklenir. SQLite CHECK değişmediği için tablo yeniden kurulur (önceki rebuild deseni, `layer_addons_new`, indeks dahil).
- `product_variants`: `ALTER TABLE ... ADD COLUMN option_key TEXT` (`NULL` = perdecinin serbest türü).
- **Sahibi kararı (2026-11-07):** `UPDATE product_variants SET unit_price = NULL WHERE product_type = 'jaluzi'`. Eski tam fiyat yeni modelde fark anlamına geçeceği için boşaltılır; ad ve birim kalır. Perdeci farkları baştan girer. **Siparişlerdeki katmanlara dokunulmaz** (madde 7).
- Satır eşlemesi (`rows.ts`), `diff.ts`, `loadAll.ts`, yedek dışa/içe aktarma: yeni alan ve kaynak değeri taşınır. Eski şemalı yedeğin geri yüklenmesi migration'dan geçiyorsa doğrula, geçmiyorsa eksik `option_key` `null` okunur. **Varsayma, kodu oku ve testle.**

## 3. Alt görevler
- **AN1** domain + migration v23 + store: madde 1–12, 17. Saf kurallar `domain/` altında (`layerAddons.ts` yanına ya da içine), store yalnız çağırır.
- **AN2** arayüz: madde 13–15, 18. Ayarlar → Türler, Katalog'dan Türler sekmesinin kalkması, fiyat penceresi çip metni.
- **AN3** "Kataloğa da kaydet": madde 19–21.

### Dev notları
- **AN1 domain** (`domain/layerAddons.ts`): `variantAddonFor` (tür + katman -> kalem alanları; ücretsiz/satırsız = `null`), `syncVariantAddon` (geçiş kuralı, `syncDriveAddon` deseni), `withVariantSelected` (jaluzi `pricing.variantId` yazımı, fiyat/birime dokunmaz; yalnız jaluzi türü kabul eder), `followVariantQuantity` / `followVariantQuantities` (miktar takibi). Plise tarafı `applyOptionsPatch(layers, id, patch, variants)` dördüncü parametreyle (`layerOptions.ts`: tek plise, tek -> Çiftli, Çiftli -> tek çıkışı). Çiftli Sistem'in alt bölmesi `variantKey`de `null` anahtar taşır, kalem yalnız `upper`da.
- **Miktar takibi tek yerde:** `store/measurement/roomTree.ts` `updateSelectedOrderRooms` her çağrının sonunda `followVariantQuantities(önce, sonra)` çalıştırır; katman miktarı yazan bütün yollar (elle miktar, öneriye dön, ölçü, parça genişliği, birim değişimi, kumaş seçimi) buradan geçtiği için tek çağrı yeri yeterli. Referansı değişmeyen pencere/katmana bakılmaz; hiçbir şey değişmediyse aynı dizi döner. Açılışta karşılaştırma yok (eski veri dönüşmez).
- **`pricingForVariant` silindi.** `setLayerFabric`teki "tür seçiliyken kayıt yalnız bilgidir" dalı da kalktı (madde 1'in doğal sonucu): artık tür seçiliyken katalog kaydı seçmek birim fiyatı kayıttan yazar. Eski testler (`productVariant.test.ts`, `productVariantPersistence.test.ts`) yeni kurala göre güncellendi, silinmedi; yeni testler `store/variantAddon.test.ts` (jaluzi, plise, belgeler, eski veri, kilit), `persistence/migrationV23.test.ts`.
- **Katalog modeli:** `ProductVariant.optionKey` (`string | null`). `VARIANT_PRODUCT_TYPES = ['jaluzi', 'plise']`; `hasProductVariants` ikisini kapsar, fiyat penceresi "Tür" bölümü için ayrı `hasVariantPicker` (yalnız jaluzi). `activeVariantsOf` yalnız `optionKey === null` (serbest) türleri döner, plise satırları jaluzi listesine karışmaz. Plise satırı `findPliseKindVariant(variants, kind)`; yazım `catalogStore.setPliseKindPrice(kind, priceText, unit)` (upsert; satır yokken birim m² + tutar boş ise satır açılmaz). `PLISE_KINDS` listesi `productOptions.ts`te (sıra: Vidalı, Yapışkanlı, Slim, Çiftli Sistem, Kancalı, Portray).
- **Migration v23:** `layer_addons` yeniden kurulur (`source` CHECK'ine `'variant'`; `supply_status` v22'den dahil, sütun sırası değişti ama kod adla okur/yazar), `product_variants.option_key`, jaluzi tür fiyatları `NULL`. **Doğrulandı:** v22 şemalı yedek `inspectBackup` içinde `migrate`den geçip v23e çıkıyor, `restoreFromFile` ile geri yüklenince `option_key` `NULL`, `foreign_key_check` temiz (testli). Eski yedekte çakışma/varsayım sorunu çıkmadı. Mevcut `toBe(22)` sürüm beklentileri `23`e çekildi (migration ve yedek test dosyaları, yalnız sayı).
- **Belgeler:** föy modelinde `source: 'variant'` satırı basılmaz (`document.ts` `VARIANT_FEE_LINES` WeakSet, `addonLines` işaretler, föy `filter` ile eler; belge satır tipi değişmedi). Teklifte ayrı satır; dahil olmayan (bilgi) bölümünde de diğer ek kalemler gibi görünür. Sipariş Özeti / `LayerAddonsSection` kaynağa bakmıyor, fark kalemi diğer ek kalemlerle aynı görünür ve düzenlenir (maddeler 6, 18 ek kod gerektirmedi).
- **AN2 arayüz:** Ayarlar sekme listesine `variants` ("Türler", Pile Türleri'nin yanında); kart `settings/VariantTypesCard.tsx` (Jaluzi | Plise ürün seçimi, satırda Ad · Birim çipleri · Tutar, jaluzide "+ Tür Ekle" + ⋮ Kaldır, plisede sabit ad ve ⋮ yok). **Kaydetme anı:** ad/tutar alanından çıkınca (`onEndEditing`) ve birim seçilince; mantık `settings/variantRowSave.ts` (saf, testli). Hata satırın altında, kayıt yapılmaz. Tutar `parseNum`dan geçer: **binlik noktası kabul edilmez** ("1.250,5" geçersiz, "1250,5" geçerli), mevcut kural. Katalog'dan Türler sekmesi, `VariantsPanel`, `CatalogTab`, `VARIANTS_TAB_LABEL`, `variantsSummary` silindi. `ProductVariantFormBox` ("+ Yeni Tür" ve "+ Tür Ekle" için) kaldı, tutar etiketi "Tür farkı (TL / birim)" oldu. Fiyat penceresi çipi `variantDiffText` ("+500 TL/m²" / "Ücretsiz"), altında "Tür farkı katalog fiyatına eklenir.".
- **AN3:** `LineItemFormBox`ta onay kutusu yalnız yeni kalemde (`initial === null`) ve katalogdan seçilmemişken görünür; katalogdan seçilen adı elle değiştirmek kutuyu geri getirir. Mantık saf `buildLineItemCatalogSave` (`domain/catalog.ts`): grup formun `category`si, Marka/Model zorunlu, `findDuplicateFabric` -> `DUPLICATE_FABRIC_ERROR`, kalem adı = `fabricLabel`. Kaydet'te önce `addFabric` sonra kalem (`markFabricUsed` ile "Son Kullanılanlar"a girer). Marka onay kutusu açılınca Ad ile ön dolar (alan boşsa).
- **Dikkat / not:** (1) Kalem, katman miktarı henüz yokken (ölçü girilmemiş) açılırsa miktarı `null` olur; ölçü girilince `null === null` kuralıyla katmanı izler. (2) Plise satırı olmayan tür ücretsiz sayılır; perdeci tutarı sonradan silerse satır kalır, `unit_price NULL`. (3) Eski siparişte tür yeniden seçilince (aynı tür no-op) yalnız FARKLI türe geçişte kalem açılır; aynı türü yeniden seçmek kalem açmaz. (4) Contract'ta "bütün yolları bulur" denen miktar yazım yollarının hepsi `updateSelectedOrderRooms`tan geçiyor; ayrıca elle dolaşan yol bulunmadı.
- **AN4 (PM düzeltmesi, tür listesi ürün tipinden bağımsız):** `domain/catalog.ts` tek kaynak: `FREE_LIST_VARIANT_TYPES` (perdecinin listesi, seçim fiyat penceresinde; bugün `['jaluzi']`), `CODE_LIST_VARIANT_TYPES` (`optionKey`li, bugün `['plise']`), `VARIANT_PRODUCT_TYPES` ikisinin birleşimi. `hasVariantPicker`, `variantKey`, `variantAddonFor`, `syncVariantAddon`, `withVariantSelected` sabiti kullanır (son parametre `freeTypes`, varsayılan sabit; testler tül'ü varsayımsal verir). `withVariantSelected` türün `productType`'ı katmanın `type`'ına eşit olmalı. Ayarlar kartı ürün çiplerini `VARIANT_PRODUCT_TYPES` + `productTypeLabel`'dan çizer, serbest listeli tipte tipten bağımsız `FreeListRows`. **Yeni serbest listeli ürün (ör. tül): `FREE_LIST_VARIANT_TYPES` sabitine tek satır.** Davranış değişmedi, tül EKLENMEDİ.
- **AN5 (binlik ayraç):** `parseMoney` `domain/measurement.ts`te (`parseNum` yanında, `parseNum` değişmedi): regex `^(\d+|\d{1,3}(\.\d{3})+)(,\d+)?$`, boş/negatif/belirsiz (`12.5`, `1.25`, `1.2500`, `1,250.5`) `null`. `parseMoney`ye geçen TL alanları: `buildFabricInput` (katalog birim fiyatı; `buildLineItemCatalogSave` da bunu kullanır), `validateProductVariant` (tür tutarı; jaluzi satırı, plise `setPliseKindPrice`, `ProductVariantFormBox` hep buradan), `buildOrderItemInput` (ek kalem + aksesuar birim fiyatı; miktarı `parseNum` kalır). `priceToText` aynı (noktasız). **İskonto tutarı / kapora:** kodda `TextInput` ile TL ayrıştıran yer yok, `NumericKeypad`ten sayı olarak (nokta/binlik üretmeden) geliyor; dokunulmadı. Eski `variantRowSave` testindeki '1250,5' bu turda '1.250,5' oldu. Testler: `domain/parseMoney.test.ts`.
- **AN6 (emülatör bulguları):** (26) `layerFabricLines`: `name` = kayıt etiketi (yoksa `null`), `sub` = tür adı; Özet, hızlı menü, teklif, föy aynı fonksiyondan; eski testler (`productVariant.test.ts`, `variantAddon.test.ts`, `productVariantPersistence.test.ts`) yeni kurala göre güncellendi. (27) `variantAddonFor` kalem adı `"<tür adı> farkı"` (yalnız yeni açılan; var olan kalemler değişmez). (28) `pricing.ts` `withAddonsTotalText(base, layer)`: tutarlı ek kalem varsa `... · Ek kalemlerle 4.400 TL`; fiyat penceresi alt şeridi ve `pricingRowModel.amountLineWithAddons` (hızlı menü "Fiyat Gir" kartı) bunu kullanır; sağ panel satırı (`amountLine`) değişmedi. (29) **Yöntem:** yeni `components/shared/useKeyboardReveal.ts` (FormModal'daki odaklı alanı kaydırma mantığı olduğu gibi çıkarıldı, FormModal artık onu kullanıyor, davranışı aynı; klavye açılınca ek olarak bir kez `revealSoon`). `SettingsScreen` kökünün `paddingBottom`ı klavye yüksekliği (kap klavyenin üstünde biter, kenardan kenara pencerede sistem küçültmüyor) + `ScrollView`e `scrollProps` + `keyboardShouldPersistTaps="handled"`; odaklı alan etiketiyle birlikte `scrollTo` ile görünür kalır. Paket yok. Emülatörde doğrulanmadı. (30a) `MONEY_PARSE_ERROR` ("Geçersiz tutar. Ondalık için virgül kullanın (12,5).") ve `moneyTextError`; `validateProductVariant` bunu döner, Kumaş formu ve ek kalem/aksesuar formunun fiyat alanı altında da görünür. (30b) Türler satırında birim etiketi ekran genişliğinin %8'i oranında sabit genişlikli sütun (`UNIT_LABEL_WIDTH_RATIO`). Testler: `domain/an6.test.ts`.
- Sapma yok. Jest 2089 -> 2170, tsc temiz.

## 4. Testler
- **Fark kalemi (jaluzi):** ücretli tür seçimi kalem açar (ad, birim, fiyat kopyası, miktar = katman miktarı); `unitPrice` değişmez; tür değişimi kalemi değiştirir; kaldırma siler; ücretsiz (`null` ve `0`) kalem açmaz; ücretliden ücretsize geçiş siler; ustanın sildiği kalem ilgisiz değişiklikte geri gelmez.
- **Birim:** tür `m2` ↔ katman `m2` → katman miktarı; tür `adet` → 1; tür `mt` ↔ katman `m2` → `null`.
- **Miktar takibi:** otomatik öneri değişince kalem izler; ustanın düzelttiği miktar korunur; birim farklıysa dokunulmaz.
- **Plise:** ücretli `kind` seçimi kalem açar, değişim değiştirir, ücretsiz türe geçiş siler; satırı olmayan tür ücretsiz; **Çiftli Sistem'de yalnız `upper`da tek kalem**; tek geri al adımı.
- **Toplamlar:** `layerTotal`, liste toplamı, iskonto fark kalemini içerir.
- **Belgeler:** teklif fark satırını basar; föy basmaz; föy/teklif satır sayısı garantisi testleri güncel.
- **Eski veri:** `variantId`'li eski katman yüklenince kalem eklenmez, `unitPrice` aynı.
- **Migration v23:** `variant` kaynaklı kalem yazılıp okunur; eski kalemler korunur; jaluzi tür fiyatları `NULL`, ad/birim aynı; diğer `product_type` satırları etkilenmez; `option_key` gidiş-dönüş.
- **Ayarlar:** plise satırı ilk girişte upsert (ikinci girişte yeni satır açmaz); geçersiz tutar kaydedilmez; jaluzi ad tekrarı reddedilir. Sekme listesi testi güncel.
- **AN3:** kutu kapalıyken katalog değişmez; açıkken doğru grupta kayıt + kalem adı `fabricLabel`; tekrar kaydı engellenir; katalogdan seçilmiş kalemde ve düzenlemede kutu yok. (RN render test yapısı yoksa saf yardımcıyla.)
- Kilitli siparişte bütün yeni yollar no-op.

## 5. PM doğrulaması (emülatör, release APK, 1.0.11 üstüne yükseltme)
1. Yükseltme sonrası: Katalog'da Türler sekmesi yok; Ayarlar → Türler → Jaluzi'de eski türler, tutarlar boş. Force-stop → aç: aynı.
2. Jaluzi türüne `500` (m²) gir. Jaluziye katalog kaydı (1000 TL/m²) seç, 120 × 200: birim fiyat 1.000, miktar 2,4. Türü seç: birim fiyat **hâlâ 1.000**, altında "Kumaş Picasso · 2,4 m² × 500 = 1.200". Türü kaldır: kalem gider, fiyat 1.000.
3. Ölçüyü 150 × 200 yap: fark miktarı 3,0'a gider. Fark miktarını elle 2 yap, ölçüyü değiştir: 2 kalır.
4. Ayarlar → Türler → Plise: Slim `400` adet, Çiftli `250` m². Plisede Slim seç: "Slim · 1 adet × 400". Vidalı'ya geç: kalem gider. Çiftli Sistem: yalnız üst bölmede tek kalem.
5. Sipariş Özeti, liste toplamı farkı içeriyor; teklif PDF'inde fark satırı var, föyde yok.
6. Ek kalem formunda elle "Korniş montajı" yaz, Kataloğa da kaydet: Marka/Model doldur, kaydet. Katalog → Yan Ürün'de kayıt var; yeni bir perdede Katalogdan Seç'te çıkıyor.
7. Eski bir siparişin (1.0.11 verisi) tutarları değişmedi. Force-stop → aç.
