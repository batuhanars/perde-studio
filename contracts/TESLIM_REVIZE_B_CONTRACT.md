# Teslim Revizeleri B: Çift Tül, Tül Ölçüsü, Rüstik Ürünü, Zincir Yönü, Siparişe Dahil — Contract

**Tarih:** 2026-10-20 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** 2026-10-20 teslim revizeleri (sahibi aktardı, perdeci isteği) ve iki gerçek sipariş kağıdı (sahibinin WhatsApp görselleri, PM analizi hafızada).
**Önce:** `TESLIM_REVIZE_A_CONTRACT.md` bitmiş ve commit edilmiş olmalı. A migration **v10**'u kullanır, bu tur **v11**'dir.
**Sonra:** Tur C. Tül ve güneşlik şeritleri, fon kıvrımı, tuvalde zincir işareti, "dahil değil" ürünün soluk çizimi ve PDF çiziminin tuvalle birebir olması C'nin işi. Bu tur veriyi, paneli, özeti ve belge **satırlarını** kurar.

**Sahibi kararları (2026-10-20):**
- Bir pencereye **sınırsız tül** eklenebilir. Pencere başına tek tül kuralı (`hasTul`, §2a/2) kalkar.
- Tülün ölçüsü pencereden gelir; perdeci değiştirebilir. **Yükseklik yalnız sol ve sağ yükseklik eşitse** gelir, değilse boş kalır, elle girilir.
- ~~Tülde de rüstik, fondaki gibi var/yok anahtarıyla.~~ **Değişti (2026-10-20, sahibi onayı): rüstik ayrı bir ürün tipi `rustik`.** Rüstik perdenin değil pencerenin kornisi: tül de fon da aynı rüstiğe asılır. Pencere başına bir tane; ölçüsü uzunluk (ön değer pencere toplamı); fiyatı katalogdan metre fiyatıyla. Perdeci teslim günü rüstiğe fiyat giremediğini sordu; kağıtta da ayrı fiyat satırı (`Rüstik = Valens-Karaca-Antrasit 2850 TL × 7 mt`). Fondaki `hasRustik` anahtarı kalkar. Toplama ve kapama aksesuar kalemi olarak kalır.
- Stor, plise ve jaluzide **zincir yönü**: Sol / Sağ. İsteğe bağlı.
- Ürün başına **"Siparişe dahil"** anahtarı. Kapalı ürünün fiyatı görünür ama toplama girmez. Teklifte en altta "Bilgi için fiyat" bölümünde çıkar; föye ve sözleşmeye basılmaz.
- Sağ panelde **en yeni ürün üstte** görünür.

**🔴 Tablette gerçek veri var.** Migration mevcut kaydı bozmaz. v9 ve v10 yedekleri v11'e geri yüklenebilmeli.

Turlar sırayla: **B1** (veri + migration) → **B2** (çift tül + tül ölçüsü + rüstik + panel sırası) → **B3** (zincir) → **B4** (siparişe dahil). Her turun sonunda `npx tsc --noEmit` temiz, `npx jest` tamamı geçiyor, emülatörde denenmiş ve ayrı commit atılmış olur. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru, ham kontrol karakteri yazma.

## 1. Ne var, ne yok
**Var:** B-a … B-h aşağıda.
**Yok:**
- Katalogda ürün kategorisi (rüstik kumaşlarla aynı katalogda, marka · model · renk olarak durur; ayrım ileride).
- Rüstik miktarında yuvarlama ya da pay (kağıttaki "7 mt" gibi yuvarlamayı perdeci elle yapar; kural 4).
- Güneşlikte yükseklik ön değeri (yalnız tül istendi).
- Yeni çizim: şerit, kıvrım, zincir işareti, soluk çizim (Tur C). Bu turun tek tuval değişikliği B-d'deki rüstik noktalarının yeri.
- Özet ve PDF'te ürün sırasının değişmesi (panel sırası yalnız görünüm).
- Arşiv/silme (Tur D).

## 2. Kararlar: KİLİTLİ

### B1 · Veri

