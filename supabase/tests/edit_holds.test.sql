-- Web D1a pgTAP: düzenleme tutuşu. Contract: contracts/WEB_D1_DUZENLEME_TUTUSU_CONTRACT.md §1d.
begin;

create extension if not exists pgtap with schema extensions;

select plan(57);

-- Fixture (sync.test.sql deseni). Firma A: a_owner, a_staff. Firma B: b_owner.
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
  ('c0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Çalışan Müşteri', now(), 'aaaaaaaa-0000-0000-0000-000000000002'),
  ('c0000000-0000-0000-0000-000000000003', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Müşteri', now(), 'bbbbbbbb-0000-0000-0000-000000000001');

-- O1, O3, O5, O6: a_owner'ın. O2: a_staff'ın. O4: B firması. O3 tamamlanmış (locked_at dolu).
insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id, locked_at) values
  ('e0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 1, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', null),
  ('e0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000002', 2, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002', null),
  ('e0000000-0000-0000-0000-000000000003', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 3, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', now()),
  ('e0000000-0000-0000-0000-000000000004', 'b0b0b0b0-0000-0000-0000-00000000000b', 'c0000000-0000-0000-0000-000000000003', 1, 'draft', now(), 'bbbbbbbb-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', null),
  ('e0000000-0000-0000-0000-000000000005', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 4, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', null),
  ('e0000000-0000-0000-0000-000000000006', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 5, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', null);

insert into public.rooms (id, company_id, order_id, sort_index, name) values
  ('f0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 0, 'Salon');

-- İstemciler: T1, T2 tablet; W1, W2 web.
create schema t;
grant usage on schema t to authenticated, anon;
create function t.holder_kind(p jsonb) returns text language sql as $$ select p -> 'holder' ->> 'client_kind' $$;
grant execute on function t.holder_kind(jsonb) to authenticated;

create function t.push_other() returns jsonb language sql as $$
  select public.sync_push('{"client_schema":30,"client_id":"22222222-2222-2222-2222-222222222222","tables":{
    "orders":[{"id":"e0000000-0000-0000-0000-000000000001","customer_id":"c0000000-0000-0000-0000-000000000001","number":1,"status":"draft","order_date":"2026-12-01T10:00:00Z","note":"x"}],
    "rooms":[{"id":"f0000000-0000-0000-0000-000000000001","order_id":"e0000000-0000-0000-0000-000000000001","sort_index":0,"name":"Salon 4"}],
    "order_payments":[{"id":"f0000000-0000-0000-0000-000000000009","order_id":"e0000000-0000-0000-0000-000000000001","paid_on":"2026-12-01","amount":10}]}}')
$$;
grant execute on function t.push_other() to authenticated;
create temp table res (v jsonb);
grant all on res to authenticated;

-- ---------------------------------------------------------------------------
-- a_owner: alma, tazeleme, başkasındayken
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is((public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'tablet', '11111111-1111-1111-1111-111111111111') ->> 'held_by_me')::boolean,
  true, '1: boş tutuş alınır');
select is(public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'tablet', '11111111-1111-1111-1111-111111111111') -> 'holder' ->> 'full_name',
  'A Yönetici', '2: holder adı üyeden gelir');
select is((public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'tablet', '11111111-1111-1111-1111-111111111111') -> 'holder' -> 'expires_at'),
  'null'::jsonb, '3: tablet tutuşu süresiz (expires_at null)');
select is(public.order_edit_status('e0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111') ->> 'client_kind', 'tablet', '4: status tutuşu gösterir');

-- aynı istemcide tazeleme claimed_at'i korur
reset role;
update public.order_edit_holds set claimed_at = now() - interval '3 days' where order_id = 'e0000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'tablet', '11111111-1111-1111-1111-111111111111') -> 'holder' ->> 'claimed_at')::timestamptz < now() - interval '2 days',
  true, '5: aynı istemcide claimed_at korunur');

