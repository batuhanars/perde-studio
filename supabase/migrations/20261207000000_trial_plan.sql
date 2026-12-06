-- Panel W4c: ücretsiz paket yerine 30 günlük deneme, grace / salt okunur durumları.
-- Contract: contracts/PANEL_W4C_CONTRACT.md §2
-- Yalnız ekleme: account_status() ve app.company_writable()'a dokunulmaz.
-- Düşürülen fonksiyonlar (account_usage, admin_companies, app.due_reminders) yalnız panel ve
-- e-posta işi tarafından çağrılır; sütunlar eklenir, var olan sütun silinmez.

-- ---------------------------------------------------------------------------
-- plans: deneme satırı, ücretsiz pasif
-- ---------------------------------------------------------------------------

alter table public.plans drop constraint plans_code_check;
alter table public.plans add constraint plans_code_check
  check (code in ('free', 'trial', 'monthly', 'yearly'));

insert into public.plans (code, name, description, features, price_try, duration_days, order_limit, sort)
values ('trial', 'Deneme', null,
  array['30 gün ücretsiz', 'Tablet ve web panel', 'Bütün özellikler açık'],
  0, 30, null, 1);

update public.plans set active = false where code = 'free';

-- ---------------------------------------------------------------------------
-- Durum: active (bitiş dahil) → grace (+7 gün) → read_only
-- ---------------------------------------------------------------------------

create function app.account_state(p_ends_on date)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when app.istanbul_today() <= p_ends_on then 'active'
    when app.istanbul_today() <= p_ends_on + 7 then 'grace'
    else 'read_only'
  end;
$$;

-- Etkin paket: read_only iken 'expired'; aksi halde son değişikliğe göre.
create or replace function app.effective_plan(p_company_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when app.account_state(c.subscription_ends_on) = 'read_only' then 'expired'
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

-- ---------------------------------------------------------------------------
-- complete_signup: deneme ile açılır (imza ve hata kodları aynı)
-- ---------------------------------------------------------------------------

create or replace function public.complete_signup()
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
  v_days int;
  v_ends date;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'SU403';
  end if;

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

  begin
    v_accepted := (v_meta ->> 'accepted_at')::timestamptz;
  exception when others then
    v_accepted := null;
  end;
  if v_accepted is null or v_accepted > now() then
    v_accepted := now();
  end if;

  -- Deneme süresi plans tablosundan; satır pasif ya da yoksa 30 gün. Kayıt günü dahil.
  select p.duration_days into v_days
  from public.plans p where p.code = 'trial' and p.active and p.duration_days > 0;
  v_days := coalesce(v_days, 30);
  v_ends := app.istanbul_today() + v_days - 1;

  v_company_id := app.provision_company(
    v_uid, v_full_name, v_phone, v_company_name, v_company_phone, v_city, v_ends, false);

  insert into public.subscription_changes
    (company_id, kind, days, old_ends_on, new_ends_on, note, created_by)
  values (v_company_id, 'trial', v_days, v_ends - v_days, v_ends, 'Kayıt denemesi', v_uid);

  insert into public.consents (member_id, document, version, accepted_at) values
    (v_uid, 'kvkk', v_kvkk, v_accepted),
    (v_uid, 'terms', v_terms, v_accepted);

  return v_company_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- account_usage: status ve read_only_from eklenir; sipariş sınırı yok
-- ---------------------------------------------------------------------------

drop function public.account_usage();

create function public.account_usage()
returns table (
  plan_code text,
  orders_created int,
  order_limit int,
  subscription_ends_on date,
  status text,
  read_only_from date
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    app.effective_plan(c.id),
    c.orders_created,
    null::int,
    c.subscription_ends_on,
    app.account_state(c.subscription_ends_on),
    c.subscription_ends_on + 8
  from public.companies c
  where c.id = app.current_company_id();
$$;

-- ---------------------------------------------------------------------------
-- Yönetici fonksiyonları
-- ---------------------------------------------------------------------------

drop function public.admin_companies(text);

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
  same_phone boolean,
  status text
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
         (b.owner_phone is not null and b.owner_phone <> '' and b.phone_count > 1),
         app.account_state(b.subscription_ends_on)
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

create or replace function public.admin_company(p_id uuid)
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
    'status', app.account_state(c.subscription_ends_on),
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

create or replace function public.admin_update_plan(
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

  -- Sipariş sınırı artık yok. Pasif ücretsiz paket düzenlenmez.
  if p_order_limit is not null or p_code = 'free' then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;
  if p_code = 'trial' then
    if p_price <> 0 or p_duration_days is null or p_duration_days not between 1 and 90 then
      raise exception 'invalid_input' using errcode = 'PY422';
    end if;
  elsif p_duration_days is null or p_duration_days < 1 then
    raise exception 'invalid_input' using errcode = 'PY422';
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
-- E-posta işi: deneme ile ücretliyi ayırt eder
-- ---------------------------------------------------------------------------

drop function app.due_reminders();

create function app.due_reminders()
returns table (
  kind text,
  company_id uuid,
  company_name text,
  ref_date date,
  email text,
  is_trial boolean
)
language sql
stable
set search_path = ''
as $$
  with today as (select app.istanbul_today() as d)
  select r.kind, c.id, s.name, c.subscription_ends_on, u.email::text,
         coalesce((select sc.kind = 'trial' from public.subscription_changes sc
                   where sc.company_id = c.id
                   order by sc.created_at desc, sc.id desc limit 1), false)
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

-- ---------------------------------------------------------------------------
-- Fonksiyon izinleri
-- ---------------------------------------------------------------------------

revoke execute on function
  app.account_state(date),
  app.due_reminders(),
  public.account_usage(),
  public.admin_companies(text)
from public, anon, authenticated;

grant execute on function public.account_usage(), public.admin_companies(text) to authenticated;
