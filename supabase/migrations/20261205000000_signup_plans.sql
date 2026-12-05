-- Panel W3-1: kendi kaydı, ücretsiz paket, sipariş sayacı, onay kayıtları.
-- Contract: contracts/PANEL_W3_CONTRACT.md §2
-- Yalnız ekleme: yeni tablo, yeni sütun (sunucu varsayılanlı), yeni fonksiyon.
-- account_status() ve create_company()'nin dışarıdan görünen davranışı değişmez.

-- ---------------------------------------------------------------------------
-- plans: paket kataloğu (yazma W4'te yönetici yolundan)
-- ---------------------------------------------------------------------------

create table public.plans (
  code text primary key check (code in ('free', 'monthly', 'yearly')),
  name text not null,
  description text,
  features text[] not null default '{}',
  price_try numeric(10, 2) not null check (price_try >= 0),
  duration_days int check (duration_days > 0),
  -- null = sınırsız
  order_limit int check (order_limit > 0),
  sort int not null,
  active boolean not null default true
);

-- Yer tutucu tohum: fiyatları sahibi W4'te değiştirir.
insert into public.plans (code, name, description, features, price_try, duration_days, order_limit, sort) values
  ('free', 'Ücretsiz', null,
    array['3 siparişe kadar', 'Tablet ve web panel', 'Teklif, imalat föyü ve sözleşme PDF''i'],
    0, null, 3, 1),
  ('monthly', 'Aylık', null,
    array['Sınırsız sipariş', 'Tablet ve web panel', 'Bulut yedekleme ve senkron'],
    999, 30, null, 2),
  ('yearly', 'Yıllık', null,
    array['Sınırsız sipariş', 'Tablet ve web panel', 'Bulut yedekleme ve senkron', '2 ay bedava'],
    9990, 365, null, 3);

alter table public.plans enable row level security;

create policy plans_select on public.plans
  for select to authenticated
  using (active);

revoke all on public.plans from anon, authenticated;
grant select on public.plans to authenticated;

-- ---------------------------------------------------------------------------
-- companies.orders_created: bugüne kadar açılan sipariş sayısı (silme azaltmaz)
-- ---------------------------------------------------------------------------

alter table public.companies add column orders_created int not null default 0;

-- Tek seferlik doldurma: tombstone dahil bütün satırlar.
update public.companies c
set orders_created = (select count(*) from public.orders o where o.company_id = c.id);

-- Yalnız insert: delete ve update sayacı oynatmaz. `on conflict do update` yolunda
-- satır eklenmediği için insert tetikleyicisi çalışmaz; aynı sipariş iki kez sayılmaz.
create function app.count_order_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.companies
  set orders_created = orders_created + 1
  where id = new.company_id;
  return null;
end;
$$;

create trigger orders_count_created
  after insert on public.orders
  for each row execute function app.count_order_created();

-- ---------------------------------------------------------------------------
-- consents: KVKK ve kullanım koşulları onayı (yalnız complete_signup yazar)
-- ---------------------------------------------------------------------------

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  document text not null check (document in ('kvkk', 'terms')),
  version text not null check (length(btrim(version)) > 0),
  accepted_at timestamptz not null
);

create index consents_member_id_idx on public.consents (member_id);

alter table public.consents enable row level security;

create policy consents_select on public.consents
  for select to authenticated
  using (member_id = app.current_member_id());

revoke all on public.consents from anon, authenticated;
grant select on public.consents to authenticated;

-- ---------------------------------------------------------------------------
-- Firma kurma: create_company ve complete_signup'ın ortak iç fonksiyonu
-- ---------------------------------------------------------------------------

