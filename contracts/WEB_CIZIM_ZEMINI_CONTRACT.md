# Web: Çizim zemini + Kayıtlar genişliği — Contract

**Tarih:** 2026-12-18 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-18, sahibi: "çözüm önerini onayladım", "içeriği biraz genişletelim").
**Önceki:** `archive/WEB_S3_SIPARIS_DETAYI_CONTRACT.md` (çizim = PDF'in `windowSketchSvg`'si, panelde yeni çizim kodu yok).

Dev push etmez. Contract dışı bir şey gerekirse durur, PM'e döner. Yalnız `panel/` değişir; `shared/`, `mobile/`, `supabase/` dokunulmaz.

---

## 0. Sorun

1. **Dark temada ölçüler okunmuyor.** `panel/src/views/records/components/WindowSketchView.vue` PDF çizimini şeffaf zeminle basar. Çizimdeki yazılar PDF rengiyle (`DOC_COLORS.text` `#14201F`, "Toplam" `DOC_COLORS.muted`) gelir. Gövde içi kendi açık dolgusuyla okunur, gövde dışındaki ölçüler (parça genişlikleri, yan yükseklikler, "Toplam … cm") koyu kartın üstünde kaybolur. Açık temada sorun yok.
2. **İçerik dar.** Kayıtlar sayfaları `max-w-6xl` ile, çizim `max-w-xl` ile sınırlı; geniş ekranda iki yanda boşluk kalıyor.

## 1. Karar (sahibi onaylı)

- **Çizimin arkasına açık "kâğıt" zemini.** Çizim her temada PDF'teki gibi beyaz kâğıt üstünde görünür. Renkler temaya göre değişmez (S3 kararı: çizim PDF'in aynısı).
- `windowSketch.ts` / `documentColors.ts` değişmez; tema parametresi eklenmez.

## 2. Değişiklik

### 2a. `WindowSketchView.vue`

- Kapsayıcıya sabit açık zemin: beyaz (`bg-white`, PDF sayfası beyaz), ince kenar (`border` tema kenar rengiyle olabilir), köşe yuvarlaklığı ve iç boşluk panelin kart diliyle uyumlu (shadcn token'ları; piksel sabiti değil, Tailwind ölçeği).
- Zemin **dark temada da beyaz kalır** (`dark:` ile koyulaştırılmaz).
- `max-w-xl` kaldırılır ya da büyütülür: çizim kartın genişliğini kullanır, ama tek pencere geniş ekranda ekrandan taşacak kadar uzamaz. Ölçüt §3'te.
- `v-html` ve `escapeHtml` gerekçe yorumu aynen kalır.

### 2b. Kayıtlar sayfa genişliği

- `CustomersView`, `CustomerDetailView`, `ArchiveView`, `OrderDetailView`, `OrderDocumentView`: `max-w-6xl` → `max-w-7xl` (dördü aynı kalsın, sayfa geçişinde genişlik zıplamasın).
- Dar ekran davranışı bozulmaz: 500 px'te yatay taşma yok (tablolar kendi kutusunda kayar, bugünkü gibi).

### 2c. Kapsam dışı

- Tablo tasarımı (sahibi "Excel tarzı" fikrini ileride düşünecek, panel cilası turunda). Bu turda tablolara dokunulmaz.
- Belge önizlemesi (`OrderDocumentView` iframe'i) zaten beyaz kâğıt; içeriği değişmez, yalnız sayfa kapsayıcısı genişler.

## 3. Doğrulama (dev)

1. `npm run build` + `npm run lint` (panel) temiz. `shared/` ve `mobile/` diff'i boş.
2. Mock veriyle `/orders/:id` Ölçü sekmesi, **dark** temada: parça ölçüleri, yan yükseklikler, "Toplam … cm" ve `?` kutuları okunur. Açık temada görünüm değişmemiş (zemin beyaz, kenar ince).
3. 1440 px genişlikte: çizim kartın genişliğinin belirgin kısmını kullanıyor, tek pencerenin çizimi pencere yüksekliğini (900 px) aşmıyor. Seçilen sınır raporda yazılır.
4. 500 px'te Müşteriler, müşteri detayı, Arşiv, sipariş detayı: `document.documentElement.scrollWidth` ≤ pencere genişliği.
5. Tek commit: `fix: panelde cizim zemini dark temada beyaz, Kayitlar genisligi 7xl`.

## 4. PM doğrulaması

Canlı veri (S1 Test #1 ve Demo #1), iki temada ekran + ölçüm; sonra push (Cloudflare'e çıkar).
