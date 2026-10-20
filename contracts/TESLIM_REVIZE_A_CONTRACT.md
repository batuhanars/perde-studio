# Teslim Revizeleri A: İskonto %, PDF'te Not, Dosya Adı, Pile, Hediye — Contract

**Tarih:** 2026-10-20 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** 2026-10-20 tablet perdeciye teslim edildi; tanıtımda çıkan revizeler (sahibi aktardı, perdeci isteği). Bu contract küçük olanları toplar. Çift tül, tül ölçüsünün pencereden gelmesi ve tülde rüstik **Tur B**'de; tuvalde ve PDF'te tül/fon/güneşlik çizimi **Tur C**'de. İkisi de bu contract'ın kapsamı dışında.

**Sahibi kararları (2026-10-20):**
- İskonto **yalnız yüzde** girilir. Daha önce tutar olarak girilmiş iskontolar **tutar olarak kalır**.
- Sipariş notu **Müşteri Teklifi ve İmalat Föyü'nde** basılır. PDF Belge contract'ının "notlar basılmaz" kararı sipariş notu için kalktı; model no basılmamaya devam eder.
- PDF dosya adında müşteri adı olur: `Teklif-142-Ahmet-Yilmaz.pdf`.
- Pile türü de ölçü sırasında (fiyat penceresinden) eklenebilir, tıpkı kumaş gibi.
- Güneşliğe pile seçilebilir, liste aynı pile listesidir. 10-10'daki "güneşlik pilesiz" kararı değişti.
- Aksesuar kaleminin birim fiyatı `0` ise "Hediye" yazar.
- Sipariş Özeti'nde fiyat düzeltme **eklenmez**. Katalog dolunca sorun kalmadı; fiyat ölçü ekranındaki fiyat penceresinden girilmeye devam eder.

**🔴 Tablette gerçek veri var.** Migration mevcut kaydı bozmaz. Eski sürümün yedeği yeni sürüme geri yüklenebilmeli.

Turlar sırayla: **A1** (iskonto %) → **A2** (belge: not + dosya adı + hediye) → **A3** (pile: satır içi ekleme + güneşlik). Her turun sonunda `npx tsc --noEmit` temiz, `npx jest` tamamı geçiyor, emülatörde denenmiş ve ayrı commit atılmış olur. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru, ham kontrol karakteri yazma.

## 1. Ne var, ne yok
**Var:** A-a … A-h aşağıda.
**Yok:** Özette fiyat düzenleme · ürün satırında (tül/fon/mekanik) "Hediye" · tutar olarak iskonto girişi · model noyu PDF'e basmak · sözleşme PDF'ine not · iOS'ta yazdırma adının doğrulanması (iPad yok; §6'ya not düşülür) · pile türünü ürün tipine göre ayırma (tek liste) · çift tül, tülde rüstik, çizim (Tur B/C).

## 2. Kararlar: KİLİTLİ

### A1 · İskonto yüzde

**A-a. Veri.** Migration **v10**: `ALTER TABLE orders ADD COLUMN discount_percent REAL;`. Mevcut satırlarda değer `NULL` olur, eski `discount` (TL) sütununa dokunulmaz. `Order` tipine `discountPercent: number | null` eklenir; `rows.ts` eşlemesi, `loadAll`, persister ve yedek de güncellenir. **Değişmez kural:** `discount` ve `discountPercent` alanlarından en fazla biri dolu olur. Yeni siparişte ikisi de `null`.

**A-b. Hesap tek yerde (`orderMoney`).**
- `discountPercent` doluysa iskonto tutarı = `listTotal × discountPercent / 100`, kuruşa yuvarlanır (`Math.round(x * 100) / 100`). Bu sektör kuralı değil, para gösterimi.
- `discountPercent` boşsa davranış bugünkü gibi kalır: `order.discount ?? 0`.
- `OrderMoney.discount` her iki durumda da hesapta kullanılan **TL** tutarıdır. Zincirin geri kalanı değişmez.
- `orderMoney` ve `orderWarningText` imzalarındaki `Pick` listesine `discountPercent` eklenir. `contract.ts` aynı zinciri kullandığı için ayrıca bir şey gerekmez. İmzalı sözleşmenin anlık görüntüsü eski haliyle kalır.

