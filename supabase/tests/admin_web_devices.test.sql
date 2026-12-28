-- Panele hangi cihazdan giriliyor: cihaz/tarayici ayrimi, tekillestirme, ozet, yetki.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

select is((select device || '/' || browser from app.parse_user_agent(ua)), expected, expected)
from (values
  ('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', 'iphone/safari'),
  ('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/159.0.8154.57 Mobile/15E148 Safari/604.1', 'iphone/chrome'),
  ('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/24C69 Instagram 459.1.0.33.64 (iPhone16,2; iOS 27_3) Safari/604.1', 'iphone/instagram'),
  ('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/451.3 Mobile/15E148 Safari/604.1', 'iphone/google_app'),
  ('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', 'iphone/other'),
  ('Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/140.0 Mobile/15E148 Safari/605.1.15', 'ipad/firefox'),
  ('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', 'android_phone/chrome'),
  ('Mozilla/5.0 (Linux; Android 14; SM-A1; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/500.0]', 'android_phone/facebook'),
  ('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Safari/537.36', 'android_tablet/samsung'),
  ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', 'windows/chrome'),
  ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0', 'windows/edge'),
  ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36 OPR/140.0.0.0', 'windows/opera'),
  ('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15', 'mac/safari'),
  ('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'other/firefox'),
  ('bozuk metin', 'other/other'),
  ('', 'other/other'),
  (null, 'other/other')
) v(ua, expected);

create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5('wd-' || p)::uuid $$;
grant execute on function t.id(text) to authenticated, anon;
create function t.login(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true);
$$;
grant execute on function t.login(text) to authenticated;
create function t.firm(k text, p_test boolean) returns void language sql as $$
  insert into auth.users (id, email, aud, role) values (t.id('u' || k), 'wd.' || k || '@ornek.com', 'authenticated', 'authenticated');
  insert into public.companies (id, subscription_ends_on, is_test) values (t.id('c' || k), '2099-12-31', p_test);
  insert into public.members (id, company_id, full_name, role, active) values (t.id('u' || k), t.id('c' || k), 'Sahip ' || k, 'owner', true);
  insert into public.company_settings (company_id, name) values (t.id('c' || k), 'Firma ' || k);
$$;
create function t.session(s text, u text, ua text, p_created interval, p_refreshed interval) returns void language sql as $$
  insert into auth.sessions (id, user_id, user_agent, created_at, updated_at, refreshed_at)
  values (t.id(s), t.id(u), ua, now() - p_created, now(), (now() - p_refreshed) at time zone 'utc');
$$;

-- Yerelde baska satir varsa ozet sayilari kaymasin.
delete from auth.sessions;
select t.firm('a', false), t.firm('b', false), t.firm('test', true), t.firm('admin', false);
insert into public.system_admins (user_id) values (t.id('uadmin'));

create function t.iphone() returns text language sql immutable as $$ select 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/27.2 Mobile/15E148 Safari/604.1'::text $$;
create function t.win() returns text language sql immutable as $$ select 'Mozilla/5.0 (Windows NT 10.0) Chrome/159.0.0.0 Safari/537.36'::text $$;
select
  t.session('a1', 'ua', t.iphone(), '9 days', '2 days'),   -- ayni cihaz + tarayici: yenisi kalir
  t.session('a2', 'ua', t.iphone(), '20 days', null),
  t.session('a3', 'ua', t.win(), '1 hour', null),
  t.session('a4', 'ua', 'okhttp/4.12.0', '1 minute', null), -- tablet uygulamasi
  t.session('a5', 'ua', null, '1 minute', null),
  t.session('b1', 'ub', t.iphone(), '3 days', null),
  t.session('b2', 'ub', t.win(), '40 days', '31 days'),     -- 30 gunden eski: ozette yok, listede var
  t.session('t1', 'utest', t.iphone(), '1 day', null),
  t.session('d1', 'uadmin', t.win(), '1 day', null);

-- Uygulama: a iki tabletle (tek kisi), b eski, test firmasi ve yonetici sayilmaz.
delete from public.client_devices;
insert into public.client_devices (member_id, company_id, client_id, app_version, app_build, os_version, device_model, last_seen_at) values
  (t.id('ua'), t.id('ca'), t.id('k1'), '1', 1, '14', 'x', now() - interval '1 day'),
  (t.id('ua'), t.id('ca'), t.id('k2'), '1', 1, '14', 'x', now() - interval '2 days'),
  (t.id('ub'), t.id('cb'), t.id('k3'), '1', 1, '14', 'x', now() - interval '31 days'),
  (t.id('utest'), t.id('ctest'), t.id('k4'), '1', 1, '14', 'x', now()),
  (t.id('uadmin'), t.id('cadmin'), t.id('k5'), '1', 1, '14', 'x', now());

set local role anon;
select throws_ok($$ select public.admin_app_people() $$, '42501', null, 'anon uygulama sayisini cagiramaz');
select throws_ok($$ select * from public.admin_company_web_devices(t.id('ca')) $$, '42501', null, 'anon listeyi cagiramaz');
select throws_ok($$ select * from public.admin_web_device_summary() $$, '42501', null, 'anon ozeti cagiramaz');
set local role authenticated;
select t.login('ua');
select throws_ok($$ select * from public.admin_company_web_devices(t.id('ca')) $$, 'PY403', 'forbidden', 'firma kendi listesini goremez');
select throws_ok($$ select * from public.admin_web_device_summary() $$, 'PY403', 'forbidden', 'firma ozeti goremez');
select throws_ok($$ select public.admin_app_people() $$, 'PY403', 'forbidden', 'firma uygulama sayisini goremez');
select throws_ok($$ select * from app.web_sessions() $$, '42501', null, 'ic fonksiyon kapali');

select t.login('uadmin');
select results_eq(
  $$ select member_name, device, browser, last_seen_at from public.admin_company_web_devices(t.id('ca')) $$,
  $$ values ('Sahip a', 'windows', 'chrome', now() - interval '1 hour'), ('Sahip a', 'iphone', 'safari', now() - interval '2 days') $$,
  'tekil satirlar, en yeni ustte; tablet ve bos metin yok');
select is((select count(*)::int from public.admin_company_web_devices(t.id('cb'))), 2, 'eski oturum firma listesinde kalir');
select is((select count(*)::int from public.admin_company_web_devices(t.id('yok'))), 0, 'olmayan firma bos');
select results_eq(
  $$ select device, people from public.admin_web_device_summary() $$,
  $$ values ('iphone', 2), ('windows', 1) $$,
  'ozet: kisi sayisi; test firmasi, yonetici ve eski oturum yok');

select is(public.admin_app_people(), 1, 'uygulama: tekil kisi, son 30 gun');

-- Ikinci adim: dogrulanmis cihazi olan yonetici kodu girmeden goremez.
reset role;
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values (t.id('f'), t.id('uadmin'), 'x', 'totp', 'verified', now(), now(), 'x');
set local role authenticated;
select throws_ok($$ select * from public.admin_web_device_summary() $$, 'PY403', 'forbidden', 'ikinci adim olmadan ozet yok');

reset role;
select * from finish();
rollback;
