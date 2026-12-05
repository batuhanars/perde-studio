# Web Panel W2: Parolamı Unuttum + E-posta Şablonları — Contract

**Tarih:** 2026-12-05 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-05). Sahibi K1–K4'ü onayladı; K2'de **A** seçildi (Supabase Captcha + tablete Turnstile, W5 AAB'siyle; Captcha perdeci güncelledikten sonra açılır).
**Kaynak:**
- vault `perde-app-faz2-tasarim.md`: §9 (Aşama 1), §1.2a (Parolamı unuttum), §6.5 (SMTP), §6.8 madde 2 (Edge Functions yok)
- `contracts/PANEL_W1_CONTRACT.md` (iskelet, `api.ts` tek kapı, mock katmanı)

**Önceden yapılanlar (2026-12-05, sahibi + PM):**
- Resend'de `perdestudio.com.tr` doğrulandı.
- Supabase Custom SMTP açıldı: gönderen `bildirim@perdestudio.com.tr`, ad "Perde Studio".
- Site URL `https://panel.perdestudio.com.tr`. Redirect listesi: `https://panel.perdestudio.com.tr/**` ve `http://localhost:5180/**`.
- Test e-postası teslim edildi. Yahoo'da spama düştü: yeni alan adı, İngilizce varsayılan şablon.

Dev push etmez, uzak Supabase'e yazmaz, Supabase panelinde ayar değiştirmez (§5'te sahibi yapar). Contract dışına çıkmak gerekirse dur, PM'e dön.

---

## 1. Kararlar (sahibi onayı)

**K1 — Sıfırlama bağlantısı: `token_hash`, kayıtta doğrulama.** (PM önerisi)

E-postadaki bağlantı şu adrese gider: `https://panel.perdestudio.com.tr/reset-password?token_hash=…&type=recovery`.
- Sayfa açılınca hiçbir şey harcanmaz. Kişi yeni parolayı yazıp **Kaydet**'e basınca panel önce `verifyOtp`, sonra parola güncellemesini çağırır.

Bu yolun nedenleri:
- **Cihazdan bağımsız:** bağlantı telefonda da, başka bilgisayarda da açılsa çalışır. Supabase'in varsayılan (PKCE) akışı yalnız isteği yapan tarayıcıda çalışır.
- **Önizleme güvenli:** bazı posta servisleri (Outlook, kurumsal tarayıcılar) bağlantıyı önizlemek için açar. Tek kullanımlık jeton sayfa açılışında harcansaydı kişiye "süresi dolmuş" bağlantı kalırdı.
- **W5 için de çalışır:** tablette "Parolamı unuttum" aynı e-postayı tetikler. Usta bağlantıyı telefonundan açıp parolasını web'de değiştirir. Tablete ekran eklemek gerekmez.

**K2 — Turnstile (bot koruması) W2'de YOK. KARAR (2026-12-05, sahibi): A.** Uygulaması W3 (panelde jeton) + W5 (tablet). Kayıt formu botların asıl hedefi ve W3'te geliyor.

Arka plan: Supabase'in Captcha ayarı açılınca giriş, kayıt ve parola sıfırlama uç noktalarının **hepsi** Turnstile jetonu ister. Jetonu yalnız panelde doğrulamak işe yaramaz, çünkü bu uç noktalar herkese açıktır ve bot paneli atlayıp doğrudan çağırabilir. İki gerçek seçenek var:

- **A (PM önerisi) — Supabase'in kendi Captcha'sı, tablete de Turnstile.**
  - Tek ayar giriş, kayıt ve sıfırlamanın hepsini korur. Arada bizim sunucumuz, saklanacak gizli anahtarımız yok. Sunucuyu ileride taşırsak da çalışır, Supabase'e bağlı bir servis değil (§6.8).
  - Bedeli: tablette giriş ekranına görünmez Turnstile eklenir (WebView). Bu iş W5'teki "Parolamı unuttum" ile aynı AAB'ye girer.
  - Sıra: önce yeni AAB çıkar ve perdeci günceller, sonra Supabase'te Captcha açılır. Ters sırada eski sürümdeki tabletin girişi kırılır. Gerekirse sürüm kapısıyla güncelleme zorunlu tutulur (`app.min_client_schema()`).
- **B — Yalnız kayıtta Turnstile, sunucu aracı Cloudflare Pages Function.**
  - Supabase'te herkese açık kayıt kapatılır. Kayıt bir Pages Function üzerinden yapılır: Turnstile'ı doğrular, kullanıcıyı servis anahtarıyla açar. Tablet değişmez.
  - Bedeli: servis anahtarı Cloudflare'de durur. Giriş ve sıfırlama yalnız Supabase'in hız sınırına kalır. Projeye ilk sunucu kodu girer.