**A-c. Gösterim (özet ekranı ve teklif PDF'i aynı yardımcıyla).** `formatDiscount` yerine `discountDisplay(order, money): { label, value }` gelir:
- Yüzdeli: etiket `İskonto %10`. Ondalıklı yüzde virgülle yazılır: `İskonto %7,5`. Değer `−1.250,00 ₺`. `%0` ise değer `0,00 ₺`.
- Eski tutarlı: etiket `İskonto`, değer bugünkü gibi.
- İkisi de boş: etiket `İskonto`, değer `—`.
`MONEY_LABELS.discount` adı değişmez; yüzde etiketin sonuna eklenir.

**A-d. Giriş.** Store eylemi `setOrderDiscountPercent(orderId, percent | null)` olur. Yüzdeyi yazar ve `discount`'u `null` yapar. Eski tutarlı bir sipariş yüzdeye bu yoldan geçer. `null` verilirse (keypad'de Sil) iki alan da boşalır. Kilit koruması bugünkü `setOrderDiscount` ile aynı. Değer değişmiyorsa no-op. `setOrderDiscount` UI'dan kalkar; testlerde kullanılmıyorsa silinir.
`MoneyCard` keypad'i: alan etiketi `İskonto (%)`, açılış değeri `discountPercent` (eski tutarlı siparişte boş açılır). Keypad'e isteğe bağlı bir `max` prop'u eklenir. Değer `max`'ı aşarsa Kaydet değeri yazmaz, keypad'de kehribar renkte "En fazla %100" yazar; kehribarı mevcut uyarı renginden al. Negatif değer girilemez (keypad'de eksi tuşu yok; varsa §6'ya yaz).
Keypad, yazılan yüzdenin TL karşılığını **canlı** gösterir: alanın altında `= −1.250,00 ₺ · Anlaşılan 10.250,00 ₺` (hesap A-b ile aynı fonksiyondan; liste toplamı 0 iken gösterilmez). Keypad'e isteğe bağlı bir `hint?(value: number | null) => string | null` prop'u eklenir; kapora alanı bunu kullanmaz. *Gerekçe (2026-10-20):* kağıtta toplam pazarlıkla yuvarlanıyor (139.549 → 110.000). Sahibi "yalnız yüzde" kararını korudu; canlı karşılık, perdecinin hedef tutara yüzdeyle yaklaşmasını kolaylaştırır.

### A2 · Belgeler

**A-e. Sipariş notu PDF'te.** `OrderDocument`'e `note: string | null` eklenir (`order.note`; boşsa blok hiç basılmaz). Teklifte ve föyde **aynı blok** olur: başlık `SİPARİŞ NOTU`, altında metin. Satırlar korunur (`white-space: pre-wrap`), `escapeHtml`'den geçer, kısaltılmaz.
- Yeri: teklifte aksesuarların altında, tutar kutusunun **üstünde**. Föyde aksesuarların altında, sayfa sonunda.
- Blok sayfa arasında bölünmez (`break-inside: avoid`). Not tek başına bir sayfadan uzunsa bölünmesine izin verilir; dev yalnız bunu doğrular.
- Mevcut "model no ve not HTML'de yok" testi değişir: **not var, model no yok.**

