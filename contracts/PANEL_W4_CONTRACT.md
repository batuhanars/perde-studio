# Web Panel W4: Ödeme Bildirimi + Sistem Yöneticisi + Hatırlatma E-postaları — Contract

> **2027-01-01 değişti (sahibi):** Ödeme bildirimi, Ödemeler ve banka bilgisi ekranları panelden kaldırıldı. Şahıs şirketi kararı, 3 aylık denemede kalan firmalara göre verilecek; şirket kurulunca doğrudan sanal POS + e-fatura yapılacak. Sunucu tarafı (`payment_notices`, `billing_settings`, RPC'ler) duruyor ama kapalı: IBAN boşken `report_payment` reddeder.

**Tarih:** 2026-12-06 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-06, sahibi: "devredebilirsin").
**Kaynak:**
- vault `perde-app-faz2-tasarim.md` §9.5 (ödeme akışı, Deneme ver, ücretsiz sınır) ve **§9.6 (bu turun kararları)**.
- §9.3: yönetici panelinde müşteri içeriği varsayılan gizli (yalnız sayılar).
- §6.8 madde 2: **Edge Functions, Realtime, Storage yok.** E-posta bu yüzden GitHub Actions zamanlı işiyle gider (§4).
- `contracts/PANEL_W3_CONTRACT.md` ve `supabase/migrations/20261205000000_signup_plans.sql`: `plans`, `orders_created`, `account_usage()`, `provision_company`.
- Bulut şeması kuralı (CLAUDE.md): **revize ekleyerek yapılır.** Yeni sütun null olabilir ya da sunucu varsayılanlıdır. Mevcut sütun silinmez, adı ve anlamı değişmez. `account_status()`'a dokunulmaz (eski tabletler okuyor).

Dev push etmez. **Uzak Supabase'e migration uygulamaz** (`db push` yok). Yalnız yerel yığında çalışır. Supabase panelinde, GitHub secret'larında, Resend'de ayar değiştirmez (§7'de sahibi yapar). Contract dışına çıkmak gerekirse dur, PM'e dön.

---

## 1. Akış

**Firma (owner):**
1. `/packages`'ta ücretli kartta **Paketi Seç** → `/packages/:code/pay`.
2. Ödeme sayfası şunları gösterir:
   - Banka bilgisi: alıcı adı, banka, IBAN (Kopyala).
   - Tutar: planın fiyatı.
   - **Referans kodu** (Kopyala).
   - Uyarı: "Havale/EFT açıklamasına referans kodunuzu yazın. Ödemeniz onaylanınca süreniz bitiş tarihinin üstüne eklenir."
3. **Ödemeyi Bildirdim** düğmesi. Tutar alanı fiyatla dolu gelir, değiştirilebilir. Bir de isteğe bağlı not alanı bulunur (en çok 200 karakter). Gönderilince bildirim **beklemede** olur, sayfa durum kartına döner: "Ödeme bildiriminiz alındı, onay bekleniyor."
4. Firmanın aynı anda tek bekleyen bildirimi olur. Bekleyen varken Paketler ve ödeme sayfası onu gösterir, yeni bildirim açılmaz. **Bildirimi Geri Çek** (onaylı diyalogla) bildirimi `cancelled` yapar.
5. Banka bilgisi girilmemişse (IBAN boş) Paketi Seç pasiftir, altında "Ödeme bilgileri henüz hazır değil." yazar.
6. **`/payments` — Ödemeler** sayfası: firmanın bütün bildirimleri, en yeni üstte. Sütunlar: tarih, paket, tutar, durum (Beklemede / Onaylandı / Reddedildi / Geri çekildi). Reddedildiyse yöneticinin notu da görünür.

