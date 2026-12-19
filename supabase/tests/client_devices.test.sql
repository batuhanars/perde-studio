-- Cihaz bilgisi pgTAP. Contract: contracts/CIHAZ_BILGISI_CONTRACT.md §2e.
begin;

create extension if not exists pgtap with schema extensions;

select plan(24);

-- Firma A: a_owner, a_staff. Firma B: b_owner (+ pasif b_off). Y: sistem yöneticisi.
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'staff.a@ornek.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner.b@ornek.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'off.b@ornek.com', 'authenticated', 'authenticated'),
  ('eeeeeeee-0000-0000-0000-000000000001', 'yonetici@ornek.com', 'authenticated', 'authenticated');
insert into public.system_admins (user_id) values ('eeeeeeee-0000-0000-0000-000000000001');

-- Firma A aboneliği bitmiş (salt okunur): yine de bildirebilmeli.
insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date - 60),
  ('b0b0b0b0-0000-0000-0000-00000000000b', current_date + 30);
insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Sahip', 'owner', true),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Çalışan', 'staff', true),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Sahip', 'owner', true),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Pasif', 'staff', false);
insert into public.company_settings (company_id, name) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A'),
  ('b0b0b0b0-0000-0000-0000-00000000000b', 'Firma B');

-- ---------------------------------------------------------------------------
-- a_owner (abonelik bitmiş): ilk bildirim, tekrar, farklı değer
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok($$select public.report_client_device('11111111-1111-1111-1111-111111111111', '1.0.21', 22, '14 (API 34)', 'samsung SM-X210')$$,
  '1: salt okunur hesap da bildirir');

reset role;
update public.client_devices set first_seen_at = now() - interval '3 days', last_seen_at = now() - interval '3 days';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok($$select public.report_client_device('11111111-1111-1111-1111-111111111111', '1.0.22', 23, '14 (API 34)', 'samsung SM-X210')$$,
  '2: ikinci çağrı hata vermez');

reset role;
select is((select count(*)::int from public.client_devices where member_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 1,
  '3: aynı üye + client_id tek satır');
select is((select app_version || '/' || app_build from public.client_devices where member_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  '1.0.22/23', '4: değerler güncellenir');
select ok((select last_seen_at > now() - interval '1 minute' from public.client_devices where member_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  '5: last_seen_at ilerler');
select ok((select first_seen_at < now() - interval '2 days' from public.client_devices where member_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  '6: first_seen_at korunur');

-- Aynı client_id, başka üye → ayrı satır
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
select lives_ok($$select public.report_client_device('11111111-1111-1111-1111-111111111111', '1.0.22', 23, '14 (API 34)', 'samsung SM-X210')$$,
  '7: aynı tablette ikinci kişi bildirir');
reset role;
select is((select count(*)::int from public.client_devices where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 2,
  '8: iki kişi = iki satır');

-- Geçersiz girdi
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select public.report_client_device(null, '1.0.21', 22, '14', 'x')$$, 'PY422', null, '9: client_id null reddedilir');
select throws_ok($$select public.report_client_device('22222222-2222-2222-2222-222222222222', '', 22, '14', 'x')$$, 'PY422', null, '10: boş sürüm reddedilir');
select throws_ok($$select public.report_client_device('22222222-2222-2222-2222-222222222222', '1.0.21', 0, '14', 'x')$$, 'PY422', null, '11: app_build 0 reddedilir');
select throws_ok($$select public.report_client_device('22222222-2222-2222-2222-222222222222', '1.0.21', 22, '14', repeat('m', 65))$$, 'PY422', null, '12: uzun model reddedilir');
select throws_ok($$select public.report_client_device('22222222-2222-2222-2222-222222222222', '1.0.21', 22, null, 'x')$$, 'PY422', null, '13: null android sürümü reddedilir');

-- Pasif üye ve kimliksiz
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$select public.report_client_device('33333333-3333-3333-3333-333333333333', '1.0.21', 22, '14', 'x')$$, 'PY403', null, '14: pasif üye reddedilir');
select set_config('request.jwt.claims', '', true);
select throws_ok($$select public.report_client_device('33333333-3333-3333-3333-333333333333', '1.0.21', 22, '14', 'x')$$, 'PY401', null, '15: kimliksiz reddedilir');

-- Doğrudan erişim yok
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select count(*) from public.client_devices$$, '42501', null, '16: authenticated tabloyu okuyamaz');
select throws_ok($$insert into public.client_devices (member_id, company_id, client_id, app_version, app_build, os_version, device_model)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', gen_random_uuid(), '1', 1, '1', 'x')$$,
  '42501', null, '17: authenticated tabloya yazamaz');

-- Yönetici listesi
select throws_ok($$select * from public.admin_company_devices('a0a0a0a0-0000-0000-0000-00000000000a')$$, 'PY403', null,
  '18: yönetici olmayan listeyi göremez');

reset role;
update public.client_devices set last_seen_at = now() - interval '1 day'
  where member_id = 'aaaaaaaa-0000-0000-0000-000000000002';
-- B firmasından bir satır
insert into public.client_devices (member_id, company_id, client_id, app_version, app_build, os_version, device_model)
  values ('bbbbbbbb-0000-0000-0000-000000000001', 'b0b0b0b0-0000-0000-0000-00000000000b',
          '44444444-4444-4444-4444-444444444444', '1.0.21', 22, '13 (API 33)', 'lenovo TB');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.admin_company_devices('a0a0a0a0-0000-0000-0000-00000000000a')), 2,
  '19: yönetici A firmasının iki satırını görür');
select is((select count(*)::int from public.admin_company_devices('b0b0b0b0-0000-0000-0000-00000000000b')), 1,
  '20: yönetici başka firmanın listesini görür');
select is((select member_name from public.admin_company_devices('b0b0b0b0-0000-0000-0000-00000000000b')), 'B Sahip',
  '21: üye adı gelir');
select is((select member_name from public.admin_company_devices('a0a0a0a0-0000-0000-0000-00000000000a') limit 1), 'A Sahip',
  '22: last_seen_at azalan sıra (en yeni önce)');

-- Hesap silme: üyeler gidince satırlar kalmaz
reset role;
insert into public.account_deletion_requests (company_id, requested_by, delete_after, owner_name, owner_email)
  values ('a0a0a0a0-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', current_date - 1, 'A Sahip', 'owner.a@ornek.com');
select lives_ok($$select app.complete_account_deletion((select id from public.account_deletion_requests limit 1), null)$$,
  '23: firma silme tamamlanır');
select is((select count(*)::int from public.client_devices where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 0,
  '24: silinen firmanın cihaz satırı kalmaz');

select * from finish();
rollback;