-- aynı üyenin başka istemcisi engellenmez; tablet tutuşu yerinde kalır (TUTUS_KISI)
insert into res select public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'web', '22222222-2222-2222-2222-222222222222');
select is((select v ->> 'held_by_me' from res)::boolean, true, '6: aynı üyenin panel istemcisi düzenleyebilir');
select is((select v -> 'holder' ->> 'client_id' from res), '22222222-2222-2222-2222-222222222222', '7: cevapta çağıranın kimliği döner');
truncate res;
reset role;
select is((select client_kind || ' ' || (expires_at is null) from public.order_edit_holds where order_id = 'e0000000-0000-0000-0000-000000000001'), 'tablet true',
  '8: tablet satırı yerinde ve süresiz');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.order_edit_status('e0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222'), null, '8b: status aynı üyenin başka istemcisini göstermez');

-- yönetici devralır
select is((public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'web', '22222222-2222-2222-2222-222222222222', true) ->> 'held_by_me')::boolean,
  true, '9: yönetici devralır');
select is(public.order_edit_status('e0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222') ->> 'client_kind', 'web', '10: status artık web');
select is((public.order_edit_status('e0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222') ->> 'expires_at')::timestamptz, now() + interval '30 minutes',
  '11: web tutuşu 30 dk süreli');
select is(public.order_edit_status('e0000000-0000-0000-0000-000000000001'), null, '12: p_client_id göndermeyen eski istemci kendi üyesinin tutuşunu boş görür');

-- release yalnız sahibine çalışır
select public.order_edit_release('e0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111');
select isnt(public.order_edit_status('e0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222'), null, '13: yanlış client_id ile release etkisiz');
select public.order_edit_release('e0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222');
select is(public.order_edit_status('e0000000-0000-0000-0000-000000000001'), null, '14: sahibi release edince tutuş boşalır');

-- ---------------------------------------------------------------------------
-- süre dolumu
-- ---------------------------------------------------------------------------
select public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'web', '22222222-2222-2222-2222-222222222222');
reset role;
update public.order_edit_holds set expires_at = now() - interval '1 minute' where order_id = 'e0000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.order_edit_status('e0000000-0000-0000-0000-000000000001'), null, '15: süresi geçmiş web tutuşu boş sayılır');
select is((public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'tablet', '11111111-1111-1111-1111-111111111111') ->> 'held_by_me')::boolean,
  true, '16: süresi geçmiş tutuşun üstüne başkası alır');
reset role;
update public.order_edit_holds set claimed_at = now() - interval '400 days' where order_id = 'e0000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select isnt(public.order_edit_status('e0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'), null, '17: tablet tutuşu süresiz, 400 gün sonra da geçerli');

-- ---------------------------------------------------------------------------
-- hatalar, görünürlük, tamamlanmış sipariş
-- ---------------------------------------------------------------------------
select throws_ok($$select public.order_edit_claim('e0000000-0000-0000-0000-000000000004', 'tablet', '11111111-1111-1111-1111-111111111111')$$,
  'ED404', 'not_visible', '18: başka firmanın siparişi görünmez (claim)');
select throws_ok($$select public.order_edit_status('e0000000-0000-0000-0000-000000000004')$$,
  'ED404', 'not_visible', '19: başka firmanın siparişi görünmez (status)');
select throws_ok($$select public.order_edit_release('e0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111')$$,
  'ED404', 'not_visible', '20: başka firmanın siparişi görünmez (release)');
select throws_ok($$select public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'masaustu', '11111111-1111-1111-1111-111111111111')$$,
  'ED422', 'invalid_client_kind', '21: geçersiz client_kind');
select is(public.order_edit_claim('e0000000-0000-0000-0000-000000000003', 'tablet', '11111111-1111-1111-1111-111111111111'),
  '{"held_by_me": false, "holder": null}'::jsonb, '22: tamamlanmış sipariş tutuş vermez');
reset role;
select is((select count(*)::int from public.order_edit_holds where order_id = 'e0000000-0000-0000-0000-000000000003'), 0,
  '23: tamamlanmış sipariş için satır yazılmadı');

-- çalışan: kendi siparişinde tutar, devralamaz; başkasının siparişi görünmez
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$select public.order_edit_claim('e0000000-0000-0000-0000-000000000001', 'tablet', '33333333-3333-3333-3333-333333333333')$$,
  'ED404', 'not_visible', '24: çalışan başkasının siparişini göremez');