create function app.provision_company(
  p_user_id uuid,
  p_full_name text,
  p_phone text,
  p_company_name text,
  p_company_phone text,
  p_city text,
  p_subscription_ends_on date,
  p_must_change_password boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
begin
  insert into public.companies (subscription_ends_on)
  values (p_subscription_ends_on)
  returning id into v_company_id;

  insert into public.members (id, company_id, full_name, phone, role, must_change_password, active)
  values (p_user_id, v_company_id, p_full_name, nullif(btrim(p_phone), ''), 'owner', p_must_change_password, true);

  insert into public.company_settings (company_id, name, phone, city)
  values (
    v_company_id,
    p_company_name,
    coalesce(nullif(btrim(p_company_phone), ''), nullif(btrim(p_phone), '')),
    nullif(btrim(p_city), '')
  );

  return v_company_id;
end;
$$;

-- create_company: dışarıdan görünen davranış aynı (imza, hata iletileri, sonuç). Yetkiler korunur.
create or replace function public.create_company(
  p_email text,
  p_full_name text,
  p_phone text,
  p_company_name text,
  p_company_phone text,
  p_city text,
  p_subscription_ends_on date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  select u.id into v_user_id
  from auth.users u
  where lower(u.email) = lower(btrim(p_email));

  if v_user_id is null then
    raise exception 'Kullanıcı bulunamadı: önce Authentication → Add user';
  end if;

  if exists (select 1 from public.members m where m.id = v_user_id) then
    raise exception 'Bu kullanıcı zaten bir firmaya bağlı';
  end if;

  return app.provision_company(
    v_user_id, p_full_name, p_phone, p_company_name, p_company_phone, p_city,
    p_subscription_ends_on, true);
end;
$$;

-- ---------------------------------------------------------------------------
-- complete_signup: doğrulanmış e-postanın kayıt verisinden ücretsiz firma kurar
-- ---------------------------------------------------------------------------
-- Hata kodları (SQLSTATE): SU400 signup_incomplete (detail = alan), SU401 email_not_confirmed,
-- SU403 not_authenticated. auth.* okuyan tek yer burası.

create function public.complete_signup()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := app.current_member_id();
  v_company_id uuid;
  v_confirmed timestamptz;
  v_meta jsonb;
  v_full_name text;
  v_phone text;
  v_company_name text;
  v_company_phone text;
  v_city text;
  v_kvkk text;
  v_terms text;
  v_accepted timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'SU403';
  end if;

  -- İdempotent: firma zaten varsa hiçbir şey yazılmaz.
  select m.company_id into v_company_id from public.members m where m.id = v_uid;
  if v_company_id is not null then
    return v_company_id;
  end if;

  select u.email_confirmed_at, coalesce(u.raw_user_meta_data, '{}'::jsonb)
    into v_confirmed, v_meta
  from auth.users u
  where u.id = v_uid;

  if not found or v_confirmed is null then
    raise exception 'email_not_confirmed' using errcode = 'SU401';
  end if;

  v_full_name := btrim(coalesce(v_meta ->> 'full_name', ''));
  v_company_name := btrim(coalesce(v_meta ->> 'company_name', ''));
  v_city := btrim(coalesce(v_meta ->> 'city', ''));
  v_phone := regexp_replace(coalesce(v_meta ->> 'phone', ''), '\D', '', 'g');
  v_company_phone := regexp_replace(coalesce(v_meta ->> 'company_phone', ''), '\D', '', 'g');
  v_kvkk := btrim(coalesce(v_meta ->> 'kvkk_version', ''));
  v_terms := btrim(coalesce(v_meta ->> 'terms_version', ''));

  if v_company_phone = '' then
    v_company_phone := v_phone;
  end if;

  if v_full_name = '' or length(v_full_name) > 120 then
    raise exception 'signup_incomplete' using errcode = 'SU400', detail = 'full_name';
  end if;
  if length(v_phone) not between 10 and 11 then
    raise exception 'signup_incomplete' using errcode = 'SU400', detail = 'phone';
  end if;
  if v_company_name = '' or length(v_company_name) > 160 then
    raise exception 'signup_incomplete' using errcode = 'SU400', detail = 'company_name';
  end if;
  if length(v_company_phone) not between 10 and 11 then
    raise exception 'signup_incomplete' using errcode = 'SU400', detail = 'company_phone';
  end if;
  if v_city = '' or length(v_city) > 80 then
    raise exception 'signup_incomplete' using errcode = 'SU400', detail = 'city';
  end if;
  if v_kvkk = '' or v_terms = '' then
    raise exception 'signup_incomplete' using errcode = 'SU400', detail = 'consents';
  end if;

  -- Onay anı istemciden gelir; okunamıyorsa ya da gelecekteyse sunucu saati.
  begin
    v_accepted := (v_meta ->> 'accepted_at')::timestamptz;
  exception when others then
    v_accepted := null;
  end;
  if v_accepted is null or v_accepted > now() then
    v_accepted := now();
  end if;

  -- Ücretsiz paket: aktif abonelik yok (bitiş dün).
  v_company_id := app.provision_company(
    v_uid, v_full_name, v_phone, v_company_name, v_company_phone, v_city,
    current_date - 1, false);

  insert into public.consents (member_id, document, version, accepted_at) values
    (v_uid, 'kvkk', v_kvkk, v_accepted),
    (v_uid, 'terms', v_terms, v_accepted);

  return v_company_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- account_usage: paket ve sipariş kullanımı (account_status'a dokunulmaz)
-- ---------------------------------------------------------------------------

create function public.account_usage()
returns table (
  plan_code text,
  orders_created int,
  order_limit int,
  subscription_ends_on date
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when c.subscription_ends_on >= (now() at time zone 'Europe/Istanbul')::date
         then 'paid' else 'free' end,
    c.orders_created,
    case when c.subscription_ends_on >= (now() at time zone 'Europe/Istanbul')::date
         then null else (select p.order_limit from public.plans p where p.code = 'free') end,
    c.subscription_ends_on
  from public.companies c
  where c.id = app.current_company_id();
$$;

-- ---------------------------------------------------------------------------
-- Fonksiyon izinleri
-- ---------------------------------------------------------------------------

revoke execute on function
  app.count_order_created(),
  app.provision_company(uuid, text, text, text, text, text, date, boolean),
  public.complete_signup(),
  public.account_usage()
from public, anon, authenticated;

grant execute on function public.complete_signup(), public.account_usage() to authenticated;