Önerimin gerekçesi: A'nın tablet maliyeti W5'te zaten açılan AAB'ye biniyor. B ise kalıcı bir sunucu parçası ve gizli anahtar getiriyor.

**K3 — Yeni parola en az 8 karakter.** Supabase'in şu anki alt sınırı 6. Sahibi bunu 8 yapar (§5).
- Panel aynı kuralı formda da uygular.
- Mevcut parolalar etkilenmez: giriş yine çalışır, kural yalnız yeni parola belirlerken uygulanır.

**K4 — "Parolanız değişti" bildirimi açılsın.** Supabase'in güvenlik bildirimi açılır ve Türkçe şablon (§2.4) girilir. Parolayı başkası değiştirdiyse sahibi haberdar olur. Gönderim maliyeti ihmal edilebilir: değişiklik başına bir e-posta.

## 2. Yapılacak

### 2.1 Veri kapısı (`src/lib/api.ts`, `errors.ts`, mock'lar)
- `requestPasswordReset(email)`: Supabase `resetPasswordForEmail`.
  - `redirectTo` verilmez: bağlantıyı şablon kurar, Site URL'den türer.
  - **Adres kayıtlı değilse de başarı döner.** Supabase de öyle yapıyor. Panel hangi adreslerin kayıtlı olduğunu belli etmez.
- `resetPassword(tokenHash, newPassword)`: önce `verifyOtp({ token_hash, type: 'recovery' })`, sonra `updateUser({ password })`, en sonda `signOut({ scope: 'local' })`.
  - Sonuç: kişi giriş ekranına yeni parolasıyla döner. Panelde açık oturum bırakılmaz.
  - Gerekçe: bağlantıyı açan kişi tablet kullanıcısı olabilir (K1/W5). Başkasının bilgisayarında oturum açık kalmamalı.
- `ApiErrorKind`'e eklenecekler (Supabase hata kodlarından, mesaj metninden değil):
  - `rate_limited`: HTTP 429 ve `over_email_send_rate_limit`
  - `link_expired`: `otp_expired`, ayrıca `verifyOtp`'nin geçersiz jeton hatası
  - `weak_password`: `weak_password`
  - `same_password`: `same_password`
- Mock'lar:
  - `requestPasswordReset` her adres için başarı döner; `ag@perdestudio.test` için `network`, `cok@perdestudio.test` için `rate_limited` döner.
  - `resetPassword` için jeton `gecersiz` → `link_expired`, `ayni` → `same_password`, diğerleri başarı.

### 2.2 Ekranlar (metinler `locales/tr.json`'da)

**Giriş Yap:** parola alanının altına **"Parolamı unuttum"** bağlantısı eklenir, `/forgot-password`'e gider. Kayıt bağlantısı yine yok (W3).

**`/forgot-password` — Parolamı Unuttum:**
- Başlık "Parolamı Unuttum". Açıklama: "Hesabınızın e-posta adresini yazın, parola sıfırlama bağlantısı gönderelim."
- E-posta alanı. Giriş ekranından gelindiyse oradaki e-posta hazır doldurulur.
- **Bağlantı Gönder** düğmesi.
- Başarıda form gizlenir ve şu metin çıkar: "Bu adres kayıtlıysa sıfırlama bağlantısını gönderdik. Gelen kutunuza ve istenmeyen posta klasörüne bakın. Bağlantı 1 saat geçerlidir."
- Hatalar:
  - `rate_limited`: "Çok sık denendi. Birkaç dakika sonra tekrar deneyin."
  - `network`: W1'deki ağ hatası metni.
- "Giriş ekranına dön" bağlantısı.
- Oturumsuz açılır.

