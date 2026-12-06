-- Panel W4-1: ödeme bildirimi, sistem yöneticisi, abonelik denetim kaydı, e-posta günlüğü.
-- Contract: contracts/PANEL_W4_CONTRACT.md §2
-- Yalnız ekleme: yeni tablo, yeni sütun, yeni fonksiyon. account_status() değişmez;
-- provision_company / create_company dışarıdan görünen davranışı değişmez.
-- account_usage(): dönüş sütunları aynı, yalnız plan_code değeri incelir (create or replace).
-- Hata kodları (SQLSTATE): PY401 not_authenticated, PY403 forbidden, PY404 not_found,
-- PY409 conflict, PY412 billing_not_ready, PY422 invalid_input.

-- ---------------------------------------------------------------------------
-- Yardımcılar
-- ---------------------------------------------------------------------------

-- İstanbul takvim günü (abonelik günü, account_usage ile aynı kural).
create function app.istanbul_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Istanbul')::date;
$$;

-- Süre ekleme kuralı (onay ve Deneme Ver aynı): max(mevcut_bitiş, bugün - 1) + gün.
create function app.extended_ends_on(p_ends_on date, p_days int)
returns date
language sql
stable
set search_path = ''
as $$
  select greatest(p_ends_on, app.istanbul_today() - 1) + p_days;
$$;

-- ---------------------------------------------------------------------------
-- system_admins: yalnız postgres rolü yazar ve okur
-- ---------------------------------------------------------------------------

create table public.system_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.system_admins enable row level security;
revoke all on public.system_admins from anon, authenticated;

create function app.is_system_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.system_admins a where a.user_id = app.current_member_id()
  );
$$;

create function public.is_system_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.is_system_admin();
$$;

-- ---------------------------------------------------------------------------
-- billing_settings: tek satır; yazma yalnız admin_update_billing
-- ---------------------------------------------------------------------------

create table public.billing_settings (
  id boolean primary key default true check (id),
  account_holder text not null default '',
  bank_name text not null default '',
  iban text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);

insert into public.billing_settings (id) values (true);

alter table public.billing_settings enable row level security;

create policy billing_settings_select on public.billing_settings
  for select to authenticated
  using (true);

revoke all on public.billing_settings from anon, authenticated;
grant select on public.billing_settings to authenticated;

-- ---------------------------------------------------------------------------
-- companies.payment_reference: PS-1000..PS-9999, rastgele, tekil, hiç değişmez
-- ---------------------------------------------------------------------------

create function app.new_payment_reference()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_ref text;
  v_try int := 0;
begin
  loop
    v_ref := 'PS-' || (1000 + floor(random() * 9000))::int;
    exit when not exists (select 1 from public.companies c where c.payment_reference = v_ref);
    v_try := v_try + 1;
    if v_try > 200 then
      raise exception 'payment_reference_exhausted' using errcode = 'PY409';
    end if;
  end loop;
  return v_ref;
end;
$$;

-- Sıra: null olabilir → doldurma → varsayılan + not null. provision_company'nin insert'ü
-- varsayılanla referansı alır; imza ve dışarıdan görünen davranışı değişmez.
alter table public.companies add column payment_reference text unique;

do $$
declare
  r record;
begin
  for r in select id from public.companies where payment_reference is null loop
    update public.companies set payment_reference = app.new_payment_reference() where id = r.id;
  end loop;
end;
$$;

alter table public.companies
  alter column payment_reference set default app.new_payment_reference(),
  alter column payment_reference set not null,
  add constraint companies_payment_reference_format check (payment_reference ~ '^PS-[0-9]{4}$');

-- Hiç değişmez.
create function app.guard_payment_reference()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.payment_reference is distinct from old.payment_reference then
    raise exception 'payment_reference_immutable' using errcode = 'PY403';
  end if;
  return new;
end;
$$;

create trigger companies_guard_payment_reference
  before update on public.companies
  for each row execute function app.guard_payment_reference();

