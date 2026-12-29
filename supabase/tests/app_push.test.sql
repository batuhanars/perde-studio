-- Uygulama bildirimi (FCM) pgTAP. Islev cagrilmaz; dosya geri alinir.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create schema t;
grant usage on schema t to authenticated, anon, service_role;
create function t.id(p text) returns uuid language sql immutable as $$ select md5(p)::uuid $$;
create function t.firm(k text) returns void language sql as $$
  insert into auth.users (id, email, aud, role) values (t.id('u' || k), 'fcm.' || k || '@ornek.com', 'authenticated', 'authenticated');
  insert into public.companies (id, subscription_ends_on) values (t.id('c' || k), '2099-12-31');
  insert into public.members (id, company_id, full_name, role, active) values (t.id('u' || k), t.id('c' || k), 'Yönetici', 'owner', true);
  insert into public.company_settings (company_id, name) values (t.id('c' || k), 'Firma ' || k);
$$;
select t.firm('a'), t.firm('b');
create function t.login(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true);
$$;
create function t.sub(p_token text) returns void language sql as $$ select public.push_app_subscribe(p_token) $$;
create function t.token(p text) returns text language sql immutable as $$ select 'fcm-token-' || p || ':APA91b_ornek' $$;
create function t.today() returns date language sql stable as $$ select (now() at time zone 'Europe/Istanbul')::date $$;
create function t.notice(p_key text, p_kind text, p_date date, p_ref uuid, p_title text, p_body text) returns void language sql as $$
  insert into public.notifications (id, company_id, member_id, kind, ref_date, ref_id, title, body)
  values (t.id(p_key), t.id('ca'), t.id('ua'), p_kind, p_date, coalesce(p_ref, t.id(p_key)), p_title, p_body);
$$;
update public.push_config set secret = 'sir', function_url = null, public_key = null, private_key = null;

-- Yetki
set local role anon;
select throws_ok($$ select t.sub(t.token('x')) $$, '42501', null, 'anon cihaz ekleyemez');
set local role authenticated;
select t.login('ua');
select throws_ok($$ select * from public.app_push_devices $$, '42501', null, 'cihaz tablosu kapali');
select throws_ok($$ select public.push_app_forget('sir', array['x']) $$, '42501', null, 'kullanici kayit dusuremez');
select throws_ok($$ select * from app.push_app_text(t.id('x')) $$, '42501', null, 'metin islevi kapali');
select throws_ok($$ select t.sub('kisa') $$, 'PY400', null, 'kisa kayit');
select throws_ok($$ select t.sub(repeat('a b ', 20)) $$, 'PY400', null, 'bosluklu kayit');
select lives_ok($$ select t.sub(t.token('1')) $$, 'kayit');
select lives_ok($$ select t.sub(t.token('1')) $$, 'ayni kayit yeniden');
reset role;
select is((select count(*)::int from public.app_push_devices), 1, 'ayni cihaz cogalmaz');

-- Bildirimler: her turde ad, telefon, adres, not basliktan ve metinden gelir (virgullu ad dahil).
insert into public.customers (id, company_id, name, phone, address, created_at, created_by)
values (t.id('mus'), t.id('ca'), 'Yılmaz, Ayşe Hanım', '0555 000 00 00', 'Gül Sokak 3', now(), t.id('ua'));
insert into public.calendar_entries (id, company_id, kind, day, at_time, customer_id, note)
values (t.id('e1'), t.id('ca'), 'measure', t.today(), '14:00', t.id('mus'), 'Kapıcıda anahtar'),
       (t.id('e2'), t.id('ca'), 'install', t.today(), '09:30', t.id('mus'), null);
insert into public.calendar_entries (id, company_id, kind, day, at_time, title)
values (t.id('e3'), t.id('ca'), 'arrival', t.today(), '11:00', 'Yılmaz, Ayşe Hanım tülü'),
       (t.id('e4'), t.id('ca'), 'other', t.today(), '16:00', 'Yılmaz, Ayşe Hanım aranacak');

select t.notice('due0', 'delivery_due', t.today(), null, 'Yılmaz, Ayşe Hanım, teslim bugün', 'Tüm ürünler mağazada');
select t.notice('due1', 'delivery_due', t.today() + 1, null, 'Yılmaz, Ayşe Hanım, teslim yarın', 'Tüm ürünler mağazada');
select t.notice('due3', 'delivery_due', t.today() + 3, null, 'Yılmaz, Ayşe Hanım, teslime 3 gün kaldı', '2 ürün henüz mağazada değil: 2 sipariş verildi');
select t.notice('miss', 'items_missing', t.today() + 1, null, 'Yılmaz, Ayşe Hanım, teslim yarın', '2 ürün hâlâ mağazada değil');
select t.notice('late', 'delivery_overdue', t.today() - 1, null, 'Yılmaz, Ayşe Hanım, teslim günü geçti', 'Teslim tarihi 01.01.2027, iş henüz tamamlanmadı.');
select t.notice('agenda', 'agenda_today', t.today(), null, 'Bugün 2 randevunuz var', E'14:00 Ölçü · Yılmaz, Ayşe Hanım\n09:30 Montaj · Yılmaz, Ayşe Hanım');
select t.notice(k, 'appointment_soon', t.today(), t.id(e), '14:00 Ölçü · Yılmaz, Ayşe Hanım', E'0555 000 00 00\nGül Sokak 3\nKapıcıda anahtar')
from (values ('s1', 'e1'), ('s2', 'e2'), ('s3', 'e3'), ('s4', 'e4')) v(k, e);
select t.notice('reply', 'support_reply', t.today(), null, 'Destek talebiniz cevaplandı', 'Konu metni');
select t.notice('ann', 'announcement', t.today(), null, 'Yeni özellik', repeat('u', 300));
select t.notice('sub1', 'subscription_expiring', t.today() + 3, null, 'Aboneliğiniz yakında bitiyor', 'Bitiş tarihi: 01.01.2027');
select t.notice('sub2', 'subscription_expired', t.today() - 1, null, 'Aboneliğiniz sona erdi', 'Bitiş tarihi: 01.01.2027');

