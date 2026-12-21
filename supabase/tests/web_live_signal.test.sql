-- Web canli B1-1 pgTAP: "degisti" sinyali + kanal okuma politikasi.
-- Contract: contracts/WEB_CANLI_B1_CONTRACT.md §2.5. Uzak veritabaninda kosmak PM'in isi.
begin;

create extension if not exists pgtap with schema extensions;

select plan(24);

-- Fixture (edit_holds.test.sql deseni). Firma A: a_owner, a_staff. Firma B: b_owner.
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'staff.a@ornek.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner.b@ornek.com', 'authenticated', 'authenticated');

insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date + 30),
  ('b0b0b0b0-0000-0000-0000-00000000000b', current_date + 30);

insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Yönetici', 'owner', true),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Çalışan', 'staff', true),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Yönetici', 'owner', true);

insert into public.company_settings (company_id, name) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A'),
  ('b0b0b0b0-0000-0000-0000-00000000000b', 'Firma B');

insert into public.customers (id, company_id, name, created_at, created_by) values
  ('c0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Müşteri', now(), 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Çalışan Müşteri', now(), 'aaaaaaaa-0000-0000-0000-000000000002');

-- O1: a_owner'ın. O2: a_staff'ın (a_owner buraya yazamaz).
insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id) values
  ('e0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 1, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000002', 2, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002');

insert into public.rooms (id, company_id, order_id, sort_index, name) values
  ('f0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 0, 'Salon'),
  ('f0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000002', 0, 'Yatak');

-- Okuma yardımcıları: mesajlar süper kullanıcı yetkisiyle okunur (RLS politikası aşağıda ayrıca denenir).
create schema t;
grant usage on schema t to authenticated, anon;
create function t.push(p jsonb) returns jsonb language sql as $$
  select public.sync_push(p || '{"client_schema":27,"client_id":"11111111-1111-1111-1111-111111111111"}'::jsonb)
$$;
grant execute on function t.push(jsonb) to authenticated;

create function t.sorted_ids(p jsonb) returns text language sql as $$
  select coalesce(string_agg(x, ',' order by x), '') from jsonb_array_elements_text(p -> 'order_ids') as x
$$;

-- ---------------------------------------------------------------------------
-- sync_push sinyali (a_owner)
-- ---------------------------------------------------------------------------
delete from realtime.messages;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok($$select t.push('{"tables":{
  "orders":[{"id":"e0000000-0000-0000-0000-000000000007","customer_id":"c0000000-0000-0000-0000-000000000001","number":7,"status":"draft","order_date":"2026-12-01T10:00:00Z"}],
  "windows":[{"id":"f1000000-0000-0000-0000-000000000001","order_id":"e0000000-0000-0000-0000-000000000001","room_id":"f0000000-0000-0000-0000-000000000001","sort_index":0,"canvas_x":0,"canvas_y":0}]}}'::jsonb)$$,
  '1: orders + windows push kabul edilir');
reset role;

select is((select count(*)::int from realtime.messages where topic = 'company:a0a0a0a0-0000-0000-0000-00000000000a'), 1,
  '2: push company:<firma> konusuna tek mesaj yazar');
select is((select payload ->> 'kind' from realtime.messages limit 1), 'data', '3: kind data');
select is(t.sorted_ids((select payload from realtime.messages limit 1)),
  'e0000000-0000-0000-0000-000000000001,e0000000-0000-0000-0000-000000000007',
  '4: order_ids orders satırı ve windows satırının siparişini içerir (tekrarsız)');
select is((select payload ->> 'client_id' from realtime.messages limit 1), '11111111-1111-1111-1111-111111111111',
  '5: client_id doğru gelir');
select is((select event from realtime.messages limit 1), 'changed', '6: olay adı changed');

-- Boş push ve tümü reddedilen push sinyal atmaz.
delete from realtime.messages;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select t.push('{"tables":{}}'::jsonb);
select t.push('{"tables":{"rooms":[{"id":"f0000000-0000-0000-0000-000000000003","order_id":"e0000000-0000-0000-0000-000000000002","sort_index":1,"name":"Reddedilir"}]}}'::jsonb);
reset role;
select is((select count(*)::int from realtime.messages), 0, '7: boş push ve tümü reddedilen push mesaj yazmaz');

-- company_settings push'u: kind data, sipariş yok.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select t.push('{"company_settings":{"name":"Firma A Yeni"}}'::jsonb);
reset role;
select is((select payload ->> 'kind' from realtime.messages limit 1), 'data', '8: company_settings push kind data');
select is((select payload -> 'order_ids' from realtime.messages limit 1), '[]'::jsonb, '9: company_settings push order_ids boş');

-- ---------------------------------------------------------------------------
-- Tutuş sinyali
-- ---------------------------------------------------------------------------
delete from realtime.messages;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'web', '22222222-2222-2222-2222-222222222222');
reset role;
select is((select payload ->> 'kind' from realtime.messages limit 1), 'hold', '10: claim kind hold');
select is(t.sorted_ids((select payload from realtime.messages limit 1)), 'e0000000-0000-0000-0000-000000000001', '11: claim order_ids = [sipariş]');
select is((select payload ->> 'client_id' from realtime.messages limit 1), '22222222-2222-2222-2222-222222222222', '12: claim client_id');

