# Web Panel W3: Kayıt Sihirbazı + E-posta Doğrulama + Ücretsiz Paket — Contract

**Tarih:** 2026-12-05 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-05, sahibi: "mutabık kaldık").
**Kaynak:**
- vault `perde-app-faz2-tasarim.md` §9.5 (bu turun kararları). §1.10'daki otomatik deneme ve §1.9'daki tam kilit, §9.5 ile değişti.
- §1.9: hesap alanları, kişi bazlı giriş, "sistem yöneticisi" terimi.
- §6.8: Supabase'e özgü servis yok, Edge Functions yok.
- `contracts/PANEL_W2_CONTRACT.md`: K1 `token_hash` deseni, K2 = A (Turnstile).
- `contracts/PANEL_W1D_CONTRACT.md`: renkler, uyarı bileşeni, `nav.ts`.
- Bulut şeması kuralı (CLAUDE.md): **revize ekleyerek yapılır.** Yeni sütun null olabilir ya da sunucu varsayılanlıdır. Mevcut sütun silinmez, adı ve anlamı değişmez.

Dev push etmez. **Uzak Supabase'e migration uygulamaz** (`db push` yok); yalnız yerel yığında çalışır. Supabase panelinde ayar değiştirmez (§6'da sahibi yapar). Contract dışına çıkmak gerekirse dur, PM'e dön.

---

## 1. Akış
1. **`/signup`** sihirbazı, 3 adım. Üstte adım göstergesi bulunur, Geri düğmesi veri kaybetmez.
   - **Siz:** ad soyad, e-posta, cep telefonu, parola + parola tekrar (en az 8, W2 K3).
   - **Firmanız:** firma adı, firma telefonu (cep telefonuyla dolu gelir, değiştirilebilir), şehir (81 ilden seçim, arama yapılabilir).
   - **Onay:** iki zorunlu kutu:
     - "[KVKK Aydınlatma Metni](…)'ni okudum."
     - "[Kullanım Koşulları](…)'nı okudum ve kabul ediyorum."
     - Bağlantılar yeni sekmede açılır. Adresler tek bir sabit dosyada durur, site turunda değişecek: bugün `https://perdestudio.com.tr/kvkk` ve `/kullanim-kosullari`.
     - Düğme: **Hesabı Oluştur**.