**Sistem yöneticisi (`/admin`):**
1. **Ödeme bildirimleri** (`/admin/payments`): varsayılan filtre Beklemede, ayrıca Tümü seçilebilir. Sütunlar: firma, referans kodu, paket, bildirilen tutar, paket fiyatı (farklıysa uyarı rengi), tarih, not.
   - **Onayla** (onaylı diyalog: "Bitiş {eski} → {yeni}").
   - **Reddet** (not zorunlu).
   - Sol menüde bekleyen sayısı rozetle görünür.
2. **Firmalar** (`/admin/companies`):
   - Liste sütunları: firma adı, şehir, sahibi (ad, e-posta, telefon), referans kodu, paket durumu (Ücretsiz / Aylık / Yıllık / Deneme / Süresiz), bitiş, açılan sipariş sayısı, kayıt tarihi.
   - Ad, e-posta, referans kodu ve telefonla arama yapılır.
   - Aynı sahip telefonu birden fazla firmada geçiyorsa satırda **"Aynı telefon"** işareti çıkar (W3 §7'den devir).
3. **Firma detayı** (`/admin/companies/:id`):
   - Profil ve abonelik bilgisi.
   - Sayılar: müşteri, sipariş, açılan sipariş. Müşteri adı ya da sipariş içeriği **gösterilmez** (§9.3).
   - Ödeme bildirimleri ve abonelik değişiklikleri geçmişi.
   - **Deneme Ver** (gün sayısı 1–365, isteğe bağlı not): süreyi bitişin üstüne ekler.
4. **Ayarlar** (`/admin/settings`):
   - **Banka bilgisi:** alıcı adı, banka adı, IBAN. IBAN biçim denetimi yapılır: `TR` + 24 hane, boşluklar kırpılır, gösterimde dörderli gruplanır.
   - **Paketler:** her plan için ad, açıklama, özellik listesi (satır satır), fiyat, süre (ücretlilerde), sipariş sınırı (**yalnız ücretsizde**), aktif.

**Süre ekleme kuralı (onay ve Deneme ver aynı):** `yeni_bitiş = max(mevcut_bitiş, bugün − 1) + gün`. Bugün İstanbul tarihidir. Böylece süresi geçmiş firmada süre bugünden başlar, aktif firmada mevcut bitişin üstüne eklenir.

## 2. Sunucu (tek yeni migration `20261206000000_billing_admin.sql`, yalnız ekleme)
1. **`public.system_admins`** (`user_id uuid pk references auth.users`, `created_at`).
   - RLS açık, hiçbir rol okuyamaz ya da yazamaz. Satırı yalnız `postgres` rolü ekler (§7, PM sahibinin onayıyla).
   - `app.is_system_admin()` (`security definer`, `stable`) ve panel için `public.is_system_admin()` döner.
   - Yöneticinin firma üyesi olması gerekmez.
2. **`public.billing_settings`**: tek satır (`id boolean pk default true check (id)`), `account_holder`, `bank_name`, `iban`, `updated_at`, `updated_by`.
   - Tohum: boş satır.
   - `authenticated` okuyabilir, çünkü ödeyen firma IBAN'ı görmeli. Yazma yalnız `admin_update_billing` ile olur.
3. **`companies.payment_reference text unique`**:
   - Biçim `PS-` + 4 hane (1000–9999), rastgele seçilir, çakışırsa yeniden denenir.
   - Mevcut firmalar migration'da doldurulur. Yeni firmalar `provision_company` içinde alır; `provision_company`'nin imzası ve dışarıdan görünen davranışı değişmez.
   - Sütun ekleme sırası: önce null olabilir → doldurma → `not null`. Hiç değişmez.
4. **`public.payment_notices`**:
   - Sütunlar: `id`, `company_id`, `plan_code` → plans, `amount_try numeric(10,2) > 0`, `plan_price_try` (bildirim anındaki fiyat), `note text` (≤200), `status` (`pending` | `approved` | `rejected` | `cancelled`), `created_by` → members, `created_at`, `decided_at`, `decided_by` → auth.users, `decision_note`, `admin_notified_at`.
   - Firma başına tek `pending` için kısmi tekil indeks konur.
   - RLS: üye kendi firmasının satırlarını okur. Doğrudan yazma kimsede yok.
5. **`public.subscription_changes`** (denetim kaydı):
   - Sütunlar: `id`, `company_id`, `kind` (`payment` | `trial`), `payment_notice_id` (null olabilir), `plan_code` (null olabilir), `days`, `old_ends_on`, `new_ends_on`, `note`, `created_by`, `created_at`.
   - Firma okumaz. Yalnız yönetici RPC'leri okur ve yazar.
6. **`public.email_log`** (`kind`, `company_id`, `ref_date`, `sent_at`, tekil `(kind, company_id, ref_date)`): aynı e-posta iki kez gitmesin. Firma ya da panel okumaz.
7. **Firma RPC'leri** (`security definer`, `search_path = ''`):
   - `billing_info()`: banka bilgisi + çağıranın firmasının `payment_reference`'ı.
   - `report_payment(p_plan_code, p_amount, p_note)`: yalnız owner ve aktif üye çağırabilir. Plan ücretli ve aktif olmalı, IBAN dolu olmalı, bekleyen bildirim olmamalı. Hata kodları anlamlı olur (W3'teki `SU…` deseni gibi, örn. `PY4xx`).
   - `cancel_payment(p_id)`: yalnız kendi firmasının `pending` satırı için.
   - `my_payments()` ya da RLS üstünden doğrudan select (dev seçer, gerekçesini rapora yazar).
8. **Yönetici RPC'leri:** hepsi ilk satırda `app.is_system_admin()` denetler, değilse `PY403`.
   - `admin_payment_notices(p_status)`
   - `admin_approve_payment(p_id)`: tek işlemde notice `approved` olur, `companies.subscription_ends_on` §1 kuralıyla uzar, `subscription_changes` satırı yazılır. Yalnız `pending` satır onaylanır, ikinci onay hata verir.
   - `admin_reject_payment(p_id, p_note)`
   - `admin_companies(p_search)`
   - `admin_company(p_id)`: profil + sayılar + geçmiş, müşteri içeriği yok.
   - `admin_grant_trial(p_company_id, p_days, p_note)`
   - `admin_update_billing(...)`
   - `admin_update_plan(p_code, ...)`: `order_limit` yalnız `free` için kabul edilir, ücretlide null kalır. Fiyat ≥ 0, ücretlide süre > 0.
9. **`account_usage()` güncellemesi:** dönüş sütunları aynı kalır, `plan_code`'un değeri incelir. Aktif abonelikte:
   - son `subscription_changes` satırı `payment` ise onun `plan_code`'u döner,
   - `trial` ise `trial` döner,
   - hiç kayıt yoksa (pilot, `create_company`) `paid` döner.
   - Abonelik aktif değilse `free` döner (aynen).
10. **E-posta işi için SQL** (yalnız `postgres` rolü; `authenticated`'a execute yok):
    - `app.pending_admin_notices()`
    - `app.mark_admin_notified(ids)`
    - `app.due_reminders()`, iki tür döndürür:
      - **`expiry_7d`:** aktif abonelik, `bitiş − bugün` 0 ile 7 arasında, o `ref_date` (= bitiş) için `email_log`'da kayıt yok.
      - **`expired`:** bitiş < bugün, bitiş ≥ bugün − 3 (eski firmalara toplu e-posta gitmesin), firmanın en az bir `subscription_changes` satırı var. Bu son şart, ücretsizde açılan firmaya (bitiş = kayıttan bir gün önce) e-posta gitmesini önler. O bitiş için `email_log` kaydı da yoktur.
      - Alıcı: firmanın aktif owner'ının `auth.users.email` adresi.
    - `app.log_email(kind, company_id, ref_date)`
11. **Testler** (`supabase/tests/billing.test.sql`, mevcut desen):
    - yönetici olmayanın her `admin_*` çağrısının reddi
    - `report_payment` mutlu yol + tek bekleyen + IBAN boş reddi + owner olmayan reddi
    - onay süre hesabı (aktif ve süresi geçmiş iki durum) + çift onay reddi
    - reddet ve geri çek
    - Deneme ver
    - `admin_update_plan`'da ücretli `order_limit` reddi
    - `payment_reference` biçimi ve tekilliği, yeni firmada dolu gelmesi
    - `account_usage().plan_code` dört durumu
    - `due_reminders` sınırları (7. gün, 8. gün yok, ücretsiz kayıt yok, ikinci çalıştırmada yok)
    - RLS: firma başka firmanın bildirimini göremez, `subscription_changes` / `email_log` / `system_admins` okunamaz

## 3. Panel
1. **`api.ts` + mock'lar:** yeni çağrılar ve hata türleri. Mock modunda yönetici ve yönetici olmayan iki kullanıcı bulunur.
2. **Yönetici yönlendirmesi:**
   - Girişte `is_system_admin()` bir kez okunur, auth store'da tutulur.
   - `/admin/**` için `meta.requiresAdmin` korumasını koy. Yönetici değilse `home`'a yönlendirilir. Asıl koruma sunucuda, bu yalnız arayüz kolaylığı.
   - Firmasız yönetici girişte `/admin/payments`'a gider. Firması olan yönetici normal Ana sayfayı görür, menüde ayrıca **Yönetim** grubu bulunur.
3. **`nav.ts`:**
   - Abonelik grubuna **Ödemeler** (`/payments`) eklenir.
   - Yeni grup **Yönetim**, yalnız yöneticiye görünür: Ödeme Bildirimleri (bekleyen rozeti), Firmalar, Ayarlar. `NavItem`'a `adminOnly` ve isteğe bağlı rozet sayısı kaynağı eklenir, yerleşim template bileşenlerinde kalır.
4. **Ana sayfa şeridi:** aktif abonelikte bitişe 7 gün ya da daha az kaldıysa `warning` şerit çıkar: "Aboneliğiniz {n} gün sonra bitiyor ({tarih})." Yanında Paketler'e bağlantı bulunur. Bitiş günü "bugün bitiyor" yazar. `trial`'da da çıkar, süresiz pilotta (2099) doğal olarak çıkmaz.
5. Paketler sayfasında mevcut paket rozeti `account_usage().plan_code`'a göre doğru karta konur (`trial` ve `paid` için rozet yok, kartın üstünde "Deneme süresi: {tarih}'e kadar" / "Abonelik: {tarih}'e kadar" bilgisi).
6. Para gösterimi `format.ts` ile (`₺9.990,00`), tutar girişi Türkçe virgülü kabul eder (ham `Number()` yok, mevcut ayrıştırıcı ya da `parseNum` deseni).
7. Metinler `tr.json`'da. Yeni ekranlar mevcut tablo, kart, diyalog ve uyarı bileşenleriyle yapılır. Yeni tasarım yok.

## 4. E-posta işi (GitHub Actions)
1. `.github/workflows/notify.yml`: **saatte bir** çalışır (`cron: "17 * * * *"`), ayrıca `workflow_dispatch` ile elle tetiklenebilir. Gece yedeğiyle aynı desen, `SUPABASE_DB_URL` ile `psql`.
   - Gerekçe: private repo dakika kotası. Saatlik iş ayda ~720 dakika eder, yedekle birlikte 2000'in altında kalır.
2. `supabase/notify/notify.sh` (ya da `.mjs`, dev seçer, bağımlılıksız):
   - a) Bekleyen ve bildirilmemiş ödeme bildirimleri → `ADMIN_NOTIFY_EMAIL`'e tek özet e-posta (firma, referans, paket, tutar, panel bağlantısı) → `mark_admin_notified`.
   - b) `due_reminders` → her satıra e-posta → başarılı gönderimde `log_email`.
   - Resend API (`https://api.resend.com/emails`), gönderen `Perde Studio <bildirim@perdestudio.com.tr>`.
   - **Gönderim başarısızsa işaretleme yapılmaz**, bir sonraki saatte yeniden denenir. Tek bir alıcıdaki hata diğerlerini durdurmaz, iş sonunda hata koduyla çıkar.
   - `RESEND_API_KEY` yoksa **kuru çalışma** yapılır: e-postalar stdout'a basılır, hiçbir şey işaretlenmez.
   - E-posta adresleri ve IBAN log'a basılmaz (GitHub log'u). Yalnız sayılar ve firma kimliği yazılır.
