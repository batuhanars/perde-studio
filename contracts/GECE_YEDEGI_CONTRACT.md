# Gece Yedeği (bulut veritabanı) — Contract

**Tarih:** 2026-12-05 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-05). §2 kararları onaylı: age şifreleme, günlük 30 / aylık 12, R2 (sahibi kart ekler). §5 hazırlığı sahibinde, dev beklemez.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §6.4 (her gece GitHub Actions + `pg_dump` → Cloudflare R2), §6.8 (döküm taşınabilir olsun; parolalar bcrypt ile birlikte taşınır), §4 (yedek, sistem sahibinin sorumluluğu).

Dev push etmez, uzak projeye bağlanmaz, gerçek sırları görmez ve istemez. Bütün denemeler yerel Supabase'te (Docker) yapılır. Contract dışına çıkmak gerekirse dur, PM'e dön.

---

## 0. Neden
- Perdecinin gerçek müşteri verisi bu hafta buluta çıkıyor. Supabase'in ücretsiz planı yedek almıyor.
- Bugün tek güvence tablette elle alınan yedek. O yedek tek cihazın verisini tutuyor ve kullanıcının hatırlamasına bağlı; bulutun yedeği yerine geçmez.
- Kural: **geri yüklemesi denenmemiş döküm yedek sayılmaz.** Tur, geri yükleme provası geçmeden bitmez (§4).

## 1. Davranış
1. **Zaman:** her gece 03:00 (TR) = `cron: "0 0 * * *"` (UTC). GitHub zamanlanmış işleri gecikebilir, bunun bir önemi yok. Ayrıca elle tetikleme (`workflow_dispatch`) olur.
2. **Bağlantı:** Supabase **Session pooler** adresi (IPv4). Doğrudan bağlantı ücretsiz planda yalnız IPv6 ile çalışıyor, GitHub makinelerinde IPv6 yok. Adres tek sır olarak durur: `SUPABASE_DB_URL`.
3. **Döküm:** Supabase CLI ile, sürüm sabit (`npx supabase@3.4.0 db dump --db-url ...`). Supabase'in belgelediği üç dosya çıkar:
   - `roles.sql` (`--role-only`)
   - `schema.sql`
   - `data.sql` (`--data-only --use-copy`)

   `auth` şemasının verisi (kullanıcılar, bcrypt parolalar) dökümde olmalı. Taşınma bunu gerektiriyor (§6.8 madde 5). Dökümde olduğu provada sayımla kanıtlanır.
4. **Sağlamlık denetimi (yüklemeden önce):** üç dosya da boş olmamalı. `data.sql` içinde `public.orders`, `public.customers`, `public.companies` ve `auth.users` için `COPY` satırları bulunmalı. Denetim geçmezse iş **hata verir** ve hiçbir şey yüklenmez.
5. **Paket + şifreleme:** üç dosya tek `tar.gz` olur, sonra **age** ile sahibinin açık anahtarına şifrelenir (karar 2a). Ad biçimi `perde-YYYY-MM-DD.tar.gz.age`, tarih UTC.
6. **Yükleme:** R2'de `perde-yedek` kovası. S3 uyumlu yükleme `aws s3 cp --endpoint-url`, runner'da hazır gelen araçla yapılır. Ön ekler:
   - her gece `daily/`
   - ayın 1'inde ayrıca `monthly/`
7. **Saklama** R2 yaşam döngüsü kuralıyla yönetilir, betik silme yapmaz (karar 2b):
   - `daily/` 30 gün tutulur
   - `monthly/` 365 gün tutulur
8. **Yükleme sonrası denetim:** nesne R2'de listelenir, boyutu yerel dosyayla aynı olmalı.
9. **Hata bildirimi:** işin herhangi bir adımı düşerse iş kırmızı biter. GitHub zamanlanmış işin hatasını sahibinin e-postasına kendisi gönderir, ek servis yok. Kayıtlara (log) bağlantı adresi, parola ve döküm içeriği **asla** yazılmaz (`set -x` yok, sırlar maskelenir).
10. **Sırlar (GitHub repo secrets):**
    - `SUPABASE_DB_URL`
    - `R2_ACCOUNT_ID`
    - `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`: yalnız bu kovaya yazma ve okuma yetkili token
    - `AGE_RECIPIENT`: açık anahtar. Gizli değil ama sırlarla bir arada durur.

