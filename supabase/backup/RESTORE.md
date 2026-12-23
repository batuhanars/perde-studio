# Yedekten geri yükleme (Perde Studio bulut veritabanı)

Gece yedeği: R2 kovası `perde-yedek`, dosya `daily/perde-YYYY-MM-DD.tar.gz.age` (ayın 1'i ayrıca `monthly/`).
İçinde üç dosya var: `roles.sql`, `schema.sql`, `data.sql`. Kullanıcılar ve bcrypt parolaları (`auth.users`) dahil.

Bu belge sakin bir kafayla, sırayla uygulanır. Her adımın sonunda kontrol var, geçmeden sonrakine geçme.
Komutlar bash içindir (Linux, macOS, Windows'ta Git Bash). `<...>` içini kendi değerinle değiştir.

## 0. Gerekenler

- Sahibinin **age gizli anahtar** dosyası (`AGE-SECRET-KEY-1...` içeren). Parola yöneticisinde ve USB'de. Bu olmadan yedek açılmaz.
- Cloudflare R2 okuma anahtarı (Access Key ID + Secret) ve hesap kimliği (Account ID).
- Araçlar: `age` (**v1.4.0 ya da üstü**; yedek post-quantum anahtarla şifreli, eski sürüm açamaz. Windows: `winget install FiloSottile.age`, macOS: `brew install age`; `age --version` ile kontrol et), `aws` (AWS CLI), `tar`, `psql` (**sürüm 17**). `psql` yoksa Docker ile (adım 4'te not var).
- Hedef: **boş** bir Supabase veritabanı (adım 3). Dolu bir veritabanına yükleme çakışır.

## 1. Yedeği indir

```bash
export AWS_ACCESS_KEY_ID='<R2 Access Key ID>'
export AWS_SECRET_ACCESS_KEY='<R2 Secret>'
export AWS_DEFAULT_REGION=auto
R2="https://<R2 Account ID>.r2.cloudflarestorage.com"

# hangi yedekler var?
aws s3 ls s3://perde-yedek/daily/ --endpoint-url "$R2"

# birini indir (tarihi değiştir)
mkdir -p geri-yukleme && cd geri-yukleme
aws s3 cp s3://perde-yedek/daily/perde-2026-12-05.tar.gz.age . --endpoint-url "$R2"
```

Kontrol: dosya iner ve boyutu sıfırdan büyüktür (`ls -l`).

## 2. Çöz ve aç

```bash
age -d -i /yol/age-gizli-anahtar.txt perde-2026-12-05.tar.gz.age > perde.tar.gz
tar -xzf perde.tar.gz
ls -l roles.sql schema.sql data.sql
```

Kontrol: üç dosya da var ve boş değil. `age -d` "no identity matched" derse yanlış anahtar. Bu dosyalar **şifresizdir** (müşteri adı, telefon, parola özetleri); iş bitince hepsini sil (adım 7).

## 3. Boş hedef veritabanı

Hedef, Supabase'in kendi şemalarıyla (auth, storage) gelen boş bir veritabanı olmalı. Hedefin sürümü yedeğin alındığı veritabanından **eski olmamalı** (yeni açılan hosted proje bu şartı sağlar). Eski olursa adım 4'te `column ... does not exist` hatası görürsün.

**Gerçek felaket:** Supabase panelinde yeni proje aç (bölge İrlanda). Hiçbir migration çalıştırma, şemayı `schema.sql` getirir. Bağlantı adresini panelden al (Connect, Session pooler) ve `HEDEF_DB_URL` yap. Not: yeni projenin adresi ve anahtarları farklıdır, tablet uygulamasına yeni adres girmek için yeni derleme gerekir; mümkünse aynı projeyi sıfırlayıp ona yükle.

**Prova ya da yerel kontrol (Docker çalışırken):** migration'sız boş bir yerel yığın:

```bash
mkdir restore-hedef && cd restore-hedef
npx supabase@3.4.0 init
# supabase/config.jsonc içinde project_id'yi "perde-restore" yap. Başka bir yerel Supabase
# (ör. depodaki) çalışıyorsa db/api/studio/inbucket/analytics/inspector port'larını kaydır
# (ör. 54321 -> 54421, 8083 -> 8183) ya da onu durdur.
npx supabase@3.4.0 start -x realtime,imgproxy,kong,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
```

Yerel yığının auth (gotrue) sürümü buluttakinden eskiyse adım 4 `column ... does not exist` ile düşer. Bulutun sürümü: `curl -s "<SUPABASE_URL>/auth/v1/health" -H "apikey: <publishable key>"` → `version`. Yerelde eşitlemek için `start`'tan önce `printf 'v2.199.0' > supabase/.temp/gotrue-version` (değeri buluttakiyle değiştir). 2026-12-05 provası böyle geçti.

Yalnız auth + storage servisi çalışır, public şeması boştur. Adres: `HEDEF_DB_URL=postgresql://postgres:postgres@127.0.0.1:<db portu>/postgres`.

Kontrol (boş olmalı):

```bash
psql "$HEDEF_DB_URL" -Atc "select (select count(*) from auth.users), (select count(*) from pg_tables where schemaname='public')"
# beklenen: 0|0
```

## 4. Yükle: roles, schema, data (sırayla, tek işlem)

```bash
psql --single-transaction -v ON_ERROR_STOP=1 \
  -f roles.sql -f schema.sql -f data.sql \
  "$HEDEF_DB_URL"
```

Tek işlem olduğu için hata olursa **hiçbir şey yazılmaz**, hedef boş kalır; düzeltip yeniden çalıştırabilirsin. Kontrol: komut hatasız biter (çıkış kodu 0, `ERROR` yok).

`psql` yüklü değilse Docker ile (dosyaların olduğu klasörde; Windows Git Bash'te başına `MSYS_NO_PATHCONV=1` koy; yerel hedefte adres `host.docker.internal`):

```bash
docker run --rm -v "$PWD:/dump:ro" public.ecr.aws/supabase/postgres:17.12.0.002 \
  psql --single-transaction -v ON_ERROR_STOP=1 \
  -f /dump/roles.sql -f /dump/schema.sql -f /dump/data.sql \
  "postgresql://postgres:<parola>@host.docker.internal:<db portu>/postgres"
```

## 5. Senkron imlecini yenile (ATLAMA)

Yedekteki satırların `sync_txid` değeri eski veritabanının işlem sayacından gelir. Yeni veritabanının sayacı daha küçük olduğu için tablet ilk indirmede **hiçbir satır görmez** (boş gelir). Bu adım hepsini yeni sayaca çeker; `row_version` ve `updated_at` değişmez.

```bash
psql -v ON_ERROR_STOP=1 "$HEDEF_DB_URL" <<'SQL'
begin;
set local session_replication_role = replica;
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables x on x.table_schema = c.table_schema and x.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'sync_txid' and x.table_type = 'BASE TABLE'
  loop
    execute format('update public.%I set sync_txid = pg_current_xact_id()', t);
  end loop;
end $$;
commit;
SQL
```

Sonrası: tabletlerin kayıtlı imleci eski sayaca aittir, yeni veritabanınınkinden büyüktür. Her tablet **tam indirmeyle** (imleçsiz) başlamalı. Uygulama bunu kendiliğinden yapmıyorsa tablette çıkış yapıp yeniden girmek ve ilk indirmeyi beklemek gerekir (PM'e bildir).

## 6. Sayımla doğrula

Aynı sorguyu kaynakta (yedek alınan veritabanı, salt okunur) ve hedefte çalıştır; çıktılar **birebir aynı** olmalı:

```bash
psql "$DB_URL" -At <<'SQL'
select 'companies', count(*) from public.companies union all
select 'members', count(*) from public.members union all
select 'customers', count(*) from public.customers union all
select 'orders', count(*) from public.orders union all
select 'windows', count(*) from public.windows union all
select 'order_payments', count(*) from public.order_payments union all
select 'auth.users', count(*) from auth.users;
SQL
```

Parola özetleri geldi mi (iki tarafta aynı çıkmalı):

```bash
psql "$DB_URL" -Atc "select email, encrypted_password from auth.users order by email limit 1"
```

Senkron çalışıyor mu: bir kullanıcı gibi `sync_pull` (`<kullanici-uuid>` yerine `auth.users` içinden bir `id` yaz; `27` istemci şema sürümüdür, `app.min_client_schema()` değerinden küçük olmamalı):

```bash
psql -v ON_ERROR_STOP=1 "$HEDEF_DB_URL" <<'SQL'
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"<kullanici-uuid>","role":"authenticated"}', true);
select key, jsonb_array_length(value) as satir
from jsonb_each((public.sync_pull(null, 27))->'tables') order by key;
rollback;
SQL
```

O kullanıcının firmasına ait tablolarda kaynaktaki sayılarla aynı satır sayıları gelmeli (hepsi `0` ise adım 5 atlanmıştır).

## 6b. Yedekte olmayanlar (yeni projede elle)

- **Vault sırları** (destek e-postaları): yedeğe girmez, girse de yeni projede çözülemez. Supabase panelinden Vault'a `resend_api_key` ve `admin_notify_email` yeniden girilir (`resend_api_key` yalnız gönderim yetkili ayrı bir Resend anahtarıdır). Girilene kadar e-postalar kuyrukta bekler.
- **Zamanlanmış işler** (`cron.job`): `select jobname from cron.job;` çıktısında `generate-notifications` ve `support-email-outbox` yoksa ilgili migration'lardaki `cron.schedule(...)` satırları SQL Editor'de çalıştırılır.
- Yerel prova ya da felaket yüklemesinden sonra eski bekleyen e-postalar yeniden gitmesin istenirse, anahtarı girmeden önce: `update public.email_outbox set failed_at = now() where sent_at is null and failed_at is null;`

## 7. Temizlik

```bash
rm -f roles.sql schema.sql data.sql perde.tar.gz
```

Yerel prova yığınını kapat: `restore-hedef` klasöründen `npx supabase@3.4.0 stop --no-backup`.

---

Notlar:
- Storage verisi yedeğe girmez (kullanılmıyor; logo ve imzalar satır sütunlarında, yani `data.sql` içinde).
- Çeyrekte bir bu belgeyle prova yapılır. Geri yüklenmemiş yedek, yedek sayılmaz.
