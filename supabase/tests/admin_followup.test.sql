-- Yonetici takip (FT) pgTAP: kullanim durumu, gorusme notlari, hatirlatma, kampanya sayaci.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5('ft-' || p)::uuid $$;
grant execute on function t.id(text) to authenticated, anon;
create function t.login(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true);
$$;
grant execute on function t.login(text) to authenticated;
create function t.firm(k text, p_created timestamptz) returns void language sql as $$
  insert into auth.users (id, email, aud, role) values (t.id('u' || k), 'ft.' || k || '@ornek.com', 'authenticated', 'authenticated');
  insert into public.companies (id, subscription_ends_on, created_at) values (t.id('c' || k), '2099-12-31', p_created);
  insert into public.members (id, company_id, full_name, role, active) values (t.id('u' || k), t.id('c' || k), 'Sahip', 'owner', true);
  insert into public.company_settings (company_id, name) values (t.id('c' || k), 'Firma ' || k);
$$;
-- a: 2098 basinda kaydolmus (Istanbul gece yarisi siniri), b: bir saniye once, n: hic kullanmamis
select t.firm('a', '2097-12-31 21:00:00+00'), t.firm('b', '2097-12-31 20:59:59+00'), t.firm('n', '2026-01-01');
insert into auth.users (id, email, aud, role) values (t.id('admin'), 'ft.admin@ornek.com', 'authenticated', 'authenticated');
insert into public.system_admins (user_id) values (t.id('admin'));

-- a: cihaz 5 gun once, oturum yenilemesi 2 gun once (en yeni); b: yalniz cihaz
insert into public.client_devices (member_id, company_id, client_id, app_version, app_build, os_version, device_model, last_seen_at) values
  (t.id('ua'), t.id('ca'), t.id('d1'), '1', 1, '14', 'x', now() - interval '5 days'),
  (t.id('ub'), t.id('cb'), t.id('d2'), '1', 1, '14', 'x', now() - interval '9 days');
insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at) values
  (t.id('s1'), t.id('ua'), now() - interval '6 days', now(), (now() - interval '2 days') at time zone 'utc');
insert into public.customers (id, company_id, name, phone, address, created_at, created_by)
  values (t.id('m'), t.id('ca'), 'M', '0', 'A', now(), t.id('ua'));
insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id, deleted) values
  (t.id('o1'), t.id('ca'), t.id('m'), 1, 'draft', now() - interval '3 days', t.id('ua'), t.id('ua'), true);

set local role anon;
select throws_ok($$ select * from public.admin_company_usage() $$, '42501', null, 'anon cagiramaz');
set local role authenticated;
select t.login('ua');
select throws_ok($$ select * from public.admin_company_usage() $$, 'PY403', 'forbidden', 'firma kullanim goremez');
select throws_ok($$ select * from public.admin_company_notes(t.id('ca')) $$, 'PY403', 'forbidden', 'firma kendi notunu goremez');
select throws_ok($$ select public.admin_company_note_save(t.id('x'), t.id('ca'), 'x') $$, 'PY403', 'forbidden', 'firma not yazamaz');
select throws_ok($$ select public.admin_company_note_done(t.id('x'), true) $$, 'PY403', 'forbidden', 'firma tamamlayamaz');
select throws_ok($$ select public.admin_company_note_delete(t.id('x')) $$, 'PY403', 'forbidden', 'firma silemez');
select throws_ok($$ select * from public.admin_due_reminders() $$, 'PY403', 'forbidden', 'firma hatirlatma goremez');
select throws_ok($$ select public.admin_signup_count('2026-12-25') $$, 'PY403', 'forbidden', 'firma sayac goremez');
select throws_ok($$ select * from public.company_notes $$, '42501', null, 'tabloya dogrudan erisim yok');

select t.login('admin');
select throws_ok($$ select * from public.company_notes $$, '42501', null, 'yonetici de tabloyu dogrudan okuyamaz');
select is((select last_used_at from public.admin_company_usage() where company_id = t.id('ca')), now() - interval '2 days', 'en yeni kullanim: oturum');
select is((select last_order_at from public.admin_company_usage() where company_id = t.id('ca')), now() - interval '3 days', 'silinen siparis de sayilir');
select is((select last_used_at from public.admin_company_usage() where company_id = t.id('cb')), now() - interval '9 days', 'yalniz cihaz');
select ok((select last_used_at is null and last_order_at is null from public.admin_company_usage() where company_id = t.id('cn')), 'hic kullanmayan bos');