3. Şablonlar (PM metni, dev aynen kullanır; W2/W3 e-postalarıyla aynı yapı ve renkler):
   - **Yöneticiye:** konu `Yeni ödeme bildirimi ({n})`. Gövde: "Onay bekleyen ödeme bildirimleri:" + satırlar + [Bildirimleri Aç] → `https://panel.perdestudio.com.tr/admin/payments`.
   - **expiry_7d:** konu `Perde Studio aboneliğiniz {tarih} tarihinde bitiyor`. Gövde:
     > **Aboneliğiniz yakında bitiyor**
     >
     > {firma adı} için Perde Studio aboneliğiniz {tarih} tarihinde bitiyor. Kesintisiz kullanım için süreyi panelden uzatabilirsiniz. Süre biterse hesabınız ücretsiz pakete geçer; verileriniz silinmez.
     >
     > [Paketleri Gör] → `https://panel.perdestudio.com.tr/packages`
   - **expired:** konu `Perde Studio aboneliğiniz sona erdi`. Gövde:
     > **Aboneliğiniz sona erdi**
     >
     > {firma adı} için Perde Studio aboneliğiniz {tarih} tarihinde sona erdi ve hesabınız ücretsiz pakete geçti. Verileriniz duruyor; yeni sipariş açmak ücretsiz paketin sınırına bağlı. Paket seçerek tam kullanıma dönebilirsiniz.
     >
     > [Paketleri Gör] → `https://panel.perdestudio.com.tr/packages`
   - Tarihler `gg.aa.yyyy`. Firma adı HTML'e kaçışlanarak girer.