-- Aynı istemcinin süre tazelemesi sinyal atmaz.
delete from realtime.messages;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'web', '22222222-2222-2222-2222-222222222222');
reset role;
select is((select count(*)::int from realtime.messages), 0, '13: aynı istemcinin tazelemesi mesaj yazmaz');

-- Devralma sinyal atar.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'tablet', '33333333-3333-3333-3333-333333333333', true);
reset role;
select is((select count(*)::int from realtime.messages where payload ->> 'kind' = 'hold'), 1, '14: devralma hold sinyali yazar');

-- Başkasının release'i etkisiz: mesaj yok; sahibinin release'i mesaj yazar.
delete from realtime.messages;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.order_edit_release('e0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222');
reset role;
select is((select count(*)::int from realtime.messages), 0, '15: tutuşu silmeyen release mesaj yazmaz');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.order_edit_release('e0000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333');
reset role;
select is((select payload ->> 'kind' from realtime.messages limit 1), 'hold', '16: release hold sinyali yazar');

-- ---------------------------------------------------------------------------
-- Üst sınır ve payload biçimi (yardımcı doğrudan, süper kullanıcı)
-- ---------------------------------------------------------------------------
delete from realtime.messages;
select app.signal_company_change('a0a0a0a0-0000-0000-0000-00000000000a', 'data',
  array(select gen_random_uuid() from generate_series(1, 51)), null);
select is((select payload ->> 'all' from realtime.messages limit 1), 'true', '17: 51 kimlikte all true');
select is((select payload -> 'order_ids' from realtime.messages limit 1), '[]'::jsonb, '18: 51 kimlikte liste boş');
select is((select array_agg(k order by k) from realtime.messages, jsonb_object_keys(payload - 'id') k), array['all', 'client_id', 'kind', 'order_ids'],
  '19: üst sınır payload anahtarları yalnız kind, order_ids, client_id, all (id Realtime''ın kendi alanı, karşılaştırmadan önce payload - ''id'')');

delete from realtime.messages;
select app.signal_company_change('a0a0a0a0-0000-0000-0000-00000000000a', 'data', array['e0000000-0000-0000-0000-000000000001']::uuid[], null);
select is((select array_agg(k order by k) from realtime.messages, jsonb_object_keys(payload - 'id') k), array['client_id', 'kind', 'order_ids'],
  '20: normal payload anahtarları yalnız kind, order_ids, client_id (id Realtime''ın kendi alanı, payload - ''id'')');

-- ---------------------------------------------------------------------------
-- Kanal okuma politikası
-- ---------------------------------------------------------------------------
delete from realtime.messages;
select app.signal_company_change('a0a0a0a0-0000-0000-0000-00000000000a', 'data', '{}', null);
select app.signal_company_change('b0b0b0b0-0000-0000-0000-00000000000b', 'data', '{}', null);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select set_config('realtime.topic', 'company:a0a0a0a0-0000-0000-0000-00000000000a', true);
select is((select count(*)::int from realtime.messages where topic = 'company:a0a0a0a0-0000-0000-0000-00000000000a'), 1,
  '21: A üyesi company:A mesajını görür');
select set_config('realtime.topic', 'company:b0b0b0b0-0000-0000-0000-00000000000b', true);
select is((select count(*)::int from realtime.messages where topic = 'company:b0b0b0b0-0000-0000-0000-00000000000b'), 0,
  '22: A üyesi company:B mesajını görmez');
select throws_ok($$insert into realtime.messages (topic, extension, payload, event, private)
  values ('company:a0a0a0a0-0000-0000-0000-00000000000a', 'broadcast', '{}'::jsonb, 'changed', true)$$,
  '42501', null, '23: authenticated realtime.messages''a insert yapamaz');
select throws_ok($$select app.signal_company_change('a0a0a0a0-0000-0000-0000-00000000000a', 'data', '{}', null)$$,
  '42501', null, '24: authenticated sinyal yardımcısını çağıramaz');

select * from finish();
rollback;