## 2. Sahibinin kararları — ONAYLI (2026-12-05)
- **2a Şifreleme: evet, `age` ile (öneri).** Dökümde müşteri adı, telefonu ve adresi ile parola özetleri var. R2 token'ı sızsa bile dosya okunamaz. Gizli anahtar **yalnız sahibinde** durur: parola yöneticisi ve bir USB. Depoya, GitHub'a ya da buluta konmaz. Bedeli: gizli anahtar kaybolursa yedekler açılamaz. Bu yüzden iki ayrı yerde saklanır.
- **2b Saklama: günlük 30, aylık 12 (öneri).** Döküm bugün birkaç MB. R2'nin ücretsiz 10 GB kotası yıllarca yeter.
- **2c Kart sorunu:** Cloudflare, R2'yi açmak için ücretsiz kotada bile ödeme yöntemi (kart) istiyor. Kota aşılmadıkça ücret çıkmaz. Kart eklemek istenmezse yedek yeri değişir. Bu bir araç kararı, sahibine sorulur.

## 3. Dosyalar
- `.github/workflows/nightly-backup.yml`
- `supabase/backup/backup.sh`: döküm, sağlamlık denetimi, paket ve şifreleme. Yükleme hariç her adımı yapar, girdisi ortam değişkenleri. Yerelde de aynı betik çalışır.
- `supabase/backup/RESTORE.md`: geri yükleme adımları, Türkçe ve kopyala-yapıştır komutlarla. Hiç görmemiş biri gecenin 2'sinde uygulayabilmeli: indir → `age -d` → aç → boş bir Supabase'e `roles` → `schema` → `data` sırasıyla yükle → sayımla doğrula.
- `supabase/README.md`: yedek bölümüne iki satır eklenir.
- `.gitignore`: `*.age`, `backup-out/` ve `mobile/modules/in-app-update/android/build/` eklenir. Sonuncusu bugünkü takip edilmeyen klasör.

## 4. Testler ve prova (dev, yerelde)
1. Yerel Supabase'i başlat, test verisi yükle: iki firma, müşteriler, siparişler ve `auth.users`. Mevcut pgTAP tohumları ya da `admin/create_account.sql` kullanılabilir.
2. `backup.sh` yerel adrese karşı çalışır, üç dosya ve şifreli paket çıkar. Denetim geçer.
3. **Bozuk vaka:** boş ya da yanlış adres verilince betik sıfır olmayan kodla düşer ve paket üretmez. Kayıtta parola görünmez.
4. **Geri yükleme provası:** paket test anahtarıyla çözülür ve **ayrı, boş** bir Supabase yığınına RESTORE.md'deki komutlarla yüklenir. Kaynakla hedefte şu sayımlar birebir aynı çıkmalı:
   - `companies`, `members`, `customers`, `orders`, `windows`, `order_payments` ve `auth.users` satır sayıları
   - örnek bir kullanıcının `encrypted_password` değeri
   - `sync_pull` bir firma için çalışmalı

   Boş yığını kurmanın yolunu dev bulur ve RESTORE.md'ye yazar. Ayrı proje klasörü ya da migration'sız başlatma olabilir.
5. Workflow YAML'ı `actionlint` ile temiz olmalı (`npx`/indirme, kalıcı kurulum yok).

## 5. Sahibinin hazırlığı (devret öncesi ya da sırasında, PM adım adım eşlik eder)
1. Cloudflare → R2'yi etkinleştir → `perde-yedek` kovasını aç. Konum: Avrupa (EEUR).
2. Kovaya iki yaşam döngüsü kuralı ekle: `daily/` 30 gün, `monthly/` 365 gün.
3. R2 API token oluştur: Object Read & Write, yalnız bu kova.
4. `age-keygen` ile anahtar çifti üret. Gizli anahtarı iki ayrı yerde sakla, açık anahtarı (`age1...`) secret yap.
5. Supabase → Connect → Session pooler adresini kopyala, `SUPABASE_DB_URL` secret yap.
6. GitHub → repo → Settings → Secrets → §1.10'daki beş sırrı gir.

## 6. Alt görevler
- **Y1:** `backup.sh` + `.gitignore` + testler 1–3, commit.
- **Y2:** `RESTORE.md` + prova (test 4), commit. Prova çıktısı (sayım tablosu) dev raporuna konur.
- **Y3:** workflow + `actionlint` (test 5) + README, commit.

