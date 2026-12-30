-- Montaj saati ve takvimden montaj (TM1). Contract: contracts/TAKVIM_MONTAJ_CONTRACT.md §1, §4.
-- Yalniz ekleme: yayindaki istemciler sutunu gondermez, sync_push gonderilmeyene dokunmaz.

-- ---------------------------------------------------------------------------
-- 1. Sutun
-- ---------------------------------------------------------------------------
alter table public.orders add column installation_time time;

-- Montaj gunu bosalirsa saat de bosalir (eski istemci yalniz installation_on yazar).
create function app.orders_installation_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.installation_on is null then
    new.installation_time := null;
  end if;
  return new;
end;
$$;

create trigger orders_installation_guard before insert or update on public.orders
  for each row execute function app.orders_installation_guard();

-- ---------------------------------------------------------------------------
-- 2. Montaj hatirlatmasi: gun ya da saat degisince, is bitince, iptal, arsiv ya da silmede kalkar;
--    yeni saat icin uretici yenisini ekler.
-- ---------------------------------------------------------------------------
create function app.orders_installation_reminder_reset()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
  where n.company_id = new.company_id and n.order_id = new.id and n.kind = 'appointment_soon';
  return null;
end;
$$;

create trigger orders_installation_reminder_reset after update on public.orders
  for each row
  when ((old.installation_on, old.installation_time, old.completed_at, old.cancelled_at, old.archived_at, old.deleted)
        is distinct from
        (new.installation_on, new.installation_time, new.completed_at, new.cancelled_at, new.archived_at, new.deleted))
  execute function app.orders_installation_reminder_reset();

revoke execute on function app.orders_installation_guard(), app.orders_installation_reminder_reset()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Kilit ekrani basligi: is uzerinden gelen randevu hatirlatmasi takvim kaydina bakmaz (ad yok).
-- ---------------------------------------------------------------------------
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
        case when n.order_id is not null then split_part(n.title, ' · ', 1) end,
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

-- ---------------------------------------------------------------------------
-- 4. Montaj gunu basligi saati de yazar. Govde 20270116000000'dan.
-- ---------------------------------------------------------------------------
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
         or (n.kind in ('delivery_due', 'items_missing', 'delivery_overdue') and o.on_hold_at is not null)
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
      and o.on_hold_at is null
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
           cu.name || ', montaj günü' || coalesce(' · ' || to_char(o.installation_time, 'HH24:MI'), ''),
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

-- ---------------------------------------------------------------------------
-- 5. Montajdan bir saat once hatirlatma. Govde 20270116000000'dan.
-- ---------------------------------------------------------------------------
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
    -- Isin montaj saati (TM1): order_id dolu, dokununca is acilir.
    select o.company_id, 'appointment_soon', o.id, o.installation_on, null::uuid,
           to_char(o.installation_time, 'HH24:MI') || ' Montaj · ' || cu.name,
           coalesce(nullif(concat_ws(E'\n', cu.phone, cu.address), ''), 'Takvim hatırlatması')
    from public.orders o
    join firms f on f.id = o.company_id
    join public.customers cu
      on cu.company_id = o.company_id and cu.id = o.customer_id and not cu.deleted and cu.archived_at is null
    where o.installation_on between v_day and v_day + 1
      and not o.deleted and o.archived_at is null and o.cancelled_at is null and o.completed_at is null
      and o.installation_on + o.installation_time >= v_local
      and o.installation_on + o.installation_time <= v_local + interval '1 hour'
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
      and o.on_hold_at is null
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
