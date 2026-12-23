# Web Panel W1: İskelet + Giriş — Contract

**Tarih:** 2026-12-05 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-05). Canlı: https://panel.perdestudio.com.tr
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9 (web panel kararları, Aşama 1), §6.8 madde 6 (panelde Supabase tek modülde), §1.9 (giriş kişi bazlı, `account_status()`). Template: `github.com/batuhanars/dashboard-template` (sahibinin; Vue 3.5 + Vite 8 + TS 6 + Tailwind 4 + shadcn-vue/reka-ui, Pinia, vue-query, vee-validate + zod, vue-i18n, `src/lib/api.ts` tek veri kapısı + mock katmanı, `agent/` içinde kendi kuralları).

Dev push etmez, uzak Supabase'e **yazmaz** (yalnız mevcut deneme hesabıyla giriş/okuma, PM doğrulamasında). Contract dışına çıkmak gerekirse dur, PM'e dön.

---

## 0. Aşama 1 tur haritası (bilgi; yalnız W1 devredildi)
- **W1** iskelet + giriş + boş ana sayfa (bu contract)
- W2 e-posta (Resend SMTP) + Turnstile + parolamı unuttum (web)
- W3 kayıt sihirbazı + e-posta doğrulama + otomatik 30 gün deneme (şema + ekran)
- W4 paketler + ödeme bildirimi + ödeme geçmişi; sistem yöneticisi: firmalar listesi, ödeme onayı, yaklaşan bitişler
- W5 hesap silme talebi + tablette "Parolamı unuttum"
- → Play üretim

## 1. Yapılacak
1. **`panel/` klasörü:**
   - Template'in içeriği kopyalanır. Template'in git geçmişi ve `.git` klasörü gelmez.
   - Kendi `package.json` ve `package-lock.json` dosyası olur (monorepo kuralı, workspaces yok). Ad `perde-studio-panel`.
   - Node sürümü `.nvmrc` ile yazılır, `landing/` ile aynı yaklaşım.
   - Template'in `agent/` klasöründeki `CONVENTIONS.md` panelin kod kuralıdır. Dev onu okur ve uyar. `agent/` içindeki contract ve task örnekleri silinir, kurallar kalır.
2. **Paketler:**
   - Template'in paketleri kalır (sahibinin 11-25 kararı).
   - **Eklenen tek paket `@supabase/supabase-js`**, `mobile/` ile aynı ana sürümden.
   - `axios` ve JWT yenileme katmanı Supabase oturumu ile değişir. axios'u kullanan başka yer kalmazsa paket kaldırılabilir; dev raporunda bunu belirtir.
3. **Veri kapısı:**
   - `supabase-js` **yalnız** `src/lib/api.ts` ve onun yanındaki `src/lib/supabase.ts` (istemci oluşturma) dosyalarında import edilir.
   - Başka dosyada import edilmediğini bir denetim betiği ya da lint kuralı doğrular. Tablettekinin karşılığı `supabaseImportGuard`.
   - Mock katmanı (`VITE_USE_MOCKS`) korunur. Mock'lar Supabase döneminin şekline uyarlanır, eski kullanıcı/rapor mock'ları silinir.
4. **Ortam değişkenleri:**
   - Değişkenler `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` (publishable) ve `VITE_APP_NAME=Perde Studio`.
   - `.env.example` güncellenir. `.env.local` depoya girmez.
   - Değerler tabletin `.env.local` dosyasındakilerle aynı proje. PM verir, dev gerçek değere ihtiyaç duymadan mock'la çalışır.