## 7. PM doğrulaması (canlı)
1. Sırlar girildikten sonra workflow elle tetiklenir, iş yeşil biter. R2'de `daily/perde-<tarih>.tar.gz.age` dosyası görülür.
2. O dosya indirilir, sahibinin anahtarıyla çözülür ve yerelde boş yığına yüklenir. Sayımlar uzaktaki salt okunur sayımla (`db query --remote --read-only`) karşılaştırılır. Perdeci firması dahil bütün firmalar bakılır.
3. Hata yolu: geçici olarak yanlış bir `SUPABASE_DB_URL` ile tetiklenir. İş kırmızı biter, e-posta gelir, kayıtta sır görünmez. Sonra sır düzeltilir.
4. Ertesi sabah zamanlanmış çalışma kontrol edilir: iş kendiliğinden çalışmış olmalı.

### 7a. Sonuç (2026-12-05, PM)
1. **Geçti.** Elle tetikleme yeşil bitti. İlk üç deneme düştü, nedenleri:
   - parolada kodlanmamış `%` vardı (Y1b'deki tanı bunu yakaladı)
   - age eski sürümdü, sahibinin anahtarı PQ türünde (Y3b)

   Sonuçta `daily/perde-2026-12-05.tar.gz.age` dosyası oluştu, 64835 bayt.
2. **Geçti.** Sahibi dosyayı indirip çözdü, PM boş yerel yığına RESTORE.md ile yükledi. Yerel gotrue bulutun sürümüne (v2.199.0) eşitlendi, adım RESTORE.md'ye eklendi. Yükleme hatasız oldu, adım 5 uygulandı. Uzak salt okunur sayımla birebir aynı çıktı:
   - companies 4, members 4, auth.users 4
   - customers, orders, windows ve order_payments 0
   - parola özetlerinin toplu md5'i aynı

   `sync_pull` 4 üyenin hepsinde çalıştı (21 tablo). **Not:** bulutta henüz müşteri ya da sipariş yok, perdeci yüklemesi bekleniyor. Perdecinin verisi çıktıktan sonraki ilk gece yedeğiyle prova bir kez daha yapılır (sayım + `sync_pull` dolu).
3. **Geçti.** Canlıda bozuk adresle iş kırmızı bitti ve kayıtta sır görünmedi.
4. Bekliyor: 2026-12-06 sabahı zamanlanmış çalışma kontrol edilecek.

### 7b. Dolu veriyle tekrar (2026-12-24, PM)
`perde-2026-12-24` yedeği boş yerel yığına (gotrue v2.200.0) hatasız yüklendi, ~9 sn. Canlıyla aynı: 3 firma, 43 müşteri (6 silinmiş), 54 iş (12 silinmiş), 172 pencere, 429 katman, 10 ödeme (tutar özeti aynı), 10 sözleşme, 160 kumaş, 4 kullanıcının parola özeti. `sync_pull` üyelerde dolu döndü. `activity_log`/`client_errors` yedekte yoktu: yedek 08.01'de alındı, tablolar 08.32'de kuruldu. Sonraki prova: 2027 Mart.

## 8. Kapsam dışı ve notlar
- Pro plana geçişte Supabase'in kendi günlük yedeği eklenir. Bu döküm yine de ayrı yerde kalır (§6.4).
- Depo public yapılırsa: GitHub, 60 gün commit olmayan public depolarda zamanlanmış işleri durduruyor. O gün bu not yeniden ele alınır.
- Supabase Storage kullanılmıyor (§6.8 madde 2). Logo ve imzalar satır sütununda, dolayısıyla dökümde.
- Çeyrekte bir geri yükleme provası tekrarlanır (PM hatırlatır).
- **Açık (dev bulgusu, 2026-12-05): geri yükleme sonrası tablet imleci.** `sync_txid`/imleç xid8, yeni veritabanının işlem sayacı eskisinden küçük → tabletin kayıtlı imleci ileride kalır, fark çekmede yeni satırlar görünmez. RESTORE.md adım 5 sunucu tarafını düzeltir; tablet tarafı bugün elle (çıkış + giriş, ama çıkış bekleyen değişiklik varken engelli). Kalıcı çözüm ayrı küçük tur: `sync_pull` imleç sunucu sayacından büyükse kodlu hata döner, tablet imleci sıfırlayıp tam çeker ve bekleyenlerini yeniden gönderir. Felaket senaryosu, yedeği bekletmez.
