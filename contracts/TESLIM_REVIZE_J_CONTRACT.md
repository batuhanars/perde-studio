# Teslim Revize J: Küçükler ve Perdeye Dokununca Modal — Contract

**Tarih:** 2026-11-03 · **PM:** Opus · **Dev:** Sonnet
**Önce:** `e61fe14`, sürüm 4 / 1.0.3. **Migration: v13.** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim J1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, sürüm artırmaz.** Satır sonlarını koru. Kod İngilizce, arayüz metni tam Türkçe.

Kaynak: sahibi ↔ perdeci (2026-11-03), vault `perde-app-gorusme-2026-11-03-usta.md`. Bu, dört turluk planın ilki.

## 1. Ne var, ne yok
**Var:** J1 ölçü kutusu kırpılması · J2 plisede zincir yok · J3 rustik hep açık · J4 sipariş tarihi elle · J5 aksesuar iskontoya dahil + migration v13 · J6 kare pencere · J7 perdeye dokununca modal.
**Yok:** katalog değişikliği · yeni ürün tipi · seçenekler · "Perde Ekle" adının değişmesi · fon sınırının kalkması · orta fon · yuvarlama ya da minimum ölçü kuralı.

## 2. Kararlar — KİLİTLİ

### J1 · Ölçü kutusu kırpılması
**PM bulgusu (emülatör):** D-C-D, 450 + 183 normal ölçüde kırpılmıyor. Sistem yazı boyutu uygulama açıkken 1.0 → 1.3 yapılınca bütün uygulamada aynı belirti çıkıyor: "Müşteriler" → "Müşterile", "Ayarlar" → "Ayarl". Metin ölçülen kutudan geniş çizilince son harf görünmeyen ikinci satıra düşüyor, kutuda boşluk kalıyor. Temiz açılışta 1.15'te oluşmuyor. Perdecinin tabletindeki tetikleyici kesin değil; iki katman birden kapatılır:
1. **Sistem yazı ölçeği uygulamayı etkilemez:** `AppText` `allowFontScaling={false}`. Ham `Text` ve `TextInput` kullanan her yer de (`rg "<Text|<TextInput" mobile/src`) aynı; ortak sarmalayıcı varsa orada. Gerekçe: dokunma hedefleri ve sığma hesapları sabit dp (`SLOT_DP` JSDoc'u yazı ölçeğini kapsam dışı sayıyor).
2. **Ölçü kutusu satıra bölünmez:** `MeasurementChip` sayısı `numberOfLines={1}`; kutunun `minWidth`i metinden türer. `src/theme/windowWidth.ts`te saf `chipMinWidth(text, numberSize)`: `max(CHIP_MIN_WIDTH, karakter sayısı × karakter dp + 18)`, karakter dp `lg` 14, `md` 11 (18 = `px-2` 2×8 + kenar 2×1). `getChipStyle` bunu kullanır. Tuvaldeki genişlik ve yükseklik kutuları aynı bileşenden geçer.
- Test: `chipMinWidth` (`?`, `183`, `888,5`, iki boyut).

### J2 · Plisede zincir yok
1. `src/domain/product.ts`te tek kural: `hasChain(type)` (`stor`, `jaluzi` evet; `plise` hayır) ve `effectiveChainSide(layer)`. Zincir okuyan her yer bunu kullanır: `chainSuffix`, `productLayerGeometry` yerleşimi, `document.ts` çizim kaynağı.
2. `ProductRow` plisede zincir satırını göstermez. `setLayerChainSide` plisede no-op.
3. Saklı `chain_side` değerlerine dokunulmaz, yalnız okunmaz. Eski plise satırında "Zincir" yazısı ve çizimi kalkar.
- Test: plise `chainSide` dolu olsa da ek yok, yerleşimde `null`, store no-op; stor aynen.

### J3 · Rustik hep açık
1. `ProductPicker`da Rustik hiç pasif olmaz; `canAddRustik` çağrılmaz, kullanılmıyorsa kaldırılır.
2. "Rustik · Perdeler" adımında `requireSelection` kalkar: seçim olmadan **Ekle** çalışır, rustik atamasız oluşur ("Rustik · perde seçilmemiş", H2/7 görünümü).
3. Penceredeki atanabilir perde yoksa çip yerine ikincil metin: **"Bu pencerede henüz perde yok. Rustiği sonra perdelere bağlayabilirsin."** Ekle etkin.
4. Bir perde en çok bir rustikte kuralı (H2/3) aynen; panelden sonradan atama aynen.
- Test: perdesiz pencereye `addRustik([])` rustik ekler; hepsi atanmışken de eklenir.

### J4 · Sipariş tarihi elle
1. Store: `setOrderDate(orderId, day)`, `day` `YYYY-MM-DD`. Saklanan biçim bugünkü gibi ISO an kalır: **yerel gün öğlen 12:00** (`new Date(y, m - 1, d, 12).toISOString()`), saat dilimi günü kaymasın. `patchOrder` düzeninde, `allowLocked` yok: **kilitli siparişte no-op.**
2. `SummaryTopBar`: Sipariş Tarihi kilitsizken dokununca tarih seçici açar, kilitliyken bugünkü salt okunur kutu. `DeliveryDateBox` genelleştirilir (`label`, `clearable`, `disabled`, erişilebilirlik etiketi), iki kopya yazılmaz. Sipariş tarihi temizlenemez (× yok, alan `NOT NULL`). Gelecek ya da geçmiş tarih engellenmez.
3. Sipariş numarası değişmez. Liste, arşiv süzgeci, PDF ve sözleşme tarihi `orderDate`ten okur, ek iş yok; kilit açılıp tarih değişirse imza zaten silinmiştir (S-g).
- Test: gün dönüşümü (gece yarısına yakın yerel saat kaymaz), kilitli no-op, `orderDay` yeni günü verir, sıralama yeni tarihi izler.

### J5 · Aksesuar iskontoya dahil + migration v13
**Eski siparişin tutarı değişmez.** Kilitli ve imzalı siparişler dahil bugün var olan her sipariş eski hesapla kalır.
1. **SCHEMA_V13:**
   ```sql
   ALTER TABLE orders ADD COLUMN discount_includes_items INTEGER NOT NULL DEFAULT 0 CHECK (discount_includes_items IN (0, 1));
   UPDATE windows SET canvas_y = canvas_y * 1.7 WHERE canvas_y <> 0;
   ```
   İkinci satır J6 içindir: pencereler uzayınca elle alt alta dizilmiş pencereler üst üste binmesin. Başka satıra dokunulmaz.
2. `Order.discountIncludesItems: boolean`, `rows.ts` okur ve yazar. Yeni sipariş `true`.
3. `orderMoney`, tek yerde:
   - `true`: `taban = listTotal + accessories`; yüzde doluysa `discount = taban × yüzde / 100` (kuruşa yuvarlı); `agreed = taban − discount`; `grandTotal = agreed`.
   - `false`: bugünkü kod aynen.
4. Satır sırası tek fonksiyonda (`orderMoneyRows` ya da eşdeğeri), `MoneyCard` ve `document.ts` onu okur:
   - `true`: Liste Toplamı · Aksesuar · İskonto · Genel Toplam · Alınan Kapora · Kalan. "Anlaşılan Tutar" satırı yok.
   - `false`: bugünkü sıra ve "Aksesuar (iskonto dışı)".
   `contract.ts` tutar satırları da aynı kaynağa uyar; imzalı anlık görüntü değişmez. Eski yorumlardaki "iskonto dışı" ifadesini güncelle.
- Test: `true` ve `false` için aynı girdiyle tutarlar; hediye (birim fiyat 0); fiyatı eksik aksesuar toplama girmez; migration v12→v13 eski siparişi `0` yapar, tutarı aynı bırakır, `canvas_y` 0 kalır ve 0.5 → 0.85 olur; kilitli sipariş satırları aynı.

### J6 · Kare pencere
Gövde yüksekliği genişliği izler, tavanı var. Yerleşim oranla kalır (kural 7).
1. `src/theme/windowWidth.ts`: `H0 = max(taban, min(çizim genişliği, baseBoxDp))`. `taban` bugünkü `baseBodyHeight` formülü; `çizim genişliği = baseBoxDp × windowWidthUnits(win, baseBoxDp) − 2 × HEIGHT_COLUMN_WIDTH`.
2. `windowFrameHeight`: `H0 × bodyHeightFactor(satır) + TOTAL_ROW_HEIGHT + LETTER_ROW_HEIGHT + NUMBER_ROW_HEIGHT + EDGE_STUB_HEIGHT + OUTLINE_STROKE / 2`. Çizim, isabet testi, sığdırma ve görünüme getirme aynı fonksiyonu okumaya devam eder; ikinci hesap yazılmaz.
3. Sonuç 1280 dp tablette: boş D-C-D gövde ≈ 285 × 285; 96/180/93 ≈ 377 × 365; çok parçalı pencere taban kutu kadar uzar, sonra yalnız genişler. Ölçü girildikçe yükseklik de değişir, kabul.
4. PDF: `src/documents/windowSketch.ts` `BODY_H` 76 → **120**. Sayfa bölünmesi testleri geçmeli; görsel kontrol PM'de.
- Test: üç örnek değer, tavan, taban, mekanik satırlı pencere, `heightUnits` ile `windowFrameHeight` uyumu. Eski oran testleri yeni kurala göre güncellenir, gerekçeyi commit'e yaz.

### J7 · Perdeye dokununca modal
Sağ panel olduğu gibi kalır; bu ikinci yol.
1. **İsabet:** `src/drawing/productLayerHit.ts`, saf `layersAtPoint(placements, point)`. Sonuç **üstten alta çizim sırasıyla** (rustik, fon, mekanik, tül, güneşlik; `productLayerPlacements` sırasının tersi). Kutu ve panel dikdörtgen; fon `fonOutline` / `fonSpanAtY` ile gerçek kıvrımından; rustik iki nokta arası çizgi çevresinde `TOUCH.rowMin / 2` pay; `wing` varsa kendi dilimi. Boş gövde boş liste.
2. **Tuval:** `WindowFrame` RN katmanına, çiplerden ÖNCE (altında) gövde boyunca `Pressable`. `onPress`te `locationX/Y` gövde koordinatıdır, isabet burada hesaplanır. Ölçü kutuları ve not işaretleri üstte kalır, kendi dokunuşunu alır. Pan ve pencere sürükleme davranışı değişmez. Eklenen `onPressLayers(layerIds)` pencereyi de seçer.
3. **Kurallar:**
   - İsabet yok → bugünkü gibi yalnız pencere seçilir.
   - Tek isabet → menü açılır.
   - Birden çok → önce **"Hangi perde?"** listesi (panel etiketleriyle, üstten alta), seçilince menü.
   - Salt okunur (kilitli) → modal açılmaz, yalnız pencere seçilir.
4. **`ProductQuickModal`** (yeni dosya, `screens/measurement/components/`), `CanvasContent`te barınır (panel kapalıyken de çalışır). Adımlar: `list` → `menu` → `size` | `pricing`. Durum yerel, store'a yazılmaz.
   - **Başlık:** katman etiketi; **sağ köşede** geri oku (`menu` dışındaki adımlarda; `list` varsa `menu`den de oraya döner) ve kapat ×.
   - **`menu`:** iki büyük düğme. **Ölçü Gir** altında bugünkü ölçü ("120 × 200", boş `?`), **Fiyat Gir** altında kumaş adı + tutar satırı ya da "Girilmedi". Değerler `productSizeChips` ve `pricingRowModel`den; `pricingRowModel` `ProductsSection`tan ortak dosyaya taşınır, kopyalanmaz.
   - **`size`:** Genişlik ve Yükseklik kutuları (`MeasurementChip`, rustikte yalnız Uzunluk). Adım açılınca Genişlik tuş takımı açılır; Tamam → Yükseklik açılır; Tamam → `menu`ye döner. Tuş takımı Tamam'sız kapanırsa `size`de kalır. Yazım `setProductSize`; tül ve fonda ön değer davranışı panelle aynı.
   - **`pricing`:** mevcut `PricingModal`, modal içinde modal yok: adım buysa `ProductQuickModal` yerine o çizilir. `PricingModal`e isteğe bağlı `onBack`: verilirse başlığın sağında geri oku görünür ve "Tamam" `onBack`i çağırır; verilmezse bugünkü gibi. Panelden açılış aynen.
5. Düğmeler `TOUCH` sabitleri, en az 44 dp; genişlik `clampWidth` ile, sabit piksel yok.
- Test: `layersAtPoint` (tek, çok, boş, fon kıvrımı dışı, kanatlı tül, rustik payı, sıra); adım geçişleri saf bir fonksiyona alınırsa onun testi.

## 3. PM doğrulaması (emülatör, release)
Önce sürüm 4 APK'sı üstüne kurulum; eski sipariş ve veri korunur.
- **J1:** yazı boyutu uygulama açıkken 1.3 → metin kesilmez, boyut değişmez; 183 + 450 kutuları tam.
- **J2:** plisede zincir satırı yok, eski plisede çizim ve "Zincir" yazısı yok; storda var.
- **J3:** boş pencereye rustik; force-stop sonrası duruyor; sonradan perde atanıyor.
- **J4:** tarih değişiyor, force-stop sonrası duruyor, arşiv süzgeci izliyor, teklifte yeni tarih; kilitliyken değişmiyor.
- **J5:** eski siparişte tutarlar sürüm 4 ile aynı; yeni siparişte %10 aksesuarı kapsıyor, teklif PDF'i aynı satırlar.
- **J6:** gövde oranı ölçülerek; alt alta iki eski pencere binmiyor; 3 mekanik satırlı pencere bozulmuyor; PDF sayfa düzeni.
- **J7:** tek perde, üst üste perde, boş gövde, ölçü kutusu ayrı çalışıyor, sürükleme ve pan bozulmuyor, kilitli sipariş, panel kapalıyken.

### 3a. PM doğrulaması sonucu (2026-11-03, emülatör, release, sürüm 4 üstüne kurulum)
tsc temiz, jest 1472/1472. Eski veri korundu (v12→v13).
- J1: yazı boyutu uygulama açıkken 1.3: metin kesilmiyor, boyut değişmiyor; 450 + 183 tam. Perdecinin tabletinde teyit bekliyor.
- J2: yeni plisede zincir satırı ve çizimi yok, storda var. Saklı zinciri olan eski plise emülatörde yoktu, yalnız jest.
- J3: boş pencereye rustik, metin doğru, force-stop sonrası duruyor.
- J4: 03.11 → 17.11; force-stop sonrası liste ve "Son sipariş" izliyor, teklif tarihi yeni; kilitliyken seçici açılmıyor.
- J5: eski sipariş #1 eski satırlarla ("Aksesuar (iskonto dışı)"). Yeni sipariş: 2.400 + 500, %10 = −290, Genel Toplam 2.610; teklif PDF'i aynı satırlar, "Anlaşılan Tutar" yok.
- J6: boş D-C-D çizimde kare; 450/183 gövde ≈ 480 × 362 dp (tavan). İki mekanik satırı bozulmuyor. Teklif tek sayfa. PDF'te cam çerçevesi eskisi gibi storun altından görünüyor (regresyon değil).
- J7: tek perde doğrudan menü, üst üste liste (üstten alta), boş gövde yalnız seçer, kilitli siparişte modal yok; zoom'da stor kenarının iki yanı doğru ayrılıyor; sürükleme modal açmıyor; Genişlik → Yükseklik → menü; fiyat adımı geri oku ve Tamam menüye dönüyor; panel kapalıyken ve rustikte (yalnız Uzunluk) çalışıyor.
- Sınanmadı: iki parmak zoom (adb ile yok), imalat föyü PDF'i (teklifle aynı çizim kodu).
- Gözlem: eski sipariş #1'de SIĞDIR ilk pencerenin solunu kırpıyor; yeni iki pencerede kırpılma yok. Sebep ölçülmedi, olası: elle sola sürüklenmiş pencere (`windowsContentSize` negatif konumu saymaz, eski bilinen sınır). Storun zinciri alt satırdaki plisenin üstünden geçiyor (eski davranış).

## 4. Dev notları
- **J1:** `allowFontScaling={false}` `AppText`te ve her `TextInput`ta (ortak sarmalayıcı yok, 22 yerde tek tek). `chipMinWidth` karakter sayısı `formatMeasurement` çıktısından; `numberOfLines={1}` yalnız ölçü sayısında.
- **J3:** "perdesiz pencere" metni `RustikAttachmentsContent`te yalnız penceredeki tül/fon/güneşlik HİÇ yokken (`choices.length === 0`) görünür; hepsi başka rustikteyse çipler pasif ("başka rustikte") görünmeye devam eder, metin çıkmaz. `canAddRustik` ve testi kaldırıldı (kullanılmıyordu).
- **J4:** `setOrderDate` aynı günü yazmak no-op (öğlen saati zaten aynı gün sayılır). Tarih kutusu `DeliveryDateBox` (adı korundu), `SummaryTopBar` sipariş tarihini `orderDay(order.orderDate)` ile kutuya verir.
- **J5:** `OrderMoney.agreed` `true` modunda `taban − iskonto` (= Genel Toplam); `orderMoneyRows` sırayı verir, ton ekranda/belgede anahtardan seçilir. `AccessoryGroup` başlığı da bayrağa bağlandı (true: "Aksesuar", false: "Aksesuar (iskonto dışı)"); contract sayımamıştı ama aynı ifade. İskonto yüzdesi ipucu `true`ta "Genel Toplam" yazar. Sözleşme (`contract.ts`) `grandTotal` okuduğu için kod değişmedi, imzalı anlık görüntü zaten saklı. Yeni sipariş `discountIncludesItems: true`, bütün test fikstürleri `false` (eski hesap). Migration v13'ün `canvas_y` satırı J5 commit'inde, J6 için (contract böyle yazıyor).
- **J6:** `windowBodyBaseHeight` yeni dışa aktarım; `windowFrameHeight` onu okur, ikinci hesap yok. `renderDocumentHtml.test.ts` fikstüründe iskonto `123` → `9876` (föyde "fiyat yok" sınaması `123` alt dizgesini SVG koordinatlarında rastlantıyla buluyordu).
- **J7:** `NumericKeypad`a isteğe bağlı `onDone` eklendi (yalnız Tamam'da, `onClose`dan sonra çağrılır; mevcut kullanıcıları etkilemez): Genişlik → Yükseklik zinciri Tamam ile arka perde kapanışını ayırmak için başka yol yoktu. Gövde `Pressable`ı gövde dikdörtgeninde, `locationX/Y` + gövde köşesi = çizim alanı koordinatı; zoom'da `locationX`in yerel koordinat vermesine güveniyor (RN Android ters matris uygular), cihazda sınanmadı. Ataması boş (çizgisiz) rustik yalnız iki köşe noktası çevresinde isabet alır. `pricingRowModel` `pricingRowModel.ts`e taşındı. Hızlı menü tuş takımı ölçü adımında çipin `measureInWindow`u ile konumlanır (panelle aynı desen).
