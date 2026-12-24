-- Yonetici kayitlari (YK1): islem kaydi + hata kaydi. Contract: contracts/YONETICI_KAYITLARI_CONTRACT.md.
-- Yalniz ekleme. Uc fonksiyon create or replace edilir (govdeler son surumle ayni, yalniz belirtilen ek):
--   public.sync_push (20261224000000): tek satir, app.client_id islem ayari.
--   app.send_outbox_email (20261228000000): 'error_alert' e-postasi.
--   app.complete_account_deletion (20261223000000): iki kayit tablosunun satirlari da silinir.
-- Surum kapisi ve imzalar degismez. Kayit toplama KAPALI baslar (app.log_settings.enabled = false);
-- acma yalniz SQL ile:  update app.log_settings set enabled = true;

-- ---------------------------------------------------------------------------
-- 0. Anahtar
-- ---------------------------------------------------------------------------
create table app.log_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  -- sunucu hatalarinin en son tarandigi an
  server_scanned_at timestamptz
);
insert into app.log_settings default values;
revoke all on app.log_settings from public, anon, authenticated;

create function app.logging_enabled()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.enabled from app.log_settings s), false);
$$;

-- ---------------------------------------------------------------------------
-- 1. Tablolar. RLS acik, politika ve grant yok; erisim yalniz RPC'lerle.
-- Yabanci anahtar yok: kayit hicbir yazmayi ya da silmeyi engelleyemez.
-- ---------------------------------------------------------------------------
create table public.activity_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default clock_timestamp(),
  company_id uuid not null,
  member_id uuid,
  actor text not null check (actor in ('member', 'admin', 'system')),
  source text check (source in ('tablet', 'panel')),
  kind text not null check (kind in (
    'sign_in',
    'customer_deleted', 'customer_archived', 'customer_unarchived',
    'order_created', 'order_completed', 'order_reopened', 'order_cancelled', 'order_uncancelled',
    'order_archived', 'order_unarchived', 'order_deleted',
    'room_deleted', 'window_deleted', 'fabric_deleted', 'brand_deleted',
    'subscription_extended',
    'payment_reported', 'payment_approved', 'payment_rejected', 'payment_cancelled',
    'deletion_requested', 'deletion_cancelled')),
  entity_id uuid,
  order_number int,
  detail jsonb not null default '{}'::jsonb check (octet_length(detail::text) <= 1024)
);
create index activity_log_at_idx on public.activity_log (at desc, id desc);
create index activity_log_company_idx on public.activity_log (company_id, at desc);

create table public.client_errors (
  id bigint generated always as identity primary key,
  company_id uuid,
  member_id uuid,
  source text not null check (source in ('tablet', 'panel', 'server')),
  version text,
  fingerprint text not null,
  kind text not null,
  message text not null,
  stack text,
  route text,
  day date not null,
  count int not null default 1,
  first_at timestamptz not null default clock_timestamp(),
  last_at timestamptz not null default clock_timestamp(),
  resolved_at timestamptz,
  constraint client_errors_unique unique nulls not distinct (company_id, fingerprint, day)
);
create index client_errors_last_idx on public.client_errors (last_at desc, id desc);

-- Uye basina saatlik bildirim sayaci.
create table app.client_error_rate (
  member_id uuid not null,
  hour timestamptz not null,
  n int not null,
  primary key (member_id, hour)
);
-- Hata e-postasi tekilligi: parmak izi basina gunde 1.
create table app.error_alerts (
  day date not null,
  fingerprint text not null,
  primary key (day, fingerprint)
);

