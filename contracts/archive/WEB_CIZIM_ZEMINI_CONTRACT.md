# Web: Çizim zemini + panel sayfa genişliği — Contract

**Tarih:** 2026-12-18 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-18, PM doğrulaması + sahibi onayı). DEVREDİLDİ (2026-12-18, sahibi: "çözüm önerini onayladım", "içeriği biraz genişletelim"; 12-18 netleşti: **bütün modüllerin** içeriği, ana sayfa dahil, ana sayfaya ileride istatistikler gelecek).
**Önceki:** `archive/WEB_S3_SIPARIS_DETAYI_CONTRACT.md` (çizim = PDF'in `windowSketchSvg`'si, panelde yeni çizim kodu yok).

Dev push etmez. Contract dışı bir şey gerekirse durur, PM'e döner. Yalnız `panel/` değişir; `shared/`, `mobile/`, `supabase/` dokunulmaz.

---

## 0. Sorun

1. **Dark temada ölçüler okunmuyor.** `panel/src/views/records/components/WindowSketchView.vue` PDF çizimini şeffaf zeminle basar. Çizimdeki yazılar PDF rengiyle (`DOC_COLORS.text` `#14201F`, "Toplam" `DOC_COLORS.muted`) gelir. Gövde içi kendi açık dolgusuyla okunur, gövde dışındaki ölçüler (parça genişlikleri, yan yükseklikler, "Toplam … cm") koyu kartın üstünde kaybolur. Açık temada sorun yok.
2. **İçerik dar.** Her sayfa kendi sınırını yazıyor ve hepsi farklı: ana sayfa ve Hesabım `max-w-3xl`, Ödemeler ve yönetici ayarları `max-w-4xl`, Paketler ve firma detayı `max-w-5xl`, Kayıtlar ve yönetici listeleri `max-w-6xl`, paket ödeme `max-w-2xl`. Çizim ayrıca `max-w-xl`. Geniş ekranda iki yanda boşluk kalıyor, sayfa değiştikçe genişlik zıplıyor.

## 1. Karar (sahibi onaylı)

- **Çizimin arkasına açık "kâğıt" zemini.** Çizim her temada PDF'teki gibi beyaz kâğıt üstünde görünür. Renkler temaya göre değişmez (S3 kararı: çizim PDF'in aynısı).
- `windowSketch.ts` / `documentColors.ts` değişmez; tema parametresi eklenmez.

## 2. Değişiklik

### 2a. `WindowSketchView.vue`

- Kapsayıcıya sabit açık zemin: beyaz (`bg-white`, PDF sayfası beyaz), ince kenar (`border` tema kenar rengiyle olabilir), köşe yuvarlaklığı ve iç boşluk panelin kart diliyle uyumlu (shadcn token'ları; piksel sabiti değil, Tailwind ölçeği).
- Zemin **dark temada da beyaz kalır** (`dark:` ile koyulaştırılmaz).
- `max-w-xl` kaldırılır ya da büyütülür: çizim kartın genişliğini kullanır, ama tek pencere geniş ekranda ekrandan taşacak kadar uzamaz. Ölçüt §3'te.
- `v-html` ve `escapeHtml` gerekçe yorumu aynen kalır.

### 2b. Panel sayfa genişliği (bütün modüller)

- **Tek kaynak:** sayfa içerik genişliği tek yerde tanımlanır (ör. `components/shared/PageContainer.vue` ya da layout'taki içerik sarmalayıcısı; dev mevcut yapıya en az dokunanı seçer, raporda yazar). Sayfalar kendi `mx-auto w-full max-w-*` sınırını artık yazmaz.
- **Genişlik:** `max-w-7xl` (1280 px). Kapsam: `views/` altındaki bütün sayfalar: ana sayfa (`HomeView`), Kayıtlar (Müşteriler, müşteri detayı, Arşiv, sipariş detayı, belge sayfası), Paketler, paket ödeme, Ödemeler, Hesabım, yönetici sayfaları (firmalar, firma detayı, silmeler, ödemeler, ayarlar). Giriş/kayıt gibi oturum dışı ekranlar kapsam dışı (ortalanmış dar kart kalır).
- **Formlar uzamaz:** sayfa genişler ama form alanları ekran boyu satır olmaz. Form kartı / alan grubu okunur genişlikte kalır (ör. kartın içinde `max-w-2xl` ya da iki sütunlu ızgara). Hangi sayfada form var, nasıl sınırlandı raporda listelenir. Yerleşimi yeniden tasarlama; yalnız taşıma.
- **Ana sayfa:** bugünkü içerik aynı kalır, yalnız genişliği diğer sayfalarla eşitlenir. İstatistik kartları bu turun işi değil (ileride, ayrı tur).
- Dar ekran davranışı bozulmaz: 500 px'te yatay taşma yok (tablolar kendi kutusunda kayar, bugünkü gibi).

### 2c. Kapsam dışı

- Tablo tasarımı (sahibi "Excel tarzı" fikrini ileride düşünecek, panel cilası turunda). Bu turda tablolara dokunulmaz.
- Belge önizlemesi (`OrderDocumentView` iframe'i) zaten beyaz kâğıt; içeriği değişmez, yalnız sayfa kapsayıcısı genişler.

## 3. Doğrulama (dev)

1. `npm run build` + `npm run lint` (panel) temiz. `shared/` ve `mobile/` diff'i boş.
2. Mock veriyle `/orders/:id` Ölçü sekmesi, **dark** temada: parça ölçüleri, yan yükseklikler, "Toplam … cm" ve `?` kutuları okunur. Açık temada görünüm değişmemiş (zemin beyaz, kenar ince).
3. 1440 px genişlikte: çizim kartın genişliğinin belirgin kısmını kullanıyor, tek pencerenin çizimi pencere yüksekliğini (900 px) aşmıyor. Seçilen sınır raporda yazılır.
4. 1440 px'te her sayfanın içerik genişliği aynı (sayfa geçişinde zıplama yok); `grep -rn "max-w-[0-9]xl" panel/src/views` sayfa kapsayıcısı olarak sonuç vermez (kart içi form sınırları hariç, raporda listelenir).
5. 500 px'te bütün sayfalar: `document.documentElement.scrollWidth` ≤ pencere genişliği.
6. İki commit: `fix: panelde cizim zemini dark temada beyaz` ve `refactor: panel sayfa genisligi tek kaynaktan, 7xl`.

## 4. PM doğrulaması

Canlı veri (S1 Test #1 ve Demo #1), iki temada çizim; bütün menü sayfalarında 1440 px ve 500 px genişlik ölçümü (yönetici sayfaları sahibinin hesabıyla); sonra push (Cloudflare'e çıkar).