## 5. Doğrulama (dev)
1. `npm run build`, `npm run lint` temiz. Testler geçer (`supabase test db`). Migration yerel yığında sıfırdan uygulanır (`db reset`).
2. Mock modunda bütün durumlar. Ekran görüntüleri açık temada **360, 1024 ve 1440** genişlikte, ayrıca ödeme sayfası ve yönetici bildirim listesi için koyu temada. Taşma yok: tablolar dar ekranda yatay kayar ya da karta döner (mevcut desen).
3. **Yerel yığında uçtan uca:**
   - Yerelde bir `system_admins` satırı eklenir. Yönetici Ayarlar'dan IBAN girer ve aylık fiyatı değiştirir.
   - Ücretsiz bir firma (W3 kaydı) Aylık'ı seçer → ödeme sayfası (IBAN, tutar, referans) → Ödemeyi Bildirdim → bekleyen kart.
   - Yönetici rozeti 1 gösterir → Onayla → firmanın bitişi bugün + 29, Ana sayfa kartı ücretli, Paketler'de Aylık "mevcut".
   - Reddet ve geri çek yolları. Deneme Ver 14 gün.
   - Ücretsiz sınır 3 → 5 yapılır, Ana sayfada "0 / 5" görünür.
   - Yönetici olmayan kullanıcı `/admin`'e gidince Ana sayfaya düşer. Doğrudan `admin_*` RPC çağrısı reddedilir.
