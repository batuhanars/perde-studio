# Landing: Tanıtım Sitesi + Hukuki Metinler — Contract

**Tarih:** 2026-10-21 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Monorepo (`0dc7475`), tablet `mobile/` altında.
**Sonra:** Cloudflare Pages + DNS (sahibi + PM), Play mağaza girişi (politika adresleri buradan).

## 1. Ne var, ne yok (sahibi kararları, 2026-10-21)
**Var:** `landing/` altında statik tanıtım sitesi; dört sayfa: Ana sayfa, Gizlilik Politikası, KVKK Aydınlatma Metni, Kullanım Koşulları.
**Yok:** fiyat · iletişim bilgisi (e-posta/telefon; ileride `@perdestudio.com.tr` adresi açılırsa eklenir) · kayıt/giriş · form · çerez · analiz/izleme aracı · indirme düğmesi (kapalı test bitince Play linki eklenir; şimdilik "Yakında Google Play'de" metni, link yok) · blog · İngilizce.

## 2. Teknik — KİLİTLİ
- **Nuxt 4** (son kararlı sürüm, en az iki haftalık; sahibinin kankaverse/landing'i Nuxt 3, aynı yol; Nuxt 3 bakımı bittiği için 4). Statik üretim: `nuxt generate` → `landing/.output/public`. SSR sunucusu yok.
- Kendi `package.json` + `package-lock.json` (workspaces yok). Node sürümü `.nvmrc` ya da `engines` ile yazılır (Cloudflare Pages derlemesi için).
- Stil: Tailwind (`@nuxtjs/tailwindcss`) ya da düz CSS; dev seçer, raporlar. **Renkler tablet uygulamasının token'larından** (`mobile/tailwind.config.js`): `primary #16304E`, `primary-dark #11243B`, `primary-light #ECEEF1`, `text #14201F`, `text-secondary #3A4C4D`, `text-muted #6C7B7D`, `surface #F8FAFA`, `surface-alt #F1F4F4`, `line #D6DCDE`, vurgu `amber #E79B23` (az, yalnız küçük vurgu). Değerler `landing` içinde tek bir tema dosyasında durur.
- Yazı tipi **Barlow** (+ başlıkta Barlow Semi Condensed, uygulamadaki gibi) **yerel olarak** gömülür (`@fontsource` paketleri ya da `public/fonts`); Google Fonts'a istek yok (çerez/izleme yok sözü + KVKK metni).
- Logo: `mobile/assets/brand/logo.png` → `landing/public/`. Favicon ve `apple-touch-icon` logodan. OG görseli (1200×630) logo + ad, sade.
- Hukuki metinler `contracts/landing/*.md` dosyalarından gelir; **metin değiştirilmez**. Nuxt Content ya da derleme anında markdown → HTML (dev seçer). Yer tutucular: `{{TARIH}}` → `21 Ekim 2026`; `{{IL_ILCE}}`, `{{IL}}`, `{{ILETISIM}}` tek bir yapılandırma dosyasında sabit olarak durur, sahibinden değer gelene kadar `{{...}}` görünür kalmasın diye **derleme hata verir değil, PM'e raporlanır**: geçici değerler `IL_ILCE = "[il/ilçe]"` vb. ve sayfada görünür; PM yayından önce doldurur.
- Adresler: `/`, `/gizlilik`, `/kvkk`, `/kullanim-kosullari`. Sondaki eğik çizgi tutarlı (Cloudflare Pages ile uyumlu). `sitemap.xml` + `robots.txt` (her şey açık). `<html lang="tr">`, sayfa başına başlık ve açıklama meta'sı.
- Esnek yerleşim: 360 px telefon genişliğinden geniş masaüstüne kadar yatay kaydırma yok. Erişilebilirlik: başlık hiyerarşisi, görsellerde `alt`, kontrast AA.
- JS gerekmez; sayfa JS kapalıyken de okunur (statik HTML).

## 3. Ana sayfa içeriği (metin PM'in; dev kelime değiştirmez, düzen dev'in)
1. **Üst çubuk:** logo + "Perde Studio". Sağda bağlantı yok (tek sayfa); dar ekranda da aynı.
2. **Giriş:** başlık **"Ölçüden siparişe, perdecinin tableti."** Alt metin: "Perde Studio, pencere ölçüsünü kağıt yerine tablette almanızı sağlar. Ölçüyü girersiniz, pencere çizimi kendiliğinden oluşur; teklif, imalat föyü ve sözleşme tek dokunuşla hazır." Altında rozet metni: "Yakında Google Play'de". Yanında/altında tablet ekran görüntüsü (ölçü ekranı).
3. **Nasıl çalışır (üç adım):** "Müşteriyi ve odaları ekleyin" · "Ölçüleri girin, çizim kendiliğinden çıksın" · "Teklifi paylaşın, sözleşmeyi tablette imzalatın".
4. **Özellikler (kart ızgarası, altı kart):**
   - **Parametrik pencere çizimi** — "Elle çizim yok. Duvar ve cam parçalarını girersiniz, pencere ölçekli çizilir; eksik ölçü `?` ile işaretlenir."
   - **Tül, fon, stor, jaluzi, plise** — "Her ürün pencerenin üzerinde katman olarak görünür; zincir yönü, çift tül, rüstik dahil."
   - **Kumaş kataloğu ve pile** — "Kendi kumaşlarınızı ve pile katsayılarınızı girin; miktar ölçüden önerilir, isterseniz düzeltirsiniz."
   - **Teklif ve imalat föyü** — "Müşteriye teklif, atölyeye imalat föyü: çizimiyle birlikte PDF olarak paylaşın ya da yazdırın."
   - **Sözleşme ve imza** — "Kendi sözleşme maddelerinizi yazın; müşteri ve siz tablette imzalayın."
   - **İnternetsiz çalışır, veri sizde** — "Bütün bilgiler tabletinizde durur. Yedeği tek dosya olarak Drive'a alırsınız."
5. **Ekran görüntüleri:** 3–4 tablet görüntüsü (PM verir: ölçü ekranı, sipariş özeti, teklif PDF'i, sözleşme/imza). PM görselleri `contracts/landing/img/` altına koyar; dev o ana kadar aynı oranlı (16:10) yer tutucu kullanır.
6. **Gizlilik vurgusu (kısa bant):** "Müşteri bilgileriniz bize gelmez. Hesap yok, reklam yok, izleme yok." + "Gizlilik Politikası" bağlantısı.
7. **Alt bilgi:** "© 2026 Perde Studio" · Gizlilik Politikası · KVKK Aydınlatma Metni · Kullanım Koşulları.

Görsel yön: sade, ferah, uygulamayla aynı lacivert/açık zemin; kağıt-ölçü dünyasına küçük bir gönderme (ince ölçü çizgisi / kesikli çizgi süsü) serbest ama abartısız. Stok fotoğraf yok. Emoji yok.

## 4. Kabul
`landing/` içinde `npm run generate` hatasız; `.output/public` içinde dört sayfanın HTML'i, `sitemap.xml`, `robots.txt`. `npx nuxi typecheck` (varsa) temiz. Dev yerelde `npx serve .output/public` (ya da `nuxt preview`) ile açıp bağlantıları kontrol eder. Dış alan adına giden tek istek yok (font, analiz, CDN). Tek ya da birkaç commit, başlıklar `Landing L1: ...`.

**Dev push etmez.** Mobil uygulamaya (`mobile/`) dokunmaz. Satır sonlarını koru.

## 5. PM doğrulaması
Tarayıcıda (Chrome) 360 / 768 / 1440 genişlikte: yatay kaydırma yok (ölçülerek: `document.documentElement.scrollWidth <= innerWidth`), dört sayfa açılıyor, ağ sekmesinde dış istek yok, yasal metinler kaynakla aynı. Sonra sahibine taslak gösterimi.

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### 5a. PM doğrulaması sonucu (2026-10-21, Chrome, `1dc7778`)
`npm run generate` hatasız. Dört sayfa 360 / 768 / 1440 genişlikte iframe'de ölçüldü: `scrollWidth` = genişlik − kaydırma çubuğu (15), yatay taşma yok. Yer tutucu kalmadı (il/ilçe ve e-posta dolduruldu); e-posta yalnız üç hukuki sayfada `mailto`, ana sayfada yok. Ağ: bütün istekler aynı kaynaktan (font yerel), dış alan adı yok; HTML'de `<script>` yok. Kalan: ekran görüntüleri (temiz örnek veriyle, PM), sahibi onayı, Cloudflare Pages.

## L2 · Marka ve Referanslar (sahibi, 2026-10-21)
- **Üst çubuk:** düz "Perde Studio" yazısı kalkar; yerine **simge logo (büyütülmüş) + yazılı logo** (`contracts/landing/img/wordmark-navy.png`, sahibinin yazılı logosu, zemin şeffaf, `primary #16304E`'e boyandı; siyah aslı `wordmark-black.png`). Simge bugünkünden belirgin büyük (masaüstünde ~56–64 px, telefonda ~44 px), yazılı logo simgenin yüksekliğine oturur; dar ekranda ikisi de görünür, taşmaz. `alt="Perde Studio"` (görseller birlikte tek erişilebilir ad).
- **Giriş bölümü (hero):** başlığın üstünde ya da yanında simge logo büyük bir marka öğesi olarak yer alabilir (uygulamanın açılış ekranındaki logo); dev düzeni önerir, tek görsel tekrar abartılmaz.
- **Referanslar bölümü** (Gizlilik bandından önce): başlık **"Referanslar"**, alt başlık **"Perde Studio'yu kullanan dükkânlar"**. Altında dükkân kartları listesi; veri `site.config.mjs` içinde dizi (`references: [{ name, city, logo }]`). İlk kayıt: `{ name: 'Diamond Perde Tasarım', city: 'Uşak', logo: null }`. Logo yoksa kart adı yazıyla gösterir (baş harfli yuvarlak rozet + ad + şehir); logo gelince yalnız `logo` alanı dolar. Tek kartla da dengeli durur (ortalı ya da sola dayalı, boş ızgara görünmez).
- `og.png` ve favicon değişmez.

### L2b · Logo oranı (sahibi, 2026-10-21: "yazılı logo küçük, rozet büyük olsun, orantısız")
PM ölçümü (`ee6b33b`, 1440 px): `logo.png` 56×56 ama rozet dosyada şeffaf boşlukla ~%77'si kadar çiziliyor; `wordmark.png` 147×56 kutuyu tam dolduruyor → rozet yazıdan küçük görünüyor.
- Üst çubukta rozet için `contracts/landing/img/logo-badge.png` (boşluğu kırpılmış, 256 px kare) kullanılır; `public/logo.png` (og/favicon kaynağı) değişmez.
- Rozet: ≥768 px'te **72 px**, telefonda **56 px**. Yazılı logo yüksekliği rozetin **~%55'i** (≥768: ~40 px, telefon: ~31 px), dikeyde ortalı; aradaki boşluk ~12 px.

### L3 · Ekran görüntüleri (PM, 2026-10-21)
PM emülatörde (`com.perdestudio.app`, 2560×1600) örnek veriyle aldı: firma **Örnek Perde**, müşteri "Elif Yılmaz" ve telefon `0532 000 00 00` uydurma, katalog "Örnek Tekstil". Dosyalar `contracts/landing/img/shots/` (WebP, q85):
- `olcu.webp` 1600×1000 — ölçü ekranı (Salon, 60/244/60, tül + iki fon + stor, sağ panel) → **hero görseli** ve "Ekranlardan" 1. sıra. Alt yazı: "Ölçü ekranı: pencere girdiğiniz ölçüyle çizilir."
- `ozet.webp` 1600×1000 — Sipariş Özeti. Alt yazı: "Sipariş özeti: iskonto, kapora ve kalan tek bakışta."
- `teklif.webp` 1100×1113 (dikey sayfa) — müşteri teklifi PDF'i. Alt yazı: "Müşteri teklifi: çizimiyle birlikte PDF."
- `sozlesme.webp` 1600×1000 — imzalı sözleşme. Alt yazı: "Sözleşme: müşteri ve satıcı tablette imzalar."
- Kurallar: 16:10 yer tutucular kalkar; teklif görseli dikey olduğu için kutuda kırpılmaz (`object-fit: contain`, açık zemin) ya da ızgarada kendi oranıyla durur, dev seçer. `loading="lazy"` (hero hariç), `width`/`height` öznitelikleri (yerleşim kayması yok), anlamlı `alt`. Görseller `landing/public/shots/` altına kopyalanır.

### 5b. PM doğrulaması L2–L3 (2026-10-21, Chrome, `337678e`)
Üst çubuk: rozet 72×72 + yazılı logo 105×40 (1440), 56 + 82×31 (360). Altı görsel yükleniyor (rozet, yazılı logo, 4 ekran; hero `olcu.webp`). 360 / 768 / 1440'ta `scrollWidth` = genişlik − 15, taşma yok. Ekranlardan ızgarası 2×2, teklif dikey oranıyla kırpılmadan. Referanslar: "Diamond Perde Tasarım · Uşak" baş harf rozetiyle. Alt bilgi "© 2026 Perde Studio". Kalan: sahibi onayı, Cloudflare Pages + DNS, Diamond logosu gelince `references[0].logo`.

### L4 · Örnek veri, Diamond logosu (sahibi, 2026-10-21)
- Sahibi: görsellerde gerçek dükkân adı + gerçekçi müşteri adı "başkalarının verisini paylaşıyor" izlenimi verebilir. **Görseller yeniden alındı** (F1 fon görünümüyle): firma "Örnek Perde Atölyesi", müşteri "Örnek Müşteri", adres "Örnek Mah. Uşak". Aynı dosya adları, `contracts/landing/img/shots/` → `landing/public/shots/` üzerine yazılır. L3'teki "Diamond Perde Tasarım" görsel notu geçersiz; Diamond yalnız Referanslar'da.
- "Ekranlardan" bölümünün altına küçük, soluk not: **"Görsellerdeki bilgiler örnektir."**
- Referans kartı: `references[0].logo` → `contracts/landing/img/diamond-perde-tasarim.png` (sahibinin PDF'inden, şeffaf, 512 px, siyah) `landing/public/references/` altına. Logo kartta ~72–88 px kare, ad ve şehir yanında kalır. Logo siyah; lacivert sayfa bandına değil beyaz karta oturur.

### 5c. PM doğrulaması L4 (2026-10-21, Chrome, `a988249`)
Bütün görseller yükleniyor (0 hatalı), yeni görüntülerde "Örnek Perde Atölyesi / Örnek Müşteri"; sayfada "Diamond" yalnız Referanslar'da (1 geçiş); "Görsellerdeki bilgiler örnektir." notu var; Diamond logosu kartta. 360/768/1440 taşma yok. Yayın: sahibi Cloudflare Pages + nameserver.

### L5 · Referans yalnız logo (sahibi, 2026-10-21)
Logo zaten dükkânın adını taşıyor; kartta ad + şehir tekrar. Logosu olan referans **yalnız logo** olarak gösterilir: kart çerçevesi/zemin yok, sade logo sırası (masaüstünde logo ~120 px, telefonda ~96 px; birden çok logo yan yana sarar). Ad ve şehir görselin `alt` metninde: `"Diamond Perde Tasarım, Uşak"`. Logosu olmayan referansta bugünkü ad + şehir gösterimi (baş harf rozeti) kalır. `site.config.mjs` veri yapısı değişmez.

### 5d. PM doğrulaması L5 (2026-10-21, Chrome, `3f57c80`)
Referanslar'da yalnız logo (1440: 120 px, 360: 96 px), görünür ad/şehir yok, `alt="Diamond Perde Tasarım, Uşak"`. Taşma yok.

### L6 · Yayın öncesi: veri sorumlusu + iletişim adresi (sahibi, 2026-10-21)
- Hukuki metinlerde veri sorumlusu: **Batuhan Arslan ("Perde Studio")** (PM, `contracts/landing/*.md` güncellendi). Marka tek başına kişi değil; şirket kurulursa ticaret unvanı yazılır.
- `site.config.mjs` `iletisim` → **`iletisim@perdestudio.com.tr`** (Cloudflare Email Routing ile sahibinin kutusuna yönlenir, ücretsiz). Yahoo adresi sitede görünmez. Hukuki sayfalarda mailto aynen.

### 5e. Yayın + arama (PM, 2026-10-22)
Search Console `sc-domain:perdestudio.com.tr` doğrulandı (sahibi ekledi, Cloudflare kaydı), sitemap gönderildi, ana sayfa için dizine ekleme istendi. Cloudflare: `www` → kök 301 (Redirect Rule, yol + sorgu korunur), `perde-studio.pages.dev` → kök 301 (Bulk Redirect, önizleme alt alanları hariç). Canlıda canonical, title, description, OG zaten var (`usePageMeta`).

### L7 · Yapılandırılmış veri (JSON-LD) (sahibi onayı, 2026-10-22)
Yalnız **ana sayfaya** (`/`) tek bir `<script type="application/ld+json">` (statik HTML'e basılır; `noScripts` JSON-LD'yi etkilemez, çalıştırılabilir script değil; etkiliyorsa dev durur, PM'e döner). Değerler `site.config.mjs`'ten okunur, ikinci kez yazılmaz. `@graph` üç düğüm:
- `Organization`: `name` "Perde Studio", `url` site.url, `logo` `site.url + '/logo-badge.png'`, `email` site.iletisim. `sameAs` YOK (henüz hesap yok; Play linki gelince eklenir).
- `SoftwareApplication`: `name` "Perde Studio", `applicationCategory` "BusinessApplication", `operatingSystem` "Android", `description` ana sayfa meta açıklamasıyla aynı metin, `publisher` → Organization `@id`. **`offers`/fiyat YOK** (sitede fiyat yok kuralı), `aggregateRating` YOK (uydurma veri yok).
- `WebSite`: `name` "Perde Studio", `url`, `inLanguage` "tr-TR".
Test: `npm run generate` sonrası `dist/index.html` içinde tek ld+json, geçerli JSON (dev `node -e JSON.parse` ile gösterir), hukuki sayfalarda yok. Commit `Landing L7: ana sayfaya JSON-LD (Organization, SoftwareApplication, WebSite)`. Dev push etmez.

### 5f. PM doğrulaması L7 (2026-10-22, `3cdb437`)
`npm run generate` hatasız. `dist/index.html` içinde tek ld+json, `JSON.parse` geçerli; `@graph` Organization + SoftwareApplication + WebSite, `@id` bağlantısı doğru. `description` meta açıklamasıyla birebir, `logo-badge.png` `public/`ta var. `offers`, `aggregateRating`, `sameAs` yok. Gizlilik, KVKK, kullanım koşulları, 404 sayfalarında ld+json yok; çalıştırılabilir script sıfır. Adres ve e-posta `site.config.mjs`'ten okunuyor, kodda ikinci kez yazılmamış.

### L8 · Paketler bölümü (sahibi onayı, 2026-12-25)
"Sitede fiyat yok" kuralı kalktı: ana sayfada `#paketler` bölümü ve üst çubukta "Paketler" bağlantısı var. Aylık 600 TL, Yıllık 6.000 TL ("12 ay kullanın, 10 ay ödeyin"), 30 gün deneme düğmesi panelde `/signup` açar. Değerler `site.config.mjs`'te; fiyatın asıl kaynağı panel, orada değişince site elle güncellenir. IBAN sitede yok, JSON-LD'de `offers` hâlâ yok. Tablet uygulamasında fiyat/yönlendirme yasağı (CLAUDE.md kural 6) aynen geçerli.

### L9 · Ana sayfa görsel revizesi (sahibi onayı, 2026-12-25)
Marka aynı. Sıra: lacivert giriş (tablet çerçevesi, ana düğme ücretsiz deneme) → kağıttan tablete (kağıtta sağ boy yok, tablette `?`) → çizim ve kumaş hesabı → teklif ve imalat föyü → Paketler → Referanslar → internetsiz çalışma. "Nasıl çalışır", altı özellik kutusu ve "Ekranlardan" kalktı. Görseller 1.0.33 ekranlarından, örnek firma/müşteri. İkinci adım (ayrı onay): kısa videolar, web panel görseli, sık sorular.
Üst çubuk sabit: Özellikler, Teklif ve Föy, Paketler, Referanslar + Giriş Yap + Ücretsiz Deneyin; 960 px altında yalnız Paketler, telefonda yalnız Paketler ve Giriş Yap (hamburger yok).

### L10 · Sık sorulan sorular (sahibi onayı, 2026-12-25)
Paketler'in altında `#sorular`, 8 tahmini soru, JS'siz `<details>`; menüde "Sorular" (geniş ekran sınırı 1080 px oldu). Gerçek sorular geldikçe liste güncellenir. Deneme, ödeme ve veri cevapları kullanım koşulları ve gizlilik metniyle aynı kalmalı. iPad cevabı Instagram'a yönlendirir; "gelecek" sözü ve tarih verilmez (sahibi onayı, 2026-12-25).
