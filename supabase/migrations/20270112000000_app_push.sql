-- Uygulamaya (telefon ve tablet) anlik bildirim (FCM), contract ANDROID_TELEFON §6g. Yalniz ekleme.
-- Metinde musteri adi, telefon, adres, not YOKTUR: yapisal alanlardan uretilir.

-- ---------------------------------------------------------------------------
-- 1. Uygulama cihazlari. Istemciye kapali; yalniz asagidaki RPC'ler yazar.
-- ---------------------------------------------------------------------------
create table public.app_push_devices (
  token text primary key,
  member_id uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create index app_push_devices_member_idx on public.app_push_devices (member_id, seen_at desc);

alter table public.app_push_devices enable row level security;
revoke all on public.app_push_devices from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Adsiz metin. Uygulamaya gitmeyen turde (abonelik, taninmayan) satir donmez.
-- ---------------------------------------------------------------------------
create function app.push_app_kind(p_kind text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_kind in ('delivery_due', 'items_missing', 'delivery_overdue', 'agenda_today',
                    'appointment_soon', 'support_reply', 'announcement')
$$;

create function app.push_app_text(p_id uuid)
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

-- ---------------------------------------------------------------------------
-- 3. Bekleyenler ve gonderim listesi: web alanlari aynen, uygulama alanlari ek.
-- ---------------------------------------------------------------------------
create or replace function app.push_pending()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select n.id
  from public.notifications n
  join public.members m on m.id = n.member_id and m.active
  where n.read_at is null
    and n.created_at > now() - interval '1 hour'
    and (n.pushed_at is null or n.pushed_at < n.created_at)
    and (exists (select 1 from public.push_subscriptions s where s.member_id = n.member_id)
      or (app.push_app_kind(n.kind)
          and exists (select 1 from public.app_push_devices d where d.member_id = n.member_id)))
$$;

create or replace function public.push_claim(p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  perform app.push_check(p_secret);
  with locked as (
    select n.id from public.notifications n
    where n.id in (select app.push_pending())
    order by n.created_at
    limit 500
    for update skip locked
  ),
  claimed as (
    update public.notifications n set pushed_at = clock_timestamp()
    from locked l
    where n.id = l.id
    returning n.id, n.member_id, n.kind, n.order_id, n.ref_id, n.ref_date, n.title, n.body
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'order_id', c.order_id, 'ref_id', c.ref_id, 'title', c.title, 'body', c.body,
    'ref_date', c.ref_date,
    'devices', (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
                from public.push_subscriptions s where s.member_id = c.member_id),
    'app_devices', case when app.push_app_kind(c.kind)
      then coalesce((select jsonb_agg(d.token) from public.app_push_devices d where d.member_id = c.member_id), '[]'::jsonb)
      else '[]'::jsonb end,
    'app_title', t.title,
    'app_body', t.body)), '[]'::jsonb)
  into v_result
  from claimed c
  left join lateral app.push_app_text(c.id) t on true;
  return v_result;
end;
$$;

-- FCM "kayit artik yok" (UNREGISTERED) dedi.
create function public.push_app_forget(p_secret text, p_tokens text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.push_check(p_secret);
  delete from public.app_push_devices d where d.token = any (p_tokens);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Uygulamanin RPC'leri. Yetki kurali push_subscribe ile ayni.
-- ---------------------------------------------------------------------------
create function public.push_app_subscribe(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
begin
  if v_member is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  if app.current_company_id() is null then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  -- Postgres duzenli ifadesinde tekrar siniri 255: uzunluk ayri denetlenir.
  if p_token is null or length(p_token) not between 20 and 4096 or p_token !~ '^[A-Za-z0-9_:.-]+$' then
    raise exception 'invalid' using errcode = 'PY400';
  end if;

  -- Ayni cihazda baska hesap acildiysa kayit yeni hesaba gecer.
  insert into public.app_push_devices (token, member_id, seen_at)
  values (p_token, v_member, clock_timestamp())
  on conflict (token) do update set member_id = excluded.member_id, seen_at = excluded.seen_at;

  delete from public.app_push_devices d
  where d.member_id = v_member and d.token not in (
    select k.token from public.app_push_devices k where k.member_id = v_member
    order by k.seen_at desc, k.token limit 10);
end;
$$;

create function public.push_app_unsubscribe(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
begin
  if v_member is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  delete from public.app_push_devices d where d.token = p_token and d.member_id = v_member;
end;
$$;

revoke execute on function
  app.push_app_kind(text), app.push_app_text(uuid), app.push_pending(),
  public.push_app_forget(text, text[]), public.push_app_subscribe(text), public.push_app_unsubscribe(text)
from public, anon, authenticated, service_role;
grant execute on function public.push_app_forget(text, text[]) to service_role;
grant execute on function public.push_app_subscribe(text), public.push_app_unsubscribe(text) to authenticated;