**B-a. Migration v11: `product_layers` yeniden kurulur.** SQLite'ta CHECK değiştirilemediği için v3'teki desen kullanılır: `_new` tablosu kurulur, veriler kopyalanır, eski tablo silinir, yenisi yeniden adlandırılır, indeks yeniden kurulur. Değişiklikler:
- `type` CHECK'ine `'rustik'` eklenir.
- **Rüstik dönüşümü:** `has_rustik = 1` olan (ve `deleted = 0`) en az bir fonu bulunan her pencereye **bir** rüstik satırı eklenir: yeni `id` SQL içinde **UUID v4 biçiminde** üretilir (uygulama `randomUUID` kullanıyor; `randomblob` ile 8-4-4-4-12 küçük harf, sürüm hanesi `4`, varyant hanesi `8`–`b`; biçimi bir testle doğrula), `type 'rustik'`, `sort_index` = penceredeki en büyük `sort_index + 1`, ölçü ve fiyat alanları `NULL`, `quantity_manual 0`, `included 1`, `updated_at` = migration anı. Pencerede iki rüstikli fon olsa da tek rüstik eklenir.
- Dönüşümden sonra **`has_rustik` sütunu yeni tabloya taşınmaz**, ilgili iki CHECK de kalkar.
- Yeni `chain_side TEXT CHECK (chain_side IN ('left', 'right'))` ve `CHECK (type IN ('stor', 'jaluzi', 'plise') OR chain_side IS NULL)`. Mevcut satırlar `NULL` alır.
- Yeni `included INTEGER NOT NULL DEFAULT 1 CHECK (included IN (0, 1))`. Mevcut satırlar `1` alır.
- Fiyat sütunları ve geri kalan bütün sütunlar ile CHECK'ler aynen taşınır. `deleted` satırları da taşınır.

Tiplerde:
- `ProductType`'a `'rustik'` eklenir (CLAUDE.md'deki esnaf terimi istisnası; CLAUDE.md'ye PM işler). Yeni `RustikLayer { id, type: 'rustik', width, pricing, note, included }`: yükseklik yok, `width` = uzunluk.
- `FonLayer.hasRustik` kalkar.
- `MechanicalLayer.chainSide: CurtainSide | null`
- Bütün katmanlarda `included: boolean`. Bunu `ProductLayer`'ın her üyesine ayrı ayrı ekleme; ortak bir taban tipe koy.

`rows.ts`, `loadAll`, persister ve yedek de güncellenir. Yeni katmanlar `included: true`, mekanikler `chainSide: null` ile doğar.

### B2 · Tül ve panel

**B-b. Çift tül.**
- `hasTul` ve onu kullanan engeller kalkar (`ProductPicker`: "Tül" hiç pasif olmaz; `productActions`: koşulsuz ekler).
- Etiketler güneşlikle aynı kurala geçer: pencerede tek tül varsa `Tül`, birden çok varsa `Tül 1`, `Tül 2` (`productLayerLabels`).
- `types.ts`'deki "en fazla bir tül" yorumları ve `GuneslikLayer`'daki "tülden farkı: bir pencerede birden çok olabilir" cümlesi düzeltilir.
- Fiyat, özet, belge ve arama katman başına çalıştığı için başka bir değişiklik gerekmemeli. Dev testle doğrular.

**B-c. Tül ölçüsü pencereden.**
- Yeni saf fonksiyon `effectiveTulHeight(layer, win)`: `layer.height ?? (leftHeight !== null && leftHeight === rightHeight ? leftHeight : null)`. Genişlik için bugünkü `effectiveWidth` kalır.
- **Saklanan değer değişmez:** boş alan `null` kalır, ön değer her seferinde hesaplanır. Pencere ölçüsü sonradan düzeltilirse tül de onu izler.
- Panelde tül çipi:
  - Elle girilmiş değer bugünkü gibi görünür.
  - Değer pencereden geliyorsa sayı **soluk metin rengiyle** görünür, altında küçük `pencereden` yazar (mevcut ikincil metin stili).
  - Hiçbiri yoksa bugünkü nötr `?`.
- Çipe dokununca tuş takımı açılış değeri olarak geçerli değeri gösterir. Kaydet elle değer yazar; Sil `null` yapar, yani ölçü yeniden pencereden gelir.
- Belge satırı (`docLine`) ve tuvaldeki tül ölçü yazısı geçerli genişliği ve yüksekliği basar. Fiyat yalnız genişliği kullanır; bu değişmez.

