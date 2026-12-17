# Web S3: Sipariş Detayı (salt okunur) — Contract

**Tarih:** 2026-12-17 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK. Sahibinin "devret" demesi bekleniyor.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9.10 (Aşama 2 dilim 1). Önceki tur: `archive/WEB_S2_LISTELER_CONTRACT.md` (bitti). Sonraki tur: S4 belgeler (Müşteri Teklifi, İmalat Föyü, Sözleşme görüntüleme/yazdırma).

Dev push etmez, uzağa uygulamaz. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Panelde bir sipariş açılır ve tabletteki iki ekranın bilgisi görünür:
- **Ölçü:** odalar, pencerelerin çizimi ve ölçüleri.
- **Özet:** ürün satırları, aksesuar kalemleri, para zinciri, ödemeler.

Veri S2'deki `useCompanyData`'dan gelir. Yeni çağrı ve yeni sorgu yok.

- **Salt okunur:** ölçü girme, ürün ekleme, fiyat, iskonto, kapora, ödeme, ürün durumu değiştirme, kilit / "Düzenlemek için aç", arşivleme yok.
- **Çizim tabletin PDF çizimidir:** web'de Skia yok. Pencere, `shared/documents/windowSketch.ts`'in ürettiği SVG ile çizilir. Bu SVG İmalat Föyü / Teklif'te kullanılan ve tablette doğrulanmış çizimdir (Revize C: "PDF ölçü ekranıyla bire bir"). Web için yeni çizim kodu yazılmaz.
- **Belgeler S4'te:** Teklif, Föy, Sözleşme düğmeleri bu turda yok.
- **Bulut şeması, Supabase ve tablet davranışı değişmez.**

## 1. Ortak kod (`shared/`)

### 1a. Pencere çizim modelini dışa aç

`shared/domain/document.ts` içindeki `windowSketch(win, ribbonSpacingCm)` bugün dosyaya özel. **Adı ve gövdesi değişmeden** `export` edilir. `buildOrderDocument` onu kullanmaya devam eder.

Dahil olmayan katman modelde `included: false` ile kalır, SVG onu teklifteki gibi soluk çizer. Ölçü ekranı da dahil olmayanı gösterdiği için web'de süzülmez (`withoutExcludedLayers` yalnız föyde kullanılır).

Test (tablette): bir fixture penceresi için `windowSketch` çıktısı, `buildOrderDocument(..., 'quote')` içindeki aynı pencerenin `sketch`'iyle `toEqual`.

### 1b. Başka değişiklik yok

Özet tarafının bütün fonksiyonları zaten `shared/`'da: `orderSummaryRows`, `orderSummaryNotIncludedGroups`, `orderMoney`, `orderMoneyRows`, `formatQuantity`, `formatMoney`, `supplyStatusLabel`, `orderSupplyCounts` / `notInShopSummary`, `formatDeliveryDate`, `lockedLabel`, `orderBadge`, `measurementSubtitle`, `productLayerLabels`. Ekran bunları çağırır. Para, miktar ve etiket hesabı ekranda yazılmaz.

## 2. Panel

### 2a. Rota ve gezinme