**`/reset-password` — Yeni Parola:**
- Adreste `token_hash` yoksa ya da `type` `recovery` değilse form gösterilmez. Şu metin çıkar: "Bu bağlantı geçersiz." Altında "Yeni bağlantı iste" bağlantısı (`/forgot-password`'e gider).
- Form: **Yeni parola** + **Yeni parola (tekrar)**, iki alanda da göster/gizle düğmesi. Doğrulama: en az 8 karakter (K3) ve iki alan aynı. **Parolayı Kaydet** düğmesi.
- Hatalar:
  - `link_expired`: "Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bağlantı isteyin." Yanında `/forgot-password` bağlantısı.
  - `weak_password`: "Parola en az 8 karakter olmalı."
  - `same_password`: "Yeni parola eskisiyle aynı olamaz."
  - `network`: W1'deki metin.
- Başarıda `/login`'e gidilir ve üstte şerit çıkar: "Parolanız değişti. Yeni parolanızla giriş yapın."
- Oturum açıkken açılırsa da çalışır (`verifyOtp` oturumu değiştirir, sonunda çıkış yapılır).
- Sayfa açılışında Supabase'e **istek atılmaz** (K1).

Üç ekran da W1'in `AuthLayout`'unu kullanır. Yeni tasarım yok (kural 8).

### 2.3 Şablonlar depoda (`supabase/templates/`)
- Şablonlar sahibinin Supabase'e yapıştıracağı metnin tek kaynağı. Yerel yığın da aynı dosyaları okur (`config.jsonc` → `auth.email.template.recovery`, `auth.email.notification.password_changed`).
- Yerel `site_url` değeri `http://localhost:5180` olur, `additional_redirect_urls` listesine `http://localhost:5180/**` eklenir. Bu yalnız yerel yığını etkiler.
- HTML sade tutulur: tek sütun, satır içi stil, resim yok (resim spam puanını artırır). Marka rengi tabletin tema değerinden alınır.
- Düğmenin altına bağlantı düz metin olarak da yazılır, düğme çalışmazsa kopyalanabilsin.

### 2.4 Şablon metinleri (PM yazdı, dev aynen kullanır)

**Parola sıfırlama** — `recovery.html`
- Konu: `Perde Studio parola sıfırlama`
- Gövde:
  > **Parolanızı sıfırlayın**
  >
  > Perde Studio hesabınız için parola sıfırlama isteği aldık. Yeni parolanızı belirlemek için aşağıdaki düğmeye basın.
  >
  > [ Yeni Parola Belirle ] → `{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery`
  >
  > Düğme çalışmazsa bu adresi tarayıcınıza yapıştırın: (aynı adres, düz metin)
  >
  > Bağlantı 1 saat geçerlidir ve bir kez kullanılabilir.
  >
  > Bu isteği siz yapmadıysanız bu e-postayı yok sayın, parolanız değişmez.
  >
  > Perde Studio

**Parola değişti bildirimi** — `password_changed.html` (K4)
- Konu: `Perde Studio parolanız değişti`
- Gövde:
  > **Parolanız değişti**
  >
  > Perde Studio hesabınızın ({{ .Email }}) parolası az önce değiştirildi.
  >
  > Bu değişikliği siz yaptıysanız bir şey yapmanıza gerek yok.
  >
  > Siz yapmadıysanız hemen parolanızı sıfırlayın: `{{ .SiteURL }}/forgot-password`
  >
  > Perde Studio

Dev, Supabase'in hangi değişkenleri desteklediğini (`.TokenHash`, `.SiteURL`, `.Email`) yerel yığında gerçek e-postayla doğrular. Bir değişken çalışmazsa durur ve PM'e döner.

### 2.5 Ek W2b (2026-12-05, PM): harcanan bağlantı düzeltmesi
**Sorun (dev'in uçtan uca denemesinde görüldü):** §2.1'deki sırada `verifyOtp` tek kullanımlık jetonu harcıyor. Ardından `updateUser` düşerse (`same_password`, sunucudaki `weak_password`, ağ hatası) kişiye "parolayı düzelt" deniyor, ama bağlantı artık ölü ve ikinci denemede `link_expired` çıkıyor.

**Düzeltme:**
- `supabase.ts` ikinci, **yalnız bellekte duran** bir istemci verir: `getRecoveryClient()`.
  - Ayarları: `persistSession: false`, `autoRefreshToken: false`, `detectSessionInUrl: false`, kendine ait `storageKey`.
  - localStorage'a hiçbir şey yazmaz, ana oturuma dokunmaz.
  - Yalnız `api.ts` kullanır; import denetimi aynı kalır.
- `resetPassword` bu istemciyle çalışır:
  - Bellekte doğrulanmış oturum yoksa önce `verifyOtp`, sonra `updateUser`.
  - **Doğrulama geçtikten sonra** `updateUser` `same_password`, `weak_password` ya da `network` ile düşerse oturum bellekte kalır. Kişi düzeltip yeniden bastığında **yalnız** `updateUser` çağrılır.
  - Başarıda: kurtarma istemcisi `signOut({ scope: 'local' })`, ana istemci de `signOut({ scope: 'local' })` (W2'deki gibi, açık oturum bırakılmaz). Sonra `/login?reset=ok`.
  - Sayfadan başarısız ayrılırsa (route değişimi ya da bileşen kapanması) kurtarma istemcisi en iyi çabayla `signOut({ scope: 'local' })` yapar, bellekteki oturum silinir. Sekme kapanırsa oturum zaten bellekle birlikte gider.
- `link_expired` yalnız `verifyOtp` hatasında gösterilir.

**Doğrulama (yerel yığın):**
1. İlk denemede eski parola girilir → `same_password` mesajı.
2. Aynı sayfada yeni parola girilir → başarı (artık `link_expired` YOK).
3. Ağ kaydında ikinci basışta `verifyOtp` isteği olmadığı görülür.
4. İşlem boyunca ve sonunda localStorage'da kurtarma oturumu yoktur, ana `perde-panel-session` da kalmaz.
5. Mock: jeton `ayni` ilk basışta `same_password` verir, ikinci basışta başarı (mock da bu davranışı taklit eder).

## 3. Kapsam dışı
- Turnstile (K2, W3'te karar).
- Kayıt, e-posta doğrulama şablonu, davet (W3).
- Tablette "Parolamı unuttum" (W5).
- Parola değişince diğer cihazlardaki oturumları kapatmak. Gerekirse ayrı karar.
- Hesabım'dan parola değiştirme (oturum açıkken). Ayarlar modülüyle gelir.

## 4. Doğrulama (dev)
1. `npm run build` (içinde `vue-tsc`), lint ve format temiz, `npm run check:imports` geçer.
2. Mock modunda §2.1'deki her durum ekranda görülür. Ekran görüntüleri 1440 ve 1024 genişlikte alınır.
3. Yatay taşma kontrolü: 768, 1024 ve 1440 genişlikte `scrollWidth`, üç yeni ekranda.
4. **Yerel yığında uçtan uca:**
   - Yerel Supabase ile panel `npm run dev`. Deneme kullanıcısı `supabase/seed` ya da admin API ile yerelde açılır.
   - İstek atılır → e-posta Mailpit'te görülür, konu ve metin §2.4 ile aynıdır.
   - Bağlantı açılır → sayfa açılışında ağ kaydında Supabase isteği yoktur.
   - Yeni parola kaydedilir → giriş ekranında başarı şeridi çıkar → yeni parolayla girilir, eski parola reddedilir.
   - "Parola değişti" e-postası Mailpit'te görülür.
   - Aynı bağlantı ikinci kez kullanılır → `link_expired` metni çıkar.
5. Parola konsola, URL'ye ya da depolamaya yazılmaz. `token_hash` konsola yazılmaz.

## 5. Sahibinin Supabase adımları (dev bitince, PM tarif eder)
1. **Authentication → Emails → Templates → Reset Password:** konu ve gövde `supabase/templates/recovery.html`'den yapıştırılır.
2. **Password changed bildirimi** açılır, konu ve gövde `password_changed.html`'den yapıştırılır (K4).
3. **Minimum password length** 8 yapılır (K3).

## 6. Alt görevler
- **W2-1:** `api.ts` + `errors.ts` + mock'lar + şablon dosyaları + yerel `config.jsonc`, commit.
- **W2-2:** Giriş'e bağlantı, `/forgot-password`, `/reset-password`, metinler, commit.

## 7. PM doğrulaması (canlı, sahibiyle)
1. §5 yapılınca sahibi canlı panelde kendi deneme hesabıyla "Parolamı unuttum"u kullanır. Yahoo'da e-postanın gelen kutusuna mı spama mı düştüğü not edilir. Spama düşerse "spam değil" işaretlenir, sonraki denemede tekrar bakılır.
2. Bağlantı **telefonda** açılır (cihazdan bağımsızlık, K1). Yeni parola kaydedilir, panele bilgisayardan yeni parolayla girilir.
3. Tablette (emülatör, sürüm 1.0.19) yeni parolayla giriş yapılır. Aynı hesap olduğunu doğrular.
4. "Parola değişti" e-postası gelir.

## 8. Sonuç (2026-12-05, PM)
- Commit'ler: W2-1 21518c2 · W2-2 e0d3903 · W2b 05f029a. Push edildi, panel canlıda (`/forgot-password`, `/reset-password`).
- Dev §4: build/lint/format/import temiz; mock durumlarının hepsi; taşma yok (768/1024/1440); yerel yığında uçtan uca geçti (Mailpit, sayfa açılışında istek yok, eski parola 400 / yeni 200, değişti e-postası, ikinci kullanımda link_expired). W2b: aynı parola → düzelt → başarı, ikinci basışta `verify` yok, depoda oturum yok.
- Kabul edilen sapmalar: yerel `minimum_password_length` 8, `AuthShell` ortak bileşeni, `auth.backToLogin` + göster/gizle metinleri.
- Denenmeyen: sunucunun gerçek 429'u, sunucu tarafı `weak_password`, uygulama içi rota değişiminde `onBeforeUnmount` temizliği (tam sayfa geçişinde bellek düştüğü görüldü).
- Açık: §5 sahibi adımları → §7 canlı doğrulama.