**B-d. Rüstik ürünü.**
- **Ekleme:** `PRODUCT_TYPES` sırası `Tül · Fon · Güneşlik · Rüstik · Stor · Jaluzi · Plise`, etiket `Rüstik`. Pencerede rüstik varsa seçicide `Rüstik` pasif (fon taraflarıyla aynı desen, `hasRustik(layers)` yardımcısı; eski `FonLayer.hasRustik` adıyla karışmasın diye adı `hasRustikLayer`).
- **Ölçü:** panel satırında yalnız **uzunluk** çipi, etiketi `Uzunluk`. İsteğe bağlı, eksik ölçü sayımına girmez (`isMeasuredProduct` false). Ön değer tüldeki gibi pencerenin toplam genişliği: `effectiveWidth` rüstiği de kabul eder; panelde B-c'deki `pencereden` gösterimi aynen kullanılır.
- **Fiyat:** birim `mt` (`quantityUnit`). Önerilen miktar `geçerli uzunluk / 100`; pay ve pile **yok** (pay kumaş payıdır). Fiyat penceresinde pile bölümü yok. Kumaş seçimi bölümünün başlığı `1 · Rüstik`, düğme `+ Yeni Rüstik` (aynı `FabricFormBox`, `allowedUnits: ['mt']`). `sameQuantityInputs` rüstikte geçerli uzunluğu karşılaştırır. Dosya başındaki formül yorumu güncellenir.
- **Fondan kalkan:** `ProductRow`'daki fon `Rüstik` anahtarı, `toggleRustik` eylemi, belge etiketindeki `Sol Fon · Rüstik` eki.
- **Belge ve özet satırı:** etiket `Rüstik`, kumaş sütunu katalog adı, genişlik sütunu uzunluk, yükseklik `—`, miktar `mt`.
- **Tuval:** rüstik noktaları artık rüstik ürününden çizilir: **pencere gövdesinin üst iki köşesinde**, bugünkü rüstik noktasıyla aynı çap ve renkte (`productLayerGeometry` + `ProductLayerShapes`). Kağıtta da böyle. Fonun üst köşelerine çizilen eski noktalar kalkar. Rüstik başka bir şekil çizmez; panelde ve tuval etiketinde `Rüstik` yazar.
- `included` rüstikte de geçerlidir (B-g).

**B-e. Panelde en yeni üstte.** Sağ panelin "Perdeler" listesi `productLayers`'ı **ters sırayla** çizer. Saklanan sıra, `sort_index`, numaralar (`Tül 1` eski olandır), tuvaldeki soldan sağa mekanik sırası, özet ve PDF değişmez. Yeni eklenen ürün panelin en üstünde görünür. Liste kaydırılıyorsa en üste kaydırılır.

### B3 · Zincir

**B-f. Zincir yönü.**
- Mekanik satırında (`ProductRow`) iki seçenekli bir seçici: `Zincir` etiketi, yanında `Sol` · `Sağ`. Seçili olana tekrar dokunmak seçimi kaldırır (`null`).
- Store eylemi `setLayerChainSide(windowId, layerId, side | null)`, kilit korumalı. Değer aynıysa no-op.
- Boş olması eksik ölçü değildir: `missing.ts` ve rozet değişmez.
- Belge satır etiketine eklenir: `Stor 1 · Cam 2 · Zincir Sağ`. Teklif ve föyde aynı etiket. Özet satırında da aynı ek görünür.
- Satır dar ekranda taşmamalı. Gerekirse seçici satırın ikinci sırasına iner. Dev mevcut satır düzenine uyar ve §6'ya yazar.

### B4 · Siparişe dahil