4. **E-posta işi kuru çalışma**, yerel veritabanına karşı:
   - bekleyen bildirim için yönetici özeti
   - bitişi 7 gün sonra olan ve dün bitmiş (ödeme geçmişi olan) firma için iki e-posta
   - ücretsiz kayıtlı firma için e-posta yok
   - Ardından gerçek gönderim simülasyonu: `RESEND_API_KEY=test` ve sahte bir uç nokta değişkeni. İkinci çalıştırmada aynı e-postalar tekrar gelmez, başarısız gönderimde işaretleme olmaz.
   - Workflow `actionlint` (varsa) ya da YAML denetiminden geçer.

## 6. Alt görevler
- **W4-1:** migration + testler, commit.
- **W4-2:** e-posta işi (betik + workflow + şablonlar), commit.
- **W4-3:** panel firma tarafı (ödeme sayfası, Ödemeler, Ana sayfa şeridi, Paketler rozeti), commit.
- **W4-4:** panel yönetici tarafı (`/admin` bildirimler, firmalar, detay, ayarlar; nav, koruma, rozet), commit.

## 7. Sahibinin adımları (dev bitince, PM ekran ekran tarif eder)
1. Migration'ı canlıya uygulamak (`db push --remote`): sahibinin onayıyla PM yapar.
2. `system_admins`'e sahibinin yönetici hesabı eklenir (hangi e-posta, sahibi söyler; PM onayla `--yes`).
3. Resend → yeni **Sending access** API anahtarı (SMTP anahtarından ayrı) → GitHub → Settings → Secrets: `RESEND_API_KEY`. Bir de `ADMIN_NOTIFY_EMAIL` (sahibinin bildirim almak istediği adres; repoya yazılmaz).
4. Panel → Yönetim → Ayarlar: banka bilgisi ve gerçek paket fiyatları.

