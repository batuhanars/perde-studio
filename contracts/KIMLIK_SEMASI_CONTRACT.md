# Kimlik Şeması (Faz 2, K1) — Contract

**Tarih:** 2026-11-27 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (sahibi onayı 2026-11-27).
**Kaynak:** vault `perde-app-faz2-tasarim.md` §1.9 (giriş, hesap açma, abonelik, sunucu tarafı kararları), §1.2a, §6.8 (taşınabilirlik), §8 (bulut şeması). Çelişkide vault kazanır.

Faz 2'nin ilk kod turu. Yalnız **`supabase/`** altında çalışılır: kimlik tabloları, RLS, yardımcı fonksiyonlar, hesap açma fonksiyonu, testler. **Tablet (`mobile/`) ve landing'e dokunulmaz.** Tablette giriş ekranı ayrı contract (K2).

**Dev uzak Supabase projesine bağlanmaz** (`supabase link`, `db push` yok, veritabanı parolası dev'de yok). Her şey yerel Supabase'te (Docker) yazılır ve test edilir; uzağa uygulamayı PM + sahibi yapar (§7). Dev push etmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

---

## 1. Kapsam

**Var:** `companies`, `company_settings` (yalnız hesap açılışındaki alanlar), `members`; RLS; `app` şemasında yardımcı fonksiyonlar; tablet için iki RPC (`account_status`, `password_changed`); sistem sahibi için `create_company`; sistem sahibinin SQL Editor'da kullanacağı hazır sorgular; pgTAP testleri.

**Yok (bilinçli):**
- `permissions` tablosu — çalışan yok, yönetici bütün izinlere sahip (§1.2). Çalışan girişiyle gelir.
- `company_settings`'in kalan alanları (adres, vergi, logo, kumaş payı, minimum m², yuvarlama, şerit aralığı, teslim hatırlatma) ve sipariş/müşteri tabloları — yerel v13 + senkron contract'ında, senkron alanlarıyla birlikte.
- Senkron alanları (sunucu sıra numarası, silme işareti), senkron fonksiyonları.
- Tablete yazma izni: bu turda `authenticated` hiçbir tabloya yazamaz; tek yazma `password_changed()`.
- E-posta (SMTP), SMS, herkese açık kayıt.

## 2. Araç

- **Supabase CLI** — sürüm sabit, `npx supabase@3.4.0 …` ile; global kurulum yok (sahibi onayı 2026-11-27).
- Yerel yığın Docker ile (`supabase start`). Docker makinede kurulu.
- Testler pgTAP (`supabase test db`). Ek npm paketi yok.

## 3. Klasör

Repo kökünde `supabase init` → `supabase/` (`config.toml`, `migrations/`, `tests/`, CLI'nın kendi `.gitignore`'u). Ek olarak:

```
supabase/
  config.toml
  migrations/<timestamp>_identity.sql
  tests/identity.test.sql          (gerekirse birkaç dosyaya bölünebilir)
  admin/                           sistem sahibinin SQL Editor'a yapıştıracağı sorgular (§6)
    create_account.sql
    extend_subscription.sql
    upcoming_expirations.sql
    deactivate_member.sql
  README.md                        kısa: yerel çalıştırma, test, admin sorguları nerede
```

`config.toml` (CLI 3.4.0 bunu `config.jsonc` olarak üretiyor; kabul, 2026-11-27): `project_id = "perde-studio"`; `[auth] enable_signup = false` (uzaktaki ayarla aynı). Postgres ana sürümü CLI varsayılanı kalsın; uzakla uyumu PM link aşamasında kontrol eder.

## 4. Şema — KİLİTLİ

Bütün ad ve sütunlar İngilizce (CLAUDE.md). Para/ölçü bu turda yok.

### 4.1 `companies`
| sütun | tip | not |
|---|---|---|
| `id` | `uuid` pk, `default gen_random_uuid()` | |
| `subscription_ends_on` | `date not null` | **son kullanım günü, dahil.** Sahibi elle yazar. Deneme = ileri tarihli normal hesap. |
| `created_at` | `timestamptz not null default now()` | |

### 4.2 `company_settings`
| sütun | tip | not |
|---|---|---|
| `company_id` | `uuid` pk, fk → `companies(id)` | firma başına tek satır |
| `name` | `text not null`, `check (length(btrim(name)) > 0)` | firma adı |
| `phone` | `text` | boş olabilir |
| `city` | `text` | boş olabilir |
| `updated_at` | `timestamptz not null default now()` | **sunucu yazar:** `before update` tetikleyicisi `now()` atar (§8.4, cihaz saati yok) |
| `updated_by` | `uuid` null, fk → `members(id)` | |

### 4.3 `members`
| sütun | tip | not |
|---|---|---|
| `id` | `uuid` pk, fk → `auth.users(id)` **on delete restrict** | kişi = giriş hesabı. Veri silinmez; üyesi olan auth kullanıcısı silinemez. |
| `company_id` | `uuid not null`, fk → `companies(id)` | kişi tek firmada (§1.2a) |
| `full_name` | `text not null`, boş olamaz | |
| `phone` | `text` | cep telefonu; ileride çalışan girişi kimliği olabilir |
| `role` | `text not null check (role in ('owner','staff'))` | bu turda yalnız `owner` açılır |
| `active` | `boolean not null default true` | pasif = hiçbir veri göremez |
| `must_change_password` | `boolean not null default true` | ilk girişte yeni parola zorunlu |
| `created_at` | `timestamptz not null default now()` | |

- Firma başına tek yönetici: `unique index … on members(company_id) where role = 'owner'`.
- `members(company_id)` indeksli.
- E-posta `auth.users`'ta durur, `members`'a kopyalanmaz.

Bütün fk'ler `on delete` varsayılanı (no action) — veri silme yolu yok, bilerek.

## 5. Fonksiyonlar ve yetki — KİLİTLİ

### 5.1 `app` şeması (API'ye açılmaz)
Yardımcılar `app` şemasında; Data API'ye eklenmez. Hepsi `security definer`, `set search_path = ''`, tablo adları şemalı yazılır.

- `app.current_member_id() returns uuid` — **`auth.uid()` yalnız burada geçer**, başka hiçbir yerde değil (§6.8: kendi backend'e geçişte değişecek tek nokta).
- `app.current_company_id() returns uuid` — `members`'tan, yalnız `active = true` ise; değilse `null`. **Firma JWT'den okunmaz** (§1.9).
- `app.is_owner() returns boolean`
- `app.company_writable(p_company_id uuid, p_at timestamptz default now()) returns boolean` — `p_at < ((subscription_ends_on + 1 + 7) :: timestamp at time zone 'Europe/Istanbul')`. Yani son günden sonraki 7 gün daha yazılabilir (§1.9 sunucu kararı). Bu turda hiçbir politika kullanmaz (yazılabilir tablo yok); senkron contract'ı kullanacak. Sınırları testli.

### 5.2 RLS
Üç tabloda da RLS açık. `force row level security` **yazılmaz**: tablo sahibi (`postgres`) üzerinden çalışan `security definer` fonksiyonlar (`create_company`, `password_changed`) politikasız yazabilmeli.

| tablo | `authenticated` | `anon` |
|---|---|---|
| `companies` | select: `id = app.current_company_id()` | hiçbir şey |
| `company_settings` | select: `company_id = app.current_company_id()` | hiçbir şey |
| `members` | select: `id = app.current_member_id() and active` | hiçbir şey |

Pasif üye hiçbir satır görmez; kendi durumunu yalnız `account_status()` ile öğrenir.

### 5.3 İzinler (grant)
- Projede "tablolar API'ye otomatik açılır" kapalı; yine de migration açıkça: üç tablo için `revoke all … from anon, authenticated`, sonra `grant select … to authenticated`. Insert/update/delete grant'i **yok**.
- Postgres yeni fonksiyonlarda `execute`'u `public`'e verir: **her fonksiyonda** `revoke execute … from public, anon, authenticated`, sonra yalnız gerekeni ver. Migration başında `alter default privileges in schema public, app revoke execute on functions from public;` da yazılır.
- `app` şeması: `grant usage on schema app to authenticated` (politikalar çağırabilsin); `app.*` fonksiyonlarında `execute` yalnız `authenticated`.

### 5.4 Tablet RPC'leri (`public`, yalnız `authenticated`)
- **`account_status()`** — tek satır döner (security definer): `member_id`, `full_name`, `role`, `active`, `must_change_password`, `company_id`, `company_name`, `subscription_ends_on`, `server_now timestamptz`. Kişinin `members` satırı yoksa satır dönmez. Pasif üyede de satır döner (`active = false`), tablet "Hesabınız aktif değil" ekranını buradan bilir. `server_now` tabletin kilit/uyarı hesabını sunucu saatine bağlamak için (K2).
- **`password_changed()`** — çağıranın `must_change_password`'ünü `false` yapar; başka satıra dokunamaz. Dönüş `void`. (Parolanın kendisi Supabase Auth'ta değişir; bu yalnız işaret.)

### 5.5 Sistem sahibi: `create_company`
`public.create_company(p_email text, p_full_name text, p_phone text, p_company_name text, p_company_phone text, p_city text, p_subscription_ends_on date) returns uuid`

- `execute` **kimsede yok** (`public`, `anon`, `authenticated` revoke). SQL Editor `postgres` rolüyle çalıştığı için yalnız sahibi çağırabilir. Testte `anon` ve `authenticated`'in çağıramadığı doğrulanır.
- `auth.users`'ta `lower(email)` ile arar. Yoksa hata: `'Kullanıcı bulunamadı: önce Authentication → Add user'`. Zaten üyeyse hata: `'Bu kullanıcı zaten bir firmaya bağlı'`.
- Tek işlemde: `companies` + `company_settings` (`name`, `phone`, `city`) + `members` (`role = 'owner'`, `must_change_password = true`, `active = true`). Firma `id`'sini döner.
- `p_company_phone` boşsa `p_phone` kullanılır (§1.9: firma telefonu öneri olarak kişinin cep telefonu).
- Hata metinleri Türkçe (sahibi okuyor).

## 6. Sistem sahibi sorguları (`supabase/admin/`)
SQL Editor'a yapıştırılıp değerleri değiştirilerek çalıştırılır. Her dosyanın başında 2–3 satır Türkçe yorum: ne yapar, neyi değiştirmeli.

- `create_account.sql` — önce panelde yapılacak adım yorumda (Authentication → Add user, e-posta + geçici parola, **Auto Confirm User** işaretli), sonra `select create_company(…)` örneği (örnek değerler uydurma isimler: `patron@ornek.com`, `Örnek Perde`).
- `extend_subscription.sql` — e-postadan firmayı bulup `subscription_ends_on`'u günceller.
- `upcoming_expirations.sql` — önümüzdeki 14 gün içinde biten ve süresi geçmiş firmalar: firma adı, yönetici adı, e-posta, telefon, bitiş günü, kalan gün; bitişe göre sıralı.
- `deactivate_member.sql` — `active = false` (silme değil).

## 7. Doğrulama ve uzağa uygulama

**Dev (yerelde):** `supabase start` → `supabase db reset` hatasız → `supabase test db` tamamı geçer. Commit, push yok.

**PM + sahibi (uzakta, dev bittikten sonra):** sahibi `supabase link` sırasında veritabanı parolasını kendisi yazar → `supabase db push` → sahibi kendi e-postasıyla deneme hesabı açar (`create_account.sql`) → PM SQL Editor'da `authenticated` taklidiyle (rol + kullanıcı seçimi) iki firmalı RLS denetimini ve `upcoming_expirations.sql`'i görür. Push bundan sonra.

## 8. Testler (pgTAP) — hepsi zorunlu

Test verisi: iki firma (A, B), her birinde bir yönetici; ayrıca A'da pasif bir `staff` üye (rol kısıtının staff'ı da kabul ettiğini görmek için; `create_company` açmaz, test doğrudan ekler). `auth.users` satırları test içinde eklenir; kullanıcı taklidi `set local role authenticated` + `request.jwt.claims`.

