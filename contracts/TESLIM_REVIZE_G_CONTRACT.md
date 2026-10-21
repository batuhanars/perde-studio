# Teslim Revize G: Kumaş Satırı, İki Fon Birden, Karşı Fondan Ön Değer — Contract

**Tarih:** 2026-10-22 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize F (`510f2e9`). **Migration yok.** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim G1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz.** Satır sonlarını koru.

## 1. Ne var, ne yok
**Var:** G1, G2, G3. **Yok:** PDF etiketlerine ölçü geri gelmesi (sahibi vazgeçti) · fon dışında ürünlere ön değer · migration.

## 2. Kararlar — KİLİTLİ (sahibi, 2026-10-22)

### G1 · Kumaş kutusu kesilmesin
Sağ panel ürün satırındaki kumaş/fiyat kutusunda (`ProductRow.tsx`) iki metin `numberOfLines={1}` ile "…" kesiliyor: kumaş adı ("Örnek Tekstil – Fon Kadife 310 – Antrasit") ve miktar satırı ("Normal Pile · 3,95 mt × 650 = 2.567,50 TL"). İkisi de **kesilmeden sarar** (sınır kalkar). Marka adı kalır. Kutu yüksekliği içeriğe göre uzar; dar panelde taşma yok. Başka bir metne dokunulmaz.

### G2 · Fon tarafında "Sol + Sağ"
"Perde Ekle → Fon → Taraf" seçicisinde (`ProductPicker`, başlık "Fon · Taraf") **üçüncü seçenek: "Sol + Sağ"**. Seçilince aynı pencereye sol ve sağ fon birlikte eklenir: **tek store eylemi, tek geri alma adımı**, tek yazım. Sıra/etiketler bugünkü iki ayrı eklemeyle aynı sonucu verir (Sol Fon, Sağ Fon; panelde en yeni üstte kuralı B-e aynen). Kilitli siparişte seçici zaten açılmaz.

### G3 · Karşı fondan ön değer
Kural (tüldeki "pencereden" ön değerin fon karşılığı): bir pencerede **tam bir sol fon ve tam bir sağ fon** varsa bunlar eştir. Bir fonun genişliği (ya da yüksekliği) `null` ise ve eşinin **kendi girilmiş** değeri varsa, o eksen eşin değerini kullanır. Eksenler bağımsız. Zincir yok (eşin türetilmiş değeri kullanılmaz). Saklanan değer `null` kalır (kural 1); ön değer her seferinde hesaplanır, eşin ölçüsü değişirse izler; perdeci üstüne yazınca o eksen bağımsızlaşır. Aynı tarafta iki fon ya da tek fon varsa ön değer yok (bugünkü davranış).
- **Tek yer:** `src/domain/product.ts` içinde `effectiveFonWidth` / `effectiveFonHeight` (ya da tek `effectiveFonSize`), `effectiveWidth`/`effectiveTulHeight` kalıbında. Fon ölçüsünü okuyan HER yer bunu kullanır: panel çipi (`productSizeChips`: soluk görünüm, `fromWindow` bayrağı aynı anlamla), tuval çizimi (`productLayerGeometry` fon genişlik oranı), tuval/panel ölçü yazıları, önerilen miktar (`pricing.ts`, pile × genişlik + pay), eksik ölçü sayımı (türetilmiş değer **dolu** sayılır), Sipariş Özeti ve belge satırları (`document.ts`, ÖLÇÜ sütunu). Dev, `layer.width`/`layer.height`'i fon için doğrudan okuyan yerleri tarayıp listeler.
- Fon çipi bugün kehribar tonda (`amber`, eksikse uyarı). Türetilmiş değerde çip **soluk** (tüldeki gibi); gerçekten boşsa kehribar `?` aynen.
- Test: eş fon kuralı (iki eksen, bağımsızlık, zincir yok, aynı tarafta iki fon → yok, tek fon → yok); fiyat önerisinin türetilmiş genişliği kullanması; eksik ölçü sayısının düşmesi; belge satırında türetilmiş ölçü.

## 3. PM doğrulaması (emülatör, release APK)
- G1: uzun kumaş adlı satır tam görünüyor, "…" yok (uiautomator metni tam).
- G2: "Sol + Sağ" ile iki fon geliyor; bir geri al ikisini birden kaldırıyor.
- G3: sol fona 150 × 250 → sağ fon soluk 150 × 250, "eksik ölçü" düşüyor, sağ fonun önerilen miktarı dolu; sağ fona 140 girince yalnız genişlik bağımsız; teklif PDF'inde sağ fon satırı 150 × 250 (ya da 140 × 250).

## 4. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### 3a. PM doğrulaması sonucu (2026-10-22, emülatör, `7e1f758`)
tsc temiz, jest 1385/1385, release APK kuruldu. Yeni sipariş #4:
- G2: "Fon · Taraf"ta Sol / Sağ / Sol + Sağ; Sol + Sağ → PERDELER 2, eksik 5→9; tek geri al → 0 fon, eksik 5; ileri al → 2 fon.
- G3: Sol fon 150 × 250 → Sağ fon soluk 150 × 250, eksik 9→5; Sağ fon önerisi "150 cm × 2,5 + 20 cm = 3,95 mt"; Sağ genişlik 140 → yalnız genişlik bağımsız, öneri 3,70 mt, yükseklik eşten.
- G1: kumaş adı "Örnek Tekstil – Fon Kadife 310 – Antrasit" ve "Normal Pile · 3,70 mt × 650 = 2.405 TL" tam metin, iki satıra sarıyor.
- PDF satırı emülatörde ayrıca alınmadı (sipariş kilitlenmedi); `docLine` aynı `effectiveFon*` fonksiyonundan okuyor ve jest testi (`fonPeer.test.ts` belge satırı) geçiyor.
