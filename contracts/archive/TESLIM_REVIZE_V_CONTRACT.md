# Teslim Revize V: Perde Türü, Miktar Kuralları, Süs Kalemleri — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize U. **Migration v19** (tek). Kod `mobile/` altında. Tablette gerçek veri var: migration veriyi korur, eski yedek açılır.

Her iş ayrı commit (`Teslim V1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Arayüz metni tam Türkçe. Ham `Number()` yok, `parseNum`. Boş `null`.

Kaynak: sahibi + perdeci, 2026-11-04. **Bu kurallar perdeciden geldi;** isterlerin "kural uydurma" ilkesi korunur: sayılar perdecinin ayarıdır, öneri elle düzeltilebilir. **İlke:** ilk sürüm, perdeciye gösterilecek.

**Kural (`veri-nereye-gider`):** ölçü ekranı yalnız pencerenin yapılışı; ürünün kimliği ve fiyatı katalogda ve fiyat penceresinde. Ölçü ekranına yeni seçim eklenmez.

## 1. Migration v19
- `shop_settings`: `min_plise_m2 REAL`, `min_mechanical_m2 REAL`, `quantity_round_step REAL`; hepsi `NULL` doğar, `> 0` CHECK uygunsa.
- Yeni tablo `product_variants`: `id`, `firm_id`, `product_type TEXT NOT NULL`, `sort_index`, `name TEXT NOT NULL`, `unit_price REAL`, `archived_at`, `updated_at`, `deleted` (`pleat_types` deseni). Boş başlar. **Hazır kayıt yok.**
- `product_layers`: `variant_id TEXT REFERENCES product_variants(id)` (ALTER).
- `layer_addons.source` CHECK'i `'option'` kabul edecek biçimde genişler. CHECK varsa yeniden kurma, v17 deseni; yoksa değişiklik yok, §4'e yaz.
- Silinmiş satır temizliği genişler (V5).
- `rows.ts`, `loadAll`, persister farkı, `backup.ts` yeni tabloyu ve alanları taşır. v18 yedeği açılır.

## 2. Kararlar — KİLİTLİ

### V1 · Miktar kuralları (Ayarlar)
1. **Ayarlar → Kumaş Payı sekmesi** "Miktar Kuralları" kartı: **"Plise minimum (m²)"**, **"Diğer mekanik minimum (m²)"**, **"Yuvarlama adımı"**. Mevcut tuş takımı ya da `AllowanceCard` deseni. Boş = kural yok. Hazır değer gelmez.
2. **`suggestedQuantity` sırası:** ham miktar → yuvarlama → minimum.
   - **Yuvarlama yukarı,** adımın katına: adım 0,10 iken 1,21 ve 1,28 → 1,30; 1,30 aynen; 9,71 → 9,80. Kayan nokta hatası 1,30'u 1,40 yapmamalı (saf yardımcı `roundUpToStep`, testli). Metre ve m² öneri veren bütün satırlar: tül, fon, güneşlik, rustik mt, mekanik, duvar kağıdı. **Adet ve varsayılan dışı birimde yok** (öneri zaten yok).
   - **Minimum:** yalnız mekanik m²: plise `min_plise_m2`; stor, dikey stor, zebra, jaluzi, tül stor `min_mechanical_m2`. Kumaşta ve duvar kağıdında yok. Çift bölmelerde (çiftli plise, tül stor) **her bölmeye ayrı**.
3. **Öneridir:** elle miktar aynen çalışır, kural zorlamaz.
4. **Ayar değişimi geriye işlemez** (F4), eski satırın miktarı sessizce değişmez; mevcut "Ayarlar değişmiş" ipucu kalır.
5. **`quantityFormula` hesabı açıkça yazar:** `100 × 121 cm = 1,21 m² → 1,30 m²`, `100 × 58 cm = 0,58 m² → en az 1,00 m²`, ikisi birden uygulanmışsa son sonuç tek okla. Kural uygulanmadıysa bugünkü metin.

### V2 · Perde türü (Katalog)
1. **Katalog ekranına "Türler" sekmesi.** Listede ad + m² fiyatı, ⋮ Düzenle / Kaldır (kaldır = arşiv, kullanan satır bozulmaz, F7 deseni). "+ Yeni Tür" formu: Ad (zorunlu, serbest), Fiyat (TL / m²). Bu turda ürün yalnız **Jaluzi**, seçici gösterilmez; `product_type` model olarak açık kalır. Düz liste: "Metal 16 mm", "Ahşap 25 mm", "Kumaş Picasso".
2. **Seçim yalnız `PricingModal`da,** jaluzide, kumaş kataloğundan önce **"Tür"** bölümü: kaydırılabilir liste ya da çipler, seçili vurgulu, tekrar dokununca kalkar, "+ Yeni Tür" kısa yolu. Ölçü ekranına ve Seçenekler'e girmez.
3. **`Pricing.variantId: string | null`.** Seçilince tür fiyatı satırın **birim fiyatına kopyalanır** (F5; katalog fiyatı sonra değişse satır bozulmaz; tür fiyatı boşsa mevcut fiyat kalır). Birim m², miktar öneri + kurallar (V1). Elle birim fiyat düzeltilebilir.
4. **Türle marka kaydı birlikte:** tür seçiliyken katalog kaydı seçmek fiyatı değiştirmez, yalnız bilgi olarak satıra yazılır. Tür yoksa bugünkü gibi kayıt fiyatı gelir. Tür kaldırılınca fiyat kalır.
5. **Görünüm:** sipariş özeti, teklif, föy, sözleşme ekinde kumaş sütunu: `Ahşap 25 mm` ve varsa altında kayıt adı. Tuvalde yok. Arşivli tür adıyla okunmaya devam eder. Arama dizinine eklenmez.
6. Fiyatlar perdecinindir; eski `material`, `variant` alanları yalnız eski kayıtta durur.

### V3 · Süs ek kalemleri
1. Seçenek açılınca motor gibi ek kalem kendiliğinden açılır: fon **Bordür, Saçak, Bulyon**, jaluzi **Kurdele**. Ad bu kelime, birim `adet`, miktar 1, fiyat boş, `source: 'option'`. Birim ve miktar kalemde elle değişir.
2. Seçenek kapanınca o `source: 'option'` kalem silinir. Elle eklenenlere dokunulmaz. Usta sildiyse ilgisiz seçenek değişikliğinde geri gelmez (`syncDriveAddon` deseni). Sol/sağ değişimi kalemi etkilemez; ikinci kez eklenmez.
3. Kapalı hali eski siparişlere dokunmaz, geriye dönük kalem açılmaz.
4. Zıgıl değişmez, özet ve belgede yazılı kalır.

### V4 · Küçük görsel
1. **Dar çiftli plise başlığı:** `PLİSE ÜST/ALT` sığmıyorsa `ÜST/ALT`; ölçü iki satır kuralı aynı. Tuval ve PDF.
2. **"Son Kullanılanlar" kartı:** `500 TL / adet` kesilmesin; fiyat ve birim iki satıra insin ya da kart büyüsün.

### V5 · Silinmiş serbest metin
`TOMBSTONE_PURGE` ve v19'daki `deleted = 1` temizliğine eklenir: `rooms.name`, `windows.note`, `width_segments.note`, `product_layers.note`, `order_items.name`, `orders.model_no`. `NOT NULL` sütun boş metne. Sütun adlarını şemadan doğrula. Canlı satıra dokunulmaz.

## 3. Testler
1. Migration v19: veri korunur, alanlar `null`, tablo boş, satırlar ve FK sağlam, ikinci migrate no-op, v18 yedeği açılır.
2. `roundUpToStep`: 1,21, 1,28, 1,30, 9,71, 0,1 katları, adım `null`; kayan nokta.
3. `suggestedQuantity`: sıra (yuvarlama sonra minimum), plise, diğer mekanik, tül, rustik mt/adet, duvar kağıdı, varsayılan dışı birim, çift bölmede ayrı, ayar boş.
4. `quantityFormula` metinleri; ayar değişince eski satır aynı; elle miktar korunur.
5. Tür: seçim fiyatı kopyalar, kaldırma fiyatı bırakır, kayıt seçimi fiyatı değiştirmez, arşivli tür okunur, kalıcılık gidiş-dönüş, belge ve özet metni, yedek.
6. Süs kalemleri: aç, kapat, usta silince geri gelmez, sağ/sol çift üretmez, elle kaleme dokunmaz, fiyat toplamda.
7. Dar plise başlığı kararı.
8. Temizlik: ham satır dökümünde silinmiş oda adı, not, aksesuar adı yok.
9. Mevcut testleri yeni karara göre güncelle, gerekçesiz silme.

## 4. Dev notları
(Dev buraya yazar: contract'tan sapma, karşılaşılan durum, açık gözlem.)

**Genel.** Commit'ler: V1 `56fd2f3` (migration v19 tek parça dahil), V2 `27356be`, V3 `08bf636`, V4 `ec596f8`, V5 `a8363cc`. Her birinden önce `tsc` temiz, `jest` tamamı geçti (son: 112 suite, 1812 test). Emülatör, cihaz, adb, Gradle, push, sürüm artışı yok; **cihazda hiçbir şey doğrulanmadı**.

**Migration v19.**
- `layer_addons.source` CHECK'i vardı (v15); tablo yeniden kuruldu (yeni tablo, kopya, `DROP`, `RENAME`, indeks). Başka tablo `layer_addons`a bağlı olmadığı için v15/v17'deki geçici tablo / `defer_foreign_keys` oyunu gerekmedi. Silinmiş kalemler dahil bütün satırlar aynen taşınır (testli).
- Silinmiş serbest metin temizliği (V5) aynı migration'a konuldu (eski silinmiş satırlar için); `layer_addons.name` listede olmadığı için dokunulmadı.
- Şema sürümünü sabit `18` bekleyen eski testler `19`a çevrildi (`migrations.test.ts`, `migrationV3…V18.test.ts`, `backup.test.ts`); `migrations.test.ts` tablo listesine `product_variants` eklendi; `migrationV15/V17` tüm zinciri çalıştırdığı için `variant_id` sütununu ayıklayarak karşılaştırır; `catalogPersistence.test.ts` ayar satırı beklentisine üç yeni sütun eklendi. Hiçbir test gerekçesiz silinmedi ya da atlanmadı.

**V1.**
- `roundUpToStep`: bölüm sonucu tam sayıya `1e-9` içinde yakınsa o tam sayı alınır, sonuç `toFixed(9)` ile kayan nokta gürültüsünden temizlenir (1,30 -> 1,30; 0,1 katları aynen, 1..400 × 0,1 testli).
- Minimum **yuvarlanmaz**: sıra ham -> yuvarlama -> minimum; minimum 0,95 ise sonuç 0,95 (1,0 değil). Contract "en az 1,00 m²" örneğiyle uyumlu.
- Hesap metni: yuvarlama görünür sonucu değiştirdiyse `ham → son`; minimum yükselttiyse `ham → en az son`; ikisi birden ise tek ok ve "en az". Biçimlenmiş metinler eşitse (1,2999 -> 1,30) ok yazılmaz.
- Kural alanında `0` ve negatif değer **sessizce** reddedilir (alan değişmez); "Sil" alanı `null` yapar. Tuş takımında alt sınır desteği olmadığı için ayrı uyarı metni yazılmadı (kart alt metni "Boş bırakılan kural uygulanmaz").
- Ayar değişimi geriye işlemez: `recomputeAutoQuantities` girdisi değişmeyen satırı yeniden hesaplamaz (testli: ayar sonradan değişince satır aynı, girdisi değişen yeni ayarı kullanır).

**V2.**
- Tür listesi en yeni üstte (contract "düz liste" dedi, sıra söylemedi; pile türü ve müşteri listeleriyle aynı kural). Aynı ürün tipinde aynı ad (Türkçe harf duyarsız, arşivli hariç) reddedilir, negatif fiyat reddedilir: contract'ta yoktu, `validatePleatType` desenine uydum.
- Seçilen tür birimi **m²**'ye döndürür: satır önce adet/mt birimli bir katalog kaydıyla doluysa tür seçilince birim varsayılana (m²) iner, eski miktar taşınmaz (otomatik, öneri yeniden yazılır) — `pricingForFabric` ile aynı kural. Tür seçiliyken kayıt seçmek / kaldırmak **hem fiyatı hem birimi** korur, yalnız `fabricId` yazılır ve "son kullanıldı" damgası atılır.
- `PricingModal` jaluzide "1 · Tür" bölümü (yatay çipler, seçili vurgulu, tekrar dokununca kalkar, kesikli "+ Yeni Tür" çipi); sonraki bölüm numaraları bir kayar. Seçili tür arşivliyse çip olarak görünmeye devam eder (kaldırabilmek için). Kilitli siparişte çipler pasif, "+ Yeni Tür" gizli.
- Katalogda yeni bir sekme olarak "Türler" (`CatalogTab`); `CatalogCategory` değişmedi. Ölçü ekranındaki `CatalogModal` aynı paneli kullandığı için orada da görünür.
- Görünüm: özet, teklif, föy, sözleşme eki (aynı `DocLine`): `fabric` = tür adı, `fabricSub` = kayıt adı (varsa). `DocLine.fabricSub` isteğe bağlı: eski sözleşme görüntüleri alansız basılır (testli). Sağ paneldeki ürün satırı ve hızlı menü de tür adını gösterir (contract "tuvalde yok" dedi, panel satırı belirtmemişti; göstermezsem yalnız türü seçili satır "Katalog ve fiyat" düğmesi gibi boş görünürdü). Arama dizinine **eklenmedi**.
- `summaryRow`, `orderSummaryRows`, `orderSummaryNotIncluded`, `pricingRowModel` ve `OrderDocumentInput` / `ContractSnapshotInput` `variants` parametresini **isteğe bağlı** (varsayılan `[]`) alır: mevcut yüzlerce test çağrısını bozmamak için; ekran çağrıları gerçek listeyi geçer.

**V3.**
- Süs kalemi `source: 'option'` ve **adla** eşlenir (Bordür, Saçak, Bulyon, Kurdele). Açık gözlem: usta bu kalemin adını sonradan değiştirirse seçeneği kapatınca kalem silinmez (ad eşleşmez); elle kalem gibi kalır. Kalemi `manual`a çevirmek ayrı karar olurdu, yapmadım.
- Yeni kalem listenin **sonuna** eklenir (motor kalemi başa eklenir, o desen aynen). Sağ/sol, ribbon rengi, Zıgıl, başka seçenek değişikliği kalem açmaz; yalnız kapalı -> açık geçişi açar, açık -> kapalı geçişi kapatır. Eski siparişte zaten açık seçenek için geriye dönük kalem açılmaz (testli).

**V4.**
- Contract'taki "PLİSE ÜST/ALT" tuvaldeki gerçek etiketler "Plise Üst" / "Plise Alt" olarak okundu; kısa ad "Üst" / "Alt". Karar `productCanvasLabel`de, tam ad **yatay sığmıyorsa** (`labelLength(ad) > yer`) kısa adla devam edilir ve bütün kurallar (tek satır, iki satır, dikey, yalnız ad) onunla yürür. Tuval ve PDF aynı yardımcıyı kullanır (`layerCanvasShortName`). Tuvalde "Dahil değil" eki kısa adda da durur.
- "Son Kullanılanlar" kartı: fiyat bir satır, birim ("/ adet") alt satır; fiyat çok uzunsa fiyat satırı sarar, kart `minHeight` ile uzar (kart genişliği oranı değişmedi). Görsel sonuç ölçülmedi, yalnız saf yardımcı (`recentCardPriceLines`) testli.

**V5.**
- `TOMBSTONE_PURGE` genişledi. `orders.model_no` için store'da hâlâ setter yok (yalnız eski kayıtta dolu olabilir), testte store durumu doğrudan set edilerek sınandı.

**Cihazda PM'in bakacağı yerler.** Ayarlar > Kumaş Payı > Miktar Kuralları kartı (tuş takımı, "Sil"); jaluzide Fiyat penceresi "Tür" bölümü ve "Yeni Tür" kısa yolu; Katalog > Türler sekmesi; Bordür/Saçak/Bulyon/Kurdele açıp kapatınca Ek Kalemler; dar çiftli plisede "ÜST/ALT" başlığı (tuval ve gerçek PDF); Son Kullanılanlar kartı; eski bir yedeğin açılıp migration'ın gerçek veride çalışması (tabletteki gerçek veri için önce yedek).