2. Gönderimde `signUp`. Sihirbaz verisi `options.data` içine yazılır (`full_name`, `phone`, `company_name`, `company_phone`, `city`, `kvkk_version`, `terms_version`, `accepted_at`). Ardından **"E-postanızı doğrulayın"** ekranı açılır: "{e-posta} adresine doğrulama bağlantısı gönderdik. Gelen kutunuza ve istenmeyen posta klasörüne bakın." Altında **Tekrar gönder** düğmesi vardır (`resend`, 60 sn bekleme sayacıyla).
3. E-postadaki bağlantı: `{{ .SiteURL }}/verify-email?token_hash={{ .TokenHash }}&type=signup` (Supabase'in `type` değeri yerelde doğrulanır, §4).
   - **`/verify-email`** açılışta istek atmaz (W2 K1, önizleme güvenliği). **E-postamı Doğrula** düğmesi `verifyOtp` çağırır.
   - Doğrulama ana istemcide yapılır ve oturum kalıcıdır, çünkü kişinin kendi yeni hesabıdır.
   - Ardından `complete_signup()` çağrılır, oradan `/packages?welcome=1` açılır.
4. **Girişte tamamlanmamış kayıt:** oturum açan kişinin firması yoksa (`account_status()` boş dönerse) ve kayıt verisi varsa panel `complete_signup()`'ı kendiliğinden çağırır. Bu, doğrulamadan sonra sekmeyi kapatanlar içindir. Kayıt verisi olmayan, firmasız kullanıcı W1'deki gibi kalır.
5. **Doğrulanmamış e-postayla giriş:** `email_not_confirmed` hatası. Mesaj: "E-posta adresiniz henüz doğrulanmadı." Yanında **Doğrulama e-postasını tekrar gönder** bulunur.
6. **Giriş ekranı:**
   - "Hesabınız yok mu? **Kayıt olun**" bağlantısı eklenir (`/signup`).
   - Sol alttaki cümle "Perde mağazaları için ölçü, sipariş ve arşiv." olur ("dükkân" yok).

## 2. Sunucu (tek yeni migration, yalnız ekleme)
1. **`public.plans`:**
   - Sütunlar: `code` (`free` | `monthly` | `yearly`, birincil anahtar), `name`, `description`, `features text[]`, `price_try numeric(10,2)` (ücretsizde 0), `duration_days int` (ücretsizde null), `order_limit int` (ücretsizde 3, diğerlerinde null = sınırsız), `sort int`, `active bool`.
   - Tohum (yer tutucu, sahibi W4'te değiştirir):
     - **Ücretsiz**, 0 TL. Özellikler: "3 siparişe kadar", "Tablet ve web panel", "Teklif, imalat föyü ve sözleşme PDF'i".
     - **Aylık**, 999 TL, 30 gün. Özellikler: "Sınırsız sipariş", "Tablet ve web panel", "Bulut yedekleme ve senkron".
     - **Yıllık**, 9.990 TL, 365 gün. Aylık'ın özellikleri + "2 ay bedava".
   - RLS: `authenticated` yalnız `active` satırları okur, kimse yazamaz. Yazma W4'te yönetici yolundan.
2. **`public.companies.orders_created int not null default 0`:** bugüne kadar açılan sipariş sayısı.
   - `orders` tablosuna **insert** tetikleyicisi ekler (`security definer`). Silme ve tombstone düşürmez.
   - Mevcut firmalar için tek seferlik doldurma: `orders` içindeki satır sayısı, tombstone dahil.
   - Senkronla aynı sipariş ikinci kez eklenemez (birincil anahtar). Dev bunu doğrular, `upsert` yolunda tetikleyici iki kez saymamalı.
3. **`public.consents`:**
   - Sütunlar: `id`, `member_id` → members, `document` (`kvkk` | `terms`), `version text`, `accepted_at timestamptz`.
   - Yalnız `complete_signup` yazar. Kişi kendi satırlarını okur.
4. **`public.complete_signup()` returns uuid** (`security definer`, `search_path = ''`):
   - Çağıran `auth.uid()`, e-postası doğrulanmış olmalı (`email_confirmed_at` dolu). Değilse hata.
   - **İdempotent:** zaten `members` satırı varsa mevcut `company_id` döner, hiçbir şey yazmaz.
   - Veriyi `auth.users.raw_user_meta_data`'dan okur, sunucuda doğrular. Boşluklar kırpılır; ad, firma adı ve şehir boş olamaz; telefon rakamlara indirgenir (10–11 hane). Eksik ya da geçersizse anlamlı bir hata kodu döner.
   - **Firma ücretsiz pakette açılır:** `subscription_ends_on = current_date - 1` (aktif abonelik yok). `members` (owner, `must_change_password = false`), `company_settings` (ad, telefon, şehir), iki `consents` satırı yazılır.
   - `create_company`'nin satır kurma mantığı tekrar yazılmaz; ortak iç fonksiyona alınabilir. `create_company`'nin dışarıdan görünen davranışı değişmez.
   - `auth.*` okuyan tek yer bu fonksiyondur. §6.8 gereği `app.current_member_id` deseni korunur.
5. **`public.account_usage()`** (yeni, `account_status()`'a **dokunulmaz**; eski tablet sürümleri onu okuyor):
   - Döndürdükleri: `plan_code` (abonelik aktifse son onaylı paket, yoksa `free`), `orders_created`, `order_limit` (ücretsizde planın değeri, ücretlide null), `subscription_ends_on`.
   - W3'te ücretli paket kaydı yok. Aktif abonelik varsa `plan_code` için `paid` döner (W4'te gerçek paket koduna bağlanır).
6. pgTAP ya da mevcut `supabase/tests` desenindeki testler:
   - `complete_signup` mutlu yol
   - ikinci çağrıda yazmama
   - doğrulanmamış kullanıcı reddi
   - eksik veri reddi
   - başka kullanıcının firmasına dokunamama
   - `orders_created` sayımı (insert artırır, silme azaltmaz, tekrar eden upsert artırmaz)
   - `plans` RLS (okunur, yazılamaz)
   - `account_usage` alanları

## 3. Panel
1. **`api.ts`:** `signUp`, `resendSignupEmail`, `verifySignup(tokenHash)`, `completeSignup`, `getPlans`, `getAccountUsage`.
   - Hata türleri: `email_not_confirmed`, `signup_incomplete` (sunucunun eksik veri kodu), mevcutlar.
   - Mock'lar: kayıt mutlu yolu, `rate_limited`, doğrulama `link_expired`, doğrulanmamış giriş, tamamlanmamış kaydın girişte tamamlanması.
2. **Ücretsiz/abonelik durumu Ana sayfada:**
   - W1'deki "Hesabınız aktif değil" şeridi **yalnız** kişi pasifse çıkar. Aboneliği olmamak artık pasiflik değildir, ücretsiz pakettir (§9.5).
   - Ücretsiz pakette `info` kartı: "Ücretsiz paket: {n} / {limit} sipariş kullanıldı." Yanında Paketler'e bağlantı.
   - Ücretli pakette mevcut "Abonelik bitişi" kartı kalır.
3. **`/packages` — Paketler:**
   - `plans`'tan üç kart, `sort` sırasıyla. Ad, fiyat (`₺999 / ay`, `₺9.990 / yıl`, `Ücretsiz`), özellik listesi.
   - Mevcut paket kartında "Mevcut paketiniz" rozeti vardır.
   - Ücretli kartlarda **Paketi Seç** düğmesi pasif, altında "Ödeme yakında açılacak." yazar (W4 bağlar).
   - `?welcome=1` ile gelindiyse üstte `success` şeridi: "Hesabınız hazır. Ücretsiz paketle başlayabilir ya da size uygun paketi seçebilirsiniz."
   - `nav.ts`'te yeni grup **Abonelik** → Paketler (`quickLink: true`).
4. **Turnstile hazırlığı (K2 = A):**
   - `VITE_TURNSTILE_SITE_KEY` tanımlıysa giriş, Parolamı Unuttum, kayıt ve doğrulamayı tekrar gönder formlarına görünmez Turnstile eklenir. Jeton ilgili Supabase çağrısına `captchaToken` olarak geçer.
   - Anahtar yoksa widget ve betik hiç yüklenmez, akış aynen çalışır.
   - Supabase'te Captcha **kapalı** kalır (W5'te açılır). Jeton yalnız taşınır.
   - Turnstile betiği yalnız bu sayfalarda yüklenir. Hata ya da süre aşımında form gönderilebilir kalır ve jeton boş gider.
5. Metinler `tr.json`'da, yeni ekranlar `AuthShell` + W1d uyarı bileşeniyle. Yeni tasarım yok.

## 4. Şablon (PM yazdı, dev aynen kullanır) — `supabase/templates/confirmation.html`
- Konu: `Perde Studio e-posta doğrulama`
- Gövde (W2 şablonlarıyla aynı yapı ve renkler):
  > **E-posta adresinizi doğrulayın**
  >
  > Perde Studio'ya hoş geldiniz. Hesabınızı açmak için e-posta adresinizi doğrulayın.
  >
  > [ E-postamı Doğrula ] → `{{ .SiteURL }}/verify-email?token_hash={{ .TokenHash }}&type=signup`
  >
  > Düğme çalışmazsa bu adresi tarayıcınıza yapıştırın: (aynı adres, düz metin)
  >
  > Bu kaydı siz yapmadıysanız bu e-postayı yok sayın; doğrulanmayan hesap açılmaz.
  >
  > Perde Studio
- Yerel `config.jsonc`: `auth.email.template.confirmation`, `enable_signup: true`, `enable_confirmations: true`.
- `verifyOtp` için doğru `type` değeri (`signup` ya da `email`) yerel yığında denenir. Şablondaki `type=` ile panelin beklediği aynı olmalı. Farklıysa dev şablondaki değeri düzeltir ve raporlar (metin değişmez).

## 5. Doğrulama (dev)
1. `npm run build`, lint, format, `check:imports` temiz. `supabase test db` (ya da depodaki test komutu) geçer. Migration yerel yığında sıfırdan uygulanır (`db reset`).
2. Mock modunda bütün durumlar. Ekran görüntüleri 1440 ve 1024 genişlikte, açık temada; sihirbaz adımları ve Paketler için koyu temada da.
3. Taşma: 768, 1024 ve 1440 genişlikte `/signup` (üç adım), `/verify-email`, `/packages`.
4. **Yerel yığında uçtan uca:**
   - Kayıt → Mailpit'te Türkçe e-posta → bağlantı → açılışta istek yok → Doğrula.
   - Firma açıldı: `companies`, `members`, `company_settings` ve iki `consents` satırı sorguyla gösterilir. `subscription_ends_on` dündür.
   - `/packages?welcome=1` açılır, Ücretsiz kartında "Mevcut paketiniz" yazar. Ana sayfada "0 / 3".
   - `complete_signup` ikinci kez çağrılır → aynı firma döner.
   - Doğrulamadan girişte `email_not_confirmed` mesajı + tekrar gönder → yeni e-posta.
   - Doğrulamadan sonra sekme kapatılıp girişle tamamlanma yolu.
   - Yerelde elle bir `orders` satırı eklenince `orders_created` 1 olur, silince 1 kalır.
5. Turnstile: anahtarsız derlemede ağ kaydında Cloudflare isteği yoktur. Cloudflare'in test anahtarıyla (`1x00000000000000000000AA`) formlarda jeton üretildiği ve istek gövdesinde `captcha_token` gittiği görülür (yerel yığında captcha kapalı, istek yine geçer).

## 6. Sahibinin adımları (dev bitince, PM ekran ekran tarif eder)
1. Supabase → Authentication → Emails → **Confirm signup** şablonu (`confirmation.html`).
2. Supabase → Sign In / Providers → **Allow new users to sign up: AÇIK**, **Confirm email: AÇIK**.
3. Cloudflare → Turnstile → widget: `panel.perdestudio.com.tr` + `localhost`, mod "Invisible". **Site key** Pages'e `VITE_TURNSTILE_SITE_KEY` olarak girilir (açık anahtar, PM girebilir). **Secret key** şimdilik hiçbir yere girilmez (W5'te Supabase'e).
4. Migration'ı canlıya uygulamak (`db push --remote`): sahibinin onayıyla PM yapar.

## 7. Kapsam dışı
- Ödeme, banka bilgisi, referans kodu, "Ödemeyi Bildirdim", yönetici ekranları, "Deneme ver", fiyat düzenleme (W4).
- Tablette ücretsiz paket ve sınır, Captcha'yı açmak (W5). **Not:** W3 canlıya çıkınca web'den kayıt olan firma tablette (1.0.18) "Hesabınız aktif değil" görür. Beklenen durum, W5'e kadar, çünkü kayıt duyurulmuyor.
- Tanıtım sitesine kayıt bağlantısı (W4 sonrası), site adreslerinin İngilizceye geçişi (ayrı site turu).
- Doğrulanmamış hesap temizliği, aynı telefonla çoklu kayıt işareti (W4 yönetici listesinde).

## 8. Alt görevler
- **W3-1:** migration + testler + şablon + yerel config, commit.
- **W3-2:** `api.ts` + mock'lar + `/signup` + `/verify-email` + giriş değişiklikleri, commit.
- **W3-3:** Ana sayfa paket kartı + `/packages` + `nav.ts` + Turnstile hazırlığı, commit.

## 9. PM doğrulaması
- Migration'ı uzak veritabanında önce kuru çalıştırma ve fark denetimi, sahibinin onayıyla `db push`. Ardından RLS ve fonksiyon izinleri uzakta salt okunur sorgularla denetlenir.
- §6 adımlarından sonra canlıda sahibinin ikinci bir e-postasıyla kayıt → doğrulama (telefonda) → Paketler → Ana sayfa.
- Deneme firması sonra sahibinin onayıyla silinir.
