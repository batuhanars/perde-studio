-- Web Takvim (TK). Contract: contracts/WEB_TAKVIM_CONTRACT.md §2-3.
-- Yalniz ekleme: yeni tablo, dort RPC, ayri bir bildirim ureticisi ve cron isi; notifications.kind listesi genisler.
-- sync_push, sync_pull, surum kapisi, app.generate_notifications ve app.complete_account_deletion degismez.
-- Hata kodlari: PY401 not_authenticated, PY403 forbidden, PY404 not_found, PY422 invalid_input, PY429 too_many.

-- company_id company_settings'e baglidir: hesap silme o satiri siler, takvim cascade ile gider.
create table public.calendar_entries (
  id uuid primary key,
  company_id uuid not null references public.company_settings (company_id) on delete cascade,
  kind text not null check (kind in ('measure', 'install', 'arrival', 'other')),
  day date not null,
  at_time time,
  customer_id uuid,
  brand_id uuid,
  title text check (length(title) between 1 and 120),
  note text check (length(note) between 1 and 1000),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (company_id, customer_id) references public.customers (company_id, id) on delete cascade,
  foreign key (company_id, brand_id) references public.brands (company_id, id) on delete set null (brand_id),
  constraint calendar_entries_customer_check check ((kind in ('measure', 'install')) = (customer_id is not null)),
  constraint calendar_entries_brand_check check (brand_id is null or kind = 'arrival'),
  constraint calendar_entries_title_required check (kind <> 'other' or title is not null)
);
create index calendar_entries_company_day_idx on public.calendar_entries (company_id, day);
create index calendar_entries_customer_idx on public.calendar_entries (company_id, customer_id);
create index calendar_entries_brand_idx on public.calendar_entries (company_id, brand_id);
create index calendar_entries_pending_day_idx on public.calendar_entries (day) where done_at is null;

alter table public.calendar_entries enable row level security;
revoke all on public.calendar_entries from anon, authenticated;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('delivery_due', 'items_missing', 'subscription_expiring', 'subscription_expired', 'support_reply', 'announcement',
   'agenda_today', 'appointment_soon', 'delivery_overdue'));

-- ---------------------------------------------------------------------------
-- RPC'ler
-- ---------------------------------------------------------------------------
-- Yazan: aktif yonetici, aboneligi yazilabilir firma.
create function app.calendar_writer()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.support_company();
begin
  if not app.is_owner() or not app.company_writable(v_company) then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  return v_company;
end;
$$;

create function public.calendar_list(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.support_company();
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'day', e.day, 'time', to_char(e.at_time, 'HH24:MI'),
      'customer_id', e.customer_id, 'brand_id', e.brand_id, 'title', e.title, 'note', e.note,
      'done_at', e.done_at) order by e.day, e.at_time nulls last, e.created_at, e.id)
    from public.calendar_entries e
    left join public.customers c on c.company_id = e.company_id and c.id = e.customer_id
    where e.company_id = v_company and e.day between p_from and p_to and not coalesce(c.deleted, false)
  ), '[]'::jsonb);
end;
$$;

-- Ekle ya da duzenle (kimligi panel uretir; tekrar gonderim ikinci satir acmaz). Ture ait olmayan alan yok sayilir.
create function public.calendar_save(
  p_id uuid, p_kind text, p_day date, p_time time, p_customer uuid, p_brand uuid, p_title text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.calendar_writer();
  v_customer uuid := case when p_kind in ('measure', 'install') then p_customer end;
  v_brand uuid := case when p_kind = 'arrival' then p_brand end;
  v_title text := case when p_kind in ('arrival', 'other') then nullif(app.clean_line(p_title, 0, 120), '') end;
  v_note text := nullif(app.clean_text(p_note, 0, 1000), '');
  v_time time := date_trunc('minute', p_time);
begin
  if p_id is null or p_kind is null or p_kind not in ('measure', 'install', 'arrival', 'other')
     or p_day is null or p_day < date '2020-01-01' or p_day > date '2100-12-31'
     or (p_kind in ('measure', 'install') and v_customer is null)
     or (p_kind = 'arrival' and v_brand is null and v_title is null)
     or (p_kind = 'other' and v_title is null) then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;
  if (v_customer is not null and not exists (
        select 1 from public.customers c where c.company_id = v_company and c.id = v_customer and not c.deleted))
     or (v_brand is not null and not exists (
        select 1 from public.brands b where b.company_id = v_company and b.id = v_brand and not b.deleted)) then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  if (select count(*) from public.calendar_entries e
      where e.company_id = v_company and e.created_at > now() - interval '1 hour') >= 300 then
    raise exception 'too_many' using errcode = 'PY429';
  end if;

  -- Tarih ya da saat degisirse eski hatirlatma gecersizdir; uretici yenisini uretir.
  delete from public.notifications n
  using public.calendar_entries e
  where e.id = p_id and e.company_id = v_company and n.company_id = v_company and n.ref_id = e.id
    and n.kind = 'appointment_soon' and (e.day, e.at_time) is distinct from (p_day, v_time);

  insert into public.calendar_entries as e (id, company_id, kind, day, at_time, customer_id, brand_id, title, note)
  values (p_id, v_company, p_kind, p_day, v_time, v_customer, v_brand, v_title, v_note)
  on conflict (id) do update
    set kind = excluded.kind, day = excluded.day, at_time = excluded.at_time, customer_id = excluded.customer_id,
        brand_id = excluded.brand_id, title = excluded.title, note = excluded.note, updated_at = now()
    where e.company_id = v_company;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
end;
$$;

create function public.calendar_set_done(p_id uuid, p_done boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.calendar_writer();
begin
  update public.calendar_entries e
  set done_at = case when p_done then coalesce(e.done_at, now()) end, updated_at = now()
  where e.id = p_id and e.company_id = v_company;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
end;
$$;

-- Yoksa sessizce biter (cift tiklama hata vermez).
create function public.calendar_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.calendar_writer();
begin
  delete from public.notifications n
  where n.company_id = v_company and n.ref_id = p_id and n.kind = 'appointment_soon';
  delete from public.calendar_entries e where e.id = p_id and e.company_id = v_company;
end;
$$;

-- ---------------------------------------------------------------------------
-- Bildirim ureticisi. p_now yalniz test icindir. 30 gunluk temizlik app.generate_notifications'da.
-- ---------------------------------------------------------------------------
create function app.generate_calendar_notifications(p_now timestamptz default now())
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
  -- Is tamamlandiysa gecikme uyarisi kalkar (tarih, iptal ve arsiv temizligi diger ureticide).
  delete from public.notifications n
  using public.orders o
  where n.kind = 'delivery_overdue' and n.order_id = o.id and o.locked_at is not null;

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
      and not o.deleted and o.archived_at is null and o.cancelled_at is null and o.locked_at is null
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

revoke execute on function
  app.calendar_writer(),
  app.generate_calendar_notifications(timestamptz),
  public.calendar_list(date, date),
  public.calendar_save(uuid, text, date, time, uuid, uuid, text, text),
  public.calendar_set_done(uuid, boolean),
  public.calendar_delete(uuid)
from public, anon, authenticated;

grant execute on function
  public.calendar_list(date, date),
  public.calendar_save(uuid, text, date, time, uuid, uuid, text, text),
  public.calendar_set_done(uuid, boolean),
  public.calendar_delete(uuid)
to authenticated;

select cron.schedule('generate-calendar-notifications', '*/5 * * * *', 'select app.generate_calendar_notifications()');
