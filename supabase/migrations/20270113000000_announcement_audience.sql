-- Duyuru: alici secimi ve okundu bilgisi (DS1). Contract: contracts/DUYURU_SECIM_CONTRACT.md.
-- Yalniz ekleme. admin_announce(text, text) ve admin_announcements ayni imzayla yenilenir; admin_announcement_delete,
-- bildirim ureticileri, okuma RPC'leri ve anlik bildirim yolu degismez.
-- Hata kodlari (SQLSTATE): PY403 forbidden, PY404 not_found, PY422 invalid_input | no_recipients |
-- company_without_owner.

-- ---------------------------------------------------------------------------
-- 1. Sema. company_ids: 'only' icin secilen, 'except' icin haric tutulan firmalar.
-- ---------------------------------------------------------------------------
alter table public.announcements
  add column audience text not null default 'all' check (audience in ('all', 'only', 'except', 'test')),
  add column company_ids uuid[] not null default '{}';

-- Bildirimler 30 gunde silindigi icin okunma burada saklanir.
create table public.announcement_recipients (
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  read_at timestamptz,
  primary key (announcement_id, member_id)
);
create index announcement_recipients_company_idx on public.announcement_recipients (company_id);
create index announcement_recipients_member_idx on public.announcement_recipients (member_id);

alter table public.announcement_recipients enable row level security;
revoke all on public.announcement_recipients from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Okunma. Tetik tabloda oldugu icin read_at'i yazan her yolu kapsar. Trigger, doldurmadan once kurulur:
-- aradaki okuma kaybolmaz.
-- ---------------------------------------------------------------------------
create function app.announcement_read()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.announcement_recipients r
  set read_at = new.read_at
  where r.announcement_id = new.ref_id and r.member_id = new.member_id and r.read_at is null;
  return null;
end;
$$;

create trigger notifications_announcement_read
after update of read_at on public.notifications
for each row
when (new.kind = 'announcement' and old.read_at is null and new.read_at is not null)
execute function app.announcement_read();

