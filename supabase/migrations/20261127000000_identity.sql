-- Kimlik K1: firma, firma ayarları (hesap açılış alanları), üyeler, RLS, yardımcı fonksiyonlar.
-- Contract: contracts/KIMLIK_SEMASI_CONTRACT.md

create schema if not exists app;

-- Yeni fonksiyonlarda Postgres execute'u PUBLIC'e verir; varsayılanı kapat.
-- (Her fonksiyonda ayrıca açık revoke var; bu yalnızca ikinci emniyet.)
alter default privileges in schema public, app revoke execute on functions from public;
alter default privileges in schema public, app revoke execute on functions from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tablolar
-- ---------------------------------------------------------------------------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  -- son kullanım günü, dahil. Sahibi elle yazar.
  subscription_ends_on date not null,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key references auth.users (id) on delete restrict,
  company_id uuid not null references public.companies (id),
  full_name text not null check (length(btrim(full_name)) > 0),
  phone text,
  role text not null check (role in ('owner', 'staff')),
  active boolean not null default true,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now()
);

create index members_company_id_idx on public.members (company_id);
-- Firma başına tek yönetici.
create unique index members_one_owner_per_company on public.members (company_id) where role = 'owner';

create table public.company_settings (
  company_id uuid primary key references public.companies (id),
  name text not null check (length(btrim(name)) > 0),
  phone text,
  city text,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id)
);

-- ---------------------------------------------------------------------------
-- app şeması: yardımcılar (API'ye açılmaz)
-- ---------------------------------------------------------------------------

-- auth.uid() yalnız burada geçer (taşınabilirlik: tek değişecek nokta).
create function app.current_member_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid();
$$;

-- Firma JWT'den değil members'tan okunur; pasif üye için null.
create function app.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.company_id
  from public.members m
  where m.id = app.current_member_id() and m.active;
$$;

create function app.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select m.role = 'owner' and m.active
     from public.members m
     where m.id = app.current_member_id()),
    false);
$$;

-- Bitiş günü D dahil; D+7 gününün sonuna kadar yazılabilir (İstanbul saati).
create function app.company_writable(p_company_id uuid, p_at timestamptz default now())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p_at < (((c.subscription_ends_on + 1 + 7)::timestamp) at time zone 'Europe/Istanbul')
     from public.companies c
     where c.id = p_company_id),
    false);
$$;

-- updated_at'i sunucu yazar (cihaz saati yok).
create function app.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger company_settings_touch_updated_at
  before update on public.company_settings
  for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
-- force row level security bilerek yok: tablo sahibi üzerinden çalışan
-- security definer fonksiyonlar (create_company, password_changed) politikasız yazabilmeli.

alter table public.companies enable row level security;
alter table public.company_settings enable row level security;
alter table public.members enable row level security;

create policy companies_select on public.companies
  for select to authenticated
  using (id = app.current_company_id());

create policy company_settings_select on public.company_settings
  for select to authenticated
  using (company_id = app.current_company_id());

create policy members_select on public.members
  for select to authenticated
  using (id = app.current_member_id() and active);

-- ---------------------------------------------------------------------------
-- Tablo izinleri: yalnız select, yalnız authenticated
-- ---------------------------------------------------------------------------

revoke all on public.companies, public.company_settings, public.members from anon, authenticated;
grant select on public.companies, public.company_settings, public.members to authenticated;

-- ---------------------------------------------------------------------------
-- Tablet RPC'leri
-- ---------------------------------------------------------------------------

create function public.account_status()
returns table (
  member_id uuid,
  full_name text,
  role text,
  active boolean,
  must_change_password boolean,
  company_id uuid,
  company_name text,
  subscription_ends_on date,
  server_now timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.full_name, m.role, m.active, m.must_change_password,
         m.company_id, s.name, c.subscription_ends_on, now()
  from public.members m
  join public.companies c on c.id = m.company_id
  join public.company_settings s on s.company_id = m.company_id
  where m.id = app.current_member_id();
$$;

-- Parolanın kendisi Supabase Auth'ta değişir; bu yalnız işaret.
create function public.password_changed()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.members
  set must_change_password = false
  where id = app.current_member_id();
$$;

-- ---------------------------------------------------------------------------
-- Sistem sahibi: hesap açma (yalnız SQL Editor / postgres)
-- ---------------------------------------------------------------------------

create function public.create_company(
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
  v_company_id uuid;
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

  insert into public.companies (subscription_ends_on)
  values (p_subscription_ends_on)
  returning id into v_company_id;

  insert into public.members (id, company_id, full_name, phone, role, must_change_password, active)
  values (v_user_id, v_company_id, p_full_name, nullif(btrim(p_phone), ''), 'owner', true, true);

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

-- ---------------------------------------------------------------------------
-- Fonksiyon izinleri: önce hepsini kapat, sonra yalnız gerekeni aç
-- ---------------------------------------------------------------------------

revoke execute on function
  app.current_member_id(),
  app.current_company_id(),
  app.is_owner(),
  app.company_writable(uuid, timestamptz),
  app.touch_updated_at(),
  public.account_status(),
  public.password_changed(),
  public.create_company(text, text, text, text, text, text, date)
from public, anon, authenticated;

grant usage on schema app to authenticated;
grant execute on function
  app.current_member_id(),
  app.current_company_id(),
  app.is_owner(),
  app.company_writable(uuid, timestamptz)
to authenticated;

grant execute on function public.account_status(), public.password_changed() to authenticated;
-- create_company: kimsede execute yok (yalnız postgres / SQL Editor).