select is((public.order_edit_claim('e0000000-0000-0000-0000-000000000002', 'tablet', '33333333-3333-3333-3333-333333333333') ->> 'held_by_me')::boolean,
  true, '25: çalışan kendi siparişinde tutuş alır');
-- sipariş yöneticiye atanır, tutuş çalışanda kalır: iki ayrı üye
reset role;
update public.orders set assignee_id = 'aaaaaaaa-0000-0000-0000-000000000001' where id = 'e0000000-0000-0000-0000-000000000002';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((public.order_edit_claim('e0000000-0000-0000-0000-000000000002', 'web', '22222222-2222-2222-2222-222222222222') ->> 'held_by_me')::boolean, false, '26: başka üye tutarken claim reddedilir');
select is(t.holder_kind(public.order_edit_claim('e0000000-0000-0000-0000-000000000002', 'web', '22222222-2222-2222-2222-222222222222')), 'tablet', '26b: red cevabında holder asıl tutan');
select is(public.order_edit_status('e0000000-0000-0000-0000-000000000002') ->> 'full_name', 'A Çalışan', '27: başka üyenin tutuşu status''ta görünür');
select is((public.order_edit_claim('e0000000-0000-0000-0000-000000000002', 'web', '22222222-2222-2222-2222-222222222222', true) ->> 'held_by_me')::boolean, true, '27b: yönetici başka üyeden devralır');
reset role;
update public.orders set assignee_id = 'aaaaaaaa-0000-0000-0000-000000000002' where id = 'e0000000-0000-0000-0000-000000000002';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((public.order_edit_claim('e0000000-0000-0000-0000-000000000002', 'tablet', '33333333-3333-3333-3333-333333333333', true) ->> 'held_by_me')::boolean, false,
  '27c: çalışan devralamaz (yalnız yönetici)');

-- RLS
select is((select count(*)::int from public.order_edit_holds), 1, '28: çalışan yalnız görebildiği siparişin tutuşunu okur');
select throws_ok($$insert into public.order_edit_holds (order_id, company_id, member_id, client_kind, client_id)
  values ('e0000000-0000-0000-0000-000000000005', 'a0a0a0a0-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000002', 'web', '55555555-5555-5555-5555-555555555555')$$,
  '42501', null, '29: doğrudan insert reddedilir');
select throws_ok($$update public.order_edit_holds set client_id = '55555555-5555-5555-5555-555555555555'$$,
  '42501', null, '30: doğrudan update reddedilir');
select throws_ok($$delete from public.order_edit_holds$$, '42501', null, '31: doğrudan delete reddedilir');

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.order_edit_holds), 0, '32: başka firma tutuşları görmez');
reset role;

-- anon
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select public.order_edit_status('e0000000-0000-0000-0000-000000000001')$$, '42501', null, '33: anon RPC çağıramaz');
reset role;

-- ---------------------------------------------------------------------------
-- sync_push
-- ---------------------------------------------------------------------------
-- O1 tabletT1'de (yukarıda). Not: 17'den beri T1 tutuyor.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- client_id kapısı (D2): yoksa ya da null ise SY426 (ayrıntılı testler web_d2.test.sql'de)
select throws_ok($$select public.sync_push('{"client_schema":30,"tables":{"rooms":[{"id":"f0000000-0000-0000-0000-000000000001","order_id":"e0000000-0000-0000-0000-000000000001","sort_index":0,"name":"Salon 2"}]}}')$$,
  'SY426', 'update_required', '34: client_id yokken SY426 (D2)');
select throws_ok($$select public.sync_push('{"client_schema":30,"client_id":null,"tables":{"rooms":[{"id":"f0000000-0000-0000-0000-000000000001","order_id":"e0000000-0000-0000-0000-000000000001","sort_index":0,"name":"Salon 3"}]}}')$$,
  'SY426', 'update_required', '35: client_id null: SY426 (D2)');

-- aynı üyenin başka istemcisi (W2) yazar, T1 tutarken bile
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"22222222-2222-2222-2222-222222222222","tables":{"rooms":[{"id":"f0000000-0000-0000-0000-000000000001","order_id":"e0000000-0000-0000-0000-000000000001","sort_index":0,"name":"Salon"}]}}') -> 'accepted'),
  1, '35b: aynı üyenin başka istemcisi yazabilir');