select lives_ok($$ select public.admin_company_note_save(t.id('n1'), t.id('ca'), E'  Aradım \n', '2020-01-05') $$, 'not eklenir');
select is((select body from public.admin_company_notes(t.id('ca'))), 'Aradım', 'bosluk kirpilir');
select throws_ok($$ select public.admin_company_note_save(t.id('n2'), t.id('ca'), E' \n ') $$, 'PY422', 'invalid_input', 'bos not olmaz');
select throws_ok($$ select public.admin_company_note_save(t.id('n2'), t.id('ca'), repeat('x', 1001)) $$, 'PY422', 'invalid_input', 'uzun not olmaz');
select throws_ok($$ select public.admin_company_note_save(t.id('n2'), t.id('yok'), 'x') $$, 'PY404', 'not_found', 'firma yok');
select throws_ok($$ select public.admin_company_note_save(t.id('n1'), t.id('cb'), 'x') $$, 'PY404', 'not_found', 'not baska firmaya tasinmaz');
select lives_ok($$ select public.admin_company_note_save(t.id('n3'), t.id('ca'), 'ileri', '2099-01-01') $$, 'ileri hatirlatma');
select lives_ok($$ select public.admin_company_note_save(t.id('n4'), t.id('ca'), 'hatirlatmasiz') $$, 'hatirlatmasiz not');
select is((select array_agg(id) from public.admin_due_reminders() where company_id = t.id('ca')), array[t.id('n1')], 'yalniz gunu gelen');
select throws_ok($$ select public.admin_company_note_done(t.id('n4'), true) $$, 'PY404', 'not_found', 'hatirlatmasiz not tamamlanmaz');
select lives_ok($$ select public.admin_company_note_done(t.id('n1'), true) $$, 'tamamlanir');
select is((select count(*)::int from public.admin_due_reminders() where company_id = t.id('ca')), 0, 'tamamlanan duser');
select lives_ok($$ select public.admin_company_note_save(t.id('n1'), t.id('ca'), 'Metin', '2020-01-05') $$, 'metin duzeltilir');
select isnt((select done_at from public.admin_company_notes(t.id('ca')) where id = t.id('n1')), null, 'gun ayniysa tamam kalir');
select lives_ok($$ select public.admin_company_note_save(t.id('n1'), t.id('ca'), 'Metin', '2020-01-06') $$, 'gun degisir');
select is((select count(*)::int from public.admin_due_reminders() where company_id = t.id('ca')), 1, 'yeni gun yeniden hatirlatir');
select lives_ok($$ select public.admin_company_note_delete(t.id('n4')) $$, 'silinir');
select throws_ok($$ select public.admin_company_note_delete(t.id('n4')) $$, 'PY404', 'not_found', 'ikinci silme');

select is(public.admin_signup_count('2098-01-01'), 1, 'sayac Istanbul gunuyle');
select is(public.admin_signup_count('2097-12-31'), 2, 'bir gun once ikisi');

reset role;
insert into public.account_deletion_requests (id, company_id, requested_by, delete_after)
  values (t.id('del'), t.id('ca'), t.id('ua'), app.istanbul_today() - 1);
select lives_ok($$ select app.complete_account_deletion(t.id('del'), null) $$, 'hesap silme calisir');
select is((select count(*)::int from public.company_notes where company_id = t.id('ca')), 0, 'notlar kalmaz');
set local role authenticated;
select is(public.admin_signup_count('2098-01-01'), 1, 'silinen firma yer doldurmustur');

-- Ilk 100 rozeti: 101 firma, kampanyanin ilk dakikalarinda; kampanyadan bir saniye once kaydolan disarida
reset role;
select set_config('request.jwt.claims', '', true);
select t.firm('k' || i, '2026-12-24 21:00:00+00'::timestamptz + make_interval(secs => i)) from generate_series(0, 100) i;
select t.firm('once', '2026-12-24 20:59:59+00');
select is(app.is_first_hundred(t.id('ck0')), true, 'ilk firma rozetli');
select is(app.is_first_hundred(t.id('ck99')), true, '100. firma rozetli');
select is(app.is_first_hundred(t.id('ck100')), false, '101. firma rozetsiz');
select is(app.is_first_hundred(t.id('conce')), false, 'kampanya oncesi rozetsiz');
set local role authenticated;
select t.login('uk0');
select is((select is_first_hundred from public.billing_info()), true, 'firma kendi rozetini gorur');
select throws_ok($$ select app.is_first_hundred(t.id('ck1')) $$, '42501', null, 'firma baskasini sorgulayamaz');
select t.login('uk100');
select is((select is_first_hundred from public.billing_info()), false, 'rozetsiz firma');
select t.login('admin');
select is((select is_first_hundred from public.admin_companies('Firma k99') where name = 'Firma k99'), true, 'yonetici listesinde rozet');

select * from finish();
rollback;