create function t.text(p text) returns text language sql as $$ select title || ' | ' || body from app.push_app_text(t.id(p)) $$;
select is(t.text('due0'), 'Teslim bugün | Tüm ürünler mağazada', 'teslim bugun');
select is(t.text('due1'), 'Teslim yarın | Tüm ürünler mağazada', 'teslim yarin');
select is(t.text('due3'), 'Teslime 3 gün kaldı | 2 ürün henüz mağazada değil: 2 sipariş verildi', 'teslime N gun');
select is(t.text('miss'), 'Teslim yarın | 2 ürün hâlâ mağazada değil', 'eksik urun');
select is(t.text('late'), 'Teslim günü geçti | Teslim tarihi 01.01.2027, iş henüz tamamlanmadı.', 'gecikme');
select is(t.text('agenda'), 'Bugün 2 randevunuz var | Takvimi açmak için dokunun.', 'gunluk ozet');
select is(t.text('s1'), '14:00 Ölçü randevusu | Ayrıntı için dokunun.', 'olcu');
select is(t.text('s2'), '09:30 Montaj randevusu | Ayrıntı için dokunun.', 'montaj');
select is(t.text('s3'), '11:00 Ürün gelecek | Ayrıntı için dokunun.', 'urun gelecek');
select is(t.text('s4'), '16:00 Takvim kaydı | Ayrıntı için dokunun.', 'diger kayit');
select is(t.text('reply'), 'Destek talebiniz cevaplandı | ', 'destek cevabi');
select is((select length(body) from app.push_app_text(t.id('ann'))), 200, 'duyuru kisalir');
select is(t.text('sub1'), null, 'abonelik yaklasiyor gitmez');
select is(t.text('sub2'), null, 'abonelik bitti gitmez');

set local role service_role;
create temp table got as select public.push_claim('sir') as j;
reset role;
select is((select count(*)::int from got, jsonb_array_elements(j)), 12, 'abonelik disindaki her bildirim');
select is((select count(*)::int from got, jsonb_array_elements(j) m
           where (m ->> 'app_title') || (m ->> 'app_body') ~ '(Yılmaz|Ayşe|0555|Gül Sokak|anahtar)'), 0,
          'uygulama metninde ad, telefon, adres, not yok');
select is((select m -> 'app_devices' from got, jsonb_array_elements(j) m where m ->> 'id' = t.id('due0')::text),
          jsonb_build_array(t.token('1')), 'cihaz listesi');
select is((select m ->> 'ref_date' from got, jsonb_array_elements(j) m where m ->> 'id' = t.id('due0')::text),
          t.today()::text, 'gun bilgisi');
select is((select m ->> 'title' from got, jsonb_array_elements(j) m where m ->> 'id' = t.id('due0')::text),
          'Yılmaz, Ayşe Hanım, teslim bugün', 'web basligi degismez');

-- Web cihazi olan uyede abonelik bildirimi web'e gider, uygulamaya gitmez.
set local role authenticated;
select public.push_subscribe('https://fcm.googleapis.com/fcm/send/web', repeat('A', 87), repeat('B', 22));
reset role;
set local role service_role;
create temp table web as select public.push_claim('sir') as j;
reset role;
select is((select count(*)::int from web, jsonb_array_elements(j) m
           where m ->> 'kind' like 'subscription%' and m -> 'app_devices' = '[]'::jsonb and jsonb_array_length(m -> 'devices') = 1),
          2, 'abonelik yalniz web');

-- Baskasi, hesap degisimi, sinir, dusurme
set local role authenticated;
select t.login('ub');
select public.push_app_unsubscribe(t.token('1'));
reset role;
select is((select member_id from public.app_push_devices where token = t.token('1')), t.id('ua'), 'baskasinin kaydi silinmez');
set local role authenticated;
select t.sub(t.token('1'));
reset role;
select is((select member_id from public.app_push_devices where token = t.token('1')), t.id('ub'), 'kayit yeni hesaba gecer');
set local role authenticated;
select t.sub(t.token('n' || g)) from generate_series(1, 14) g;
reset role;
select is((select count(*)::int from public.app_push_devices where member_id = t.id('ub')), 10, 'uye basina 10 cihaz');
select is((select count(*)::int from public.app_push_devices where token = t.token('n14')), 1, 'en yeni kalir');
set local role service_role;
select throws_ok($$ select public.push_app_forget('yanlis', array['x']) $$, 'PY403', null, 'yanlis sir');
select public.push_app_forget('sir', array[t.token('n14')]);
reset role;
select is((select count(*)::int from public.app_push_devices where token = t.token('n14')), 0, 'olu kayit silinir');
set local role authenticated;
select public.push_app_unsubscribe(t.token('n13'));
reset role;
select is((select count(*)::int from public.app_push_devices where token = t.token('n13')), 0, 'kendi kaydini kapatir');

select * from finish();
rollback;
