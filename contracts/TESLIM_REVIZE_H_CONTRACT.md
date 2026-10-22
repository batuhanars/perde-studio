# Teslim Revize H: Rustik Ataması, Elle Uzunluk, mt / adet — Contract

**Tarih:** 2026-10-22 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize G (`7e1f758`), Play kapalı test versionCode 1 (perdeci yeni sürümde, gerçek veriyle). **Migration var (v12).** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim H1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz.** Satır sonlarını koru.

Kaynak: perdeci ↔ sahibi telefon görüşmesi (2026-10-22). Sahibi "perdeciye göstereyim, sonra bakarız" dedi: bu tur **gösterilecek ilk hâl**, §5'teki sorular yüz yüze netleşir.

## 1. Ne var, ne yok
**Var:** H1 yazım (rüstik → rustik), H2 rustik ataması + pencere başına çok rustik, H3 uzunluk elle (pencereden ön değer kalkar), H4 rustikte birim mt / adet, H5 yedekleme penceresinde iCloud kalkar, H6 versionCode 2, H7 rustik atandığı perdenin üstünde çizilir (2026-10-22 ek).
**Yok:** "metre × adet" formülü (§5/1, anlaşılmadı, kural uydurulmaz) · birden çok pencereyi kapatan tek rustik (sahibi: olmaz) · mekanik perdeye rustik · fondaki eski aç-kapa anahtarının geri gelmesi.

## 2. Kararlar — KİLİTLİ (sahibi, 2026-10-22)

### H1 · Yazım: "Rustik"
Kullanıcıya görünen her metinde **"Rüstik" → "Rustik"** (ü yok; "RÜSTİK" → "RUSTİK"). Ürün seçici, panel satırı, Kumaş ve Fiyat penceresi ("1 · Rustik", "+ Yeni Rustik"), Sipariş Özeti, teklif ve imalat föyü PDF'i, erişilebilirlik etiketleri. Kod değeri zaten `rustik`, değişmez. Yorumlarda da düzeltilebilir (zorunlu değil). Test beklentilerindeki metinler güncellenir. Dev, `grep -rn "üstik\|ÜSTİK" src` sonucunun boş olduğunu (yorumlar hariç) commit mesajına yazar.

