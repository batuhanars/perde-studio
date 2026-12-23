-- Web Bildirim N1: sunucu uretir, panelde zil. Contract: contracts/WEB_BILDIRIM_N1_CONTRACT.md §2.
-- Yalniz ekleme: yeni tablo, uretici, pg_cron isi, iki RPC ve bir indeks. sync_push, sync_pull, surum kapisi ve
-- mevcut imzalar degismez. Tablet kodu degismez.
-- Hata kodlari (SQLSTATE): PY401 not_authenticated, PY403 forbidden.

-- ---------------------------------------------------------------------------
-- 2.1 Tablo. Erisim yalniz asagidaki RPC'lerle; dogrudan politika ve grant yok.
-- Cascade'ler hesap silmenin (app.complete_account_deletion) degismeden calismasini saglar.
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id),
  member_id uuid not null references public.members (id) on delete cascade,
  kind text not null
    check (kind in ('delivery_due', 'items_missing', 'subscription_expiring', 'subscription_expired')),
  order_id uuid references public.orders (id) on delete cascade,
  ref_date date not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique nulls not distinct (member_id, kind, order_id, ref_date)
);

create index notifications_member_created_idx on public.notifications (member_id, created_at desc);
create index notifications_order_id_idx on public.notifications (order_id);
-- Uretici siparisleri teslim tarihiyle daraltir.
create index orders_delivery_date_idx on public.orders (delivery_date) where delivery_date is not null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2.2 Uretici. p_now yalniz test icindir: gun ve saat BUNDAN turetilir (app.istanbul_today() cagrilmaz).
-- Hesap durumu ve abonelik kosullari app.account_state() ile app.due_reminders()'in p_now gununde aynen
-- yazilmis halidir; o fonksiyonlar degisirse burasi da degisir.
-- Metinler ve satir sayimi shared/domain/{deliveryReminders,supplyStatus}.ts ile ayni.
-- ---------------------------------------------------------------------------
create function app.generate_notifications(p_now timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_local timestamp := p_now at time zone 'Europe/Istanbul';
  v_day date := (p_now at time zone 'Europe/Istanbul')::date;
  v_count int := 0;
  v_companies uuid[];
  v_company uuid;
begin
  -- 1. Temizlik (saatten bagimsiz)
  delete from public.notifications n where n.created_at < p_now - interval '30 days';

  delete from public.notifications n
  using public.orders o
  where n.order_id = o.id
    and (o.deleted or o.archived_at is not null or o.cancelled_at is not null
         or o.delivery_date is distinct from n.ref_date);

  delete from public.notifications n
  using public.companies c
  where n.company_id = c.id
    and n.kind in ('subscription_expiring', 'subscription_expired')
    and c.subscription_ends_on <> n.ref_date;

  -- 2. 09:00'dan once uretim yok
  if v_local::time < time '09:00' then
    return 0;
  end if;

  -- 3. Ekle. Var olan satira dokunulmaz (okunmus bildirim okunmamisa donmez).
  with firms as (
    select c.id, c.subscription_ends_on as ends_on, s.delivery_reminder_days as days
    from public.companies c
    join public.company_settings s on s.company_id = c.id
    where c.deleted_at is null
  ),
  owners as (
    select m.id, m.company_id from public.members m where m.role = 'owner' and m.active
  ),
  due_orders as (
    select o.id as order_id, o.company_id, o.delivery_date, cu.name as customer_name,
           f.days, o.delivery_date - v_day as days_left, k.*
    from public.orders o
    join firms f on f.id = o.company_id
    join public.customers cu
      on cu.company_id = o.company_id and cu.id = o.customer_id and not cu.deleted and cu.archived_at is null
    -- orderSupplyCounts: dahil katmanlar + onlarin ek kalemleri + aksesuarlar; silinmis ust satir sayilmaz.
    cross join lateral (
      select count(*) as total,
             count(*) filter (where x.supply_status <> 'in_shop') as missing,
             count(*) filter (where x.supply_status = 'not_ordered') as not_ordered,
             count(*) filter (where x.supply_status = 'ordered') as ordered,
             count(*) filter (where x.supply_status = 'in_production') as in_production
      from (
        select l.supply_status
        from public.product_layers l
        join public.windows w on w.order_id = l.order_id and w.id = l.window_id and not w.deleted
        join public.rooms r on r.order_id = w.order_id and r.id = w.room_id and not r.deleted
        where l.order_id = o.id and l.included and not l.deleted
        union all
        select a.supply_status
        from public.layer_addons a
        join public.product_layers l
          on l.order_id = a.order_id and l.id = a.layer_id and l.included and not l.deleted
        join public.windows w on w.order_id = l.order_id and w.id = l.window_id and not w.deleted
        join public.rooms r on r.order_id = w.order_id and r.id = w.room_id and not r.deleted
        where a.order_id = o.id and not a.deleted
        union all
        select i.supply_status
        from public.order_items i
        where i.order_id = o.id and not i.deleted
      ) x
    ) k
    where o.delivery_date >= v_day
      and not o.deleted and o.archived_at is null and o.cancelled_at is null
      -- app.account_state: 'active' ya da 'grace'
      and v_day <= f.ends_on + 7
      and (o.delivery_date - v_day = f.days or o.delivery_date - v_day = 1)
      and k.total > 0
  ),
  subscriptions as (
    select f.id as company_id, f.ends_on,
           case
             when f.ends_on >= v_day and f.ends_on - v_day <= 7 then 'subscription_expiring'
             when f.ends_on < v_day and f.ends_on >= v_day - 3
                  and exists (select 1 from public.subscription_changes sc where sc.company_id = f.id)
               then 'subscription_expired'
           end as kind,
           coalesce((select sc.kind = 'trial' from public.subscription_changes sc
                     where sc.company_id = f.id
                     order by sc.created_at desc, sc.id desc limit 1), false) as is_trial
    from firms f
  ),
  wanted (company_id, kind, order_id, ref_date, title, body) as (
    select d.company_id, 'delivery_due', d.order_id, d.delivery_date,
           d.customer_name || case d.days_left
             when 0 then ', teslim bugün'
             when 1 then ', teslim yarın'
             else ', teslime ' || d.days_left || ' gün kaldı'
           end,
           case when d.missing = 0 then 'Tüm ürünler mağazada'
             else d.missing || ' ürün henüz mağazada değil: ' || concat_ws(', ',
               case when d.not_ordered > 0 then d.not_ordered || ' sipariş edilmedi' end,
               case when d.ordered > 0 then d.ordered || ' sipariş verildi' end,
               case when d.in_production > 0 then d.in_production || ' imalatta' end)
           end
    from due_orders d
    where d.days_left = d.days
    union all
    select d.company_id, 'items_missing', d.order_id, d.delivery_date,
           d.customer_name || ', teslim yarın',
           d.missing || ' ürün hâlâ mağazada değil'
    from due_orders d
    -- N = 1 ise delivery_due ayni seyi soyler.
    where d.days_left = 1 and d.missing > 0 and d.days is distinct from 1
    union all
    select s.company_id, s.kind, null::uuid, s.ends_on,
           case
             when s.kind = 'subscription_expiring' and s.is_trial then 'Deneme süreniz yakında bitiyor'
             when s.kind = 'subscription_expiring' then 'Aboneliğiniz yakında bitiyor'
             when s.is_trial then 'Deneme süreniz sona erdi'
             else 'Aboneliğiniz sona erdi'
           end,
           'Bitiş tarihi: ' || to_char(s.ends_on, 'DD.MM.YYYY')
    from subscriptions s
    where s.kind is not null
  ),
  inserted as (
    insert into public.notifications
      (company_id, member_id, kind, order_id, ref_date, title, body, created_at)
    select w.company_id, ow.id, w.kind, w.order_id, w.ref_date, w.title, w.body, p_now
    from wanted w
    join owners ow on ow.company_id = w.company_id
    on conflict (member_id, kind, order_id, ref_date) do nothing
    returning company_id
  )
  select count(*)::int, array_agg(distinct i.company_id) into v_count, v_companies from inserted i;

  -- 4. Firma basina tek sinyal
  foreach v_company in array coalesce(v_companies, '{}'::uuid[]) loop
    perform app.signal_company_change(v_company, 'notice', '{}', null);
  end loop;

  -- 5. Zamanlayici gunlugu birikmesin; hata uretimi bozmaz.
  begin
    delete from cron.job_run_details where start_time < p_now - interval '7 days';
  exception when others then
    raise warning 'generate_notifications cron temizligi: % (%)', sqlerrm, sqlstate;
  end;

  return v_count;
end;
$$;

revoke execute on function app.generate_notifications(timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2.3 Zamanlayici. Adli is: yeniden calistirilinca cogalmaz, guncellenir.
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.schedule('generate-notifications', '*/15 * * * *', 'select app.generate_notifications()');

-- ---------------------------------------------------------------------------
-- 2.4 RPC'ler. Abonelik durumundan bagimsiz: salt okunur hesap da okur ve okundu yapar.
-- ---------------------------------------------------------------------------
create function public.notifications_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
begin
  if v_member is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  -- current_company_id() pasif ya da uyeligi olmayan kullanicida null doner.
  if app.current_company_id() is null then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  return jsonb_build_object(
    'unread_count',
      (select count(*) from public.notifications n where n.member_id = v_member and n.read_at is null),
    'items',
      coalesce((
        select jsonb_agg(to_jsonb(t) order by t.created_at desc, t.id desc)
        from (
          select n.id, n.kind, n.order_id, n.title, n.body, n.created_at, n.read_at
          from public.notifications n
          where n.member_id = v_member
          order by n.created_at desc, n.id desc
          limit 50
        ) t), '[]'::jsonb));
end;
$$;

create function public.notifications_mark_read(p_ids uuid[] default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
  v_unread int;
begin
  if v_member is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  if app.current_company_id() is null then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  update public.notifications n
     set read_at = now()
   where n.member_id = v_member and n.read_at is null and (p_ids is null or n.id = any (p_ids));

  select count(*)::int into v_unread
  from public.notifications n
  where n.member_id = v_member and n.read_at is null;
  return v_unread;
end;
$$;

revoke execute on function
  public.notifications_list(),
  public.notifications_mark_read(uuid[])
from public, anon, authenticated;

grant execute on function
  public.notifications_list(),
  public.notifications_mark_read(uuid[])
to authenticated;