- Rota `/orders/:id`, adı `order`, `companyOnly`, `navName: 'customers'`. Yol kırıntısı: Müşteriler › <müşteri adı> › <sipariş no> (S2'deki `crumbOverride` düzeni, gerekirse iki seviyeye genişletilir).
- S2'de tıklanmayan sipariş satırları artık bu rotayı açar: müşteri detayındaki tablo ve aramadaki "Siparişler" tablosu (Müşteriler ve Arşiv). Satır bağlantıdır (`RouterLink`), klavyeyle de açılır.
- Görünmeyen ya da olmayan `:id` → "Sipariş bulunamadı." + müşteriye / Müşteriler'e dönüş.
- Arşivli ve kilitli sipariş açılır. Üstte durum görünür (§2b).

### 2b. Sayfa başı

- Başlık: müşteri adı + `formatOrderNumber`.
- Alt satır: `measurementSubtitle` ya da `summarySubtitle`'ın verdiği metin ("S1 Test · 1 oda · 1 pencere"). Hangisinin tabletteki karşılığı olduğuna dev tabletin `summary` / `measurement` ekranlarından bakar, metni kendisi kurmaz.
- Sağda: Sipariş tarihi (`formatOrderDate`), Teslim tarihi (`formatDeliveryDate`, boşsa "—"), durum rozeti (S2'nin `OrderStatusBadge`'i).
- Kilitliyse şerit: `lockedLabel(order)` ("Sipariş tamamlandı · 09.12.2026"). Arşivliyse "Arşivde" etiketi. Düğme yok.
- Model no ve sipariş notu doluysa sayfa başında küçük bir bilgi bloğu. Boşsa hiç görünmez.

### 2c. İki sekme: "Ölçü" ve "Özet"

Panelin `Tabs` bileşeni kullanılır. Seçili sekme adreste tutulur (`?tab=summary`), varsayılan "Ölçü". Geri tuşu ve yenileme sekmeyi korur.

**Ölçü sekmesi**
- Oda listesi: geniş ekranda solda dikey liste, dar ekranda üstte yatay kaydırılan seçici. Her odada ad ve "n pencere". Seçili oda adreste değil, sayfa durumunda tutulur, ilk oda seçili açılır.
- Seçili odanın pencereleri alt alta. Her pencerede başlık ("Pencere 1"), çizim ve altında ölçü özeti yer alır.
  - Çizim: `windowSketchSvg(windowSketch(win, shop.ribbonSpacingCm))`, `v-html` ile basılır. Metinleri `escapeHtml`'den geçtiği için XSS yönünden güvenli (PM denetledi). Kapsayıcı genişliğe göre ölçeklenir (`width: 100%; height: auto`), piksel sabiti yok.
  - Ölçü özeti: toplam genişlik ve sol/sağ yükseklik. Boş ölçü `?` görünür (kural 1). Tabletteki eksik ölçü sayısı (`domain/missing.ts`) varsa pencere başlığında "n ölçü eksik".
- Pencere yoksa "Bu odada pencere yok."

**Özet sekmesi** (tablet Sipariş Özeti, yazma kontrolleri olmadan)
- Oda kartları (`orderSummaryRows`): oda adı + oda alt toplamı. Satırlarda etiket (rozet), kumaş adı (`fabricName`, `fabricSub` ikinci satırda), seçenek özeti (`options`), pile adı, miktar (`formatQuantity(quantity, unit)`), birim fiyat, tutar ve ürün durumu (`supplyStatusLabel`, salt okunur rozet). Ek kalemler girintili "+ ad", ek kalemi olan katmanda alt toplam satırı. `rustikTally` varsa kart altında.
- Eksik değerler: miktar/fiyat `null` ise "—". Tablette "Kumaş seçilmedi" görünüyorsa aynı metin.
- "Siparişe dahil değil" kartı (`orderSummaryNotIncludedGroups`), varsa.
- Aksesuar kartı: `order.items`, satır tutarı `itemTotal`, hediye `isGift` → `GIFT_LABEL`.
- Mağazada olmayan ürün uyarısı: `notInShopSummary(orderSupplyCounts(order))` boş değilse bilgi şeridi. "Tümünü Sipariş Verildi Yap" düğmesi yok.
- Tutar Özeti: `orderMoneyRows(order, orderMoney(order))` satırları sırasıyla, işaret sütunu (`sign`) ve "Kalan" vurgulu. Ödeme satırları da buradan gelir. "+ Ödeme Ekle" yok.
- Geniş ekranda iki sütun (solda satırlar, sağda Tutar Özeti), dar ekranda alt alta. Tablo dar ekranda yatay kayar.

### 2d. Yazı tipi

Çizim SVG'si `'Barlow Semi Condensed', 'Barlow'` ister. Panelin `style.css`'teki Google Fonts adresine `Barlow Semi Condensed` (400, 500, 600, 700) eklenir. Paket eklenmez.

## 3. Doğrulama (dev)

1. `mobile/`: `npx tsc --noEmit` temiz, `npx jest` tamamı geçer (yeni test dahil).
2. `panel/`: `npm run build` ve `npm run lint` temiz.
3. Mock modunda: mock verisindeki siparişler açılır. Ölçü sekmesinde çizim görünür, boş ölçü `?` olarak görünür. Özet'te satırlar, ek kalem, aksesuar ve para zinciri görünür. Kilitli ve arşivli sipariş açılır. Bulunamayan sipariş mesajı çıkar. Mock verisi bu durumları kapsamıyorsa (ek kalem, aksesuar, ödeme, dahil olmayan katman, eksik ölçü) `lib/mocks/companyData.ts`'e örnek eklenir, adlar yine "Örnek …".
4. Gerçek Supabase'e dev bağlanmaz.

## 4. Kapsam dışı

- Her türlü yazma (dilim 2), düzenleme kilidi.
- Belgeler: Teklif, Föy, Sözleşme, yazdırma (S4).
- Çizimde yakınlaştırma / kaydırma, ölçü etiketine tıklama.
- İmza görüntüleme (S4, sözleşmeyle).

## 5. Alt görevler (her biri ayrı commit)

- **S3a** — `windowSketch` export + test (§1a).
- **S3b** — rota, satır bağlantıları, sayfa başı, Ölçü sekmesi, yazı tipi (§2a, §2b, §2c Ölçü, §2d).
- **S3c** — Özet sekmesi (§2c Özet), mock verisi tamamlanır, §3'ün tamamı.

## 6. PM doğrulaması

- Diff denetimi: hesap ekranda değil, hepsi `shared/` çağrısı. `v-html` yalnız çizim SVG'sinde.
- Canlı (yerel panel + gerçek Supabase, sahibinin hesabı, parolayı sahibi girer; tarayıcı eklentisiyle):
  - S1 Test #1 → Ölçü: D30 · C120 · D30 = (180), 250 / 250, TÜL 180×250. Tabletteki ölçü ekranı ve İmalat Föyü çizimiyle aynı.
  - Özet: Tül, Kumaş seçilmedi, Sipariş edilmedi, tümü 0 TL, teslim tarihi "—", "Sipariş tamamlandı · 09.12.2026" şeridi. Tabletteki Sipariş Özeti ile aynı.
  - Müşteri detayından ve aramadan sipariş açılır, yol kırıntısı doğru, `?tab=summary` yenilemede korunur.
  - 375 px: iki sekme, çizim taşmıyor, tablo yatay kayıyor.
  - Daha zengin bir sipariş için Demo firmasının örnek siparişi (sahibi Demo'yla girer): oda sayısı, satırlar, tutar tablettekiyle karşılaştırılır.
- Push ve Cloudflare yayını: doğrulama geçince PM.

## 7. Sahibine sorular (devretmeden önce)

1. Sipariş sayfasında tabletteki iki ekran **iki sekme** olsun mu ("Ölçü" / "Özet")? Alternatif: tek uzun sayfa (önce çizimler, altında özet).
2. Çizim için tabletin PDF'teki çizimini kullanmak (canlı tuval değil, ama aynı görüntü) uygun mu?
3. Sipariş notu ve model no sayfa başında görünsün mü? Tablette yalnız Özet'te ve belgeye basılmıyor.