**A-f. Dosya adı.** `documentFileName(kind, orderNumber, customerName)` ve `contractFileName(orderNumber, customerName)`:
- Biçim: `Teklif-142-Ahmet-Yilmaz.pdf`, `Imalat-Foyu-142-Ahmet-Yilmaz.pdf`, `Sozlesme-142-Ahmet-Yilmaz.pdf`.
- Ad dönüşümü saf bir fonksiyonla yapılır (`fileNamePart`):
  1. Türkçe harfler büyük/küçük korunarak ASCII'ye çevrilir: ç→c, Ç→C, ğ→g, Ğ→G, ı→i, İ→I, ö→o, Ö→O, ş→s, Ş→S, ü→u, Ü→U.
  2. Harf ve rakam olmayan her dizi `-` olur; baştaki ve sondaki `-` atılır.
  3. 40 karakterde kesilir, sonda kalan `-` atılır.
  - `foldTurkish` küçük harfe çevirdiği için burada **kullanılmaz**.
- Ad boşsa ya da müşteri yoksa bugünkü biçim kalır (`Teklif-142.pdf`).

**Yazdır yolunda da aynı ad:** Android'de `printAsync({ html })` belgeye sabit "Document" adını veriyor (`expo-print` `PrintPDFRenderTask.kt:90`). Bu yüzden "PDF olarak kaydet" `document.pdf` öneriyordu. `uri` ile yazdırıldığında ise belge adı dosya adından geliyor (`PrintDocumentAdapter.kt` `lastPathSegment`).
`printHtml` şöyle değişir: PDF önce `sharePdf`'teki gibi üretilir (`printToFileAsync`, A4 `PAGE`) ve cache'te `fileName` adına taşınır. Ardından `Print.printAsync({ uri })` çağrılır. PDF üretip adlandıran kısım iki yolda ortak tek bir fonksiyon olur. `node_modules` yamalanmaz. İptal davranışı aynı kalır.

**A-g. Hediye.** Yalnız **aksesuar kalemlerinde**, `unitPrice === 0` ise (`null` değil; kural 1):
- Özetteki `AccessoryGroup` satırında birim fiyat sütunu `× Hediye`, tutar sütunu `Hediye` yazar. Tutar sütunundaki yazı vurgu rengindedir (mevcut `accent` tonu).
- Teklif PDF'inde aynı iki hücre `Hediye` olur. Föyde fiyat basılmadığı için değişiklik yok.
- Emoji **yok**: PDF'e gömülü Barlow emoji içermiyor, cihazda ne çıkacağı belli değil.
- Kalem toplama `0` olarak girer (zaten öyle), "fiyatı eksik" sayımına girmez (zaten öyle). Etiket tek yerde tanımlanır (`GIFT_LABEL = 'Hediye'`).

### A3 · Pile

**A-h. Fiyat penceresinden pile ekleme + güneşlikte pile.**
1. `PricingModal`'daki pile bölümü artık **tül, fon ve güneşlikte** görünür. Güneşlikte başlık `2 · Pile (isteğe bağlı)`.
2. Seçili pile türlerinin altında, kesikli çizgili bir `+ Yeni Pile` düğmesi olur; görünümü kumaştaki `+ Yeni Kumaş` ile aynı. Düğme `PleatTypeFormBox`'ı yeni kayıt için açar. Forma `onSaved?(pleatTypeId)` eklenir; kaydedilen pile türü bu katmana seçilir (`setLayerPleat`). Ayarlar'daki kullanım değişmez.
3. Liste boşken bugünkü "Ayarlar'da pile türü yok." yazısı kalkar; yalnız `+ Yeni Pile` görünür.
4. Hesap (`pricing.ts`):
   - Güneşlikte pile seçiliyse miktar `(genişlik × katsayı + pay) / 100`.
   - Pile seçili değilse bugünkü formül geçerli: `(genişlik + pay) / 100`. Böylece eski güneşlik kayıtlarının miktarı değişmez.
   - Güneşlikte pile hiçbir zaman "eksik" sayılmaz (`suggestedQuantityMissing` değişmez).
   - `sameQuantityInputs`'ta güneşlik için `pleatTypeId` de karşılaştırılır (D2: pile değişince otomatik miktar yenilenir).
   - `quantityFormula` metni pile seçilince katsayıyı gösterir.
   - Dosya başındaki formül yorumu güncellenir.
