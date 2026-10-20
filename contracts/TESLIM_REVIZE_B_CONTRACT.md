# Teslim Revizeleri B: Çift Tül, Tül Ölçüsü, Tülde Rüstik, Zincir Yönü, Siparişe Dahil — Contract

**Tarih:** 2026-10-20 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** 2026-10-20 teslim revizeleri (sahibi aktardı, perdeci isteği) ve iki gerçek sipariş kağıdı (sahibinin WhatsApp görselleri, PM analizi hafızada).
**Önce:** `TESLIM_REVIZE_A_CONTRACT.md` bitmiş ve commit edilmiş olmalı. A migration **v10**'u kullanır, bu tur **v11**'dir.
**Sonra:** Tur C. Tül ve güneşlik şeritleri, fon kıvrımı, tuvalde zincir işareti, "dahil değil" ürünün soluk çizimi ve PDF çiziminin tuvalle birebir olması C'nin işi. Bu tur veriyi, paneli, özeti ve belge **satırlarını** kurar.

**Sahibi kararları (2026-10-20):**
- Bir pencereye **sınırsız tül** eklenebilir. Pencere başına tek tül kuralı (`hasTul`, §2a/2) kalkar.
- Tülün ölçüsü pencereden gelir; perdeci değiştirebilir. **Yükseklik yalnız sol ve sağ yükseklik eşitse** gelir, değilse boş kalır, elle girilir.
- **Tülde de rüstik** olur, fondaki gibi var/yok anahtarıyla.
- Stor, plise ve jaluzide **zincir yönü**: Sol / Sağ. İsteğe bağlı.
- Ürün başına **"Siparişe dahil"** anahtarı. Kapalı ürünün fiyatı görünür ama toplama girmez. Teklifte en altta "Bilgi için fiyat" bölümünde çıkar; föye ve sözleşmeye basılmaz.
- Sağ panelde **en yeni ürün üstte** görünür.

**🔴 Tablette gerçek veri var.** Migration mevcut kaydı bozmaz. v9 ve v10 yedekleri v11'e geri yüklenebilmeli.

Turlar sırayla: **B1** (veri + migration) → **B2** (çift tül + tül ölçüsü + rüstik + panel sırası) → **B3** (zincir) → **B4** (siparişe dahil). Her turun sonunda `npx tsc --noEmit` temiz, `npx jest` tamamı geçiyor, emülatörde denenmiş ve ayrı commit atılmış olur. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru, ham kontrol karakteri yazma.

## 1. Ne var, ne yok
**Var:** B-a … B-h aşağıda.
**Yok:**
- Rüstiğin fiyatlandırılması (kağıtta ayrı satır; sahibine soruldu, cevap gelene kadar aksesuar kalemiyle girilir).
- Güneşlikte yükseklik ön değeri (yalnız tül istendi).
- Yeni çizim: şerit, kıvrım, zincir işareti, soluk çizim (Tur C). Bu turun tek tuval değişikliği B-d'deki rüstik noktaları.
- Özet ve PDF'te ürün sırasının değişmesi (panel sırası yalnız görünüm).
- Arşiv/silme (Tur D).

## 2. Kararlar: KİLİTLİ

### B1 · Veri

**B-a. Migration v11: `product_layers` yeniden kurulur.** SQLite'ta CHECK değiştirilemediği için v3'teki desen kullanılır: `_new` tablosu kurulur, veriler kopyalanır, eski tablo silinir, yenisi yeniden adlandırılır, indeks yeniden kurulur. Değişiklikler:
- `has_rustik` artık tül ve fon için dolu olur: `CHECK ((type IN ('tul', 'fon')) = (has_rustik IS NOT NULL))`. Kopyalamada mevcut tül satırları `has_rustik = 0` alır.
- Yeni `chain_side TEXT CHECK (chain_side IN ('left', 'right'))` ve `CHECK (type IN ('stor', 'jaluzi', 'plise') OR chain_side IS NULL)`. Mevcut satırlar `NULL` alır.
- Yeni `included INTEGER NOT NULL DEFAULT 1 CHECK (included IN (0, 1))`. Mevcut satırlar `1` alır.
- Fiyat sütunları ve geri kalan bütün sütunlar ile CHECK'ler aynen taşınır. `deleted` satırları da taşınır.

Tiplerde:
- `TulLayer.hasRustik: boolean`
- `MechanicalLayer.chainSide: CurtainSide | null`
- Bütün katmanlarda `included: boolean`. Bunu `ProductLayer`'ın her üyesine ayrı ayrı ekleme; ortak bir taban tipe koy.