## 8. Kapsam dışı
- Kartla ödeme / sanal POS, e-fatura (şirket kurulunca).
- Onay ya da red sonrası firmaya e-posta (panel gösterir; istenirse sonraki tur).
- Tablette paket, sınır ya da hatırlatma (W5; kural 6 gereği tablette ödeme yönlendirmesi hiç yok).
- Destek talepleri, çalışanlar, yöneticinin firma verisini açması (Aşama 2).
- Doğrulanmamış hesap temizliği (W5 ya da sonrası).
- Hesap silme talebi (W5).

## 9. PM doğrulaması
- Uzakta kuru çalışma ve fark denetimi. Sahibinin onayıyla `db push`. Ardından RLS ve fonksiyon izinleri salt okunur sorgularla denetlenir: `authenticated` `admin_*` çalıştırabilir ama reddedilir, `app.*` e-posta fonksiyonlarına execute yok.
- §7'den sonra canlıda:
  - Deneme firmasıyla bildirim → yöneticiye e-posta (saatlik işi elle tetikleyerek) → onay → bitiş.
  - Deneme firmasının bitişi geçici olarak yarına çekilir → `expiry_7d` e-postası gelir → bitiş geri alınır.
- Telefonda (360 px) yönetici ekranları.

## 10. Ek tur W4b — firmasız yönetici menüsü (2026-12-06, sahibi)
Sahibi canlıda denedi: banka bilgisi, ödeme bildirimi, onay, ücretsiz sınır sorunsuz çalıştı. Tek bulgu:
1. **Firmasız yönetici** (firması yok, `is_system_admin` true) menüde firma modüllerini görmez: **Genel (Ana sayfa)** ve **Abonelik (Paketler, Ödemeler)** grupları gizlenir, üst çubuk hızlı bağlantıları da. Görünenler: Yönetim grubu + Hesap.
2. Firmasız yönetici firma rotalarına (`/`, `/packages`, `/packages/:code/pay`, `/payments`) adresle gelirse `/admin/payments`'a yönlenir. Logo ya da "Ana sayfa" tıklaması da oraya gider.
3. Firmalı yönetici (ileride olursa) ve normal kullanıcı için davranış değişmez.
4. Yönetici Ana sayfası (istatistik/rapor) bu turda YOK. Sahibi ileride ayrıca konuşacak.
Doğrulama: mock'ta üç kullanıcı tipi (firmasız yönetici, firmalı yönetici, normal) × menü + doğrudan adres; 360 ve 1440; build + lint. Tek commit `Web panel W4b: ...`, push yok.
