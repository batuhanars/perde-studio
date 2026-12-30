-- Montaj ve Tamamlandi (MT1): orders uc yeni sutun, tamamlanma = completed_at, montaj gunu bildirimi,
-- eski kilitli islerin siniflanmasi. Contract: contracts/MONTAJ_VE_TAMAMLANDI_CONTRACT.md §1, §6, §8.
-- Yalniz ekleme: yayindaki istemciler yeni sutunlari gondermez, sync_push gonderilmeyene dokunmaz.

-- ---------------------------------------------------------------------------
-- 1. Sutunlar
-- ---------------------------------------------------------------------------
alter table public.orders
  add column installation_on date,
  add column completed_at timestamptz,
  add column completion_kind text,
  add constraint orders_completion_kind_check check (completion_kind in ('installed', 'delivered')),
  add constraint orders_completion_pair_check check ((completed_at is null) = (completion_kind is null));

-- Kilit acilirsa tamamlanma da kalkar; eski istemci yalniz locked_at'i bosaltir.
create function app.orders_completion_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.locked_at is null then
    new.completed_at := null;
    new.completion_kind := null;
  end if;
  return new;
end;
$$;

create trigger orders_completion_guard before insert or update on public.orders
  for each row execute function app.orders_completion_guard();

-- ---------------------------------------------------------------------------
-- 2. Eksik hesabi. shared/domain/orderMissing.ts ile birebir; ortak ornekler
-- supabase/tests/installation_completion.test.sql. Salt okunur.
-- ---------------------------------------------------------------------------
create function app.order_missing(p_order uuid, out sizes int, out prices int, out has_content boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with live_windows as (
    select w.id, w.left_height, w.right_height
    from public.windows w
    join public.rooms r on r.order_id = w.order_id and r.id = w.room_id and not r.deleted
    where w.order_id = p_order and not w.deleted
  ),
  layers as (
    select l.*
    from public.product_layers l
    join live_windows w on w.id = l.window_id
    where l.order_id = p_order and not l.deleted
  ),
  -- Fon esi: ayni pencerede, ayni yerde tam bir sol ve tam bir sag fon (dahil olmayanlar da es sayilir).
  fon_pairs as (
    select f.window_id, f.segment_id,
           max(f.width) filter (where f.side = 'left') as left_width,
           max(f.width) filter (where f.side = 'right') as right_width,
           max(f.height) filter (where f.side = 'left') as left_height,
           max(f.height) filter (where f.side = 'right') as right_height
    from layers f
    where f.type = 'fon'
    group by f.window_id, f.segment_id
    having count(*) = 2 and count(*) filter (where f.side = 'left') = 1 and count(*) filter (where f.side = 'right') = 1
  )
  select
    (select count(*) from public.width_segments s
       join live_windows w on w.id = s.window_id
       where s.order_id = p_order and not s.deleted and s.width is null)::int
    + (select coalesce(sum((w.left_height is null)::int + (w.right_height is null)::int), 0) from live_windows w)::int
    + (select coalesce(sum(
          (coalesce(l.width, case when l.side = 'left' then p.right_width when l.side = 'right' then p.left_width end) is null)::int
          + (coalesce(l.height, case when l.side = 'left' then p.right_height when l.side = 'right' then p.left_height end) is null)::int
        ), 0)
        from layers l
        left join fon_pairs p
          on l.type = 'fon' and p.window_id = l.window_id and p.segment_id is not distinct from l.segment_id
        where l.included and l.type not in ('tul', 'guneslik', 'rustik'))::int,
    (select count(*) from layers l
       left join public.layer_prices pr on pr.id = l.id and pr.order_id = p_order and not pr.deleted
       where l.included and (l.quantity is null or pr.unit_price is null))::int
    + (select count(*) from public.layer_addons a
       join layers l on l.id = a.layer_id and l.included
       left join public.addon_prices pr on pr.id = a.id and pr.order_id = p_order and not pr.deleted
       where a.order_id = p_order and not a.deleted and (a.quantity is null or pr.unit_price is null))::int
    + (select count(*) from public.order_items i
       left join public.order_item_prices pr on pr.id = i.id and pr.order_id = p_order and not pr.deleted
       where i.order_id = p_order and not i.deleted and (i.quantity is null or pr.unit_price is null))::int,
    exists (select 1 from public.rooms r where r.order_id = p_order and not r.deleted)
    or exists (select 1 from public.order_items i where i.order_id = p_order and not i.deleted)
$$;

revoke execute on function app.orders_completion_guard(), app.order_missing(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Kayit (order_completed artik completed_at) ve eski kayitlar.
-- Tetik eski kayitlar islenirken yoktur: gecis kayit uretmez.
-- ---------------------------------------------------------------------------
drop trigger orders_log_update on public.orders;

-- Eksiksiz eski kilit: kilit gununde montajla tamamlandi.
update public.orders o
set completed_at = o.locked_at, completion_kind = 'installed'
where o.locked_at is not null and o.completed_at is null and o.cancelled_at is null and not o.deleted
  and (select m.has_content and m.sizes = 0 and m.prices = 0 from app.order_missing(o.id) m);

-- Eksik ya da bos, sozlesme kaydi yok: acik ise doner. Sozlesmeli olanin kilidi kalir (Onaylandi).
update public.orders o
set locked_at = null
where o.locked_at is not null and o.completed_at is null and o.cancelled_at is null and not o.deleted
  and not exists (select 1 from public.order_contracts c where c.order_id = o.id and not c.deleted);

create or replace function app.log_order_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app.logging_enabled() then
    return null;
  end if;
  begin
    if tg_op = 'INSERT' then
      perform app.log_activity(new.company_id, 'order_created', new.id, new.number);
    else
      if new.deleted and not old.deleted then
        perform app.log_activity(new.company_id, 'order_deleted', new.id, new.number);
      end if;
      if (old.completed_at is null) <> (new.completed_at is null) then
        perform app.log_activity(new.company_id,
          case when new.completed_at is null then 'order_reopened' else 'order_completed' end, new.id, new.number);
      end if;
      if (old.cancelled_at is null) <> (new.cancelled_at is null) then
        perform app.log_activity(new.company_id,
          case when new.cancelled_at is null then 'order_uncancelled' else 'order_cancelled' end, new.id, new.number);
      end if;
      if (old.archived_at is null) <> (new.archived_at is null) then
        perform app.log_activity(new.company_id,
          case when new.archived_at is null then 'order_unarchived' else 'order_archived' end, new.id, new.number);
      end if;
    end if;
  exception when others then
    raise warning 'log_order_event: %', sqlstate;
  end;
  return null;
end;
$$;

create trigger orders_log_update after update on public.orders
  for each row when (
    old.deleted is distinct from new.deleted
    or old.completed_at is distinct from new.completed_at
    or old.cancelled_at is distinct from new.cancelled_at
    or old.archived_at is distinct from new.archived_at)
  execute function app.log_order_event();

-- ---------------------------------------------------------------------------
-- 4. Bildirimler
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('delivery_due', 'items_missing', 'subscription_expiring', 'subscription_expired', 'support_reply', 'announcement',
   'agenda_today', 'appointment_soon', 'delivery_overdue', 'installation_due'));

-- app.push_app_kind / push_app_text: 20270112000000 govdesi + installation_due (kilit ekraninda ad yok).
create or replace function app.push_app_kind(p_kind text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_kind in ('delivery_due', 'items_missing', 'delivery_overdue', 'agenda_today',
                    'appointment_soon', 'support_reply', 'announcement', 'installation_due')
$$;

create or replace function app.push_app_text(p_id uuid)
returns table (title text, body text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case n.kind
      when 'delivery_due' then
        case n.ref_date - (n.created_at at time zone 'Europe/Istanbul')::date
          when 0 then 'Teslim bugün'
          when 1 then 'Teslim yarın'
          else 'Teslime ' || (n.ref_date - (n.created_at at time zone 'Europe/Istanbul')::date) || ' gün kaldı'
        end
      when 'items_missing' then 'Teslim yarın'
      when 'delivery_overdue' then 'Teslim günü geçti'
      when 'installation_due' then 'Montaj günü'
      when 'agenda_today' then n.title
      when 'appointment_soon' then coalesce(
        (select concat_ws(' ', to_char(e.at_time, 'HH24:MI'),
                  case e.kind when 'measure' then 'Ölçü randevusu' when 'install' then 'Montaj randevusu'
                              when 'arrival' then 'Ürün gelecek' else 'Takvim kaydı' end)
         from public.calendar_entries e where e.id = n.ref_id and e.company_id = n.company_id),
        'Takvim kaydı')
      when 'support_reply' then 'Destek talebiniz cevaplandı'
      when 'announcement' then n.title
    end,
    case n.kind
      when 'agenda_today' then 'Takvimi açmak için dokunun.'
      when 'appointment_soon' then 'Ayrıntı için dokunun.'
      when 'support_reply' then ''
      when 'announcement' then case when length(n.body) > 200 then left(n.body, 199) || '…' else n.body end
      else n.body
    end
  from public.notifications n
  where n.id = p_id and app.push_app_kind(n.kind)
$$;

-- app.generate_notifications: 20261228000000 govdesi + montaj gunu, completed_at kosulu, "atolyede".
create or replace function app.generate_notifications(p_now timestamptz default now())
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
         or (n.kind in ('delivery_due', 'items_missing', 'delivery_overdue') and o.delivery_date is distinct from n.ref_date)
         or (n.kind = 'installation_due' and (o.completed_at is not null or o.installation_on is distinct from n.ref_date)));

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
      and not o.deleted and o.archived_at is null and o.cancelled_at is null and o.completed_at is null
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
  wanted (company_id, kind, order_id, ref_date, ref_id, title, body) as (
    select d.company_id, 'delivery_due', d.order_id, d.delivery_date, null::uuid,
           d.customer_name || case d.days_left
             when 0 then ', teslim bugün'
             when 1 then ', teslim yarın'
             else ', teslime ' || d.days_left || ' gün kaldı'
           end,
           case when d.missing = 0 then 'Tüm ürünler mağazada'
             else d.missing || ' ürün henüz mağazada değil: ' || concat_ws(', ',
               case when d.not_ordered > 0 then d.not_ordered || ' sipariş edilmedi' end,
               case when d.ordered > 0 then d.ordered || ' sipariş verildi' end,
               case when d.in_production > 0 then d.in_production || ' atölyede' end)
           end
    from due_orders d
    where d.days_left = d.days
    union all
    select d.company_id, 'items_missing', d.order_id, d.delivery_date, null::uuid,
           d.customer_name || ', teslim yarın',
           d.missing || ' ürün hâlâ mağazada değil'
    from due_orders d
    -- N = 1 ise delivery_due ayni seyi soyler.
    where d.days_left = 1 and d.missing > 0 and d.days is distinct from 1
    union all
    select s.company_id, s.kind, null::uuid, s.ends_on, null::uuid,
           case
             when s.kind = 'subscription_expiring' and s.is_trial then 'Deneme süreniz yakında bitiyor'
             when s.kind = 'subscription_expiring' then 'Aboneliğiniz yakında bitiyor'
             when s.is_trial then 'Deneme süreniz sona erdi'
             else 'Aboneliğiniz sona erdi'
           end,
           'Bitiş tarihi: ' || to_char(s.ends_on, 'DD.MM.YYYY')
    from subscriptions s
    where s.kind is not null
    union all
    -- Montaj gunu ve cevapsizsa bir gun sonrasi (ikinci satiri ref_id = siparis ayirir).
    select o.company_id, 'installation_due', o.id, o.installation_on,
           case when o.installation_on < v_day then o.id end,
           cu.name || ', montaj günü',
           'Montaj yapıldı mı? Yapılmadıysa yeni tarih belirleyin.'
    from public.orders o
    join firms f on f.id = o.company_id
    join public.customers cu
      on cu.company_id = o.company_id and cu.id = o.customer_id and not cu.deleted and cu.archived_at is null
    where o.installation_on between v_day - 1 and v_day
      and not o.deleted and o.archived_at is null and o.cancelled_at is null and o.completed_at is null
      and v_day <= f.ends_on + 7
  ),
  inserted as (
    insert into public.notifications
      (company_id, member_id, kind, order_id, ref_date, ref_id, title, body, created_at)
    select w.company_id, ow.id, w.kind, w.order_id, w.ref_date, w.ref_id, w.title, w.body, p_now
    from wanted w
    join owners ow on ow.company_id = w.company_id
    on conflict (member_id, kind, order_id, ref_date, ref_id) do nothing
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

-- app.generate_calendar_notifications: 20270101000000 govdesi; gecikme completed_at ve montaj gunune bakar.
create or replace function app.generate_calendar_notifications(p_now timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_local timestamp := p_now at time zone 'Europe/Istanbul';
  v_day date := (p_now at time zone 'Europe/Istanbul')::date;
  v_hour int := extract(hour from p_now at time zone 'Europe/Istanbul')::int;
  v_count int;
  v_companies uuid[];
  v_company uuid;
begin
  -- Is tamamlandiysa ya da montaj ileri tarihliyse gecikme uyarisi kalkar (tarih, iptal ve arsiv temizligi diger ureticide).
  delete from public.notifications n
  using public.orders o
  where n.kind = 'delivery_overdue' and n.order_id = o.id
    and (o.completed_at is not null or o.installation_on > v_day);

  with firms as (
    select c.id from public.companies c where c.deleted_at is null and v_day <= c.subscription_ends_on + 7
  ),
  pending as (
    select e.id, e.company_id, e.day, e.at_time, e.note, cu.phone, cu.address,
           case e.kind when 'measure' then 'Ölçü' when 'install' then 'Montaj'
                       when 'arrival' then 'Ürün gelecek' end as label,
           coalesce(cu.name, nullif(concat_ws(', ', b.name, e.title), '')) as subject,
           e.kind in ('measure', 'install') as is_appointment
    from public.calendar_entries e
    join firms f on f.id = e.company_id
    left join public.customers cu on cu.company_id = e.company_id and cu.id = e.customer_id
    left join public.brands b on b.company_id = e.company_id and b.id = e.brand_id
    where e.done_at is null and e.day between v_day and v_day + 1
      and not coalesce(cu.deleted, false) and cu.archived_at is null
  ),
  wanted (company_id, kind, order_id, ref_date, ref_id, title, body) as (
    select p.company_id, 'agenda_today', null::uuid, v_day, null::uuid,
           'Bugün ' || count(*) || case when bool_and(p.is_appointment) then ' randevunuz var' else ' takvim kaydınız var' end,
           string_agg(concat_ws(' ', to_char(p.at_time, 'HH24:MI'), concat_ws(' · ', p.label, p.subject)), E'\n'
                      order by p.at_time nulls last, p.id)
    from pending p
    where v_hour = 9 and p.day = v_day
    group by p.company_id
    union all
    select p.company_id, 'appointment_soon', null::uuid, p.day, p.id,
           to_char(p.at_time, 'HH24:MI') || ' ' || concat_ws(' · ', p.label, p.subject),
           coalesce(nullif(concat_ws(E'\n', p.phone, p.address, p.note), ''), 'Takvim hatırlatması')
    from pending p
    where p.at_time is not null
      and p.day + p.at_time >= v_local and p.day + p.at_time <= v_local + interval '1 hour'
    union all
    select o.company_id, 'delivery_overdue', o.id, o.delivery_date, null::uuid,
           cu.name || ', teslim günü geçti',
           'Teslim tarihi ' || to_char(o.delivery_date, 'DD.MM.YYYY') || ', iş henüz tamamlanmadı.'
    from public.orders o
    join firms f on f.id = o.company_id
    join public.customers cu
      on cu.company_id = o.company_id and cu.id = o.customer_id and not cu.deleted and cu.archived_at is null
    where v_hour >= 9 and o.delivery_date between v_day - 3 and v_day - 1
      and not o.deleted and o.archived_at is null and o.cancelled_at is null and o.completed_at is null
      and (o.installation_on is null or o.installation_on <= v_day)
  ),
  inserted as (
    insert into public.notifications (company_id, member_id, kind, order_id, ref_date, ref_id, title, body, created_at)
    select w.company_id, m.id, w.kind, w.order_id, w.ref_date, w.ref_id, w.title, w.body, p_now
    from wanted w
    join public.members m on m.company_id = w.company_id and m.role = 'owner' and m.active
    on conflict (member_id, kind, order_id, ref_date, ref_id) do nothing
    returning company_id
  )
  select count(*)::int, array_agg(distinct i.company_id) into v_count, v_companies from inserted i;

  foreach v_company in array coalesce(v_companies, '{}'::uuid[]) loop
    perform app.signal_company_change(v_company, 'notice', '{}', null);
  end loop;
  return v_count;
end;
$$;