-- ---------------------------------------------------------------------------
-- payment_notices
-- ---------------------------------------------------------------------------

create table public.payment_notices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id),
  plan_code text not null references public.plans (code),
  amount_try numeric(10, 2) not null check (amount_try > 0),
  -- bildirim anındaki plan fiyatı
  plan_price_try numeric(10, 2) not null,
  note text check (char_length(note) <= 200),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_by uuid not null references public.members (id),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users (id),
  decision_note text,
  admin_notified_at timestamptz
);

create index payment_notices_company_idx on public.payment_notices (company_id, created_at desc);
create unique index payment_notices_one_pending on public.payment_notices (company_id)
  where status = 'pending';

alter table public.payment_notices enable row level security;

create policy payment_notices_select on public.payment_notices
  for select to authenticated
  using (company_id = app.current_company_id());

-- Firma yönetici notunu ve iç alanları (decided_by, admin_notified_at) görmez.
revoke all on public.payment_notices from anon, authenticated;
grant select (
  id, company_id, plan_code, amount_try, plan_price_try, note, status,
  created_at, decided_at, decision_note
) on public.payment_notices to authenticated;

-- ---------------------------------------------------------------------------
-- subscription_changes: denetim kaydı (firma okumaz)
-- ---------------------------------------------------------------------------

create table public.subscription_changes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id),
  kind text not null check (kind in ('payment', 'trial')),
  payment_notice_id uuid references public.payment_notices (id),
  plan_code text references public.plans (code),
  days int not null check (days > 0),
  old_ends_on date not null,
  new_ends_on date not null,
  note text,
  created_by uuid references auth.users (id),
  -- clock_timestamp: aynı işlemde art arda yazılan kayıtlar da sıralanabilsin
  created_at timestamptz not null default clock_timestamp()
);

create index subscription_changes_company_idx on public.subscription_changes (company_id, created_at desc);

alter table public.subscription_changes enable row level security;
revoke all on public.subscription_changes from anon, authenticated;

-- ---------------------------------------------------------------------------
-- email_log: aynı e-posta iki kez gitmesin
-- ---------------------------------------------------------------------------

create table public.email_log (
  kind text not null check (kind in ('expiry_7d', 'expired')),
  company_id uuid not null references public.companies (id),
  ref_date date not null,
  sent_at timestamptz not null default now(),
  unique (kind, company_id, ref_date)
);

alter table public.email_log enable row level security;
revoke all on public.email_log from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Etkin paket (account_usage ve yönetici listeleri ortak kullanır)
-- ---------------------------------------------------------------------------
-- free | monthly | yearly | trial | paid (kayıt yok: pilot, create_company).