alter table public.activity_log enable row level security;
alter table public.client_errors enable row level security;
revoke all on public.activity_log, public.client_errors from anon, authenticated;
revoke all on app.client_error_rate, app.error_alerts from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Islem kaydi
-- ---------------------------------------------------------------------------
-- Aktor: firmanin uyesiyse 'member'; degilse sistem yoneticisi 'admin'; oturum yoksa 'system'.
-- Kaynak: sync_push'un biraktigi app.client_id client_devices'te varsa 'tablet', yoksa 'panel'.
create function app.log_activity(
  p_company uuid, p_kind text, p_entity uuid default null, p_order_number int default null,
  p_detail jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_member_id();
  v_member uuid;
  v_actor text := 'system';
  v_source text;
  v_client text := nullif(current_setting('app.client_id', true), '');
begin
  if p_company is null or not app.logging_enabled() then
    return;
  end if;

  if v_user is not null then
    select m.id into v_member from public.members m where m.id = v_user and m.company_id = p_company;
    if v_member is not null then
      v_actor := 'member';
    elsif app.is_system_admin() then
      v_actor := 'admin';
    end if;
    v_source := 'panel';
    if v_client is not null and exists (
      select 1 from public.client_devices d where d.company_id = p_company and d.client_id::text = v_client) then
      v_source := 'tablet';
    end if;
  end if;

  insert into public.activity_log (company_id, member_id, actor, source, kind, entity_id, order_number, detail)
  values (p_company, v_member, v_actor, v_source, p_kind, p_entity, p_order_number, coalesce(p_detail, '{}'::jsonb));
exception when others then
  raise warning 'log_activity: %', sqlstate;
end;
$$;

-- Tetikler: govdeler kendi hatasini yutar; yazma asla bozulmaz.
create function app.log_order_event()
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
      if (old.locked_at is null) <> (new.locked_at is null) then
        perform app.log_activity(new.company_id,
          case when new.locked_at is null then 'order_reopened' else 'order_completed' end, new.id, new.number);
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

create trigger orders_log_insert after insert on public.orders
  for each row when (not new.deleted and new.archived_at is null)
  execute function app.log_order_event();
create trigger orders_log_update after update on public.orders
  for each row when (
    old.deleted is distinct from new.deleted
    or old.locked_at is distinct from new.locked_at
    or old.cancelled_at is distinct from new.cancelled_at
    or old.archived_at is distinct from new.archived_at)
  execute function app.log_order_event();

create function app.log_customer_event()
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
    if new.deleted and not old.deleted then
      perform app.log_activity(new.company_id, 'customer_deleted', new.id);
    end if;
    if (old.archived_at is null) <> (new.archived_at is null) then
      perform app.log_activity(new.company_id,
        case when new.archived_at is null then 'customer_unarchived' else 'customer_archived' end, new.id);
    end if;
  exception when others then
    raise warning 'log_customer_event: %', sqlstate;
  end;
  return null;
end;
$$;

create trigger customers_log_update after update on public.customers
  for each row when (old.deleted is distinct from new.deleted or old.archived_at is distinct from new.archived_at)
  execute function app.log_customer_event();

-- Ust kayit da silinmisse (is silindi / oda silindi) alt satir icin ayrica kayit yok.
create function app.log_room_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number int;
begin
  if not app.logging_enabled() then
    return null;
  end if;
  begin
    select o.number into v_number from public.orders o where o.id = new.order_id and not o.deleted;
    if found then
      perform app.log_activity(new.company_id, 'room_deleted', new.id, v_number);
    end if;
  exception when others then
    raise warning 'log_room_delete: %', sqlstate;
  end;
  return null;
end;
$$;

create function app.log_window_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number int;
begin
  if not app.logging_enabled() then
    return null;
  end if;
  begin
    select o.number into v_number
    from public.orders o
    join public.rooms r on r.order_id = o.id and r.id = new.room_id and not r.deleted
    where o.id = new.order_id and not o.deleted;
    if found then
      perform app.log_activity(new.company_id, 'window_deleted', new.id, v_number);
    end if;
  exception when others then
    raise warning 'log_window_delete: %', sqlstate;
  end;
  return null;
end;
$$;

create trigger rooms_log_delete after update on public.rooms
  for each row when (new.deleted and not old.deleted) execute function app.log_room_delete();
create trigger windows_log_delete after update on public.windows
  for each row when (new.deleted and not old.deleted) execute function app.log_window_delete();

-- tg_argv[0]: olay adi.
create function app.log_catalog_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.log_activity(new.company_id, tg_argv[0], new.id);
  return null;
exception when others then
  raise warning 'log_catalog_delete: %', sqlstate;
  return null;
end;
$$;

create trigger fabrics_log_delete after update on public.fabrics
  for each row when (new.deleted and not old.deleted) execute function app.log_catalog_delete('fabric_deleted');
create trigger brands_log_delete after update on public.brands
  for each row when (new.deleted and not old.deleted) execute function app.log_catalog_delete('brand_deleted');

create function app.log_subscription_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.log_activity(new.company_id, 'subscription_extended', new.id, null,
    jsonb_build_object('type', new.kind, 'days', new.days,
                       'old_ends_on', new.old_ends_on, 'new_ends_on', new.new_ends_on));
  return null;
exception when others then
  raise warning 'log_subscription_change: %', sqlstate;
  return null;
end;
$$;

create trigger subscription_changes_log after insert on public.subscription_changes
  for each row execute function app.log_subscription_change();

create function app.log_payment_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.log_activity(new.company_id,
    case
      when tg_op = 'INSERT' then 'payment_reported'
      else 'payment_' || new.status
    end,
    new.id, null, jsonb_build_object('plan', new.plan_code));
  return null;
exception when others then
  raise warning 'log_payment_event: %', sqlstate;
  return null;
end;
$$;

create trigger payment_notices_log_insert after insert on public.payment_notices
  for each row when (new.status = 'pending') execute function app.log_payment_event();
create trigger payment_notices_log_update after update on public.payment_notices
  for each row when (old.status is distinct from new.status) execute function app.log_payment_event();

create function app.log_deletion_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.log_activity(new.company_id,
    case when new.status = 'cancelled' then 'deletion_cancelled' else 'deletion_requested' end, new.id);
  return null;
exception when others then
  raise warning 'log_deletion_request: %', sqlstate;
  return null;
end;
$$;

create trigger deletion_requests_log_insert after insert on public.account_deletion_requests
  for each row when (new.status = 'pending') execute function app.log_deletion_request();
create trigger deletion_requests_log_update after update on public.account_deletion_requests
  for each row when (old.status = 'pending' and new.status = 'cancelled') execute function app.log_deletion_request();

-- Tablet girisi: client_devices'e YENI satir. Kaynak sabit 'tablet'.
create function app.log_device_sign_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if app.logging_enabled() then
    insert into public.activity_log (company_id, member_id, actor, source, kind, detail)
    values (new.company_id, new.member_id, 'member', 'tablet', 'sign_in',
            jsonb_build_object('app_version', new.app_version, 'app_build', new.app_build));
  end if;
  return null;
exception when others then
  raise warning 'log_device_sign_in: %', sqlstate;
  return null;
end;
$$;

create trigger client_devices_log_sign_in after insert on public.client_devices
  for each row execute function app.log_device_sign_in();

-- Panel girisi: parolayla basarili giristen sonra bir kez. Ayni uyenin son 1 dakikada panel girisi varsa yazilmaz
-- (art arda cagri kaydi sisirmesin; es zamanli cagride cift satir sorun degil).
create function public.log_sign_in()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
  v_company uuid := app.current_company_id();
begin
  if v_company is null or not app.logging_enabled() then
    return;
  end if;
  if exists (
    select 1 from public.activity_log a
    where a.company_id = v_company and a.member_id = v_member and a.kind = 'sign_in' and a.source = 'panel'
      and a.at > clock_timestamp() - interval '1 minute') then
    return;
  end if;
  insert into public.activity_log (company_id, member_id, actor, source, kind)
  values (v_company, v_member, 'member', 'panel', 'sign_in');
exception when others then
  raise warning 'log_sign_in: %', sqlstate;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Hata kaydi
-- ---------------------------------------------------------------------------
-- Kisisel veri suzgeci. Sira onemli: once URL sorgusu ve jetonlar, sonra e-posta, uuid, tirnak, sayi.
create function app.scrub_text(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := coalesce(p_text, '');
begin
  v := regexp_replace(v, '\?[^\s"''()<>]*=[^\s"''()<>]*', '?…', 'g');
  v := regexp_replace(v, '#[^\s"''()<>]*=[^\s"''()<>]*', '#…', 'g');
  v := regexp_replace(v, 'eyJ[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]*)*', '…', 'g');
  v := regexp_replace(v, '(bearer)\s+[^\s"'',;]+', '\1 …', 'gi');
  v := regexp_replace(v, '(token|apikey|api_key|password|secret|parola)(["'']?\s*[=:]\s*)[^\s"'',;&]+', '\1\2…', 'gi');
  v := regexp_replace(v, '(sb|re|sk|pk)_[A-Za-z0-9_-]{8,}', '…', 'g');
  v := regexp_replace(v, '[^\s<>()''"=:,;]+@[^\s<>()''"=:,;]+\.[^\s<>()''"=:,;]+', '…', 'g');
  v := regexp_replace(v, '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '…', 'g');
  v := regexp_replace(v, '\m(?=[A-Za-z_-]*[0-9])[A-Za-z0-9_-]{24,}', '…', 'g');
  -- tirnak icindeki metin (kapanmayan tirnak dahil). Tek tirnak yalniz kelime basinda: "can't" bozulmasin.
  v := regexp_replace(v, '"[^"]*("|$)', '…', 'g');
  v := regexp_replace(v, '`[^`]*(`|$)', '…', 'g');
  v := regexp_replace(v, '[“«][^”»]*([”»]|$)', '…', 'g');
  v := regexp_replace(v, '(^|[\s(\[{=:,])[''‘][^''’]*([''’]|$)', '\1…', 'g');
  -- Postgres ayrintisi: Key (ad)=(deger)
  v := regexp_replace(v, '=\s*\([^)]*\)', '=(…)', 'g');
  -- 3+ haneli sayi; bosluk, nokta, tireyle bolunmus telefonlar dahil.
  v := regexp_replace(v, '\+?[0-9]([ .\-]?[0-9]){2,}', '…', 'g');
  return v;
end;
$$;

-- Yigindan yalniz dosya adi + satir kalir.
create function app.scrub_stack(p_stack text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(coalesce(string_agg(f.m[1] || ':' || f.m[2], E'\n' order by l.n), ''), 2000), '')
  from unnest(string_to_array(left(coalesce(p_stack, ''), 20000), E'\n')) with ordinality as l(line, n)
  cross join lateral regexp_match(
    l.line, '([A-Za-z0-9_.\-\[\]]+\.(?:tsx|ts|jsx|js|mjs|cjs|vue|bundle|sql))(?:\?[^\s():]*)?:([0-9]+)') as f(m)
  where f.m is not null
$$;

-- Rota kalip olarak: sorgu/parca atilir, kimlik parcalari ':id' olur.
create function app.scrub_route(p_route text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(coalesce(string_agg(
           case
             when s.part = '' or s.part ~ '^(:[A-Za-z_]+|[A-Za-z][A-Za-z_-]{0,30})$' then s.part
             when s.part ~ '^([0-9]+|[0-9a-fA-F]{8}-[0-9a-fA-F-]{27})$' then ':id'
             else '…'
           end, '/' order by s.n), ''), 120), '')
  from unnest(string_to_array(split_part(split_part(coalesce(p_route, ''), '?', 1), '#', 1), '/'))
       with ordinality as s(part, n)
$$;

-- Suzulmus degerlerden satir yazar (ya da sayar) ve e-postayi kuyruga koyar.
create function app.record_error(
  p_company uuid, p_member uuid, p_source text, p_version text, p_kind text, p_message text,
  p_stack text, p_route text, p_now timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (p_now at time zone 'Europe/Istanbul')::date;
  v_fingerprint text;
  v_id bigint;
begin
  -- Surumden surume degisen satir numaralari parmak izini bozmasin: yalniz ilk karenin dosyasi.
  v_fingerprint := md5(concat_ws('|', p_source, p_kind, p_message,
    split_part(split_part(coalesce(p_stack, ''), E'\n', 1), ':', 1)));

  insert into public.client_errors as e
    (company_id, member_id, source, version, fingerprint, kind, message, stack, route, day, first_at, last_at)
  values
    (p_company, p_member, p_source, p_version, v_fingerprint, p_kind, p_message, p_stack, p_route, v_day, p_now, p_now)
  on conflict (company_id, fingerprint, day) do update
  set count = e.count + 1, last_at = excluded.last_at, resolved_at = null,
      member_id = excluded.member_id, version = excluded.version, stack = excluded.stack, route = excluded.route
  returning e.id into v_id;

  perform app.queue_error_alert(v_id, v_fingerprint, v_day);
end;
$$;

-- Parmak izi basina gunde 1, toplam gunde 10 e-posta. E-posta hatasi kaydi geri almaz.
create function app.queue_error_alert(p_error bigint, p_fingerprint text, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  begin
    if exists (select 1 from app.error_alerts a where a.day = p_day and a.fingerprint = p_fingerprint) then
      return;
    end if;
    perform pg_advisory_xact_lock(hashtextextended('error_alert', 0));
    if (select count(*) from app.error_alerts a where a.day = p_day) >= 10 then
      return;
    end if;
    insert into app.error_alerts (day, fingerprint) values (p_day, p_fingerprint) on conflict do nothing;
    if not found then
      return;
    end if;
    insert into public.email_outbox (kind, error_id) values ('error_alert', p_error) returning id into v_id;
    perform app.send_outbox_email(v_id);
  exception when others then
    raise warning 'queue_error_alert: %', sqlstate;
  end;
end;
$$;

-- Istemciye hata donmez: her ret sessizdir.
create function public.report_client_error(
  p_source text, p_version text, p_kind text, p_message text, p_stack text default null, p_route text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
  v_company uuid := app.current_company_id();
  v_n int;
begin
  if v_company is null or not app.logging_enabled()
     or p_source is null or p_source not in ('tablet', 'panel') then
    return;
  end if;

  insert into app.client_error_rate as r (member_id, hour, n)
  values (v_member, date_trunc('hour', now()), 1)
  on conflict (member_id, hour) do update set n = r.n + 1
  returning r.n into v_n;
  if v_n > 30 then
    return;
  end if;

  perform app.record_error(
    v_company, v_member, p_source,
    nullif(left(app.scrub_version(p_version), 32), ''),
    coalesce(nullif(left(app.scrub_text(left(p_kind, 200)), 60), ''), 'Error'),
    left(app.scrub_text(left(p_message, 4000)), 300),
    app.scrub_stack(p_stack),
    app.scrub_route(p_route));
exception when others then
  raise warning 'report_client_error: %', sqlstate;
end;
$$;

-- Surum metni yalniz surum karakterlerinden olusur ("1.0.23 (24)" sayi suzgecine takilmasin).
create function app.scrub_version(p_version text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_version ~ '^[0-9]{1,4}(\.[0-9]{1,4}){0,3}([-+ ]?\(?[0-9A-Za-z]{1,10}\)?)?$' then p_version
         else '' end
$$;

-- Sunucu hatalari: basarisiz zamanlanmis isler ve vazgecilen e-postalar. 15 dakikada bir.
create function app.collect_server_errors(p_now timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_since timestamptz;
  r record;
begin
  if not app.logging_enabled() then
    return;
  end if;
  select greatest(coalesce(s.server_scanned_at, p_now - interval '15 minutes'), p_now - interval '1 day')
  into v_since
  from app.log_settings s
  for update;

  for r in
    select j.jobname, d.return_message
    from cron.job_run_details d
    left join cron.job j on j.jobid = d.jobid
    where d.status = 'failed' and d.end_time > v_since and d.end_time <= p_now
    order by d.end_time
  loop
    perform app.record_error(null, null, 'server', null, 'cron',
      left(coalesce(r.jobname, 'iş') || ': ' || app.scrub_text(left(r.return_message, 4000)), 300),
      null, null, p_now);
  end loop;

  -- Hata e-postasinin kendi basarisizligi yeni hata uretmez.
  for r in
    select o.kind, o.last_error
    from public.email_outbox o
    where o.kind <> 'error_alert' and o.failed_at > v_since and o.failed_at <= p_now
    order by o.failed_at
  loop
    perform app.record_error(null, null, 'server', null, 'email',
      'E-posta gönderilemedi: ' || r.kind || ' (' || coalesce(r.last_error, 'bilinmiyor') || ')',
      null, null, p_now);
  end loop;

  update app.log_settings set server_scanned_at = p_now;
end;
$$;

select cron.schedule('collect-server-errors', '*/15 * * * *', 'select app.collect_server_errors()');

-- E-posta kuyrugu genisler; destek satirlari aynen.
alter table public.email_outbox alter column message_id drop not null;
alter table public.email_outbox add column error_id bigint references public.client_errors (id) on delete cascade;
alter table public.email_outbox drop constraint email_outbox_kind_check;
alter table public.email_outbox add constraint email_outbox_kind_check
  check (kind in ('support_admin', 'support_reply', 'error_alert'));
alter table public.email_outbox add constraint email_outbox_target_check
  check ((kind = 'error_alert') = (error_id is not null) and (kind = 'error_alert') = (message_id is null));
create index email_outbox_error_idx on public.email_outbox (error_id) where error_id is not null;

-- ---------------------------------------------------------------------------
-- 4. Saklama: 90 gun
-- ---------------------------------------------------------------------------
create function app.purge_logs(p_now timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.activity_log a where a.at < p_now - interval '90 days';
  delete from public.client_errors e where e.last_at < p_now - interval '90 days';
  delete from app.client_error_rate r where r.hour < p_now - interval '1 day';
  delete from app.error_alerts a where a.day < (p_now - interval '90 days')::date;
end;
$$;

select cron.schedule('purge-logs', '30 1 * * *', 'select app.purge_logs()');

-- ---------------------------------------------------------------------------
-- 5. Yonetici RPC'leri. Tarihler Istanbul gunu.
-- ---------------------------------------------------------------------------
create function public.admin_activity_list(
  p_company uuid default null, p_kind text default null, p_source text default null,
  p_from date default null, p_to date default null, p_page int default 1)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page int := greatest(coalesce(p_page, 1), 1);
  v_from timestamptz := p_from::timestamp at time zone 'Europe/Istanbul';
  v_to timestamptz := (p_to + 1)::timestamp at time zone 'Europe/Istanbul';
  v_total bigint;
  v_items jsonb;
begin
  perform app.require_system_admin();

  select count(*) into v_total
  from public.activity_log a
  where (p_company is null or a.company_id = p_company)
    and (p_kind is null or a.kind = p_kind)
    and (p_source is null or a.source = p_source)
    and (v_from is null or a.at >= v_from)
    and (v_to is null or a.at < v_to);

  select coalesce(jsonb_agg(to_jsonb(t) order by t.at desc, t.id desc), '[]'::jsonb) into v_items
  from (
    select a.id, a.at, a.company_id, coalesce(s.name, c.deleted_name) as company_name, m.full_name as member_name,
           a.actor, a.source, a.kind, a.entity_id, a.order_number, a.detail
    from public.activity_log a
    left join public.companies c on c.id = a.company_id
    left join public.company_settings s on s.company_id = a.company_id
    left join public.members m on m.id = a.member_id
    where (p_company is null or a.company_id = p_company)
      and (p_kind is null or a.kind = p_kind)
      and (p_source is null or a.source = p_source)
      and (v_from is null or a.at >= v_from)
      and (v_to is null or a.at < v_to)
    order by a.at desc, a.id desc
    limit 50 offset (v_page - 1) * 50::bigint
  ) t;

  return jsonb_build_object(
    'enabled', app.logging_enabled(), 'total', v_total, 'page', v_page, 'page_size', 50, 'items', v_items);
end;
$$;

create function public.admin_errors_list(
  p_company uuid default null, p_kind text default null, p_source text default null,
  p_from date default null, p_to date default null, p_page int default 1)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page int := greatest(coalesce(p_page, 1), 1);
  v_from timestamptz := p_from::timestamp at time zone 'Europe/Istanbul';
  v_to timestamptz := (p_to + 1)::timestamp at time zone 'Europe/Istanbul';
  v_total bigint;
  v_items jsonb;
begin
  perform app.require_system_admin();

  select count(*) into v_total
  from public.client_errors e
  where e.resolved_at is null
    and (p_company is null or e.company_id = p_company)
    and (p_kind is null or e.kind = p_kind)
    and (p_source is null or e.source = p_source)
    and (v_from is null or e.last_at >= v_from)
    and (v_to is null or e.last_at < v_to);

  select coalesce(jsonb_agg(to_jsonb(t) order by t.last_at desc, t.id desc), '[]'::jsonb) into v_items
  from (
    select e.id, e.company_id, coalesce(s.name, c.deleted_name) as company_name, e.source, e.version, e.kind,
           e.message, e.stack, e.route, e.count, e.first_at, e.last_at
    from public.client_errors e
    left join public.companies c on c.id = e.company_id
    left join public.company_settings s on s.company_id = e.company_id
    where e.resolved_at is null
      and (p_company is null or e.company_id = p_company)
      and (p_kind is null or e.kind = p_kind)
      and (p_source is null or e.source = p_source)
      and (v_from is null or e.last_at >= v_from)
      and (v_to is null or e.last_at < v_to)
    order by e.last_at desc, e.id desc
    limit 50 offset (v_page - 1) * 50::bigint
  ) t;

  return jsonb_build_object(
    'enabled', app.logging_enabled(), 'total', v_total, 'page', v_page, 'page_size', 50, 'items', v_items,
    'kinds', coalesce((select jsonb_agg(k.kind order by k.kind)
                       from (select distinct e.kind from public.client_errors e) k), '[]'::jsonb));
end;
$$;

-- Ayni firmadaki ayni hatanin butun gunleri gizlenir; yeniden gelirse kendiliginden gorunur.
create function public.admin_error_resolve(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.client_errors%rowtype;
begin
  perform app.require_system_admin();
  select * into v_row from public.client_errors e where e.id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  update public.client_errors e
  set resolved_at = now()
  where e.fingerprint = v_row.fingerprint and e.company_id is not distinct from v_row.company_id
    and e.resolved_at is null;
end;
$$;

revoke execute on function
  app.logging_enabled(),
  app.log_activity(uuid, text, uuid, int, jsonb),
  app.log_order_event(),
  app.log_customer_event(),
  app.log_room_delete(),
  app.log_window_delete(),
  app.log_catalog_delete(),
  app.log_subscription_change(),
  app.log_payment_event(),
  app.log_deletion_request(),
  app.log_device_sign_in(),
  app.scrub_text(text),
  app.scrub_stack(text),
  app.scrub_route(text),
  app.scrub_version(text),
  app.record_error(uuid, uuid, text, text, text, text, text, text, timestamptz),
  app.queue_error_alert(bigint, text, date),
  app.collect_server_errors(timestamptz),
  app.purge_logs(timestamptz)
from public, anon, authenticated;

revoke execute on function
  public.log_sign_in(),
  public.report_client_error(text, text, text, text, text, text),
  public.admin_activity_list(uuid, text, text, date, date, int),
  public.admin_errors_list(uuid, text, text, date, date, int),
  public.admin_error_resolve(bigint)
from public, anon, authenticated;

grant execute on function
  public.log_sign_in(),
  public.report_client_error(text, text, text, text, text, text),
  public.admin_activity_list(uuid, text, text, date, date, int),
  public.admin_errors_list(uuid, text, text, date, date, int),
  public.admin_error_resolve(bigint)
to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Degisen govdeler
-- ---------------------------------------------------------------------------
create or replace function app.send_outbox_email(p_id uuid, p_now timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_key text;
  v_to text;
  v_subject text;
  v_mail jsonb;
  v_request bigint;
  v_panel constant text := 'https://panel.perdestudio.com.tr';
begin
  begin
    v_key := app.secret('resend_api_key');
    if v_key is null then
      return;
    end if;

    if exists (select 1 from public.email_outbox o where o.id = p_id and o.kind = 'error_alert') then
      select e.kind as error_kind, e.message, e.source, e.version, s.name as company_name
      into v_row
      from public.email_outbox o
      join public.client_errors e on e.id = o.error_id
      left join public.company_settings s on s.company_id = e.company_id
      where o.id = p_id and o.sent_at is null and o.failed_at is null;
      if not found then
        return;
      end if;
      v_to := app.secret('admin_notify_email');
      if v_to is null then
        return;
      end if;
      v_subject := 'Hata kaydı: ' || v_row.error_kind;
      v_mail := app.support_email(
        'Yeni hata kaydı',
        array[
          'Tür: ' || v_row.error_kind,
          'Kaynak: ' || case v_row.source
            when 'tablet' then 'Tablet uygulaması'
            when 'panel' then 'Web panel'
            else 'Sunucu' end,
          'Sürüm: ' || coalesce(v_row.version, '-'),
          'Firma: ' || coalesce(v_row.company_name, '-')],
        v_row.message, 'Kayıtları Aç', v_panel || '/admin/logs?tab=errors', null);
    else
    select o.kind, m.body, r.id as request_id, r.no, r.subject, r.category, r.member_id, s.name as company_name
    into v_row
    from public.email_outbox o
    join public.support_messages m on m.id = o.message_id
    join public.support_requests r on r.id = m.request_id
    left join public.company_settings s on s.company_id = r.company_id
    where o.id = p_id and o.sent_at is null and o.failed_at is null;
    if not found then
      return;
    end if;

    if v_row.kind = 'support_admin' then
      v_to := app.secret('admin_notify_email');
      if v_to is null then
        return;
      end if;
      v_subject := 'Destek talebi #' || v_row.no || ': ' || v_row.subject;
      v_mail := app.support_email(
        'Destek talebi #' || v_row.no,
        array[
          'Firma: ' || coalesce(v_row.company_name, ''),
          'Kategori: ' || case v_row.category
            when 'tablet' then 'Tablet uygulaması'
            when 'panel' then 'Web panel'
            when 'billing' then 'Ödeme ve abonelik'
            when 'suggestion' then 'Öneri'
            else 'Diğer' end,
          'Konu: ' || v_row.subject],
        v_row.body, 'Talebi Aç', v_panel || '/admin/support/' || v_row.request_id, null);
    else
      select u.email::text into v_to from auth.users u where u.id = v_row.member_id;
      if v_to is null then
        update public.email_outbox set failed_at = p_now, last_error = 'no_recipient' where id = p_id;
        return;
      end if;
      v_subject := 'Destek talebiniz cevaplandı (#' || v_row.no || ')';
      v_mail := app.support_email(
        'Destek talebiniz cevaplandı',
        array['Konu: ' || v_row.subject],
        v_row.body, 'Panelde Cevapla', v_panel || '/support/' || v_row.request_id,
        'Bu e-postaya yazılan cevaplar bize ulaşmaz, lütfen panelden cevaplayın.');
    end if;
    end if;

    select net.http_post(
      url := coalesce(app.secret('resend_api_url'), 'https://api.resend.com/emails'),
      body := jsonb_build_object(
        'from', 'Perde Studio <bildirim@perdestudio.com.tr>',
        'to', jsonb_build_array(v_to),
        'subject', v_subject,
        'html', v_mail ->> 'html',
        'text', v_mail ->> 'text'),
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || v_key,
        'Content-Type', 'application/json',
        'Idempotency-Key', p_id::text),
      timeout_milliseconds := 10000)
    into v_request;

    update public.email_outbox
    set attempts = attempts + 1, net_request_id = v_request,
        first_attempt_at = coalesce(first_attempt_at, p_now), next_attempt_at = p_now + interval '5 minutes'
    where id = p_id;
  exception when others then
    raise warning 'send_outbox_email: %', sqlstate;
    update public.email_outbox
    set attempts = attempts + 1, net_request_id = null, last_error = 'send_error',
        first_attempt_at = coalesce(first_attempt_at, p_now), next_attempt_at = p_now + interval '2 minutes'
    where id = p_id;
  end;
end;
$$;

create or replace function app.complete_account_deletion(p_id uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.account_deletion_requests%rowtype;
  v_company_id uuid;
  v_name text;
  v_member_ids uuid[];
begin
  select * into v_req from public.account_deletion_requests where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'PY409';
  end if;
  if v_req.delete_after > app.istanbul_today() then
    raise exception 'too_early' using errcode = 'PY412';
  end if;

  v_company_id := v_req.company_id;
  select s.name into v_name from public.company_settings s where s.company_id = v_company_id;
  select coalesce(array_agg(m.id), '{}') into v_member_ids
  from public.members m where m.company_id = v_company_id;

  -- Sistem yöneticisi hesabı bu yolla silinmez (girişini kaybeder).
  if exists (select 1 from public.system_admins a where a.user_id = any (v_member_ids)) then
    raise exception 'protected_admin' using errcode = 'PY422';
  end if;

  -- Firma verisi: yapraktan köke (FK sırası).
  delete from public.order_item_prices where company_id = v_company_id;
  delete from public.order_prices where company_id = v_company_id;
  delete from public.layer_prices where company_id = v_company_id;
  delete from public.addon_prices where company_id = v_company_id;
  delete from public.variant_prices where company_id = v_company_id;
  delete from public.fabric_prices where company_id = v_company_id;
  delete from public.order_payments where company_id = v_company_id;
  delete from public.order_contracts where company_id = v_company_id;
  delete from public.order_items where company_id = v_company_id;
  delete from public.rustik_attachments where company_id = v_company_id;
  delete from public.layer_addons where company_id = v_company_id;
  delete from public.product_layers where company_id = v_company_id;
  delete from public.width_segments where company_id = v_company_id;
  delete from public.windows where company_id = v_company_id;
  delete from public.rooms where company_id = v_company_id;
  delete from public.orders where company_id = v_company_id;
  delete from public.customers where company_id = v_company_id;
  delete from public.contract_clauses where company_id = v_company_id;
  delete from public.order_number_counters where company_id = v_company_id;
  delete from public.product_variants where company_id = v_company_id;
  delete from public.pleat_types where company_id = v_company_id;
  delete from public.fabrics where company_id = v_company_id;
  delete from public.brands where company_id = v_company_id;

  -- Kalan kayıtlar üye kimliğinden arındırılır (ödeme ve abonelik kayıtları saklanır).
  update public.payment_notices set created_by = null where company_id = v_company_id;
  update public.subscription_changes set created_by = null
    where company_id = v_company_id and created_by = any (v_member_ids);
  update public.account_deletion_requests set requested_by = null where company_id = v_company_id;

  delete from public.consents where member_id = any (v_member_ids);
  delete from public.company_settings where company_id = v_company_id;
  delete from public.members where company_id = v_company_id;
  delete from auth.users where id = any (v_member_ids);

  -- Bekleyen ödeme bildirimi yönetici listesinde asılı kalmasın.
  update public.payment_notices
  set status = 'cancelled', decided_at = now()
  where company_id = v_company_id and status = 'pending';

  update public.companies set deleted_at = now(), deleted_name = v_name where id = v_company_id;

  -- Eski (vazgeçilmiş) talepler de sahibin kişisel bilgisini taşımaz.
  update public.account_deletion_requests
  set owner_name = null, owner_email = null
  where company_id = v_company_id;

  update public.account_deletion_requests
  set status = 'completed', completed_at = now(), completed_by = p_actor,
      -- Yöneticinin kendi elle silmesi için "silindi" bilgisi gitmez; yalnız otomatik (p_actor null) silme bildirilir.
      completed_notified_at = case when p_actor is null then null else now() end
  where id = p_id;

  -- YK: firmanin islem ve hata kayitlari. En sonda: yukaridaki iptaller de kayit uretir.
  delete from public.activity_log where company_id = v_company_id;
  delete from public.client_errors where company_id = v_company_id;
  delete from app.client_error_rate where member_id = any (v_member_ids);
end;
$$;

create or replace function public.sync_push(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
  v_company uuid := app.current_company_id();
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
  -- §3.3 yazma sırası (ebeveyn önce)
  v_tables text[] := array[
    'brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
    'fabric_prices', 'variant_prices',
    'customers', 'orders', 'order_prices',
    'rooms', 'windows', 'width_segments', 'product_layers',
    'layer_prices', 'layer_addons', 'addon_prices', 'rustik_attachments',
    'order_items', 'order_item_prices', 'order_payments', 'order_contracts'
  ];
  v_table text;
  v_key text;
  v_row jsonb;
  v_rows jsonb;
  v_cols text[];
  v_acc jsonb := '[]'::jsonb;
  v_rej jsonb := '[]'::jsonb;
  v_id uuid;
  v_rv bigint;
  v_reason text;
  v_detail text;
  v_ex_company uuid;
  v_ex_order uuid;
  v_ex_assignee uuid;
  v_in_order uuid;
  v_ord uuid;
  v_oc uuid;
  v_oa uuid;
  v_r2 jsonb;
  v_ins text;
  v_set text;
  v_upd text;
  v_name text;
  v_client uuid;
  v_holder text;
  v_ex_number int;
  v_new_number int;
  v_next int;
  v_sig_orders uuid[] := '{}';
  v_sig_any boolean := false;
  c_exempt_tables constant text[] :=
    array['pleat_types', 'product_variants', 'variant_prices', 'contract_clauses'];
  c_server_keys constant text[] :=
    array['company_id', 'created_by', 'assignee_id', 'row_version', 'updated_at', 'updated_by', 'sync_txid'];
begin
  -- K5 sürüm kapısı: yükte client_schema yok ya da eski ise hiçbir satır yazılmadan reddedilir.
  if jsonb_typeof(v_payload -> 'client_schema') is distinct from 'number'
     or (v_payload ->> 'client_schema')::numeric < app.min_client_schema() then
    raise exception 'update_required' using errcode = 'SY426';
  end if;

  -- D2 §2a: client_id zorunlu; yoksa (1.0.19 ve eskisi) hiçbir satır yazılmadan SY426.
  if jsonb_typeof(v_payload -> 'client_id') is distinct from 'string' then
    raise exception 'update_required' using errcode = 'SY426';
  end if;
  begin
    v_client := (v_payload ->> 'client_id')::uuid;
  exception when invalid_text_representation then
    raise exception 'Geçersiz client_id';
  end;
  -- YK: islem kaydinin kaynagi (tablet / panel) bundan okunur.
  perform set_config('app.client_id', v_client::text, true);

  -- §3.2 çağrı düzeyi kontroller: hiçbir satır yazılmadan istisna
  if v_company is null then
    raise exception 'Hesap aktif değil';
  end if;
  if jsonb_typeof(v_payload) <> 'object' then
    raise exception 'Geçersiz yük';
  end if;
  if v_payload ? 'tables' then
    if jsonb_typeof(v_payload -> 'tables') <> 'object' then
      raise exception 'Geçersiz yük: tables nesne olmalı';
    end if;
    for v_key in select jsonb_object_keys(v_payload -> 'tables') loop
      if not (v_key = any (v_tables)) then
        raise exception 'Bilinmeyen tablo: %', v_key;
      end if;
      if jsonb_typeof(v_payload -> 'tables' -> v_key) <> 'array' then
        raise exception 'Geçersiz yük: % dizi olmalı', v_key;
      end if;
    end loop;
  end if;

  -- D10a §2: abonelik kapısı. Salt okunur firmada yalnız ayar tabloları (muaf küme) yazılabilir;
  -- muaf olmayan boş olmayan bir tablo varsa hiçbir satır yazılmadan reddedilir.
  if not app.company_writable(v_company) then
    for v_key in select jsonb_object_keys(coalesce(v_payload -> 'tables', '{}'::jsonb)) loop
      if not (v_key = any (c_exempt_tables)) and jsonb_array_length(v_payload -> 'tables' -> v_key) > 0 then
        raise exception 'Abonelik süresi dolmuş';
      end if;
    end loop;
  end if;

  -- company_settings (§3.4: yalnız yönetici; ad boşsa mevcut ad korunur)
  if jsonb_typeof(v_payload -> 'company_settings') = 'object' then
    begin
      v_id := null;
      if not app.is_owner() then
        v_reason := 'permission'; v_detail := 'Firma ayarını yalnız yönetici değiştirir';
        raise exception 'reject' using errcode = 'SY000';
      end if;

      v_r2 := ((v_payload -> 'company_settings') - c_server_keys) || jsonb_build_object('company_id', v_company);
      v_name := v_r2 ->> 'name';
      if v_name is null or length(btrim(v_name)) = 0 then
        v_r2 := v_r2 - 'name';
      end if;

      select string_agg(format('%I', a.attname), ', ' order by a.attname),
             string_agg(format('%1$I = r.%1$I', a.attname), ', ' order by a.attname)
               filter (where a.attname <> 'company_id')
        into v_ins, v_set
      from pg_catalog.pg_attribute a
      where a.attrelid = 'public.company_settings'::regclass and a.attnum > 0 and not a.attisdropped
        and a.attname <> 'sync_txid' and v_r2 ? (a.attname::text);

      -- Satır create_company ile vardır: önce güncelle (eksik alan, ör. boş ad, mevcut değeri korur;
      -- insert yolu eksik not null sütunda conflict'ten önce patlardı). Yoksa ekle.
      v_rv := null;
      execute format(
        'update public.company_settings tgt set %s from jsonb_populate_record(null::public.company_settings, $1) r '
        'where tgt.company_id = $2 returning tgt.row_version',
        coalesce(v_set, 'company_id = r.company_id'))
      into v_rv using v_r2, v_company;
      if v_rv is null then
        execute format(
          'insert into public.company_settings (%1$s) select %1$s from jsonb_populate_record(null::public.company_settings, $1) '
          'returning row_version', v_ins)
        into v_rv using v_r2;
      end if;

      v_acc := v_acc || jsonb_build_array(jsonb_build_object('table', 'company_settings', 'id', null, 'row_version', v_rv));
      v_sig_any := true;
    exception
      when sqlstate 'SY000' then
        v_rej := v_rej || jsonb_build_array(jsonb_build_object(
          'table', 'company_settings', 'id', null, 'reason', v_reason, 'detail', v_detail));
      when others then
        v_rej := v_rej || jsonb_build_array(jsonb_build_object(
          'table', 'company_settings', 'id', null, 'reason', 'invalid', 'detail', sqlerrm));
    end;
  end if;

  foreach v_table in array v_tables loop
    v_rows := v_payload -> 'tables' -> v_table;
    if v_rows is null or jsonb_array_length(v_rows) = 0 then
      continue;
    end if;

    select array_agg(a.attname::text) into v_cols
    from pg_catalog.pg_attribute a
    where a.attrelid = format('public.%I', v_table)::regclass and a.attnum > 0 and not a.attisdropped
      and a.attname <> 'sync_txid';

    for v_row in select e.value from jsonb_array_elements(v_rows) as e loop
      -- Her satır kendi alt işleminde: kısıt hatası yalnız bu satırı geri alır.
      begin
        v_id := null; v_reason := null; v_detail := null;
        v_new_number := null;
        v_ex_company := null; v_ex_order := null; v_ex_assignee := null;

        if jsonb_typeof(v_row) <> 'object' then
          v_reason := 'invalid'; v_detail := 'Satır nesne değil';
          raise exception 'reject' using errcode = 'SY000';
        end if;
        v_id := nullif(v_row ->> 'id', '')::uuid;
        if v_id is null then
          v_reason := 'invalid'; v_detail := 'id eksik';
          raise exception 'reject' using errcode = 'SY000';
        end if;

        -- Yetki ve mevcut satır denetimi (§3.4)
        if v_table in ('brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses', 'fabric_prices', 'variant_prices') then
          if not app.is_owner() then
            v_reason := 'permission'; v_detail := 'Katalogu yalnız yönetici değiştirir';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          execute format('select company_id from public.%I where id = $1', v_table) into v_ex_company using v_id;
          if v_ex_company is not null and v_ex_company <> v_company then
            v_reason := 'invalid'; v_detail := 'id başka bir firmaya ait';
            raise exception 'reject' using errcode = 'SY000';
          end if;

        elsif v_table = 'customers' then
          execute format('select company_id from public.%I where id = $1', v_table) into v_ex_company using v_id;
          if v_ex_company is not null and not app.my_customer(v_id) then
            v_reason := 'not_visible'; v_detail := 'Müşteri bu hesaba görünmüyor';
            raise exception 'reject' using errcode = 'SY000';
          end if;

        elsif v_table = 'orders' then
          select o.company_id, o.assignee_id into v_ex_company, v_ex_assignee from public.orders o where o.id = v_id;
          if v_ex_company is not null and (v_ex_company <> v_company or v_ex_assignee is distinct from v_member) then
            v_reason := 'not_assignee'; v_detail := 'Siparişin sorumlusu bu hesap değil';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          v_holder := app.edit_hold_conflict(v_id, v_client);
          if v_holder is not null then
            v_reason := 'edit_held'; v_detail := v_holder || ' düzenliyor';
            raise exception 'reject' using errcode = 'SY000';
          end if;

        else
          -- sipariş altındakiler, sipariş fiyatları, ödemeler, sözleşme
          execute format('select company_id, order_id from public.%I where id = $1', v_table)
            into v_ex_company, v_ex_order using v_id;
          v_in_order := nullif(v_row ->> 'order_id', '')::uuid;
          v_ord := coalesce(v_ex_order, v_in_order);
          if v_ord is null then
            v_reason := 'invalid'; v_detail := 'order_id eksik';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          v_oc := null; v_oa := null;
          select o.company_id, o.assignee_id into v_oc, v_oa from public.orders o where o.id = v_ord;
          if v_oc is null then
            v_reason := 'invalid'; v_detail := 'Sipariş bulunamadı';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          if v_oc <> v_company or v_oa is distinct from v_member then
            v_reason := 'not_assignee'; v_detail := 'Siparişin sorumlusu bu hesap değil';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          if v_ex_order is not null and v_in_order is not null and v_in_order <> v_ex_order then
            v_reason := 'invalid'; v_detail := 'order_id değiştirilemez';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          v_holder := app.edit_hold_conflict(v_ord, v_client);
          if v_holder is not null then
            v_reason := 'edit_held'; v_detail := v_holder || ' düzenliyor';
            raise exception 'reject' using errcode = 'SY000';
          end if;
        end if;

        -- Sunucu alanları yok sayılır; yenilerini sunucu koyar.
        v_r2 := (v_row - c_server_keys) || jsonb_build_object('company_id', v_company);
        if v_table = 'customers' then
          v_r2 := v_r2 || jsonb_build_object('created_by', v_member);
        elsif v_table = 'orders' then
          v_r2 := v_r2 || jsonb_build_object('created_by', v_member, 'assignee_id', v_member);
          if v_ex_company is not null then
            -- D2 §2b: var olan siparişin numarası değişmez; bulutta duran korunur.
            select o.number into v_ex_number from public.orders o where o.id = v_id;
            v_r2 := v_r2 || jsonb_build_object('number', v_ex_number);
          else
            -- D2 §2b: yeni sipariş. Sayaç satırı kilitlenir: eşzamanlı iki yeni sipariş sıraya girer,
            -- ikincisi birincinin işlenmiş numarasını görür.
            insert into public.order_number_counters (company_id) values (v_company)
            on conflict (company_id) do nothing;
            perform 1 from public.order_number_counters c where c.company_id = v_company for update;
          end if;
          if v_ex_company is null and exists (
            select 1 from public.orders o
            where o.company_id = v_company and o.number = nullif(v_r2 ->> 'number', '')::int) then
            -- numara başka siparişte: sayaçtan sıradaki (reserve_order_numbers deseni).
            loop
              update public.order_number_counters c
                 set next_number = c.next_number + 1
               where c.company_id = v_company
              returning c.next_number - 1 into v_next;
              exit when not exists (
                select 1 from public.orders o where o.company_id = v_company and o.number = v_next);
            end loop;
            v_new_number := v_next;
            v_r2 := v_r2 || jsonb_build_object('number', v_new_number);
          end if;
        end if;

        select string_agg(format('%I', c), ', ' order by c),
               -- güncellemede değişmeyenler: kimlik, firma, sipariş bağı, oluşturan, sorumlu
               string_agg(format('%1$I = excluded.%1$I', c), ', ' order by c)
                 filter (where c not in ('id', 'company_id', 'order_id', 'created_by', 'assignee_id'))
          into v_ins, v_set
        from unnest(v_cols) as c
        where v_r2 ? c;

        if v_ex_company is not null then
          -- D2e: bulutta o id'li satır VAR: yalnız yükte gelen sütunlar güncellenir (kısmi satır olur; insert
          -- yolundaki NOT NULL denetimi eksik sütunda satırı düşürürdü). Değişmeyenler: kimlik, firma, sipariş
          -- bağı, oluşturan, sorumlu. Damgalar (row_version, sync_txid, updated_*) UPDATE tetikleyicisinden gelir.
          select string_agg(format('%I', c), ', ' order by c)
            into v_upd
          from unnest(v_cols) as c
          where v_r2 ? c and c not in ('id', 'company_id', 'order_id', 'created_by', 'assignee_id');
          execute format(
            'update public.%1$I as tgt set %2$s where tgt.id = $2 and tgt.company_id = $3 returning tgt.row_version',
            v_table,
            case when v_upd is null then 'deleted = tgt.deleted'
                 else format('(%1$s) = (select %1$s from jsonb_populate_record(null::public.%2$I, $1))', v_upd, v_table) end)
          into v_rv using v_r2, v_id, v_company;
          -- İkinci kat savunma: satır bu firmada değilse sessizce kabul edilmez.
          if v_rv is null then
            v_reason := 'invalid'; v_detail := 'id başka bir firmaya ait';
            raise exception 'reject' using errcode = 'SY000';
          end if;
        else
          execute format(
            'insert into public.%1$I as tgt (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1) where true '
            'on conflict (id) do update set %3$s returning tgt.row_version',
            v_table, v_ins, coalesce(v_set, 'id = excluded.id'))
          into v_rv using v_r2;
        end if;

        -- D1 §1c: tamamlanan, iptal edilen ya da silinen siparişin tutuşu düşer (BE: cancelled_at dolu).
        if v_table = 'orders'
           and (nullif(v_r2 ->> 'locked_at', '') is not null
                or nullif(v_r2 ->> 'cancelled_at', '') is not null
                or coalesce((v_r2 ->> 'deleted')::boolean, false)) then
          delete from public.order_edit_holds where order_id = v_id;
        end if;

        -- B1: sinyal için etkilenen sipariş (yalnız kabul edilen satırlar).
        v_sig_any := true;
        if v_table = 'orders' then
          v_sig_orders := v_sig_orders || v_id;
        elsif v_table not in ('brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
                              'fabric_prices', 'variant_prices', 'customers') then
          v_sig_orders := v_sig_orders || v_ord;
        end if;

        v_acc := v_acc || jsonb_build_array(
          jsonb_build_object('table', v_table, 'id', v_id, 'row_version', v_rv)
          || case when v_new_number is not null then jsonb_build_object('number', v_new_number) else '{}'::jsonb end);
      exception
        when sqlstate 'SY000' then
          v_rej := v_rej || jsonb_build_array(jsonb_build_object(
            'table', v_table, 'id', v_id, 'reason', v_reason, 'detail', v_detail));
        when others then
          v_rej := v_rej || jsonb_build_array(jsonb_build_object(
            'table', v_table, 'id', v_id, 'reason', 'invalid', 'detail', sqlerrm));
      end;
    end loop;
  end loop;

  -- B1: yazım bittikten sonra tek "değişti" sinyali; hiçbir şey kabul edilmediyse atılmaz.
  -- Sinyal hatası yazımı geri almaz (yardımcı kendi içinde yakalar).
  if v_sig_any then
    perform app.signal_company_change(v_company, 'data', v_sig_orders, v_client);
  end if;

  return jsonb_build_object('accepted', v_acc, 'rejected', v_rej, 'server_now', to_jsonb(now()));
end;
$$;
