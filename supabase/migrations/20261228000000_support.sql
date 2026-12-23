-- Web Destek talepleri + Duyuru (DT1). Contract: contracts/WEB_DESTEK_CONTRACT.md §1.
-- Yalniz ekleme. Tek istisna (§1.4): notifications tekilligine ref_id eklenir; bu yuzden app.generate_notifications
-- son haliyle (20261226000000) create or replace edilir, yalniz on conflict hedefi degisir.
-- sync_push, sync_pull, surum kapisi ve mevcut imzalar degismez.
-- Vault adlari (degerleri sahibi panelden girer, repoda yoktur): resend_api_key, admin_notify_email,
-- istege bagli resend_api_url (yalniz yerel deneme).
-- Hata kodlari (SQLSTATE): PY401 not_authenticated, PY403 forbidden, PY404 not_found, PY422 invalid_input,
-- PY429 too_many.

-- pg_net kurulunca Supabase `net` semasini anon/authenticated'a acar ve postgres bunu geri alamaz (yetkiyi
-- supabase_admin verir). Istemci yolu PostgREST'tir ve yalniz public/graphql_public semalarini gosterir;
-- public'te net'e ya da vault'a acilan bir fonksiyon yoktur (pgTAP denetler).
create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- 1.1 Tablolar. RLS acik, politika ve grant yok; erisim yalniz asagidaki RPC'lerle.
-- ---------------------------------------------------------------------------
create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  no bigint generated always as identity unique,
  company_id uuid not null references public.companies (id),
  member_id uuid not null references public.members (id) on delete cascade,
  category text not null check (category in ('tablet', 'panel', 'billing', 'suggestion', 'other')),
  subject text not null check (length(subject) between 3 and 120),
  status text not null default 'waiting' check (status in ('waiting', 'answered', 'closed')),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default clock_timestamp(),
  closed_at timestamptz
);
create index support_requests_company_idx on public.support_requests (company_id, created_at desc);
create index support_requests_member_idx on public.support_requests (member_id);
create index support_requests_status_idx on public.support_requests (status, last_message_at);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.support_requests (id) on delete cascade,
  author text not null check (author in ('customer', 'admin')),
  author_id uuid references auth.users (id) on delete set null,
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default clock_timestamp()
);
create index support_messages_request_idx on public.support_messages (request_id, created_at);
create index support_messages_author_idx on public.support_messages (author_id);

-- first_attempt_at: 23 saat siniri (Idempotency-Key penceresi) ilk denemeden sayilir; anahtar yokken bekleyen
-- satirin suresi islemez. Istek yoldayken next_attempt_at yanit bekleme sinirini tutar.
create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.support_messages (id) on delete cascade,
  kind text not null check (kind in ('support_admin', 'support_reply')),
  attempts int not null default 0,
  net_request_id bigint,
  first_attempt_at timestamptz,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  failed_at timestamptz,
  last_error text check (length(last_error) <= 40)
);
create index email_outbox_message_idx on public.email_outbox (message_id);
create index email_outbox_pending_idx on public.email_outbox (next_attempt_at)
  where sent_at is null and failed_at is null;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 3 and 100),
  body text not null check (length(body) between 5 and 1000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  recipient_count int not null default 0
);

alter table public.support_requests enable row level security;
alter table public.support_messages enable row level security;
alter table public.email_outbox enable row level security;
alter table public.announcements enable row level security;
revoke all on public.support_requests, public.support_messages, public.email_outbox, public.announcements
from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1.4 Bildirimler: iki yeni tur + ref_id (talep ya da duyuru kimligi).
-- ---------------------------------------------------------------------------
alter table public.notifications add column ref_id uuid;
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('delivery_due', 'items_missing', 'subscription_expiring', 'subscription_expired', 'support_reply', 'announcement'));
alter table public.notifications drop constraint notifications_member_id_kind_order_id_ref_date_key;
alter table public.notifications
  add constraint notifications_unique unique nulls not distinct (member_id, kind, order_id, ref_date, ref_id);