create function app.effective_plan(p_company_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when c.subscription_ends_on < app.istanbul_today() then 'free'
    else coalesce(
      (select case sc.kind when 'trial' then 'trial' else sc.plan_code end
       from public.subscription_changes sc
       where sc.company_id = c.id
       order by sc.created_at desc, sc.id desc
       limit 1),
      'paid')
  end
  from public.companies c
  where c.id = p_company_id;
$$;

-- Dönüş sütunları aynı; yalnız plan_code değeri incelir.
create or replace function public.account_usage()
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
    app.effective_plan(c.id),
    c.orders_created,
    case when c.subscription_ends_on >= app.istanbul_today()
         then null else (select p.order_limit from public.plans p where p.code = 'free') end,
    c.subscription_ends_on
  from public.companies c
  where c.id = app.current_company_id();
$$;

-- ---------------------------------------------------------------------------
-- Firma RPC'leri
-- ---------------------------------------------------------------------------

create function public.billing_info()
returns table (
  account_holder text,
  bank_name text,
  iban text,
  payment_reference text
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.account_holder, b.bank_name, b.iban, c.payment_reference
  from public.billing_settings b
  left join public.companies c on c.id = app.current_company_id()
  where app.current_member_id() is not null;
$$;

create function public.report_payment(p_plan_code text, p_amount numeric, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := app.current_member_id();
  v_company_id uuid := app.current_company_id();
  v_price numeric(10, 2);
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  if v_company_id is null or not app.is_owner() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 99999999.99 then
    raise exception 'invalid_amount' using errcode = 'PY422';
  end if;
  if v_note is not null and char_length(v_note) > 200 then
    raise exception 'invalid_note' using errcode = 'PY422';
  end if;

  select p.price_try into v_price
  from public.plans p
  where p.code = p_plan_code and p.active and p.price_try > 0 and p.duration_days > 0;
  if not found then
    raise exception 'plan_unavailable' using errcode = 'PY404';
  end if;

  if (select b.iban from public.billing_settings b) = '' then
    raise exception 'billing_not_ready' using errcode = 'PY412';
  end if;

  if exists (
    select 1 from public.payment_notices n
    where n.company_id = v_company_id and n.status = 'pending'
  ) then
    raise exception 'pending_exists' using errcode = 'PY409';
  end if;

  begin
    insert into public.payment_notices (company_id, plan_code, amount_try, plan_price_try, note, created_by)
    values (v_company_id, p_plan_code, p_amount, v_price, v_note, v_uid)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'pending_exists' using errcode = 'PY409';
  end;

  return v_id;
end;
$$;

create function public.cancel_payment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company_id uuid := app.current_company_id();
begin
  if app.current_member_id() is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  if v_company_id is null or not app.is_owner() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  update public.payment_notices
  set status = 'cancelled', decided_at = now()
  where id = p_id and company_id = v_company_id and status = 'pending';

  if not found then
    raise exception 'not_pending' using errcode = 'PY409';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Yönetici RPC'leri (ilk satırda app.is_system_admin(), değilse PY403)
-- ---------------------------------------------------------------------------

create function public.admin_payment_notices(p_status text default 'pending')
returns table (
  id uuid,
  company_id uuid,
  company_name text,
  payment_reference text,
  plan_code text,
  plan_name text,
  amount_try numeric,
  plan_price_try numeric,
  note text,
  status text,
  created_at timestamptz,
  decided_at timestamptz,
  decision_note text,
  current_ends_on date,
  -- bekleyen için onaylanırsa yeni bitiş
  new_ends_on date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  return query
  select n.id, n.company_id, s.name, c.payment_reference, n.plan_code, p.name,
         n.amount_try, n.plan_price_try, n.note, n.status, n.created_at, n.decided_at,
         n.decision_note, c.subscription_ends_on,
         case when n.status = 'pending'
              then app.extended_ends_on(c.subscription_ends_on, p.duration_days) end
  from public.payment_notices n
  join public.companies c on c.id = n.company_id
  join public.company_settings s on s.company_id = n.company_id
  join public.plans p on p.code = n.plan_code
  where p_status is null or p_status = 'all' or n.status = p_status
  order by n.created_at desc
  limit 500;
end;
$$;

create function public.admin_approve_payment(p_id uuid)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_notice public.payment_notices%rowtype;
  v_old date;
  v_days int;
  v_new date;
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  select * into v_notice from public.payment_notices where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  if v_notice.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'PY409';
  end if;

  select p.duration_days into v_days from public.plans p where p.code = v_notice.plan_code;
  if v_days is null or v_days <= 0 then
    raise exception 'plan_unavailable' using errcode = 'PY404';
  end if;

  select c.subscription_ends_on into v_old
  from public.companies c where c.id = v_notice.company_id for update;

  v_new := app.extended_ends_on(v_old, v_days);

  update public.companies set subscription_ends_on = v_new where id = v_notice.company_id;

  update public.payment_notices
  set status = 'approved', decided_at = now(), decided_by = app.current_member_id()
  where id = p_id;

  insert into public.subscription_changes
    (company_id, kind, payment_notice_id, plan_code, days, old_ends_on, new_ends_on, created_by)
  values
    (v_notice.company_id, 'payment', p_id, v_notice.plan_code, v_days, v_old, v_new,
     app.current_member_id());

  return v_new;
end;
$$;

create function public.admin_reject_payment(p_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  if v_note is null or char_length(v_note) > 500 then
    raise exception 'invalid_note' using errcode = 'PY422';
  end if;

  update public.payment_notices
  set status = 'rejected', decided_at = now(), decided_by = app.current_member_id(),
      decision_note = v_note
  where id = p_id and status = 'pending';

  if not found then
    if exists (select 1 from public.payment_notices n where n.id = p_id) then
      raise exception 'not_pending' using errcode = 'PY409';
    end if;
    raise exception 'not_found' using errcode = 'PY404';
  end if;
end;
$$;

create function public.admin_companies(p_search text default null)
returns table (
  id uuid,
  name text,
  city text,
  owner_name text,
  owner_email text,
  owner_phone text,
  payment_reference text,
  plan_code text,
  subscription_ends_on date,
  orders_created int,
  created_at timestamptz,
  same_phone boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := lower(btrim(coalesce(p_search, '')));
  v_digits text := regexp_replace(coalesce(p_search, ''), '\D', '', 'g');
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  return query
  with base as (
    select c.id, s.name, s.city, m.full_name as owner_name, u.email::text as owner_email,
           m.phone as owner_phone, c.payment_reference,
           app.effective_plan(c.id) as plan_code, c.subscription_ends_on,
           c.orders_created, c.created_at,
           count(*) filter (where m.phone is not null and m.phone <> '')
             over (partition by regexp_replace(coalesce(m.phone, ''), '\D', '', 'g'))
             as phone_count
    from public.companies c
    join public.company_settings s on s.company_id = c.id
    left join public.members m on m.company_id = c.id and m.role = 'owner'
    left join auth.users u on u.id = m.id
  )
  select b.id, b.name, b.city, b.owner_name, b.owner_email, b.owner_phone,
         b.payment_reference, b.plan_code, b.subscription_ends_on, b.orders_created,
         b.created_at,
         (b.owner_phone is not null and b.owner_phone <> '' and b.phone_count > 1)
  from base b
  where v_q = ''
     or strpos(lower(b.name), v_q) > 0
     or strpos(lower(coalesce(b.owner_email, '')), v_q) > 0
     or strpos(lower(b.payment_reference), v_q) > 0
     or (v_digits <> '' and strpos(regexp_replace(coalesce(b.owner_phone, ''), '\D', '', 'g'), v_digits) > 0)
  order by b.created_at desc
  limit 500;
end;
$$;

-- Müşteri adı ya da sipariş içeriği yok; yalnız sayılar (vault §9.3).
create function public.admin_company(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  select jsonb_build_object(
    'id', c.id,
    'name', s.name,
    'city', s.city,
    'phone', s.phone,
    'payment_reference', c.payment_reference,
    'plan_code', app.effective_plan(c.id),
    'subscription_ends_on', c.subscription_ends_on,
    'created_at', c.created_at,
    'owner', jsonb_build_object(
      'name', m.full_name, 'email', u.email, 'phone', m.phone, 'active', m.active),
    'counts', jsonb_build_object(
      'customers', (select count(*) from public.customers x
                    where x.company_id = c.id and not x.deleted),
      'orders', (select count(*) from public.orders x
                 where x.company_id = c.id and not x.deleted),
      'orders_created', c.orders_created),
    'notices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'plan_code', n.plan_code, 'amount_try', n.amount_try,
        'plan_price_try', n.plan_price_try, 'note', n.note, 'status', n.status,
        'created_at', n.created_at, 'decided_at', n.decided_at,
        'decision_note', n.decision_note) order by n.created_at desc)
      from public.payment_notices n where n.company_id = c.id), '[]'::jsonb),
    'changes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sc.id, 'kind', sc.kind, 'plan_code', sc.plan_code, 'days', sc.days,
        'old_ends_on', sc.old_ends_on, 'new_ends_on', sc.new_ends_on, 'note', sc.note,
        'created_at', sc.created_at) order by sc.created_at desc)
      from public.subscription_changes sc where sc.company_id = c.id), '[]'::jsonb)
  ) into v_result
  from public.companies c
  join public.company_settings s on s.company_id = c.id
  left join public.members m on m.company_id = c.id and m.role = 'owner'
  left join auth.users u on u.id = m.id
  where c.id = p_id;

  if v_result is null then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  return v_result;
