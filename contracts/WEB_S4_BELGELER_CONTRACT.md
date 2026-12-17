# Web S4: Belgeler (görüntüle + yazdır) — Contract

**Tarih:** 2026-12-17 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK. Sahibinin "devret" demesi bekleniyor.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9.10 (Aşama 2 dilim 1, son tur). Önceki: `archive/WEB_S3_SIPARIS_DETAYI_CONTRACT.md` (bitti).

Dev push etmez, uzağa uygulamaz. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Panelde sipariş sayfasından tabletteki üç belge açılır ve yazdırılır: **Müşteri Teklifi**, **İmalat Föyü**, **Sözleşme**. Tarayıcının yazdırma penceresinde "PDF olarak kaydet" de vardır, böylece web'den PDF de alınır.

- **Belge tabletteki belgenin aynısıdır.** HTML'i `shared/` kurar:
  - Teklif / Föy: `buildOrderDocument` → `renderDocumentHtml`.
  - Sözleşme: `renderContractHtml`, imzalı anlık görüntüden.
  - Panelde belge şablonu, CSS'i ya da hesabı yazılmaz.
- **Salt okunur:** imza atma, sözleşme maddesi düzenleme, siparişi kilitleme yok.
- **Yeni paket yok** (PDF kütüphanesi dahil), bulut şeması ve tablet değişmez.

## 1. Ortak kod

Değişiklik yok. Kullanılacaklar:

| Ne | Nereden |
|---|---|
| Teklif / föy modeli | `buildOrderDocument({ order, customer, shop, fabrics, pleatTypes, variants, sequence }, kind)` (`shared/domain/document.ts`) |
| HTML | `renderDocumentHtml(doc, fontCss, shop.shopLogo)` / `renderContractHtml(order.contract, fontCss, shop.shopLogo)` |
| Sıra no (dosya adı) | `customerOrderSequence(state.orders, order)` |
| Dosya adı | `doc.fileName` / `contractFileName(customer.name, sequence)` |
| Sözleşme durumu | `isContractComplete(order.contract)`, `contractStatus(order.contract).text` |

Girdi tabletteki `mobile/src/screens/summary/DocumentButtons.tsx` ile birebir aynı kurulur. Dev o dosyayı okur.

## 2. Panel

### 2a. Belge düğmeleri (sipariş sayfası)

Sipariş sayfasının başında üç düğme bulunur: "Müşteri Teklifi", "İmalat Föyü", "Sözleşme". Ne zaman açık olacakları tabletle aynıdır:

- **Sipariş kilitli değilse** düğmeler görünmez. Yerine kısa not gelir: "Belgeler sipariş tamamlanınca hazırlanır." (Tablette düğmeler yalnız kilitli siparişte var, F1-9.)
- **Firma adı boşsa** düğmeler pasif olur ve "Belge başlığı için tabletteki Ayarlar'dan firma adını girin." notu çıkar. Panelde firma ayarı yazılmaz.
- **Sözleşme** yalnız iki imza da atılmışsa açılır (`isContractComplete`). Değilse düğme pasif olur ve altında `contractStatus(...).text` yazar ("İmza bekleniyor", "Müşteri imzaladı, satıcı imzası bekleniyor" …).

### 2b. Belge sayfası

- Rota `/orders/:id/documents/:kind`. `kind` şunlardan biri olur: `quote`, `production`, `contract`. Ad `order-document`, `companyOnly`, `navName: 'customers'`.
- Yol kırıntısı: Müşteriler › <müşteri> › <sipariş no> › <belge adı>.
- Bilinmeyen `kind`, kilitsiz sipariş ya da tamamlanmamış sözleşme durumunda belge çizilmez. "Bu belge şu an hazırlanamıyor." mesajı ve siparişe dönüş bağlantısı çıkar.
- **Sayfa düzeni:**
  - Üstte "← Siparişe dön" bağlantısı ve "Yazdır" düğmesi.
  - Altında belge önizlemesi: `iframe`, `srcdoc` = belge HTML'i, `sandbox="allow-same-origin allow-modals"`. Betik izni yoktur; belge HTML'inde betik zaten yok.
  - Önizleme A4 genişliğinde (595 CSS px) ortalanır. Dar ekranda kendi kutusu içinde yana kayar, sayfa taşmaz. Yükseklik içeriğe göre ayarlanır (yükleme sonrası `contentDocument.documentElement.scrollHeight`), iç kaydırma çubuğu olmaz.
