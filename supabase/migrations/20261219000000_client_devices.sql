-- Cihaz bilgisi: tablet açılışta sürüm + model bildirir, yönetici panelinde görünür.
-- Contract: contracts/CIHAZ_BILGISI_CONTRACT.md §2
-- Yalnız ekleme: yeni tablo + yeni fonksiyonlar. Mevcut hiçbir şey değişmez; sürüm kapısı yükselmez.
-- Hata kodları (SQLSTATE): PY401 not_authenticated, PY403 forbidden, PY422 invalid_input.

create table public.client_devices (
  member_id uuid not null references public.members (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  client_id uuid not null,
  app_version text not null check (length(app_version) <= 32),
  app_build int not null check (app_build > 0),
  os_version text not null check (length(os_version) <= 32),
  device_model text not null check (length(device_model) <= 64),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (member_id, client_id)
);

create index client_devices_company_id_idx on public.client_devices (company_id);

-- Okuma ve yazma yalnız aşağıdaki fonksiyonlarla (security definer); doğrudan politika yok.
alter table public.client_devices enable row level security;
revoke all on public.client_devices from anon, authenticated;

-- Tablet bildirimi. Abonelik durumundan bağımsız: salt okunur hesap da bildirir (teknik kayıt).
create function public.report_client_device(
  p_client_id uuid,
  p_app_version text,
  p_app_build int,
  p_os_version text,
  p_device_model text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
  v_company uuid := app.current_company_id();
begin
  if v_member is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  -- current_company_id() pasif üye için null döner.
  if v_company is null then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  if p_client_id is null
     or p_app_version is null or length(btrim(p_app_version)) = 0 or length(p_app_version) > 32
     or p_app_build is null or p_app_build <= 0
     or p_os_version is null or length(btrim(p_os_version)) = 0 or length(p_os_version) > 32
     or p_device_model is null or length(btrim(p_device_model)) = 0 or length(p_device_model) > 64 then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;

  insert into public.client_devices
    (member_id, company_id, client_id, app_version, app_build, os_version, device_model)
  values
    (v_member, v_company, p_client_id, p_app_version, p_app_build, p_os_version, p_device_model)
  on conflict (member_id, client_id) do update
  set company_id = excluded.company_id,
      app_version = excluded.app_version,
      app_build = excluded.app_build,
      os_version = excluded.os_version,
      device_model = excluded.device_model,
      last_seen_at = now();
end;
$$;

-- Yönetici listesi: firma başına kişi + cihaz, son görülene göre.
create function public.admin_company_devices(p_company uuid)
returns table (
  member_id uuid,
  member_name text,
  client_id uuid,
  app_version text,
  app_build int,
  os_version text,
  device_model text,
  first_seen_at timestamptz,
  last_seen_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  return query
  select d.member_id, m.full_name, d.client_id, d.app_version, d.app_build,
         d.os_version, d.device_model, d.first_seen_at, d.last_seen_at
  from public.client_devices d
  join public.members m on m.id = d.member_id
  where d.company_id = p_company
  order by d.last_seen_at desc, d.client_id;
end;
$$;

revoke execute on function
  public.report_client_device(uuid, text, int, text, text),
  public.admin_company_devices(uuid)
from public, anon, authenticated;

grant execute on function
  public.report_client_device(uuid, text, int, text, text),
  public.admin_company_devices(uuid)
to authenticated;
