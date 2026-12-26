-- Yonetici takip (FT): firma kullanim durumu, gorusme notlari + hatirlatma, acilis kampanyasi sayaci.
-- Yalniz ekleme: bir tablo, yedi admin RPC'si. Mevcut fonksiyon, imza ve surum kapisi degismez.
-- Musteri adi ve siparis icerigi donmez; yalniz zaman ve sayi.
-- Hata kodlari: PY403 forbidden, PY404 not_found, PY422 invalid_input.

-- company_id company_settings'e baglidir: hesap silme o satiri siler, notlar cascade ile gider.
create table public.company_notes (
  id uuid primary key,
  company_id uuid not null references public.company_settings (company_id) on delete cascade,
  body text not null check (length(body) between 1 and 1000),
  remind_on date,
  done_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  constraint company_notes_done_check check (done_at is null or remind_on is not null)
);
create index company_notes_company_idx on public.company_notes (company_id, created_at desc);
create index company_notes_created_by_idx on public.company_notes (created_by);
create index company_notes_due_idx on public.company_notes (remind_on) where done_at is null;

alter table public.company_notes enable row level security;
revoke all on public.company_notes from anon, authenticated;

-- Son kullanim: tablet acilisi, oturum yenilemesi (panel ya da tablet acikken) ve girisin en yenisi.
-- activity_log bilerek kullanilmaz: gizlilik metni o kayitlari yalniz destek ve hata gidermeye ayirir.
-- Son siparis: silinenler dahil (acilmis olmasi yeter); ileri tarihli siparis bugunden ileri gosterilmez.
create function public.admin_company_usage()
returns table (company_id uuid, last_used_at timestamptz, last_order_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  return query
  select c.id,
         greatest(
           (select max(d.last_seen_at) from public.client_devices d where d.company_id = c.id),
           (select max(u.last_sign_in_at)
            from public.members m join auth.users u on u.id = m.id where m.company_id = c.id),
           (select max(greatest(s.created_at, s.refreshed_at at time zone 'utc'))
            from public.members m join auth.sessions s on s.user_id = m.id where m.company_id = c.id)),
         (select max(least(o.order_date, now())) from public.orders o where o.company_id = c.id)
  from public.companies c
  where c.deleted_at is null;
end;
$$;

create function public.admin_company_notes(p_company uuid)
returns table (id uuid, body text, remind_on date, done_at timestamptz, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  return query
  select n.id, n.body, n.remind_on, n.done_at, n.created_at
  from public.company_notes n
  where n.company_id = p_company
  order by n.created_at desc, n.id;
end;
$$;

-- Ekleme ve duzeltme tek uctan; kimligi panel uretir. Hatirlatma gunu degisirse "tamam" isareti kalkar.
create function public.admin_company_note_save(p_id uuid, p_company uuid, p_body text, p_remind_on date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_company uuid;
begin
  perform app.require_system_admin();
  if p_id is null or length(v_body) not between 1 and 1000 then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;
  if not exists (select 1 from public.company_settings s where s.company_id = p_company) then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  select n.company_id into v_company from public.company_notes n where n.id = p_id for update;
  if v_company is null then
    insert into public.company_notes (id, company_id, body, remind_on, created_by)
    values (p_id, p_company, v_body, p_remind_on, app.current_member_id());
  elsif v_company <> p_company then
    raise exception 'not_found' using errcode = 'PY404';
  else
    update public.company_notes n
    set body = v_body,
        done_at = case when n.remind_on is not distinct from p_remind_on then n.done_at end,
        remind_on = p_remind_on,
        updated_at = now()
    where n.id = p_id;
  end if;
end;
$$;

create function public.admin_company_note_done(p_id uuid, p_done boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  update public.company_notes n
  set done_at = case when p_done then coalesce(n.done_at, now()) end, updated_at = now()
  where n.id = p_id and n.remind_on is not null;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
end;
$$;

create function public.admin_company_note_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  delete from public.company_notes n where n.id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
end;
$$;

-- Gunu gelen (ve gecen) tamamlanmamis hatirlatmalar.
create function public.admin_due_reminders()
returns table (id uuid, company_id uuid, company_name text, body text, remind_on date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  return query
  select n.id, n.company_id, s.name, n.body, n.remind_on
  from public.company_notes n
  join public.company_settings s on s.company_id = n.company_id
  where n.done_at is null and n.remind_on <= app.istanbul_today()
  order by n.remind_on, n.created_at
  limit 100;
end;
$$;

-- Kampanya: p_since (Istanbul gunu) ve sonrasinda kaydolan firmalar. Hesabini silen firma da yer doldurmustur.
create function public.admin_signup_count(p_since date)
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  return (select count(*)::int from public.companies c
          where c.created_at >= p_since::timestamp at time zone 'Europe/Istanbul');
end;
$$;

revoke execute on function
  public.admin_company_usage(),
  public.admin_company_notes(uuid),
  public.admin_company_note_save(uuid, uuid, text, date),
  public.admin_company_note_done(uuid, boolean),
  public.admin_company_note_delete(uuid),
  public.admin_due_reminders(),
  public.admin_signup_count(date)
from public, anon, authenticated;

grant execute on function
  public.admin_company_usage(),
  public.admin_company_notes(uuid),
  public.admin_company_note_save(uuid, uuid, text, date),
  public.admin_company_note_done(uuid, boolean),
  public.admin_company_note_delete(uuid),
  public.admin_due_reminders(),
  public.admin_signup_count(date)
to authenticated;
