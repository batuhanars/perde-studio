-- Anlik bildirim (SD3): bildirim satiri olusunca firmanin telefonlarina/tabletlerine web push gider.
-- Yalniz ekleme: iki tablo, notifications.pushed_at (null olabilir), bir tetik ve RPC'ler. Mevcut ureticiler degismez.
-- Yol: notifications tetigi -> pg_net -> supabase/functions/push -> push_claim -> Google/Apple/Mozilla.
-- Hata kodlari (SQLSTATE): PY400 invalid, PY401 not_authenticated, PY403 forbidden.

-- ---------------------------------------------------------------------------
-- 1. Tablolar. RLS acik, politika ve grant yok; erisim yalniz asagidaki RPC'lerle.
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create index push_subscriptions_member_idx on public.push_subscriptions (member_id, seen_at desc);

-- Tek satir. Imza anahtarini islev ilk cagrida kendisi uretir; hicbir yere elle girilmez. function_url bos oldugu
-- surece hicbir istek cikmaz (yerel, prova).
create table public.push_config (
  only_row boolean primary key default true check (only_row),
  function_url text,
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  public_key text,
  private_key text
);
insert into public.push_config default values;

alter table public.push_subscriptions enable row level security;
alter table public.push_config enable row level security;
revoke all on public.push_subscriptions, public.push_config from anon, authenticated, service_role;

alter table public.notifications add column pushed_at timestamptz;

-- ---------------------------------------------------------------------------
-- 2. Gonderilecekler: son 1 saatte olusan (ya da yenilenen), okunmamis, cihazi olan aktif uyenin bildirimi.
-- ---------------------------------------------------------------------------
create function app.push_pending()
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
    and exists (select 1 from public.push_subscriptions s where s.member_id = n.member_id)
$$;

create function app.push_call()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select c.function_url, c.secret into v_url, v_secret from public.push_config c;
  if v_url is null then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 20000);
end;
$$;

-- Gonderim hatasi bildirimin kendisini asla engellemez.
create function app.push_after_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from app.push_pending()) then
    perform app.push_call();
  end if;
  return null;
exception when others then
  raise warning 'push: %', sqlerrm;
  return null;
end;
$$;

create trigger notifications_push
after insert or update of created_at on public.notifications
for each statement execute function app.push_after_notification();

-- Kurulum (bir kez, SQL Editor): select app.push_setup('https://<proje>.supabase.co/functions/v1/push');
-- Islevi hemen cagirir, islev imza anahtarini uretir.
create function app.push_setup(p_url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.push_config set function_url = p_url;
  perform app.push_call();
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Islevin RPC'leri (yalniz service_role + ortak sir).
-- ---------------------------------------------------------------------------
create function app.push_check(p_secret text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.push_config c where c.secret = p_secret) then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
end;
$$;

-- Var olan anahtar degismez: degisirse butun cihazlarin kaydi gecersiz olur.
create function public.push_keys(p_secret text, p_public text default null, p_private text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.push_check(p_secret);
  if p_public is not null and p_private is not null then
    update public.push_config set public_key = p_public, private_key = p_private where public_key is null;
  end if;
  return (select jsonb_build_object('public_key', c.public_key, 'private_key', c.private_key)
          from public.push_config c);
end;
$$;

-- Satirlari gonderildi isaretleyip doner: ayni anda iki cagri ayni bildirimi iki kez gondermez.
create function public.push_claim(p_secret text)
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
    returning n.id, n.member_id, n.kind, n.order_id, n.ref_id, n.title, n.body
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'order_id', c.order_id, 'ref_id', c.ref_id, 'title', c.title, 'body', c.body,
    'devices', (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
                from public.push_subscriptions s where s.member_id = c.member_id))), '[]'::jsonb)
  into v_result
  from claimed c;
  return v_result;
end;
$$;

-- Cihaz bildirimi kapatmis ya da uygulamayi silmis (404 / 410).
create function public.push_forget(p_secret text, p_endpoints text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.push_check(p_secret);
  delete from public.push_subscriptions s where s.endpoint = any (p_endpoints);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Panelin RPC'leri.
-- ---------------------------------------------------------------------------
-- null: sunucu henuz kurulmadi, panel anahtari gostermez.
create function public.push_public_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.public_key from public.push_config c where c.function_url is not null
$$;

create function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text)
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
  -- Adresi istemci verir ve sunucu oraya istek atar: yalniz bilinen bildirim servisleri.
  if p_endpoint is null or length(p_endpoint) > 1000
     or p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'
     or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{80,100}$'
     or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{16,40}$' then
    raise exception 'invalid' using errcode = 'PY400';
  end if;

  -- Ayni cihazda baska hesap acildiysa kayit yeni hesaba gecer.
  insert into public.push_subscriptions (member_id, endpoint, p256dh, auth)
  values (v_member, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set member_id = excluded.member_id, p256dh = excluded.p256dh, auth = excluded.auth, seen_at = now();

  delete from public.push_subscriptions s
  where s.member_id = v_member and s.id not in (
    select k.id from public.push_subscriptions k where k.member_id = v_member
    order by k.seen_at desc, k.id limit 10);
end;
$$;

create function public.push_unsubscribe(p_endpoint text)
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
  delete from public.push_subscriptions s where s.endpoint = p_endpoint and s.member_id = v_member;
end;
$$;

revoke execute on function
  app.push_pending(), app.push_call(), app.push_after_notification(), app.push_setup(text), app.push_check(text),
  public.push_keys(text, text, text), public.push_claim(text), public.push_forget(text, text[]),
  public.push_public_key(), public.push_subscribe(text, text, text), public.push_unsubscribe(text)
from public, anon, authenticated, service_role;

grant execute on function
  public.push_keys(text, text, text), public.push_claim(text), public.push_forget(text, text[])
to service_role;

grant execute on function
  public.push_public_key(), public.push_subscribe(text, text, text), public.push_unsubscribe(text)
to authenticated;