create index notifications_ref_id_idx on public.notifications (ref_id) where ref_id is not null;

-- app.generate_notifications: 20261226000000 govdesi aynen; YALNIZ on conflict hedefi degisti.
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

create or replace function public.notifications_list()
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
          select n.id, n.kind, n.order_id, n.ref_id, n.title, n.body, n.created_at, n.read_at
          from public.notifications n
          where n.member_id = v_member
          order by n.created_at desc, n.id desc
          limit 50
        ) t), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- 1.5 E-posta. Gorunum supabase/notify/notify.mjs ile ayni.
-- ---------------------------------------------------------------------------
-- Tek kacis yardimcisi: HTML ozel karakterleri + satir sonlari.
create function app.email_html(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(
    replace(replace(replace(replace(replace(replace(replace(
      coalesce(p_text, ''),
      '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;'),
      E'\r\n', E'\n'), E'\r', E'\n'),
    E'\n', '<br>')
$$;

-- p_lines: basligin altindaki kisa satirlar (duz metin); p_message: yazisma metni.
create function app.support_email(
  p_title text, p_lines text[], p_message text, p_button text, p_url text, p_note text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'html',
      '<!doctype html>' || E'\n' ||
      '<html lang="tr">' || E'\n' ||
      '  <body style="margin:0;padding:24px;background:#f8fafa;font-family:Arial,Helvetica,sans-serif;color:#14201f;">' || E'\n' ||
      '    <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #d6dcde;border-radius:10px;padding:32px;">' || E'\n' ||
      '      <h1 style="margin:0 0 16px;font-size:22px;color:#16304e;">' || app.email_html(p_title) || '</h1>' || E'\n' ||
      coalesce((
        select string_agg(
          '      <p style="margin:0 0 4px;font-size:15px;line-height:1.5;">' || app.email_html(l.line) || '</p>',
          E'\n' order by l.n) || E'\n'
        from unnest(p_lines) with ordinality as l(line, n)), '') ||
      '      <p style="margin:16px 0;font-size:15px;line-height:1.5;word-break:break-word;">' || app.email_html(p_message) || '</p>' || E'\n' ||
      '      <p style="margin:24px 0;">' || E'\n' ||
      '        <a href="' || app.email_html(p_url) || '" style="display:inline-block;background:#16304e;color:#f8fafa;text-decoration:none;font-size:15px;font-weight:bold;padding:12px 24px;border-radius:8px;">' || app.email_html(p_button) || '</a>' || E'\n' ||
      '      </p>' || E'\n' ||
      coalesce('      <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#5b6b70;">' || app.email_html(p_note) || '</p>' || E'\n', '') ||
      '      <p style="margin:0;font-size:15px;color:#16304e;font-weight:bold;">Perde Studio</p>' || E'\n' ||
      '    </div>' || E'\n' ||
      '  </body>' || E'\n' ||
      '</html>' || E'\n',
    'text',
      concat_ws(E'\n',
        array_to_string(p_lines, E'\n'), '', p_message, '', p_button || ': ' || p_url,
        p_note, '', 'Perde Studio'))
$$;

create function app.secret(p_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(s.decrypted_secret, E' \t\r\n'), '') from vault.decrypted_secrets s where s.name = p_name;
$$;

-- Tek satiri pg_net kuyruguna koyar (istek commit'ten sonra gider). Anahtar ya da yonetici adresi yoksa
-- deneme sayilmaz, satir bekler. Hata metni log'a ve tabloya yazilmaz (adres icerebilir).
create function app.send_outbox_email(p_id uuid, p_now timestamptz default now())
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

-- Zamanlayici isi: yanitlari isler, hata ya da 5 dakikada yanit yoksa artan aralikla yeniden dener,
-- ilk denemeden 23 saat sonra vazgecer. p_now yalniz test icindir.
create function app.process_email_outbox(p_now timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_response record;
  v_found boolean;
  v_next timestamptz;
begin
  if not exists (select 1 from public.email_outbox o where o.sent_at is null and o.failed_at is null) then
    return;
  end if;

  for r in
    select o.id, o.attempts, o.net_request_id, o.first_attempt_at, o.next_attempt_at
    from public.email_outbox o
    where o.sent_at is null and o.failed_at is null
    order by o.next_attempt_at, o.id
    limit 100
    for update skip locked
  loop
    v_next := r.next_attempt_at;

    if r.net_request_id is not null then
      select h.status_code, h.timed_out into v_response from net._http_response h where h.id = r.net_request_id;
      v_found := found;
      if v_found and v_response.status_code between 200 and 299 then
        update public.email_outbox set sent_at = p_now, last_error = null where id = r.id;
        continue;
      end if;
      if not v_found and p_now < r.next_attempt_at then
        continue;
      end if;
      v_next := p_now + make_interval(mins => least(power(2, least(r.attempts, 7))::int, 120));
      update public.email_outbox
      set net_request_id = null,
          next_attempt_at = v_next,
          last_error = case
            when not v_found then 'no_response'
            when v_response.timed_out then 'timeout'
            when v_response.status_code is not null then 'http_' || v_response.status_code
            else 'send_error' end
      where id = r.id;
    end if;

    if p_now >= r.first_attempt_at + interval '23 hours' then
      update public.email_outbox set failed_at = p_now where id = r.id;
    elsif p_now >= v_next then
      perform app.send_outbox_email(r.id, p_now);
    end if;
  end loop;
end;
$$;

select cron.schedule('support-email-outbox', '*/2 * * * *', 'select app.process_email_outbox()');

-- Kuyruga yaz + hemen dene. Gonderim hatasi mesaj yazimini asla geri almaz.
create function app.queue_support_email(p_message uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  begin
    insert into public.email_outbox (message_id, kind) values (p_message, p_kind) returning id into v_id;
    perform app.send_outbox_email(v_id);
  exception when others then
    raise warning 'queue_support_email: %', sqlstate;
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- Ortak yardimcilar
-- ---------------------------------------------------------------------------
-- Uzun metin: satir sonlari '\n', bas ve sondaki bosluklar kirpilir.
create function app.clean_text(p_text text, p_min int, p_max int)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text := btrim(replace(replace(coalesce(p_text, ''), E'\r\n', E'\n'), E'\r', E'\n'), E' \t\n');
begin
  if length(v_text) < p_min or length(v_text) > p_max then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;
  return v_text;
end;
$$;

-- Tek satirlik metin (konu, baslik): e-posta konusunda satir sonu olamaz.
create function app.clean_line(p_text text, p_min int, p_max int)
returns text
language sql
immutable
set search_path = ''
as $$
  select app.clean_text(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'), p_min, p_max);
$$;

-- Cagiran aktif firma uyesi mi; firma kimligini doner. Abonelik durumuna bakilmaz.
create function app.support_company()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  if app.current_member_id() is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  v_company := app.current_company_id();
  if v_company is null then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  return v_company;
end;
$$;

create function app.require_system_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
end;
$$;

-- Saatte 30 firma mesaji. Kilit, es zamanli cagrilarin siniri asmasini engeller (islem sonunda birakilir).
create function app.support_limit(p_company uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('support:' || p_company::text, 0));
  if (select count(*)
      from public.support_messages m
      join public.support_requests r on r.id = m.request_id
      where r.company_id = p_company and m.author = 'customer' and m.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_many' using errcode = 'PY429';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1.2 Firma RPC'leri
-- ---------------------------------------------------------------------------
create function public.support_create(p_category text, p_subject text, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.support_company();
  v_member uuid := app.current_member_id();
  v_subject text;
  v_body text;
  v_request uuid;
  v_message uuid;
begin
  if p_category is null or p_category not in ('tablet', 'panel', 'billing', 'suggestion', 'other') then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;
  v_subject := app.clean_line(p_subject, 3, 120);
  v_body := app.clean_text(p_body, 5, 5000);

  perform app.support_limit(v_company);
  if (select count(*) from public.support_requests r
      where r.company_id = v_company and r.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'too_many' using errcode = 'PY429';
  end if;

  insert into public.support_requests (company_id, member_id, category, subject)
  values (v_company, v_member, p_category, v_subject)
  returning id into v_request;
  insert into public.support_messages (request_id, author, author_id, body)
  values (v_request, 'customer', v_member, v_body)
  returning id into v_message;

  perform app.queue_support_email(v_message, 'support_admin');
  return v_request;
end;
$$;

create function public.support_reply(p_request uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.support_company();
  v_body text;
  v_message uuid;
begin
  perform 1 from public.support_requests r where r.id = p_request and r.company_id = v_company for update;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  v_body := app.clean_text(p_body, 1, 5000);
  perform app.support_limit(v_company);

  insert into public.support_messages (request_id, author, author_id, body)
  values (p_request, 'customer', app.current_member_id(), v_body)
  returning id into v_message;
  update public.support_requests
  set status = 'waiting', closed_at = null, last_message_at = clock_timestamp()
  where id = p_request;

  perform app.queue_support_email(v_message, 'support_admin');
  return v_message;
end;
$$;

create function public.support_close(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.support_company();
begin
  update public.support_requests r
  set status = 'closed', closed_at = coalesce(r.closed_at, now())
  where r.id = p_request and r.company_id = v_company;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
end;
$$;

create function public.support_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.support_company();
begin
  return coalesce((
    select jsonb_agg(to_jsonb(t) order by t.last_message_at desc, t.no desc)
    from (
      select r.id, r.no, r.category, r.subject, r.status, r.created_at, r.last_message_at, r.closed_at
      from public.support_requests r
      where r.company_id = v_company
      order by r.last_message_at desc, r.no desc
      limit 200
    ) t), '[]'::jsonb);
end;
$$;

create function public.support_get(p_request uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.support_company();
  v_result jsonb;
begin
  select jsonb_build_object(
    'id', r.id, 'no', r.no, 'category', r.category, 'subject', r.subject, 'status', r.status,
    'created_at', r.created_at, 'last_message_at', r.last_message_at, 'closed_at', r.closed_at,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'author', m.author, 'body', m.body, 'created_at', m.created_at)
                       order by m.created_at, m.id)
      from public.support_messages m where m.request_id = r.id), '[]'::jsonb))
  into v_result
  from public.support_requests r
  where r.id = p_request and r.company_id = v_company;

  if v_result is null then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  return v_result;
end;
$$;

-- Cagiranin bu talebe ait bildirimlerini okundu yapar; kalan okunmamis sayisini doner.
create function public.support_mark_seen(p_request uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.support_company();
  v_member uuid := app.current_member_id();
begin
  perform 1 from public.support_requests r where r.id = p_request and r.company_id = v_company;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  update public.notifications n
  set read_at = now()
  where n.member_id = v_member and n.kind = 'support_reply' and n.ref_id = p_request and n.read_at is null;
  return (select count(*)::int from public.notifications n where n.member_id = v_member and n.read_at is null);
end;
$$;

-- ---------------------------------------------------------------------------
-- 1.3 Yonetici RPC'leri
-- ---------------------------------------------------------------------------
create function public.admin_support_list(p_status text default 'open', p_page int default 1)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_page int := greatest(coalesce(p_page, 1), 1);
begin
  perform app.require_system_admin();
  if p_status is null or p_status not in ('open', 'answered', 'closed', 'all') then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;
  v_status := case p_status when 'open' then 'waiting' when 'all' then null else p_status end;

  return jsonb_build_object(
    'total', (select count(*) from public.support_requests r where v_status is null or r.status = v_status),
    'page', v_page,
    'page_size', 50,
    'items', coalesce((
      select jsonb_agg(to_jsonb(t) - 'ord' order by t.ord)
      from (
        select r.id, r.no, r.company_id, s.name as company_name, r.category, r.subject, r.status,
               r.created_at, r.last_message_at,
               -- Bekleyenler en eski ustte, digerleri en yeni ustte.
               row_number() over (order by
                 (r.status = 'waiting') desc,
                 case when r.status = 'waiting' then r.last_message_at end,
                 r.last_message_at desc, r.no) as ord
        from public.support_requests r
        left join public.company_settings s on s.company_id = r.company_id
        where v_status is null or r.status = v_status
        order by ord
        limit 50 offset (v_page - 1) * 50::bigint
      ) t), '[]'::jsonb));
end;
$$;

create function public.admin_support_waiting_count()
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  return (select count(*)::int from public.support_requests r where r.status = 'waiting');
end;
$$;

create function public.admin_support_get(p_request uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  perform app.require_system_admin();

  select jsonb_build_object(
    'id', r.id, 'no', r.no, 'category', r.category, 'subject', r.subject, 'status', r.status,
    'created_at', r.created_at, 'last_message_at', r.last_message_at, 'closed_at', r.closed_at,
    'member_name', (select x.full_name from public.members x where x.id = r.member_id),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'author', m.author, 'body', m.body, 'created_at', m.created_at,
        'email_status', (
          select case when o.sent_at is not null then 'sent' when o.failed_at is not null then 'failed'
                      else 'pending' end
          from public.email_outbox o where o.message_id = m.id limit 1))
        order by m.created_at, m.id)
      from public.support_messages m where m.request_id = r.id), '[]'::jsonb),
    'company', jsonb_build_object(
      'id', c.id,
      'name', s.name,
      'owner_name', ow.full_name,
      'owner_email', u.email,
      'owner_phone', ow.phone,
      'plan_code', app.effective_plan(c.id),
      'subscription_ends_on', c.subscription_ends_on,
      'account_state', app.account_state(c.subscription_ends_on)),
    'device', (
      select jsonb_build_object(
        'app_version', d.app_version, 'app_build', d.app_build, 'device_model', d.device_model,
        'last_seen_at', d.last_seen_at)
      from public.client_devices d
      where d.company_id = r.company_id
      order by d.last_seen_at desc, d.client_id
      limit 1))
  into v_result
  from public.support_requests r
  join public.companies c on c.id = r.company_id
  left join public.company_settings s on s.company_id = c.id
  left join public.members ow on ow.company_id = c.id and ow.role = 'owner'
  left join auth.users u on u.id = ow.id
  where r.id = p_request;

  if v_result is null then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  return v_result;
end;
$$;

create function public.admin_support_reply(p_request uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.support_requests%rowtype;
  v_body text;
  v_message uuid;
begin
  perform app.require_system_admin();
  select * into v_req from public.support_requests r where r.id = p_request for update;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  v_body := app.clean_text(p_body, 1, 5000);

  insert into public.support_messages (request_id, author, author_id, body)
  values (p_request, 'admin', app.current_member_id(), v_body)
  returning id into v_message;
  update public.support_requests
  set status = 'answered', closed_at = null, last_message_at = clock_timestamp()
  where id = p_request;

  -- Okunmamis cevap bildirimi varsa yenilenir; yoksa eklenir (ayni gun okunmus satir yeniden okunmamis olur).
  update public.notifications n
  set created_at = clock_timestamp(), body = v_req.subject
  where n.member_id = v_req.member_id and n.kind = 'support_reply' and n.ref_id = p_request and n.read_at is null;
  if not found then
    insert into public.notifications (company_id, member_id, kind, ref_date, ref_id, title, body, created_at)
    values (v_req.company_id, v_req.member_id, 'support_reply', app.istanbul_today(), p_request,
            'Destek talebiniz cevaplandı', v_req.subject, clock_timestamp())
    on conflict (member_id, kind, order_id, ref_date, ref_id)
      do update set created_at = excluded.created_at, read_at = null;
  end if;

  perform app.queue_support_email(v_message, 'support_reply');
  perform app.signal_company_change(v_req.company_id, 'notice', '{}', null);
  return v_message;
end;
$$;

create function public.admin_support_close(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  update public.support_requests r
  set status = 'closed', closed_at = coalesce(r.closed_at, now())
  where r.id = p_request;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
end;
$$;

create function public.admin_announce(p_title text, p_body text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_body text;
  v_id uuid;
  v_count int;
  v_companies uuid[];
  v_company uuid;
begin
  perform app.require_system_admin();
  v_title := app.clean_line(p_title, 3, 100);
  v_body := app.clean_text(p_body, 5, 1000);

  insert into public.announcements (title, body, created_by)
  values (v_title, v_body, app.current_member_id())
  returning id into v_id;

  with inserted as (
    insert into public.notifications (company_id, member_id, kind, ref_date, ref_id, title, body, created_at)
    select m.company_id, m.id, 'announcement', app.istanbul_today(), v_id, v_title, v_body, clock_timestamp()
    from public.members m
    join public.companies c on c.id = m.company_id
    where m.role = 'owner' and m.active and c.deleted_at is null
    returning company_id
  )
  select count(*)::int, array_agg(distinct i.company_id) into v_count, v_companies from inserted i;

  update public.announcements set recipient_count = v_count where id = v_id;
  foreach v_company in array coalesce(v_companies, '{}'::uuid[]) loop
    perform app.signal_company_change(v_company, 'notice', '{}', null);
  end loop;
  return v_count;
end;
$$;

create function public.admin_announcements()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  return coalesce((
    select jsonb_agg(to_jsonb(t) order by t.created_at desc, t.id)
    from (
      select a.id, a.title, a.body, a.created_at, a.recipient_count
      from public.announcements a
      order by a.created_at desc, a.id
      limit 100
    ) t), '[]'::jsonb);
end;
$$;

create function public.admin_announcement_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_companies uuid[];
  v_company uuid;
begin
  perform app.require_system_admin();
  delete from public.announcements a where a.id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;

  with removed as (
    delete from public.notifications n where n.kind = 'announcement' and n.ref_id = p_id
    returning company_id
  )
  select array_agg(distinct r.company_id) into v_companies from removed r;
  foreach v_company in array coalesce(v_companies, '{}'::uuid[]) loop
    perform app.signal_company_change(v_company, 'notice', '{}', null);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Yetkiler: app yardimcilari API'ye kapali; public RPC'ler yalniz authenticated.
-- ---------------------------------------------------------------------------
revoke execute on function
  app.email_html(text),
  app.support_email(text, text[], text, text, text, text),
  app.secret(text),
  app.send_outbox_email(uuid, timestamptz),
  app.process_email_outbox(timestamptz),
  app.queue_support_email(uuid, text),
  app.clean_text(text, int, int),
  app.clean_line(text, int, int),
  app.support_company(),
  app.require_system_admin(),
  app.support_limit(uuid)
from public, anon, authenticated;

revoke execute on function
  public.support_create(text, text, text),
  public.support_reply(uuid, text),
  public.support_close(uuid),
  public.support_list(),
  public.support_get(uuid),
  public.support_mark_seen(uuid),
  public.admin_support_list(text, int),
  public.admin_support_waiting_count(),
  public.admin_support_get(uuid),
  public.admin_support_reply(uuid, text),
  public.admin_support_close(uuid),
  public.admin_announce(text, text),
  public.admin_announcements(),
  public.admin_announcement_delete(uuid)
from public, anon, authenticated;

grant execute on function
  public.support_create(text, text, text),
  public.support_reply(uuid, text),
  public.support_close(uuid),
  public.support_list(),
  public.support_get(uuid),
  public.support_mark_seen(uuid),
  public.admin_support_list(text, int),
  public.admin_support_waiting_count(),
  public.admin_support_get(uuid),
  public.admin_support_reply(uuid, text),
  public.admin_support_close(uuid),
  public.admin_announce(text, text),
  public.admin_announcements(),
  public.admin_announcement_delete(uuid)
to authenticated;