`rows.ts`, `loadAll`, persister ve yedek de güncellenir. `createTul` ve benzerleri `hasRustik: false`, `included: true`, `chainSide: null` ile doğar.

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

**B-d. Tülde rüstik.**
- Panelde tül satırına fondaki `Rüstik` anahtarı gelir (`ProductRow`; tül için "rüstik yalnız fonda" yorumu düzeltilir). `toggleRustik` eylemi tülü de kabul eder.
- Belge etiketi `Tül · Rüstik` (ve `Tül 2 · Rüstik`).
- Tuval: rüstikli tülün noktaları **pencere gövdesinin üst iki köşesinde**, fondaki rüstik noktasıyla aynı çap ve renkte çizilir (`productLayerGeometry` + `ProductLayerShapes`). Kağıtta da böyle. Pencerede hem rüstikli tül hem rüstikli fon varsa noktalar kendi yerlerinde çizilir, üst üste binme kabul edilir. Dev ekran görüntüsünü §6'ya koyar.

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
1. **Migration v11:** v10 veritabanında fon (rüstikli), tül, güneşlik ve stor satırları + fiyat sütunları dolu. v11 sonrası değerler aynı; tül `hasRustik false`, stor `chainSide null`, hepsi `included true`. CHECK'ler: tülde `has_rustik NULL` reddedilir, storda `has_rustik` dolu reddedilir, fonda `chain_side` dolu reddedilir. v9 yedeği v11'e geri yüklenir.
2. **Çift tül:** iki tül eklenir → `Tül 1` / `Tül 2`. Birini silince kalan `Tül`. Her birinin fiyatı ayrı, liste toplamı ikisinin toplamı.
3. **`effectiveTulHeight`:** sol = sağ = 250 → 250; 250 / 251 → `null`; biri `null` → `null`; elle 240 → 240. Pencere ölçüsü değişince ön değer izler; elle değer izlemez.
4. **Rüstik:** tülde aç/kapa, kalıcılık, belge etiketi `Tül · Rüstik`.
5. **Zincir:** seç, aynı seçeneğe dokununca kaldır, kilitliyken yazmaz, belge etiketinde `Zincir Sağ`, eksik sayımı değişmez.
6. **Dahil değil:** fiyatı dolu stor kapatılır → liste toplamı düşer, "fiyatı eksik" sayımı düşer, eksik ölçü sayımı düşer. Föy ve sözleşme görüntüsünde yok. Teklifte ana bölümde yok, bilgi bölümünde var. Özet modelinde ayrı grupta. Yalnız dahil olmayan ürünü olan pencere ve oda föyde yok. Kilitliyken anahtar yazmaz.
7. **Panel sırası:** görünüm sırası ters, saklanan sıra ve etiket numaraları aynı.

## 4. Emülatör
Scratchpad'e `rb-` önekli ekran görüntüleri:
- Eski sürümle (A sonrası APK) bir sipariş kurulur: rüstikli fon, tül, fiyatlı stor. Yeni APK üstüne kurulur, değerler aynı.
- Pencere sol = sağ = 250. Tül ekle → çipte soluk `250`, altında `pencereden`. Sağ yüksekliği 251 yap → `?`. Elle 245 gir → 245, artık izlemez. Sil → yeniden pencereden.
- İkinci tül → panelde en üstte `Tül 2`, altında `Tül 1`. Rüstik aç → tuvalde üst köşelerde noktalar.
- Stor: Zincir Sağ → teklif ve föy satırında `Zincir Sağ`.
- Stor: Siparişe dahil kapalı → özette ayrı kart, toplam düşer. Teklifte en altta bilgi bölümü, föyde yok. Kilitle → anahtar değişmiyor.
- Dar pencere (`wm size`): mekanik satırı ve özet kartı taşmıyor.

## 5. PM doğrulaması
Tablet perdecide; doğrulama **emülatörde, release APK ile**. Eski APK + veri → yeni APK üstüne kurulur → veri aynı → §4 ölçülerek. Geçerse push. Tablete gönderim sahibi tarafından WhatsApp'tan APK ile yapılır (§ hafıza: aynı imza anahtarı, üstüne kurulum veriyi korur; öncesinde perdeciye Drive yedeği aldırılır).

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)
- PM, sahibine sordu (2026-10-20): rüstik kağıtta ayrı fiyat satırı (`Rüstik = Valens-Karaca-Antrasit 2850 TL × 7 mt`). Fiyatlı bir ürün mü olmalı, aksesuar kalemi yeterli mi? Cevaba göre ayrı tur.
