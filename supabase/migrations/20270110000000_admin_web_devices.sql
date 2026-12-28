-- Panele hangi cihazdan giriliyor (contracts/PANEL_CIHAZ_CONTRACT.md).
-- Yalniz ekleme. Kaynak: Supabase Auth'un zaten tuttugu acik oturumlar; yeni veri toplanmaz.
-- Ham tarayici metni ve IP adresi hicbir uctan donmez, yalniz sabit kodlar. Cikis yapilinca satir kendiliginden kalkar.

-- Sira onemli: Instagram, Edge, Opera gibi tarayicilar kendi adlarinin yaninda Chrome ya da Safari de yazar.
create function app.parse_user_agent(p_agent text, out device text, out browser text)
language sql
immutable
set search_path = ''
as $$
  select
    case
      when p_agent ~ 'iPhone|iPod' then 'iphone'
      when p_agent ~ 'iPad' then 'ipad'
      when p_agent ~ 'Android.*Mobile' then 'android_phone'
      when p_agent ~ 'Android' then 'android_tablet'
      when p_agent ~ 'Windows NT' then 'windows'
      when p_agent ~ 'Macintosh' then 'mac'
      else 'other'
    end,
    case
      when p_agent ~ 'Instagram' then 'instagram'
      when p_agent ~ 'FBAN|FBAV|FB_IAB' then 'facebook'
      when p_agent ~ 'GSA/' then 'google_app'
      when p_agent ~ 'Edg(A|iOS)?/' then 'edge'
      when p_agent ~ 'OPR/|OPiOS/|OPT/' then 'opera'
      when p_agent ~ 'SamsungBrowser/' then 'samsung'
      when p_agent ~ 'Firefox/|FxiOS/' then 'firefox'
      when p_agent ~ 'Chrome/|CriOS/' then 'chrome'
      when p_agent ~ 'Version/.*Safari/' then 'safari'
      else 'other'
    end;
$$;

-- Acik web oturumlari. Her tarayici metni "Mozilla/" ile baslar; tablet uygulamasi (okhttp) ve bos metin boylece disarida.
create function app.web_sessions()
returns table (member_id uuid, company_id uuid, member_name text, device text, browser text, last_seen_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.company_id, m.full_name, p.device, p.browser,
         greatest(s.created_at, s.refreshed_at at time zone 'utc')
  from auth.sessions s
  join public.members m on m.id = s.user_id
  cross join lateral app.parse_user_agent(s.user_agent) p
  where s.user_agent like 'Mozilla/%';
$$;

create function public.admin_company_web_devices(p_company uuid)
returns table (member_id uuid, member_name text, device text, browser text, last_seen_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  return query
  select w.member_id, w.member_name, w.device, w.browser, max(w.last_seen_at)
  from app.web_sessions() w
  where w.company_id = p_company
  group by w.member_id, w.member_name, w.device, w.browser
  order by max(w.last_seen_at) desc, w.member_id, w.device, w.browser;
end;
$$;

-- Son 30 gun, farkli kisi. Iki cihaz kullanan kisi ikisinde de sayilir.
create function public.admin_web_device_summary()
returns table (device text, people int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  return query
  select w.device, count(distinct w.member_id)::int
  from app.web_sessions() w
  join public.companies c on c.id = w.company_id
  where w.last_seen_at > now() - interval '30 days'
    and c.deleted_at is null
    and not c.is_test
    and not exists (select 1 from public.system_admins a where a.user_id = w.member_id)
  group by w.device
  order by 2 desc, 1;
end;
$$;

revoke all on function
  app.parse_user_agent(text),
  app.web_sessions(),
  public.admin_company_web_devices(uuid),
  public.admin_web_device_summary()
from public, anon, authenticated;

grant execute on function
  public.admin_company_web_devices(uuid),
  public.admin_web_device_summary()
to authenticated;