5. Kalıcılık: `pleat_type_id` katman fiyat sütunlarında tüm tipler için varsa migration gerekmez. Dev bunu doğrular. Gerekirse durur, §6'ya yazar.

## 3. Testler (zorunlu)
1. **Migration v10:** v9 veritabanında `discount = 500` olan sipariş, v10 sonrası `discount 500, discountPercent null`; para zinciri aynı. Yeni sipariş: ikisi de `null`.
2. **Para:** liste toplamı 12.345,67 TL ve %7,5 → iskonto 925,93 TL. `%0` → 0. Eski tutarlı sipariş değişmez. `discountPercent` doluyken `discount` yok sayılır.
3. **Store:** `setOrderDiscountPercent` `discount`'u temizler; `null` iki alanı da boşaltır; kilitliyken yazmaz; değer aynıysa no-op. Kalıcılık ve yedek round-trip (v9 yedeği v10'a geri yüklenir).
4. **Gösterim:** `İskonto %10`, `İskonto %7,5`, eski tutar, boş durum (özet ve teklif modeli aynı çıktıyı verir).
5. **Belge notu:** teklif ve föy HTML'inde not var, satırlar korunur, `<` kaçışlanır; not boşsa blok yok; model no yok.
6. **`fileNamePart`:** `Çağrı Şükür Öztürk` → `Cagri-Sukur-Ozturk`; `İPEK IŞIK` → `IPEK-ISIK`; `  Ali  &  Veli ` → `Ali-Veli`; boş/yalnız simge → eski biçim; 40 karakter kesimi sonda `-` bırakmaz. Üç belge adı da biçimde.
7. **Hediye:** birim fiyat `0` → özet satır modelinde ve teklifte `Hediye`; `null` → `—` ve eksik sayımı; toplam doğru.
8. **Pile/güneşlik:** pilesiz güneşlik miktarı eskisiyle aynı; pile seçilince katsayılı; pile değişince otomatik miktar yenilenir, elle girilmiş miktar korunur; tül/fonda davranış aynı.

## 4. Emülatör
Scratchpad'e `ra-` önekli ekran görüntüleri:
- **İskonto:** önce eski sürümle tutarlı iskontolu bir sipariş yap, sonra yeni sürümü üstüne kur; sipariş aynı görünmeli. %10 gir → etiket ve tutar doğru. 150 gir → "En fazla %100", yazmaz. Sil → `—`.
- **Not:** iki satırlı not → teklif ve föy PDF'inde blok var (Paylaş ile çek, PDF'i ekran görüntüsüyle göster).
- **Dosya adı:** müşteri `Çağrı Öztürk`. Paylaş'ta dosya adı `Teklif-<no>-Cagri-Ozturk.pdf`. **Yazdır → PDF olarak kaydet** ekranında önerilen ad aynı. Sayfa A4, içerik Paylaş çıktısıyla aynı.
- **Hediye:** aksesuar birim fiyatı 0 → özette ve teklifte `Hediye`.
- **Pile:** fiyat penceresinde `+ Yeni Pile` ile pile ekle → seçili gelir, Ayarlar'da da görünür. Güneşlikte pile seç → miktar değişir; kaldır → eski miktar.
- **Dar pencere** (`wm size`): MoneyCard'da `İskonto %7,5` satırı taşmıyor.

## 5. PM cihaz doğrulaması
Tablet perdecide; doğrulama **emülatörde, release APK ile**. Adımlar:
1. Kurulu eski sürüme tutarlı iskontolu sipariş girilir → yedek alınır → yeni APK üstüne kurulur → sipariş aynı. Yedek geri yüklenince de aynı.
2. §4 maddeleri ölçülerek (PDF metni çıkarılarak: not metni var, model no yok, dosya adı doğru).
3. Geçerse push. Tablete kurulum ayrı adım: önce perdecinin Drive yedeği alınır, sonra aynı imzalı APK eski sürümün üstüne kurulur. Kurulum şekline (yerinde ya da APK göndererek) sahibi karar verir.

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)
- PM notu: iOS'ta `printAsync({ uri })` belge adını dosyadan alıyor mu, bilinmiyor. iPad gelince IOS_HAZIRLIK §4 listesine eklenecek.