-- Eldeki duyurular: yalniz bildirimi duran alicilar. Bildirimi silinmis olana satir yazilmaz (bilinmiyor).
create function app.backfill_announcement_recipients()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  insert into public.announcement_recipients (announcement_id, company_id, member_id, read_at)
  select a.id, n.company_id, n.member_id, n.read_at
  from public.notifications n
  join public.announcements a on a.id = n.ref_id
  join public.companies c on c.id = n.company_id and c.deleted_at is null
  where n.kind = 'announcement'
  on conflict (announcement_id, member_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

select app.backfill_announcement_recipients();

-- ---------------------------------------------------------------------------
-- 3. Gonderim
-- ---------------------------------------------------------------------------
-- p_id panelde uretilir: ayni kimlikle tekrar cagri yeni bildirim gondermez, ilk sonucu doner.
create function public.admin_announce(
  p_id uuid, p_title text, p_body text, p_audience text, p_company_ids uuid[] default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_body text;
  v_ids uuid[] := '{}';
  v_count int;
  v_companies uuid[];
  v_company uuid;
  v_first public.announcements%rowtype;
begin
  perform app.require_system_admin();
  if p_id is null then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;

  -- Tekrar: liste artik gecersiz olsa bile (firma silinmis) ilk sonuc doner.
  select * into v_first from public.announcements a where a.id = p_id;
  if found then
    return jsonb_build_object('sent', v_first.recipient_count, 'repeated', true, 'audience', v_first.audience);
  end if;

  v_title := app.clean_line(p_title, 3, 100);
  v_body := app.clean_text(p_body, 5, 1000);
  if p_audience is null or p_audience not in ('all', 'only', 'except', 'test') then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;

  if p_audience in ('only', 'except') then
    if coalesce(cardinality(p_company_ids), 0) = 0 or array_position(p_company_ids, null) is not null then
      raise exception 'invalid_input' using errcode = 'PY422';
    end if;
    select array_agg(distinct u.id) into v_ids from unnest(p_company_ids) as u(id);
    if exists (
      select 1 from unnest(v_ids) as u(id)
      where not exists (select 1 from public.companies c where c.id = u.id and c.deleted_at is null)) then
      raise exception 'not_found' using errcode = 'PY404';
    end if;
  elsif coalesce(cardinality(p_company_ids), 0) > 0 then
    -- Listeyle gelen 'all' panel hatasidir: herkese gitmesin.
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;

  -- Es zamanli ayni kimlik: ikinci cagri burada bekler, sonra ilk sonucu doner.
  insert into public.announcements (id, title, body, audience, company_ids, created_by)
  values (p_id, v_title, v_body, p_audience, v_ids, app.current_member_id())
  on conflict (id) do nothing;
  if not found then
    select * into v_first from public.announcements a where a.id = p_id;
    return jsonb_build_object('sent', v_first.recipient_count, 'repeated', true, 'audience', v_first.audience);
  end if;

  -- Bildirimler tek ifadede eklenir: anlik bildirim tetigi ifade basina bir kez calisir.
  with targets as (
    select m.company_id, m.id as member_id
    from public.members m
    join public.companies c on c.id = m.company_id
    where m.role = 'owner' and m.active and c.deleted_at is null
      and case p_audience
            when 'all' then true
            when 'only' then c.id = any (v_ids)
            when 'except' then c.id <> all (v_ids)
            else c.is_test
          end
  ),
  sent as (
    insert into public.notifications (company_id, member_id, kind, ref_date, ref_id, title, body, created_at)
    select t.company_id, t.member_id, 'announcement', app.istanbul_today(), p_id, v_title, v_body, clock_timestamp()
    from targets t
    returning company_id, member_id
  ),
  kept as (
    insert into public.announcement_recipients (announcement_id, company_id, member_id)
    select p_id, s.company_id, s.member_id from sent s
  )
  select count(distinct s.company_id)::int, array_agg(distinct s.company_id) into v_count, v_companies from sent s;

  -- Secilen firma sessizce atlanmaz.
  if p_audience = 'only' and v_count < cardinality(v_ids) then
    raise exception 'company_without_owner' using errcode = 'PY422';
  end if;
  if v_count = 0 then
    raise exception 'no_recipients' using errcode = 'PY422';
  end if;

  update public.announcements set recipient_count = v_count where id = p_id;
  foreach v_company in array v_companies loop
    perform app.signal_company_change(v_company, 'notice', '{}', null);
  end loop;
  return jsonb_build_object('sent', v_count, 'repeated', false, 'audience', p_audience);
end;
$$;

-- Eski panel (yayin sirasinda acik kalabilir): herkese gonderir, alici satiri yazar.
create or replace function public.admin_announce(p_title text, p_body text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (public.admin_announce(gen_random_uuid(), p_title, p_body, 'all', null) ->> 'sent')::int;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Gecmis ve okuyanlar
-- ---------------------------------------------------------------------------
-- read_count null: alici satiri yok (bildirimi silinmis eski duyuru); company_count o zaman gonderim sayisidir.
create or replace function public.admin_announcements()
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
      select a.id, a.title, a.body, a.created_at, a.recipient_count, a.audience,
             coalesce(k.companies, a.recipient_count) as company_count,
             k.read as read_count,
             case when a.audience in ('only', 'except') then coalesce((
               select jsonb_agg(s.name order by s.name, s.company_id)
               from public.company_settings s
               join public.companies c on c.id = s.company_id and c.deleted_at is null
               where s.company_id = any (a.company_ids)), '[]'::jsonb) end as company_names
      from public.announcements a
      left join lateral (
        select nullif(count(distinct r.company_id), 0)::int as companies,
               case when count(*) > 0
                    then (count(distinct r.company_id) filter (where r.read_at is not null))::int end as read
        from public.announcement_recipients r
        where r.announcement_id = a.id
      ) k on true
      order by a.created_at desc, a.id
      limit 100
    ) t), '[]'::jsonb);
end;
$$;

create function public.admin_announcement_recipients(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  if not exists (select 1 from public.announcements a where a.id = p_id) then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(t) order by t.read, t.company_name, t.company_id)
    from (
      select r.company_id, s.name as company_name, bool_or(r.read_at is not null) as read,
             min(r.read_at) as read_at
      from public.announcement_recipients r
      join public.companies c on c.id = r.company_id and c.deleted_at is null
      left join public.company_settings s on s.company_id = r.company_id
      where r.announcement_id = p_id
      group by r.company_id, s.name
    ) t), '[]'::jsonb);
end;
$$;

revoke execute on function
  app.announcement_read(),
  app.backfill_announcement_recipients(),
  public.admin_announce(uuid, text, text, text, uuid[]),
  public.admin_announcement_recipients(uuid)
from public, anon, authenticated;

grant execute on function
  public.admin_announce(uuid, text, text, text, uuid[]),
  public.admin_announcement_recipients(uuid)
to authenticated;