### H2 · Rustik perdeye atanır
1. Rustik **ayrı ürün olarak kalır** (`ProductType 'rustik'`, B-d). Eski fon anahtarı (`hasRustik`) geri gelmez.
2. Rustik eklenirken perdeci **hangi perdelere** ait olduğunu seçer: aynı penceredeki **tül, fon ve güneşlik** katmanları, **çoklu seçim** (örnek: bir fon · iki fon · bir tül). Mekanikler (stor, jaluzi, plise) listede yok; perdeci "mekanikte rustik olmaz" dedi. Güneşlik 2026-10-22 ek kararıyla girdi (sahibi araştırdı: oluyor). Aşağıda "tül/fon" geçen her yer güneşliği de kapsar.
3. **Bir perde en çok bir rustikte.** Başka bir rustiğe atanmış tül/fon seçicide pasif ("başka rustikte" alt metni). Pencere başına "en fazla bir rustik" kuralı (B-d, `hasRustikLayer`) **kalkar**: atanmamış tül/fon kaldıkça yeni rustik eklenebilir.
4. **Akış:** Perde Ekle → Rustik → "Rustik · Perdeler" adımı (G2'deki "Fon · Taraf" adımının kalıbı): penceredeki tül/fonlar panel etiketleriyle ("Tül 1", "Sol Fon" …) çip olarak, çoklu seçim, **Ekle** en az bir seçimle etkin. Pencerede atanabilir tül/fon yoksa seçicide Rustik pasif. Ekleme tek store eylemi, tek geri alma adımı.
5. **Sonradan değiştirme:** panelde rustik satırında atama düzenlenebilir (aynı çip seçimi; satıra dokununca ya da satırdaki küçük "Perdeler" düğmesi, dev tasarım dilinden birini seçer, `design/`'da yeni öğe yok). Kilitli siparişte salt okunur.
6. **Görünüm, "ayrı ayrı":** rustik etiketi atandığı perdeleri taşır: **"Rustik · Sol Fon"**, **"Rustik · Sol Fon + Sağ Fon"**, **"Rustik · Tül 1"**. Sıra pencerede soldan sağa (tül → sol fon → sağ fon, mevcut etiket sırası). Panel satırı, Sipariş Özeti oda kartı, teklif ve imalat föyü satırı aynı etiketi `layerNames`/`document.ts` içindeki **tek** fonksiyondan okur. Tuval ve PDF çizimi H7'de.
7. **Perde silinince:** silinen tül/fon rustiğin atamasından düşer, rustik **silinmez**. Ataması boşalan rustik "Rustik · perde seçilmemiş" görünür, fiyatı durur. Geri al bu düşmeyi de geri getirir (tek adım).
8. Tül ve fonun "Siparişe dahil" anahtarı (B-g) rustiği etkilemez; rustiğin kendi anahtarı aynen.

### H3 · Uzunluk elle
Rustiğin uzunluğuna **pencere toplamından ön değer gelmez** (`effectiveWidth`'in rustik dalı kalkar; rustik için `layer.width` doğrudan). Atanan perdelerden de ön değer **yok** (perdeci "manuel" dedi; kural uydurulmaz). Uzunluk boşken önerilen miktar `null`, alt metin "Uzunluk girilmemiş". Uzunluk eksik ölçü sayımına **girmez** (bugünkü gibi isteğe bağlı). Tuvalde/panelde soluk "pencereden" değer rustikte artık görünmez.
- **Eski kayıtlar:** tablette `width = NULL` olan rustikler bugün pencere toplamını gösteriyordu. Migration bu değeri **kopyalamaz** (kural 1: türetilmiş değer saklanmaz); bu rustiklerin uzunluğu boş görünür. Miktarı elle girilmiş (`quantity_manual = 1`) satırların fiyatı değişmez; otomatik miktarlı olanlarda miktar `null` olur. **Kilitli siparişte hiçbir şey yeniden yazılmaz** (kilit koruması, F1-8): kilitli siparişteki rustiğin saklı `quantity`'si olduğu gibi kalır. Dev bunu testle gösterir.

### H4 · Birim: mt ya da adet
1. Rustikte miktar birimi **mt ya da adet**. Birim seçilen katalog kaydından gelir: Kumaş ve Fiyat penceresinde rustik için katalog listesi `mt` **ve** `adet` kayıtlarını gösterir (bugün yalnız `mt`); "+ Yeni Rustik" formunda birim çipleri **mt · adet** (`allowedUnits`).
2. **Birim katmanda saklanır** (birim fiyatın kopyalanması gibi, F5): rustiğin `pricing.unit: 'mt' | 'adet'`, kayıt seçilince kopyalanır; kayıt yokken `'mt'`. Sonradan katalogda kaydın birimi değişse de katman bozulmaz. Yalnız rustikte anlamlı; diğer ürünlerde birim bugünkü gibi tipten türer (`quantityUnit`), alan `null`/yok.
3. **mt:** önerilen miktar = uzunluk / 100 (bugünkü formül, H3'e göre yalnız elle uzunluktan). **adet:** öneri **yok**, miktar elle (kutu "Miktar girin" boş durum, tuş takımı). Birim mt → adet geçince otomatik miktar `null` olur; elle girilmiş miktar korunur.
4. Miktarın gösterildiği her yer birimi katmandan okur: panel satırı ("2 adet × 450 = 900 TL"), Kumaş ve Fiyat penceresi, Sipariş Özeti, PDF miktar sütunu. Tek fonksiyon (`layerQuantityUnit(layer)`), tip yerine.

### H7 · Çizim: rustik atandığı perdenin üstünde (2026-10-22 ek, sahibi)
Kaynak: perdecinin sipariş kağıdı (2026-06-02, Ayşegül K.): rustik iki uç noktası ve arasında çizgiyle çiziliyor; fonların rustiği pencerenin en dış köşelerinde, tülün rustiği (M penceresi "120", alttakiler "140–140", "125–125") içeride, biraz aşağıda ayrı çizgi.
1. Her rustik **kendi** iki noktasıyla çizilir (bugünkü tek çift nokta kalkar). Noktaların yatay konumu: atandığı katmanların **tuvalde çizilen** alanlarının birleşiminin sol ve sağ kenarı (`productLayerGeometry` içindeki katman dikdörtgenlerinden; yeni ölçü uydurulmaz). İki nokta arasında çerçeve hattı kalınlığında yatay çizgi.
2. Dikey konum: fon içeren rustik pencere gövdesinin üst kenarında (bugünkü nokta yeri). Fon içermeyen (yalnız tül ve/veya güneşlik) rustik bir kat aşağıda, içeride: kat aralığı nokta çapının 2 katı (oran, piksel değil, kural 7). Aynı katta iki rustik çakışırsa sonra ekleneni bir kat daha aşağı.
3. Ataması boş rustik bugünkü yerde (pencere gövdesi üst iki köşesi), çizgisiz.
4. Siparişe dahil olmayan (B-g) rustik, dahil olmayan diğer katmanlar gibi soluk.
5. Teklif ve imalat föyü PDF çizimi tuvalle bire bir (Tur C3 kuralı, `sketchLayersSvg`). Çizim sırası aynen: rustik en üstte.
6. Test: geometri birim testleri (iki fon → dış köşeler; yalnız tül → tülün kenarları, bir kat aşağı; boş atama → köşeler; iki rustik çakışma kuralı).

### H5 · Yedekleme metni
Yedekleme penceresindeki "Drive, iCloud ya da bilgisayar" metninden **iCloud kalkar** ("Drive ya da bilgisayar"; uygulama yalnız Android). Başka metne dokunulmaz.

### H6 · Sürüm
`mobile/app.json` `android.versionCode` **2**, `version` **1.0.1**. Derleme ve yükleme PM'de (P4b: yerel Gradle).

## 3. Veri (migration v12)
- **Atama tablosu** (normalize, Kalıcılık contract deseni): `rustik_attachments(rustik_layer_id TEXT NOT NULL, layer_id TEXT NOT NULL, PRIMARY KEY (rustik_layer_id, layer_id))`, ikisi de `product_layers(id)`'ye. `layer_id` UNIQUE (H2/3: bir perde bir rustikte). Silme davranışı store farkıyla yazılır (tek yazım yolu); FK `ON DELETE CASCADE` dev tercihi, ama geri al için store'daki durum esastır.
- `product_layers.quantity_unit TEXT NULL` (`'mt' | 'adet'`, yalnız rustikte dolu). Mevcut rustikler `'mt'`.
- Mevcut rustiklerin ataması **boş** (v11'de pencere kornisi olarak eklendiler; kime ait oldukları bilinmiyor, tahmin edilmez). Perdeci Revize sonrası açıp atar.
- Domain: `RustikLayer.attachedLayerIds: string[]` (sıra pencere etiket sırası, saklanmaz; okumada sıralanır) ve `RustikLayer.pricing.unit`. Store fark yazımı (`rows.ts`) iki alanı da kapsar.
- **Yedek uyumu:** v11 yedeği geri yüklenince v12'ye geçer (mevcut migration zinciri); test: v11 şemalı veritabanı → migrate → rustikler `'mt'`, atama boş, diğer satırlar aynı.

## 4. PM doğrulaması (emülatör, release)
- H1: hiçbir ekranda ve PDF'te "Rüstik" yok (uiautomator + PDF metni).
- H2: iki fonlu pencerede Rustik → iki fonu seç → "Rustik · Sol Fon + Sağ Fon"; ikinci Rustik eklemek için tül kalıyor, fonlar pasif; tül seç → "Rustik · Tül 1"; fonu sil → "Rustik · Sağ Fon", geri al → eski hâl. Yalnız stor olan pencerede Rustik pasif.
- H3: uzunluk boş → öneri yok, "Uzunluk girilmemiş"; 364 → "364 cm = 3,64 mt".
- H4: "+ Yeni Rustik" birim adet, 450 TL → miktar elle 2 → "2 adet × 450 = 900 TL" panelde, Özet'te ve teklif PDF'inde.
- Göç: H öncesi APK'da (v11) rustikli + kilitli bir sipariş, üstüne H kurulumu → veri yerinde, kilitli siparişin tutarı aynı.
- H5: yedekleme penceresi metni.

### 4a. PM doğrulaması sonucu (2026-10-22, emülatör, release `3a8b021`, versionCode 2 / 1.0.1)
tsc temiz, jest 1419/1419. Göç: emülatörde v1 (v11 şema) kurulu, sipariş #1'de rustik (uzunluk boş → pencereden 280) + Valens Babil 2.900 TL, otomatik miktar "2,80 mt × 2.900 = 8.120 TL". H APK'sı üstüne kuruldu (`install -r`, aynı imza), veri yerinde:
- Göç: "RUSTİK · PERDE SEÇİLMEMİŞ", uzunluk boş (?), kayıt ve birim fiyat korundu, miktar "— × 2.900 = —" (kilitsiz otomatik → null, §3), eksik ölçü 11 → 11 (rustik sayılmıyor).
- H2: Perdeler → Sol Fon + Sağ Fon → "RUSTİK · SOL FON + SAĞ FON"; uzunluk 320 → "3,20 mt × 2.900 = 9.280 TL". Tül eklendi, Perde Ekle → Rustik: fonlar "başka rustikte" pasif, Tül seçildi → "RUSTİK · TÜL". Sol Fon silindi → "RUSTİK · SAĞ FON"; tek Geri Al → "SOL FON + SAĞ FON".
- H7: iki fonun rustiği pencere gövdesi üst kenarında dış köşelerde iki nokta + çizgi; tülün rustiği bir kat aşağıda, noktalar + çizgi.
- H4: "+ Yeni Rustik" birim çipleri mt · adet; adet 450 TL → "Miktar girin", öneri yok; 2 → "2 adet × 450 = 900 TL" panelde; Sipariş Özeti "3,20 mt" ve "2 adet".
- H5: yedekleme penceresi "(Drive ya da bilgisayar)". Onay penceresi (H5b) jest'te.
- Cihazda ALINMADI: teklif/föy PDF'i (sipariş kilitlenmedi; `summaryRow` ve `sketchLayersSvg` jest'te) ve kilitli siparişin göçü (jest testi). Not işareti ile yeni rustik uçlarının çakışması (§6) gözlenmedi, bu siparişte not yok.
- Küçük gözlem (H dışı, önceden var): rustikten açılan kayıt formunun başlığı "Yeni Kumaş" (I2'de düzeldi).
- **Yanlış alarm (2026-10-22 akşam):** yeniden açılışta rustikler "çoğaldı" sanıldı; veritabanı (debuggable release ile `run-as` dökümü) gösterdi ki atamalar 17:48–17:54'te (PM doğrulamasından sonra) arayüzden değiştirilmiş, kayıtlar tutarlı. Hata yok. Yan ürün: H2d `624d6d8` kalıcılık regresyon testleri (birebir sıra + 40×60 rastgele eylem, `loadAll` = store).

## 5. Açık sorular: perdeciye (sahibi yüz yüze), dev karar VERMEZ
Kapananlar (sahibi, 2026-10-22): "metre × adet" büyük ihtimalle birim seçimi (fiyat × mt / fiyat × adet; kağıtta rustik satırları hep "× mt", toplama "× Adet"), H4 bunu karşılıyor, görüşmede teyit · tül + fon aynı rustikte: olur · güneşliğe rustik: olur (H2/2) · çizim: atandığı perdenin üstünde (H7) · birden çok pencereye tek rustik: olmaz.
Kağıttan okunan (PM): rustik metresi pencere ölçüsünden farklı yazılıyor (M: pencere 140, rustik 120, faturada 1,5 mt; Ç.O: 302 cm → 3 mt), yani perdeci yuvarlıyor ya da pay ekliyor; H3'ün elle uzunluk kararını destekliyor.
Açık kalan:
1. ~~"Metre × adet" teyidi~~ KAPANDI (2026-10-22): kaç adet rustik, kaç metre; oda başına sayım + rustikte yalnız mt → `TESLIM_REVIZE_I_CONTRACT.md`.
2. Uzunluk için gerçekten hiçbir ön değer istemiyor mu (ör. atanan fonun genişliği)? H3 şimdilik "yok".

## 6. Dev notları
- **Atama tablosu şeması (§3'ten sapma, geri alınabilir):** `rustik_attachments` bileşik PK yerine tek `id` sütunu kullanır; `id` = asılan katmanın kimliği (bir perde en çok bir rustikte olduğundan doğal anahtar), `rustik_layer_id` rustiği gösterir. Sebep: diff/upsert/yedek düzeni tek `id` sütunuyla çalışıyor. Soft-delete sütunları (`firm_id`, `updated_at`, `deleted`) diğer tablolar gibi; FK `ON DELETE CASCADE` yok (satırlar fiziksel silinmez).
- **v12 H3 temizliği:** kilitsiz siparişte uzunluğu boş, otomatik miktarlı rustiğin saklı miktarı migration'da NULL yapılır (contract H3 "otomatik miktarlı olanlarda null olur"). Elle miktar, fiyat ve kilitli siparişe dokunulmaz (testli). Eski `migrationV11.test` miktar testleri yalnız v11 SQL'ini (`migrateToV11`) çalıştırır.
- **Yedekleme onay penceresi:** H5 yalnız yedekleme panelindeki açıklamayı değiştirdi (`backupTexts.ts`). `useBackupActions.ts` içindeki "Yedek dosyası kaydedildi mi?" onay metninde hâlâ "Drive'a, iCloud'a ya da bilgisayara" geçiyor; contract "başka metne dokunulmaz" dediği için bırakıldı. İstenirse tek satırlık değişiklik.
- **Android yerel sürüm:** H6'da `android/app/build.gradle` (`versionCode 2`, `versionName "1.0.1"`) de `app.json` ile birlikte güncellendi; yerel Gradle derlemesi onu okuyor.
- **Adet biçimi:** adet miktarı tam sayıysa ondalıksız ("2 adet"), değilse en çok 2 ondalık ("2,5 adet"); yuvarlama yok. Aksesuar kalemlerinin eski "2,00 adet" biçimi değişmedi.
- **H7 sınırları:** föy PDF'inde dahil olmayan katman modelden çıktığı için yalnız onlara asılı bir rustiğin atanan idleri çözülmez ve rustik köşe noktalarına (çizgisiz) düşer. Tuvaldeki not işareti geometrisi (`noteMarkerGeometry`) hâlâ yalnız köşe noktalarından kaçınır; yeni rustik uçlarıyla çakışma PM'in cihaz doğrulamasında görülmeli.
- **Güneşlik (H2 ek kararı):** `isRustikAttachable` tül, fon ve güneşliği kabul eder (ayrı commit H2c).