- **Yazdır:** `iframe.contentWindow.print()`. Çağrıdan önce `iframe.contentDocument.fonts.ready` beklenir, yazı tipi yüklenmeden basılmaz. Önerilen PDF adı için iframe belgesinin `<title>`'ı dosya adıyla (uzantısız) değiştirilir. Bu değişiklik HTML string'inde değil, panelde yapılır. Chrome'da adın nasıl göründüğünü dev not eder, PM doğrular.

### 2c. Yazı tipi

Tablet Barlow'u base64 gömer. Web'de `fontCss` olarak Google Fonts `@import` verilir: Barlow 400/600/700 ve Barlow Semi Condensed 600/700, panelin `style.css`'tekiyle aynı adres ailesi. Bu dize panelde tek sabittir. İnternet yoksa sistem yazı tipine düşer; tablettekiyle aynı tavır, hata gösterilmez.

### 2d. Metinler

Düğme ve mesaj metinleri `locales/tr.json`'a girer. Belge adları `documentTitle(kind)`'den, sözleşme için "Satış Sözleşmesi".

## 3. Doğrulama (dev)

1. `mobile/`: `npx tsc --noEmit` temiz, `npx jest` tamamı geçer (sayı değişmez ya da artar).
2. `panel/`: `npm run build` ve `npm run lint` temiz.
3. **Mock modunda:**
   - Kilitli siparişte üç belge açılır. Teklifte fiyat ve tutar kutusu vardır, föyde fiyat yoktur.
   - Kilitsiz siparişte düğme yerine not çıkar.
   - Sözleşme tamamlanmamışsa durum metni çıkar.
   - Yazdır penceresi açılır.
   - Mock'ta imzalı sözleşmeli kilitli sipariş yoksa `lib/mocks/companyData.ts`'e eklenir. İmza için `shared/domain/signature.ts` biçiminde kısa bir örnek çizgi kullanılır, adlar "Örnek …".
4. Gerçek Supabase'e bağlanılmaz.

## 4. Kapsam dışı

- Panelde imza atma, sözleşme maddesi ya da firma ayarı düzenleme.
- Doğrudan PDF dosyası indirme düğmesi (yazdırma penceresinden kaydedilir).
- Belgeyi e-posta / WhatsApp ile gönderme.
- Kilitsiz sipariş için "taslak" belge.

## 5. Alt görevler (her biri ayrı commit)

- **S4a**: rota, belge sayfası (iframe önizleme, yükseklik, dar ekran), Teklif + Föy, yazı tipi, Yazdır (§2b, §2c).
- **S4b**: sipariş sayfasındaki düğmeler ve koşulları, Sözleşme belgesi, mock'a imzalı sözleşme, §3'ün tamamı (§2a, §2d).

## 6. PM doğrulaması

- **Diff:** belge HTML'i yalnız `shared/` render fonksiyonlarından gelir. `iframe` sandbox'ı betiğe izin vermez.
- **Canlı:** yerel panel + gerçek Supabase, parolayı sahibi girer.
  - Demo #1 (kilitsiz) → düğme yok, not var.
  - Kilitli bir siparişte (S1 Test #1, sahibinin hesabıyla) Teklif ve Föy, tablette aynı siparişin önizlemesiyle karşılaştırılır: başlık, müşteri, çizim, satırlar, tutar.
  - Yazdır → "PDF olarak kaydet" → dosya adı ve sayfa bölünmesi kontrol edilir.
  - İmzalı sözleşmesi olan bir sipariş varsa sözleşme ve imzalar tabletteki PDF'le karşılaştırılır. Yoksa mock'la yetinilir ve not edilir.
  - 500 px: önizleme kutu içinde kayar, sayfa taşmaz.
- Push ve Cloudflare yayını doğrulama geçince PM'de.

## 7. Sahibine sorular (devretmeden önce)

1. Belgeler tabletteki gibi **yalnız tamamlanmış (kilitli) siparişte** mi açılsın? Öneri: evet, tabletle aynı kural.
2. Sözleşme yalnız **iki imza da atılmışsa** mı açılsın (yoksa imza durumu yazsın)? Öneri: evet.
3. PDF için ayrı "İndir" düğmesi yerine **tarayıcının Yazdır penceresinden "PDF olarak kaydet"** yeterli mi? Öneri: evet. Ayrı indirme yeni paket ister ve çıktı tabletteki PDF'ten farklılaşabilir.