**B-g. Anahtar ve hesap.**
- Fiyat penceresinin (`PricingModal`) en üstünde `Siparişe dahil` anahtarı (`ToggleSwitch`), başlangıçta açık.
- Store eylemi `setLayerIncluded(windowId, layerId, included)`, kilit korumalı. Kilitliyken anahtar görünür ama değişmez.
- Kapalıyken panel satırında, özet satırında ve tuvaldeki etiketin yanında `Dahil değil` rozeti olur (mevcut nötr rozet stili; tuvalde yalnız yazı, soluk çizim Tur C'de).
- **Hesaptan çıkan her yer `included`'ı tek bir yardımcıyla okur** (`isIncluded(layer)`), filtre kopyalanmaz:
  - `orderMoney`: liste toplamına ve "fiyatı eksik" sayımına girmez.
  - `missing.ts`: eksik ölçü sayımına ve rozete girmez.
  - `orderWarningText` ve sipariş durum rozeti de aynı sayımdan beslenir.
  - Sözleşme anlık görüntüsü (`contract.ts`) ve imalat föyü (`document.ts` föy): **hiç yer almaz**. Pencerenin hiç dahil ürünü yoksa pencere, odanın da yoksa oda föyde çıkmaz.
  - `orderSummary` başlık metni ("Tül · 3 pencere") yalnız dahil ürünleri sayar.
- Arşiv araması dahil olmayanı da bulur (kayıt silinmedi).

**B-h. Özet ve teklif.**
- **Özet:** oda kartlarında yalnız dahil ürünler. Altlarına ayrı bir kart: başlık `SİPARİŞE DAHİL DEĞİL`, satırlar oda kartındaki satır düzeninde, `Oda · etiket` ön ekiyle, fiyatıyla. Kartın toplamı yok. Hiç dahil olmayan ürün yoksa kart çizilmez.
- **Teklif PDF'i:** ana bölüm yalnız dahil ürünler (oda/pencere elenmesi föydeki gibi). Tutar kutusundan ve sipariş notundan (A-e) sonra, en altta `BİLGİ İÇİN FİYAT (SİPARİŞE DAHİL DEĞİL)` bölümü: aynı satır biçimi, `Oda · etiket`, birim fiyat, tutar. Toplam satırı yok. Boşsa bölüm yok.
- **Pencere çizimi (PDF):** bu turda dahil olmayan mekanik çizimdeki adlardan çıkarılır (teklifte de föyde de). Tur C bunu soluk çizimle değiştirecek.

## 3. Testler (zorunlu)
1. **Migration v11:** v10 veritabanında: pencere A'da iki rüstikli fon + tül, pencere B'de rüstiksiz fon, pencere C'de silinmiş (`deleted 1`) rüstikli fon; ayrıca güneşlik ve stor, fiyat sütunları dolu. v11 sonrası: eski satırların değerleri aynı; A'da **tek** rüstik satırı (son sırada, ölçü/fiyat boş); B ve C'de rüstik yok; `has_rustik` sütunu yok; stor `chainSide null`; hepsi `included true`. CHECK: fonda `chain_side` dolu reddedilir. v9 ve v10 yedekleri v11'e geri yüklenir.
2. **Çift tül:** iki tül eklenir → `Tül 1` / `Tül 2`. Birini silince kalan `Tül`. Her birinin fiyatı ayrı, liste toplamı ikisinin toplamı.
3. **`effectiveTulHeight`:** sol = sağ = 250 → 250; 250 / 251 → `null`; biri `null` → `null`; elle 240 → 240. Pencere ölçüsü değişince ön değer izler; elle değer izlemez.
4. **Rüstik:** pencere başına tek (ikincisi eklenemez); uzunluk boşken pencere toplamı, elle değer izlemez; önerilen miktar `uzunluk / 100` mt, pile/pay yok; birim fiyatla toplam; eksik ölçü sayımına girmez; belge satırı `Rüstik` + uzunluk; fon etiketinde `· Rüstik` yok.
5. **Zincir:** seç, aynı seçeneğe dokununca kaldır, kilitliyken yazmaz, belge etiketinde `Zincir Sağ`, eksik sayımı değişmez.
6. **Dahil değil:** fiyatı dolu stor kapatılır → liste toplamı düşer, "fiyatı eksik" sayımı düşer, eksik ölçü sayımı düşer. Föy ve sözleşme görüntüsünde yok. Teklifte ana bölümde yok, bilgi bölümünde var. Özet modelinde ayrı grupta. Yalnız dahil olmayan ürünü olan pencere ve oda föyde yok. Kilitliyken anahtar yazmaz.
7. **Panel sırası:** görünüm sırası ters, saklanan sıra ve etiket numaraları aynı.

## 4. Emülatör
Scratchpad'e `rb-` önekli ekran görüntüleri:
- Eski sürümle (A sonrası APK) bir sipariş kurulur: rüstikli fon, tül, fiyatlı stor. Yeni APK üstüne kurulur, değerler aynı; pencerede `Rüstik` ürünü belirmiş, noktalar pencerenin üst köşelerinde.
- Rüstik: katalogdan `+ Yeni Rüstik` ile "Valens · Karaca · Antrasit" (mt) ekle, birim fiyat 2850 → uzunluk 364 iken önerilen 3,64 mt; elle 7 → tutar 19.950 ₺. İkinci rüstik eklenemiyor.
- Pencere sol = sağ = 250. Tül ekle → çipte soluk `250`, altında `pencereden`. Sağ yüksekliği 251 yap → `?`. Elle 245 gir → 245, artık izlemez. Sil → yeniden pencereden.
- İkinci tül → panelde en üstte `Tül 2`, altında `Tül 1`.
- Stor: Zincir Sağ → teklif ve föy satırında `Zincir Sağ`.
- Stor: Siparişe dahil kapalı → özette ayrı kart, toplam düşer. Teklifte en altta bilgi bölümü, föyde yok. Kilitle → anahtar değişmiyor.
- Dar pencere (`wm size`): mekanik satırı ve özet kartı taşmıyor.

## 5. PM doğrulaması
Tablet perdecide; doğrulama **emülatörde, release APK ile**. Eski APK + veri → yeni APK üstüne kurulur → veri aynı → §4 ölçülerek. Geçerse push. Tablete gönderim sahibi tarafından WhatsApp'tan APK ile yapılır (§ hafıza: aynı imza anahtarı, üstüne kurulum veriyi korur; öncesinde perdeciye Drive yedeği aldırılır).

### 5a. PM doğrulaması sonucu (2026-10-21)
Emülatörde release APK (`d7b8de2`), A+D verisi üstüne kurulum. **§4 geçti:** rüstik dönüşümü (fon rüstiği → `Rüstik` ürünü, 3,64 mt önerilen, noktalar üst köşelerde, ikinci rüstik pasif), çift tül (`Tül 1`/`Tül 2`, yeni üstte), tül yüksekliği 250/251 → `?`, zincir Sağ (özet, teklif ve bilgi bölümünde `Zincir Sağ`), siparişe dahil kapalı (eksik ölçü 4 → 2, liste toplamı 2.000 → 0 TL, özette ayrı kart, teklifte en altta bilgi bölümü, föyde yok, tuvalde `STOR · DAHİL DEĞİL`), kilitliyken fiyat penceresine ulaşılmıyor ve zincir yazmıyor, 4:3 dar ekranda mekanik satırı taşmıyor.

Ek bulgu B1-b (`d7b8de2`): v11'de eklenen rüstik satırının miktarı önerilen değerle doldu (pencere toplamı / 100; parça yok ya da `NULL` ise `NULL`).

### 5b. Düzeltme turu B5 (dev)
- **B5-a.** Özetteki `SİPARİŞE DAHİL DEĞİL` kartında etiket çipi kırpılıyor: `S1 · STOR 1 · ZİNCİR ...` (2560 genişlikte), dar ekranda `S1 · STOR 1 · Zİ...`. Zincir yönü bilgisi kayboluyor. Etiket tam görünmeli: çip satıra sığmazsa alt satıra kayar, `…` ile kesilmez. Oda kartındaki satırlar da aynı kurala uyar.
- **B5-b.** (sahibi, 2026-10-21) Pencereden gelen ön değerin altındaki `pencereden` yazısı kalkar. Gerekçe: tül eklenince ölçü zaten otomatik geliyor, usta isterse değiştiriyor; ek yazı gereksiz. Soluk sayı rengi kalır (elle girilenden ayırt etmek için). Bileşen tek: `MeasurementChip`. Rüstik uzunluğunda da kalkar (sahibi, §6).

### 5c. Düzeltme B6 (dev, 2026-10-21, sahibi emülatörde buldu)
- **B6.** Panel ürün satırının başlığında (`ProductRow.tsx`) etiket + `Dahil değil` rozeti + (mekanikte) konum yazısı + ⋮ + Kaldır tek satırda ve hiçbiri küçülmüyor: `GÜNEŞLİK 2` + `DAHİL DEĞİL` olunca Kaldır düğmesi kartın dışına taşıyor (2560 genişlikte ölçüldü). Çözüm: etiket, rozet ve konum yazısı `flex-1` + `flex-wrap` bir kapsayıcıda; ⋮ ve Kaldır sağda sabit, her zaman kartın içinde. Sığmayan öğe alt satıra iner, kesilmez. Dar ekranda (`wm size 2048x1536`) ve çok camlı pencerede `STOR 1 · DAHİL DEĞİL · Cam 2` durumunda da düğmeler kartta kalır.

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)
- ~~Rüstik fiyatlı ürün mü?~~ Cevaplandı (2026-10-20): evet, B-d.
- ~~B5-b rüstik uzunluğunda da `pencereden` kalkar mı?~~ Cevaplandı (2026-10-21, sahibi): evet, rüstikte de kalkar.