end;
$$;

create function public.admin_grant_trial(p_company_id uuid, p_days int, p_note text default null)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old date;
  v_new date;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  if p_days is null or p_days < 1 or p_days > 365 then
    raise exception 'invalid_days' using errcode = 'PY422';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'invalid_note' using errcode = 'PY422';
  end if;

  select c.subscription_ends_on into v_old
  from public.companies c where c.id = p_company_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;

  v_new := app.extended_ends_on(v_old, p_days);
  update public.companies set subscription_ends_on = v_new where id = p_company_id;

  insert into public.subscription_changes
    (company_id, kind, days, old_ends_on, new_ends_on, note, created_by)
  values (p_company_id, 'trial', p_days, v_old, v_new, v_note, app.current_member_id());

  return v_new;
end;
$$;

-- Ayarlar ekranı pasif paketleri de görmeli (plans RLS yalnız aktifleri verir).
create function public.admin_plans()
returns setof public.plans
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  return query select * from public.plans p order by p.sort;
end;
$$;

create function public.admin_update_billing(p_account_holder text, p_bank_name text, p_iban text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_iban text := upper(regexp_replace(coalesce(p_iban, ''), '\s', '', 'g'));
  v_holder text := btrim(coalesce(p_account_holder, ''));
  v_bank text := btrim(coalesce(p_bank_name, ''));
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  -- Boş IBAN geçerli: ödeme bildirimi kapanır.
  if v_iban <> '' and v_iban !~ '^TR[0-9]{24}$' then
    raise exception 'invalid_iban' using errcode = 'PY422';
  end if;
  if char_length(v_holder) > 160 or char_length(v_bank) > 160 then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;

  update public.billing_settings
  set account_holder = v_holder, bank_name = v_bank, iban = v_iban,
      updated_at = now(), updated_by = app.current_member_id()
  where id;
end;
$$;

create function public.admin_update_plan(
  p_code text,
  p_name text,
  p_description text,
  p_features text[],
  p_price numeric,
  p_duration_days int,
  p_order_limit int,
  p_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_features text[];
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  if not exists (select 1 from public.plans p where p.code = p_code) then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  if v_name = '' or char_length(v_name) > 80 then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;
  if p_price is null or p_price < 0 or p_price > 99999999.99 then
    raise exception 'invalid_price' using errcode = 'PY422';
  end if;

  if p_code = 'free' then
    -- Sınır yalnız ücretsizde ve zorunlu; süre yok; paket kapatılamaz.
    if p_order_limit is null or p_order_limit < 1 or p_duration_days is not null
       or p_active is not true then
      raise exception 'invalid_input' using errcode = 'PY422';
    end if;
  else
    -- Ücretlide sınır null kalır, süre > 0.
    if p_order_limit is not null or p_duration_days is null or p_duration_days < 1 then
      raise exception 'invalid_input' using errcode = 'PY422';
    end if;
  end if;

  select coalesce(array_agg(btrim(f)) filter (where btrim(f) <> ''), '{}')
    into v_features
  from unnest(coalesce(p_features, '{}')) as f;

  update public.plans
  set name = v_name,
      description = nullif(btrim(coalesce(p_description, '')), ''),
      features = v_features,
      price_try = p_price,
      duration_days = p_duration_days,
      order_limit = p_order_limit,
      active = p_active
  where code = p_code;
end;
$$;

-- ---------------------------------------------------------------------------
-- E-posta işi için SQL (yalnız postgres rolü; authenticated'a execute yok)
-- ---------------------------------------------------------------------------

create function app.pending_admin_notices()
returns table (
  id uuid,
  company_name text,
  payment_reference text,
  plan_name text,
  amount_try numeric,
  created_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select n.id, s.name, c.payment_reference, p.name, n.amount_try, n.created_at
  from public.payment_notices n
  join public.companies c on c.id = n.company_id
  join public.company_settings s on s.company_id = n.company_id
  join public.plans p on p.code = n.plan_code
  where n.status = 'pending' and n.admin_notified_at is null
  order by n.created_at;
$$;

create function app.mark_admin_notified(p_ids uuid[])
returns int
language plpgsql
set search_path = ''
as $$
declare
  v_count int;
begin
  update public.payment_notices
  set admin_notified_at = now()
  where id = any (p_ids) and admin_notified_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- expiry_7d: aktif abonelik, bitişe 0..7 gün. expired: son 3 gün içinde bitmiş ve en az bir
-- abonelik kaydı olan firma (ücretsiz kayıtla açılan firmaya e-posta gitmez). Alıcı: aktif owner.
create function app.due_reminders()
returns table (
  kind text,
  company_id uuid,
  company_name text,
  ref_date date,
  email text
)
language sql
stable
set search_path = ''
as $$
  with today as (select app.istanbul_today() as d)
  select r.kind, c.id, s.name, c.subscription_ends_on, u.email::text
  from public.companies c
  cross join today t
  join public.company_settings s on s.company_id = c.id
  join public.members m on m.company_id = c.id and m.role = 'owner' and m.active
  join auth.users u on u.id = m.id and u.email is not null
  cross join lateral (
    select case
      when c.subscription_ends_on >= t.d and c.subscription_ends_on - t.d <= 7 then 'expiry_7d'
      when c.subscription_ends_on < t.d and c.subscription_ends_on >= t.d - 3
           and exists (select 1 from public.subscription_changes sc where sc.company_id = c.id)
        then 'expired'
    end as kind
  ) r
  where r.kind is not null
    and not exists (
      select 1 from public.email_log l
      where l.kind = r.kind and l.company_id = c.id and l.ref_date = c.subscription_ends_on
    )
  order by c.id, r.kind;
$$;

create function app.log_email(p_kind text, p_company_id uuid, p_ref_date date)
returns void
language sql
set search_path = ''
as $$
  insert into public.email_log (kind, company_id, ref_date)
  values (p_kind, p_company_id, p_ref_date)
  on conflict (kind, company_id, ref_date) do nothing;
$$;

-- ---------------------------------------------------------------------------
-- Fonksiyon izinleri
-- ---------------------------------------------------------------------------

revoke execute on function
  app.istanbul_today(),
  app.extended_ends_on(date, int),
  app.is_system_admin(),
  app.new_payment_reference(),
  app.guard_payment_reference(),
  app.effective_plan(uuid),
  app.pending_admin_notices(),
  app.mark_admin_notified(uuid[]),
  app.due_reminders(),
  app.log_email(text, uuid, date),
  public.is_system_admin(),
  public.billing_info(),
  public.report_payment(text, numeric, text),
  public.cancel_payment(uuid),
  public.admin_payment_notices(text),
  public.admin_approve_payment(uuid),
  public.admin_reject_payment(uuid, text),
  public.admin_companies(text),
  public.admin_company(uuid),
  public.admin_grant_trial(uuid, int, text),
  public.admin_plans(),
  public.admin_update_billing(text, text, text),
  public.admin_update_plan(text, text, text, text[], numeric, int, int, boolean)
from public, anon, authenticated;

grant execute on function
  public.is_system_admin(),
  public.billing_info(),
  public.report_payment(text, numeric, text),
  public.cancel_payment(uuid),
  public.admin_payment_notices(text),
  public.admin_approve_payment(uuid),
  public.admin_reject_payment(uuid, text),
  public.admin_companies(text),
  public.admin_company(uuid),
  public.admin_grant_trial(uuid, int, text),
  public.admin_plans(),
  public.admin_update_billing(text, text, text),
  public.admin_update_plan(text, text, text, text[], numeric, int, int, boolean)
to authenticated;
