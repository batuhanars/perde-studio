# Teslim Revize H: Rustik Ataması, Elle Uzunluk, mt / adet — Contract

**Tarih:** 2026-10-22 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize G (`7e1f758`), Play kapalı test versionCode 1 (perdeci yeni sürümde, gerçek veriyle). **Migration var (v12).** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim H1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz.** Satır sonlarını koru.

Kaynak: perdeci ↔ sahibi telefon görüşmesi (2026-10-22). Sahibi "perdeciye göstereyim, sonra bakarız" dedi: bu tur **gösterilecek ilk hâl**, §5'teki sorular yüz yüze netleşir.

## 1. Ne var, ne yok
**Var:** H1 yazım (rüstik → rustik), H2 rustik ataması + pencere başına çok rustik, H3 uzunluk elle (pencereden ön değer kalkar), H4 rustikte birim mt / adet, H5 yedekleme penceresinde iCloud kalkar, H6 versionCode 2.
**Yok:** "metre × adet" formülü (§5/1, anlaşılmadı, kural uydurulmaz) · rustiğin tuvalde ataması gösteren yeni çizimi (bugünkü köşe noktaları aynen, §2 H2/6) · mekanik perdeye rustik · fondaki eski aç-kapa anahtarının geri gelmesi.

## 2. Kararlar — KİLİTLİ (sahibi, 2026-10-22)

### H1 · Yazım: "Rustik"
Kullanıcıya görünen her metinde **"Rüstik" → "Rustik"** (ü yok; "RÜSTİK" → "RUSTİK"). Ürün seçici, panel satırı, Kumaş ve Fiyat penceresi ("1 · Rustik", "+ Yeni Rustik"), Sipariş Özeti, teklif ve imalat föyü PDF'i, erişilebilirlik etiketleri. Kod değeri zaten `rustik`, değişmez. Yorumlarda da düzeltilebilir (zorunlu değil). Test beklentilerindeki metinler güncellenir. Dev, `grep -rn "üstik\|ÜSTİK" src` sonucunun boş olduğunu (yorumlar hariç) commit mesajına yazar.

### H2 · Rustik perdeye atanır
1. Rustik **ayrı ürün olarak kalır** (`ProductType 'rustik'`, B-d). Eski fon anahtarı (`hasRustik`) geri gelmez.
2. Rustik eklenirken perdeci **hangi perdelere** ait olduğunu seçer: aynı penceredeki **tül ve fon** katmanları, **çoklu seçim** (örnek: bir fon · iki fon · bir tül). Güneşlik ve mekanikler (stor, jaluzi, plise) listede yok; perdeci "mekanikte rustik olmaz" dedi, güneşlik §5/3'te sorulacak.
3. **Bir perde en çok bir rustikte.** Başka bir rustiğe atanmış tül/fon seçicide pasif ("başka rustikte" alt metni). Pencere başına "en fazla bir rustik" kuralı (B-d, `hasRustikLayer`) **kalkar**: atanmamış tül/fon kaldıkça yeni rustik eklenebilir.
4. **Akış:** Perde Ekle → Rustik → "Rustik · Perdeler" adımı (G2'deki "Fon · Taraf" adımının kalıbı): penceredeki tül/fonlar panel etiketleriyle ("Tül 1", "Sol Fon" …) çip olarak, çoklu seçim, **Ekle** en az bir seçimle etkin. Pencerede atanabilir tül/fon yoksa seçicide Rustik pasif. Ekleme tek store eylemi, tek geri alma adımı.
5. **Sonradan değiştirme:** panelde rustik satırında atama düzenlenebilir (aynı çip seçimi; satıra dokununca ya da satırdaki küçük "Perdeler" düğmesi, dev tasarım dilinden birini seçer, `design/`'da yeni öğe yok). Kilitli siparişte salt okunur.
6. **Görünüm, "ayrı ayrı":** rustik etiketi atandığı perdeleri taşır: **"Rustik · Sol Fon"**, **"Rustik · Sol Fon + Sağ Fon"**, **"Rustik · Tül 1"**. Sıra pencerede soldan sağa (tül → sol fon → sağ fon, mevcut etiket sırası). Panel satırı, Sipariş Özeti oda kartı, teklif ve imalat föyü satırı aynı etiketi `layerNames`/`document.ts` içindeki **tek** fonksiyondan okur. Tuval çizimi bu turda değişmez (pencere üst köşelerinde noktalar, pencerede ≥1 rustik varsa bir kez).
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

## 5. Açık sorular: perdeciye (sahibi yüz yüze), dev karar VERMEZ
1. **"Metre × adet" ne demek?** PM'in iki okuması: (a) aynı uzunlukta birden çok rustik, miktar = uzunluk × adet (ör. 2 × 3,64 = 7,28 mt, metre fiyatıyla); (b) rustik metreyle satılıyor ama yanında adetle giden parça var (başlık, braket, top). (a) ise uzunluğun yanına "adet" alanı eklenir; (b) ise o parçalar zaten aksesuar kalemi olarak girilebiliyor. Bu turda perdeci miktar kutusuna toplamı elle yazabilir (7,28).
2. Bir rustik **tül + fon** birlikte olabilir mi (aynı kornişte)? Bu tur izin veriyor (çoklu seçim tül ve fon karışık); "olmaz" derse kısıtlanır.
3. Güneşliğe rustik olur mu?
4. Tuvalde rustik atandığı perdenin üstünde mi çizilsin (bugün pencere köşelerinde nokta)?
5. Uzunluk için gerçekten hiçbir ön değer istemiyor mu (ör. atanan fonun genişliği)? H3 şimdilik "yok".

## 6. Dev notları
(Dev buraya yazar.)
