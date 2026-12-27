-- Test firmalari: yonetici listesinde gorunur, Genel Bakis sayilarina girmez (sahibi istegi, 2026-12-27).
-- Ek sutun + admin_companies'e bir alan (govde 20261207000000 ile ayni). Eski panel fazladan alani yok sayar.
-- Isaretlemek yalniz SQL ile: supabase/admin/mark_test_company.sql

alter table public.companies add column is_test boolean not null default false;

-- Sahibin deneme hesabi (Arslan Perde) ve Play incelemeci hesabi. Baska veritabaninda satir yoksa etkisizdir.
update public.companies set is_test = true
where id in ('6baf1ede-cddc-4338-a69c-60a8276a66c8', '711f05e6-1619-4b16-a9ba-10e4e1bb62b5');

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
  is_test boolean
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
         app.account_state(b.subscription_ends_on), b.is_test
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