5. **Ekranlar** (metinler `locales/tr.json`'da, panelde sabit metin yazılmaz):
   - **Giriş Yap:**
     - e-posta + parola
     - hata metinleri tabletteki K2 metinleriyle aynı anlamda (yanlış bilgi, ağ yok)
     - "Parolamı unuttum" bu turda yok (W2)
     - kayıt bağlantısı yok (W3'te gelir)
   - **Oturum:**
     - Supabase oturumu tarayıcıda kalıcıdır, sayfa yenilenince düşmez
     - Çıkış Yap düğmesi
     - korumalı rotalar oturumsuzken Giriş'e döner
   - **Ana sayfa (boş iskelet):**
     - üstte firma adı
     - kullanıcının adı ve rolü
     - abonelik bitiş tarihi
     - veriler `public.account_status()` çağrısından gelir, sunucuda zaten var
     - aktif değilse (abonelik bitmiş ya da üye pasif): §1.10 gereği panel yine açılır, Ana sayfada şerit gösterilir: "Hesabınız aktif değil." Müşteri/sipariş menüsü zaten yok.
   - **Kenar menü:** yalnız Ana sayfa ve Hesabım. Hesabım bu turda yalnız ad ve e-postayı gösterir, düzenleme yok.
   - Template'in kullanıcı listesi, demo grafikler ve demo ayar sayfaları kaldırılır. Tema (açık/koyu) ve yerleşim kalır.
   - Dil seçici kaldırılır, i18n altyapısı kalır, varsayılan ve tek dil `tr`.
6. **Görünüm:**
   - Marka adı "Perde Studio".
   - Renkler tabletin marka turundaki değerlerinden alınır (`mobile/` tema dosyalarına bak, değer çıkar, göz kararı değil).
   - Favicon tabletin simgesinden.
   - Yeni tasarım turu açılmaz (kural 8), template'in düzeni kullanılır.
7. **Yayın hazırlığı:**
   - `npm run build` çıktısı `dist/`.
   - SPA yönlendirmesi için `public/_redirects` (`/* /index.html 200`).
   - Template'teki `.htaccess` silinir, Cloudflare Pages'te işe yaramıyor.
   - Cloudflare Pages projesini ve DNS'i sahibi + PM açar, dev açmaz.

## 2. Kapsam dışı
- Kayıt, e-posta, parola sıfırlama, ödeme, sistem yöneticisi (W2–W4).
- Tabletteki modüllerin web karşılığı ve ortak kod (Aşama 2).
- Panelde yazma: bu tur **hiçbir tabloya yazmaz**.

## 3. Doğrulama (dev)
1. `npm run build` hatasız; bunun içinde `vue-tsc` tip denetimi de var.
2. Lint ve format temiz (template'in kuralları).
3. Import denetimi: `supabase-js` `api.ts` ve `supabase.ts` dışında yok. Bilerek ihlal eden bir dosya eklenince denetim düşer.
4. Mock modunda Giriş → Ana sayfa → Çıkış akışı çalışır. Kayıt dışı ekranların ekran görüntüleri 1440 ve 1024 genişlikte alınır.
5. Yatay taşma olmamalı: 1024, 1440 ve 768 genişlikte `scrollWidth` ölçülür (kural 7, esnek yerleşim).

## 4. Alt görevler
- **W1-1:** template'i `panel/`e al, sadeleştir, paketler, `.nvmrc`, `_redirects`, commit.
- **W1-2:** `supabase.ts` + `api.ts` + import denetimi + mock uyarlaması, commit.
- **W1-3:** Giriş, oturum, Ana sayfa, Hesabım, kenar menü, marka, commit.

## 5. PM doğrulaması
1. Gerçek Supabase'e karşı yerelde (`npm run dev`) deneme hesabıyla giriş yapılır. Ana sayfada firma adı ve bitiş tarihi doğru görünür, yenilemede oturum kalır, Çıkış çalışır.
2. Yanlış parolada hata metni çıkar ve parola konsola ya da ağ kaydına düz yazılmaz (yalnız Supabase auth isteğinde).
3. Sahibiyle Cloudflare Pages projesi açılır: kök `panel/`, komut `npm run build`, çıktı `dist`, ortam değişkenleri tanımlanır. Ardından `panel.perdestudio.com.tr` yayında olur ve canlıda 1. madde tekrarlanır.

## 6. Sonuç (2026-12-05, PM)
- Commit'ler: W1-1 2dc9c83 · W1-2 4f2cd0d · W1-3 b657332 · W1b 88ec998 (site logosu) · W1c 1aef804 (logo oranı site ile aynı, üst çubuk 72px). Push edildi.
- §5.1: sahibi gerçek Supabase'e karşı kendi deneme hesabıyla girdi; firma adı, rol ve bitiş doğru göründü. Deneme firmasının bulutta "Diamond Perde Tasarım" adını taşıdığı görüldü (11-30 emülatör provası); panel hatası değil, sahibi Ayarlar modülü gelince kendisi düzeltecek.
- §5.3: Cloudflare Pages projesi `perde-studio-panel` (kök `panel`, `npm run build`, `dist`, NODE_VERSION 22, dört VITE_ değişkeni). İlk derleme Cloudflare tarafında "unable to submit build job" ile düştü, yeniden denemede geçti. `panel.perdestudio.com.tr` CNAME bağlandı. `/`, `/login`, `/account` 200 (SPA yönlendirmesi çalışıyor). Derlemede Supabase adresi ve publishable anahtar var, mock hesapları yok.
- Build watch paths: panel `panel/*` + `shared/*` (2026-12-23), site `landing/*` (artık birbirinin commit'iyle derlenmiyorlar).
- Açık: canlı adreste sahibinin girişi (§5.1'in canlıda tekrarı).
