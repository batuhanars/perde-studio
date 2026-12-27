-- "Ilk 100" rozeti: acilis kampanyasinda (2026-12-25'ten itibaren) kaydolan ilk 100 firma (sahibi istegi, 2026-12-28).
-- Sira hesaplanir, saklanmaz; admin_signup_count ile ayni sayim (silinen firma da yer doldurmustur).
-- billing_info ve admin_companies'e birer alan (govdeler 20261206000000 ve 20270104000000 ile ayni).
-- Eski panel fazladan alani yok sayar. Kampanya kapaninca da kalir: 1 yil zam yok sozunun kimde oldugunu gosterir.

create function app.is_first_hundred(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with campaign as (
    select timestamp '2026-12-25' at time zone 'Europe/Istanbul' as starts_at
  )
  select exists (
    select 1
    from public.companies c, campaign k
    where c.id = p_company_id
      and c.created_at >= k.starts_at
      and (select count(*) from public.companies o
           where o.created_at >= k.starts_at
             and (o.created_at, o.id) < (c.created_at, c.id)) < 100
  );
$$;

revoke execute on function app.is_first_hundred(uuid) from public, anon, authenticated;

drop function public.billing_info();

create function public.billing_info()
returns table (
  account_holder text,
  bank_name text,
  iban text,
  payment_reference text,
  is_first_hundred boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.account_holder, b.bank_name, b.iban, c.payment_reference, app.is_first_hundred(c.id)
  from public.billing_settings b
  left join public.companies c on c.id = app.current_company_id()
  where app.current_member_id() is not null;
$$;

revoke execute on function public.billing_info() from public, anon, authenticated;
grant execute on function public.billing_info() to authenticated;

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
  status text,
  is_test boolean,
  is_first_hundred boolean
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
           c.orders_created, c.created_at, c.is_test,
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
         app.account_state(b.subscription_ends_on), b.is_test, app.is_first_hundred(b.id)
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

revoke execute on function public.admin_companies(text) from public, anon, authenticated;
grant execute on function public.admin_companies(text) to authenticated;