1. A yöneticisi yalnız A'nın `companies`, `company_settings`, kendi `members` satırını görür; B'nin hiçbir satırını görmez.
2. `anon` üç tablodan hiç satır göremez (izin hatası ya da boş; hangisi olursa açıkça test edilir).
3. Pasif üye üç tablodan hiçbir satır görmez; `account_status()` ona `active = false` ile tek satır döner.
4. `authenticated` hiçbir tabloya insert/update/delete yapamaz (kendi firmasının `company_settings`'i dahil).
5. `anon` ve `authenticated` `create_company`'yi çağıramaz.
6. `create_company`: bilinmeyen e-postada hata; ikinci kez aynı kullanıcıda hata; başarıda üç satır doğru değerlerle (`owner`, `must_change_password = true`); büyük/küçük harf farklı e-posta bulunur; firma telefonu boşsa kişi telefonu yazılır.
7. Aynı firmaya ikinci `owner` eklenemez.
8. `password_changed()` yalnız çağıranın işaretini indirir; B'ninki değişmez.
9. `company_writable`: `subscription_ends_on = D` için İstanbul saatiyle D günü → true; D+7 günü 23:59 → true; D+8 günü 00:00 → false.
10. `account_status()`: alanlar doğru, `server_now` dolu; `members` satırı olmayan auth kullanıcısına satır dönmez.
11. `company_settings` güncellenince (`postgres` rolüyle) `updated_at` tetikleyiciyle değişir.
12. Koruma testi: `public` şemasındaki **her** tabloda RLS açık (katalogdan sorgu) — ileride eklenen tablo RLS'siz kalırsa test kırılır.
13. Koruma testi: `public` ve `app` şemalarında `anon`'un `execute` hakkı olan fonksiyon yok.

## 9. Taşınabilirlik (§6.8) — kontrol listesi
- Supabase'e özgü iki şey var, ikisi de bilinçli: `auth.uid()` (yalnız `app.current_member_id()` içinde) ve `members.id → auth.users(id)` fk'si.
- Edge Functions, Realtime, Storage, JWT hook yok.
- İş kuralları SQL kısıtlarında (tek yönetici, rol listesi, boş ad) ve bu belgede.

## 9b. Bilinen gelecek (bu turda yazılmaz, tasarımı bozmasın)
Vault §1.10: web panelle **kendi kendine kayıt** gelecek (e-posta doğrulanınca firma açılır, otomatik 30 gün deneme) ve abonelik bitmiş hesap web'de **ücretsiz** alanlara (ayarlar, destek, ödeme) yazabilecek; sunucunun 7 gün kuralı yalnız ücretli tablolara uygulanacak. Bu yüzden: `create_company`'nin ekleme mantığı ileride bir kayıt fonksiyonunun da kullanacağı biçimde sade tutulsun (tek işlem, üç insert); `company_writable` politikalara gömülmesin, adıyla çağrılsın.

## 10. Commit
Tek alt görev, tek ya da iki commit, önek `Kimlik K1: …`. Satır sonlarını koru. `.env`, parola, anahtar commit'lenmez (yerel yığının çıktısındaki anahtarlar dahil).

## 11. Rapor
Commit hash(ler)i; oluşan dosyalar; `supabase test db` çıktısının özeti (test sayısı); CLI sürümü; contract'tan sapma varsa gerekçesi; contract dışı gözlem (ör. `anon` testinde hata mı boş sonuç mu döndü).