### Notlar (dev, 2026-10-20)
- `setOrderDiscount` (TL) store'da bırakıldı: testlerde eski tutarlı sipariş kurmak için kullanılıyor; UI artık yalnız `setOrderDiscountPercent`i çağırır.
- `setOrderDiscountPercent` 0–100 dışını ve NaN'ı da no-op sayar (keypad zaten engelliyor; savunma).
- Keypad'de eksi tuşu yok; negatif yüzde girilemez.
- Para metni kod tabanındaki biçimle (`−924 TL`) görünür; contract'taki `₺` örneği kullanılmadı (mevcut `formatMoney` TL yazıyor).
- Sözleşme PDF'inin "EK: SİPARİŞ DETAYI" bölümüne sipariş notu basılmaz (A-e "Yok" listesi): `documentBodyHtml(doc, { note: false })`.
- Yazdır penceresinde "Save as PDF" önerilen adı doğru; ancak Android yazdırma penceresi "Paper size: Letter" gösteriyor (içerik 1 sayfa, Paylaş çıktısıyla aynı). `uri` ile yazdırmada kağıt boyutu önerisi sistemden geliyor, değiştirilmedi.
- `pleat_type_id` sütunu `product_layers`ta tüm tipler için var; A3 için migration gerekmedi.
- iOS'ta `printAsync({ uri })` dosya adı davranışı doğrulanamadı (iPad yok), PM notu geçerli.

### PM denetimi + doğrulama (2026-10-21, emülatör, release APK): geçti
tsc temiz, jest 1254/1254 (+26). Kod contract'la uyumlu; para hesabı tek yerde (`orderMoney` + `discountDisplay`), özet ve teklif aynı yardımcıyı kullanıyor.
- **Yükseltme (§5/1):** tabletteki sürüm (`ff55b87` release) temiz kuruldu, ekrandan veri girildi (müşteri, #1: stor 4 m² × 2.500 = 10.000 TL, **iskonto 1.500 TL**, iki satır not; #2 boş). Yeni APK üstüne kuruldu → hepsi aynen; İskonto `−1.500 TL`, Anlaşılan 8.500 TL.
- **İskonto %:** %14,5 → keypad'de canlı `= −1.450 TL · Anlaşılan 8.550 TL`; kayıt sonrası `İskonto %14,5 / −1.450 TL`, eski tutar temizlendi.
- **Hediye:** 4 adet × 0 TL "Halka" → özette ve teklif önizlemesinde `Hediye`, aksesuar 0 TL.
- **Not:** teklif önizlemesinde `SİPARİŞ NOTU` bloğu, iki satır, tutar kutusunun üstünde.
- **Dosya adı:** Yazdır → Save as PDF önerilen ad `Teklif-1-Ayse-Kilic.pdf` (tablette "document" çıkan yol buydu).
- **Pile:** dev görüntüleri (`ra-27`, `ra-31`) denetlendi: güneşlikte 5li → 200 × 2,5 + 20 = 5,20 mt.
- **PM bulgusu → A1-d (`ecb1004`) + A1-e (`4e22f7b`):** canlı ipucu satırı ve büyüyen değer yazısı ilk tuşta tuşları ~42–60 px kaydırıyordu (hızlı yazımda yanlış tuş; PM yaşadı). Düzeltme: `hint`/`max` keypad'inde not alanı (iki satır) ve değer satırı sabit yükseklik. Ölçüm (release): Tamam y 1383–1530, tuştan önce ve sonra aynı; gösterge cümlesi kesilmeden okunuyor.
- Not: Android yazdırma penceresinde kağıt "Letter" varsayılan (emülatör İngilizce); PDF A4, "PDF olarak kaydet" etkilenmez.
Geçti; push. Tablete gönderim Tur D ile birlikte tek APK.
