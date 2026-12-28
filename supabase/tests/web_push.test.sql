-- Anlik bildirim (SD3) pgTAP. Islev cagrilmaz: pg_net istegi commit'ten sonra gider, dosya geri alinir.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create schema t;
grant usage on schema t to authenticated, anon, service_role;
create function t.id(p text) returns uuid language sql immutable as $$ select md5(p)::uuid $$;
create function t.firm(k text) returns void language sql as $$
  insert into auth.users (id, email, aud, role) values (t.id('u' || k), 'sd3.' || k || '@ornek.com', 'authenticated', 'authenticated');
  insert into public.companies (id, subscription_ends_on) values (t.id('c' || k), '2099-12-31');
  insert into public.members (id, company_id, full_name, role, active) values (t.id('u' || k), t.id('c' || k), 'Yönetici', 'owner', true);
$$;
select t.firm('a'), t.firm('b');
create function t.login(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true);
$$;
create function t.sub(p_url text) returns void language sql as $$
  select public.push_subscribe(p_url, repeat('A', 87), repeat('B', 22));
$$;
create function t.notice(k text, p_ref text) returns void language sql as $$
  insert into public.notifications (company_id, member_id, kind, ref_date, ref_id, title, body)
  values (t.id('c' || k), t.id('u' || k), 'announcement', current_date, t.id(p_ref), 'Başlık', 'Metin');
$$;
create function t.calls() returns bigint language sql security definer as $$ select count(*) from net.http_request_queue $$;
update public.push_config set secret = 'sir', function_url = null, public_key = null, private_key = null;

-- Yetki
set local role anon;
select throws_ok($$ select public.push_public_key() $$, '42501', null, 'anon anahtari okuyamaz');
select throws_ok($$ select t.sub('https://fcm.googleapis.com/x') $$, '42501', null, 'anon cihaz ekleyemez');
set local role authenticated;
select t.login('ua');
select throws_ok($$ select * from public.push_config $$, '42501', null, 'ayar tablosu kapali');
select throws_ok($$ select * from public.push_subscriptions $$, '42501', null, 'cihaz tablosu kapali');
select throws_ok($$ select public.push_claim('sir') $$, '42501', null, 'kullanici gonderim listesini alamaz');
select throws_ok($$ select public.push_keys('sir') $$, '42501', null, 'kullanici gizli anahtari alamaz');
select throws_ok($$ select app.push_setup('https://kotu.example') $$, '42501', null, 'kullanici adresi degistiremez');
select is(public.push_public_key(), null, 'kurulmadan anahtar yok');

-- Adres denetimi
select throws_ok($$ select t.sub('https://kotu.example/x') $$, 'PY400', null, 'bilinmeyen adres');
select throws_ok($$ select t.sub('http://fcm.googleapis.com/x') $$, 'PY400', null, 'http olmaz');
select throws_ok($$ select t.sub('https://fcm.googleapis.com.kotu.example/x') $$, 'PY400', null, 'benzer ad olmaz');
select throws_ok($$ select t.sub('https://fcm.googleapis.com@kotu.example/x') $$, 'PY400', null, 'kullanici adli adres olmaz');
select throws_ok($$ select t.sub('https://kotupush.apple.com/x') $$, 'PY400', null, 'benzer apple adi olmaz');
select lives_ok($$ select t.sub('https://web.push.apple.com/a') $$, 'apple');
select lives_ok($$ select t.sub('https://fcm.googleapis.com/fcm/send/a') $$, 'google');
select lives_ok($$ select t.sub('https://fcm.googleapis.com/fcm/send/a') $$, 'ayni cihaz yeniden');
reset role;
select is((select count(*)::int from public.push_subscriptions), 2, 'ayni cihaz cogalmaz');

-- Tetik
select t.notice('a', 'kurulmadan');
select is(t.calls(), 0::bigint, 'adres yokken istek cikmaz');
select app.push_setup('https://ornek.supabase.co/functions/v1/push');
select is(t.calls(), 1::bigint, 'kurulum islevi cagirir');
select t.notice('b', 'cihazsiz');
select is(t.calls(), 2::bigint, 'bekleyen varken her yeni bildirim cagirir');

-- Islevin RPC'leri
set local role service_role;
select throws_ok($$ select public.push_claim('yanlis') $$, 'PY403', null, 'yanlis sir');
select throws_ok($$ select public.push_claim(null) $$, 'PY403', null, 'bos sir');
select is(public.push_keys('sir', 'acik', 'gizli') ->> 'public_key', 'acik', 'anahtar yazilir');
select is(public.push_keys('sir', 'yeni', 'yeni') ->> 'private_key', 'gizli', 'var olan anahtar degismez');
create temp table got as select public.push_claim('sir') as j;
select is(jsonb_array_length((select j from got)), 1, 'yalniz cihazi olan uyenin bildirimi');
select is(jsonb_array_length((select j -> 0 -> 'devices' from got)), 2, 'iki cihazina da');
select is(public.push_claim('sir'), '[]'::jsonb, 'ikinci kez gitmez');
reset role;
select t.notice('b', 'cihazsiz2');
select is(t.calls(), 2::bigint, 'cihazi olmayan icin istek cikmaz');

update public.notifications set created_at = clock_timestamp() where ref_id = t.id('kurulmadan');
select is((select count(*)::int from app.push_pending()), 1, 'yenilenen bildirim yeniden gider');
update public.notifications set read_at = now() where ref_id = t.id('kurulmadan');
select is((select count(*)::int from app.push_pending()), 0, 'okunmus gitmez');
select t.notice('a', 'eski');
update public.notifications set created_at = now() - interval '2 hours' where ref_id = t.id('eski');
select is((select count(*)::int from app.push_pending()), 0, 'eski bildirim gitmez');

-- Hesap degisimi, kapatma, sinir
set local role authenticated;
select is(public.push_public_key(), 'acik', 'kurulunca anahtar gorunur');
select t.login('ub');
select public.push_unsubscribe('https://web.push.apple.com/a');
select t.sub('https://fcm.googleapis.com/fcm/send/a');
reset role;
select is((select member_id from public.push_subscriptions where endpoint like '%apple%'), t.id('ua'), 'baskasinin cihazi silinmez');
select is((select member_id from public.push_subscriptions where endpoint like '%fcm%'), t.id('ub'), 'cihaz yeni hesaba gecer');
set local role service_role;
select public.push_forget('sir', array['https://web.push.apple.com/a']);
set local role authenticated;
select t.sub('https://fcm.googleapis.com/fcm/send/n' || g) from generate_series(1, 14) g;
reset role;
select is((select count(*)::int from public.push_subscriptions where member_id = t.id('ua')), 0, 'kapanan cihaz silinir');
select is((select count(*)::int from public.push_subscriptions where member_id = t.id('ub')), 10, 'uye basina 10 cihaz');
delete from public.members where id = t.id('ub');
select is((select count(*)::int from public.push_subscriptions), 0, 'uye silinince cihazlar gider');

select * from finish();
rollback;