reset role;
update public.order_edit_holds set member_id = 'aaaaaaaa-0000-0000-0000-000000000002' where order_id = 'e0000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- başka üye tutarken reddedilir, çocuk satırlar dahil
insert into res select t.push_other();
select is(jsonb_array_length((select v from res) -> 'accepted'), 0, '36: başkası tutarken hiçbir satır kabul edilmez');
select is(jsonb_array_length((select v from res) -> 'rejected'), 3, '37: sipariş + oda + ödeme reddedilir');
select is((select v from res) -> 'rejected' -> 0 ->> 'reason', 'edit_held', '38: red nedeni edit_held');
select is((select v from res) -> 'rejected' -> 1 ->> 'detail', 'A Çalışan düzenliyor', '39: detail tutanın adını taşır');
select is((select count(*)::int from jsonb_array_elements((select v from res) -> 'rejected') r where r ->> 'reason' = 'edit_held'), 3,
  '40: çocuk satırlar da edit_held');
reset role;
select is((select name from public.rooms where id = 'f0000000-0000-0000-0000-000000000001'), 'Salon', '41: reddedilen satır yazılmadı');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- tutan istemci kabul edilir
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"rooms":[{"id":"f0000000-0000-0000-0000-000000000001","order_id":"e0000000-0000-0000-0000-000000000001","sort_index":0,"name":"Salon 5"}]}}') -> 'accepted'),
  1, '42: tutan istemcinin satırı kabul edilir');

-- tutuş boşken kabul edilir, tutuş alınmaz
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"22222222-2222-2222-2222-222222222222","tables":{"orders":[{"id":"e0000000-0000-0000-0000-000000000005","customer_id":"c0000000-0000-0000-0000-000000000001","number":4,"status":"draft","order_date":"2026-12-01T10:00:00Z","note":"y"}]}}') -> 'accepted'),
  1, '43: tutuş boşken satır kabul edilir');
reset role;
select is((select count(*)::int from public.order_edit_holds where order_id = 'e0000000-0000-0000-0000-000000000005'), 0, '44: sync_push tutuş almaz');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- locked_at ile tutuş silinir (O1 T1'de)
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"orders":[{"id":"e0000000-0000-0000-0000-000000000001","customer_id":"c0000000-0000-0000-0000-000000000001","number":1,"status":"draft","order_date":"2026-12-01T10:00:00Z","locked_at":"2026-12-17T10:00:00Z"}]}}') -> 'accepted'),
  1, '45: tamamlanan sipariş kabul edilir');
select is(public.order_edit_status('e0000000-0000-0000-0000-000000000001'), null, '46: tamamlanınca tutuş silinir');

-- silinen siparişin tutuşu silinir (O6)
select public.order_edit_claim('e0000000-0000-0000-0000-000000000006', 'tablet', '11111111-1111-1111-1111-111111111111');
select isnt(public.order_edit_status('e0000000-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111'), null, '47: O6 tutuşu var');
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"orders":[{"id":"e0000000-0000-0000-0000-000000000006","customer_id":"c0000000-0000-0000-0000-000000000001","number":5,"status":"draft","order_date":"2026-12-01T10:00:00Z","deleted":true}]}}') -> 'accepted'),
  1, '48: silinen sipariş kabul edilir');
reset role;
select is((select count(*)::int from public.order_edit_holds where order_id = 'e0000000-0000-0000-0000-000000000006'), 0, '49: silinince tutuş silinir');

-- geçersiz client_id
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select public.sync_push('{"client_schema":30,"client_id":"bozuk","tables":{}}')$$, 'P0001', 'Geçersiz client_id', '50: geçersiz client_id çağrıyı reddeder');
-- sürüm kapısı client_id'den önce çalışır
select throws_ok($$select public.sync_push('{"client_id":"11111111-1111-1111-1111-111111111111"}')$$, 'SY426', 'update_required', '51: sürüm kapısı değişmedi');
reset role;

-- hesap silme tablo ile çakışmaz (on delete cascade)
select lives_ok($$delete from public.orders where id = 'e0000000-0000-0000-0000-000000000002'$$, '52: sipariş silinince tutuş FK engellemez');

select * from finish();
rollback;
