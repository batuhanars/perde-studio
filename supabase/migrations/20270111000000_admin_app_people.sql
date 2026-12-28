-- Genel Bakis "Nereden giriliyor": son 30 gunde tablet uygulamasini acan farkli kisi sayisi.
-- Yalniz ekleme; kaynak client_devices (1.0.21 ve sonrasi). Test firmasi, silinmis firma ve yonetici sayilmaz
-- (admin_web_device_summary ile ayni kural).
create function public.admin_app_people()
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_system_admin();
  return (
    select count(distinct d.member_id)::int
    from public.client_devices d
    join public.companies c on c.id = d.company_id
    where d.last_seen_at > now() - interval '30 days'
      and c.deleted_at is null
      and not c.is_test
      and not exists (select 1 from public.system_admins a where a.user_id = d.member_id));
end;
$$;

revoke all on function public.admin_app_people() from public, anon, authenticated;
grant execute on function public.admin_app_people() to authenticated;
