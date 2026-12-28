-- Web D2a pgTAP: client_id kapısı + yeni siparişte numara çakışması. Contract: contracts/WEB_D2_FORMLAR_CONTRACT.md §2c.
begin;

create extension if not exists pgtap with schema extensions;

select plan(29);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner.b@ornek.com', 'authenticated', 'authenticated');

insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date + 30),
  ('b0b0b0b0-0000-0000-0000-00000000000b', current_date + 30);

insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Yönetici', 'owner', true),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Yönetici', 'owner', true);

insert into public.company_settings (company_id, name) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A'),
  ('b0b0b0b0-0000-0000-0000-00000000000b', 'Firma B');

insert into public.customers (id, company_id, name, created_at, created_by) values
  ('c0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Müşteri', now(), 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000003', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Müşteri', now(), 'bbbbbbbb-0000-0000-0000-000000000001');

-- A: 1..3 var (sayaç tetikleyiciyle 4). B: 1.
insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id) values
  ('e0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 1, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 2, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000003', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 3, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000004', 'b0b0b0b0-0000-0000-0000-00000000000b', 'c0000000-0000-0000-0000-000000000003', 1, 'draft', now(), 'bbbbbbbb-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001');

create schema t;
grant usage on schema t to authenticated;
create temp table res (k text, v jsonb);
grant all on res to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 1. client_id yok / null / sayı değil: SY426, hiçbir satır yazılmaz
select throws_ok($$select public.sync_push('{"client_schema":30,"tables":{"customers":[{"id":"d1000000-0000-0000-0000-000000000001","name":"yazilmamali","created_at":"2026-11-01T10:00:00Z"}]}}')$$,
  'SY426', 'update_required', '1a: client_id yok: SY426');
select throws_ok($$select public.sync_push('{"client_schema":30,"client_id":null,"tables":{"customers":[{"id":"d1000000-0000-0000-0000-000000000001","name":"yazilmamali","created_at":"2026-11-01T10:00:00Z"}]}}')$$,
  'SY426', 'update_required', '1b: client_id null: SY426');
select throws_ok($$select public.sync_push('{"client_schema":30,"client_id":5,"tables":{}}')$$,
  'SY426', 'update_required', '1c: client_id metin değil: SY426');
select throws_ok($$select public.sync_push('{"client_schema":30,"tables":{"orders":[{"id":"e0000000-0000-0000-0000-0000000000f1","customer_id":"c0000000-0000-0000-0000-000000000001","number":50,"status":"draft","order_date":"2026-12-01T10:00:00Z"}]}}')$$,
  'SY426', 'update_required', '1d: client_id yok, siparişli yük: SY426');
reset role;
select is((select count(*)::int from public.customers where id = 'd1000000-0000-0000-0000-000000000001'), 0, '1e: müşteri yazılmadı');
select is((select count(*)::int from public.orders where number = 50 and company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 0, '1f: sipariş yazılmadı');
select is((select next_number from public.order_number_counters where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 4, '1g: sayaç değişmedi');

-- 2. client_id'li: bugünkü davranış
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"customers":[{"id":"d1000000-0000-0000-0000-000000000001","name":"Yeni","created_at":"2026-11-01T10:00:00Z"}]}}') -> 'accepted'),
  1, '2: client_id ile müşteri kabul edilir');

-- 6. sync_pull client_id olmadan çalışır
select ok((public.sync_pull(null, 30)) ->> 'cursor' is not null, '6: sync_pull client_id olmadan çalışır');
insert into res select 'cursor', to_jsonb(public.sync_pull(null, 30) ->> 'cursor');

-- 3. yeni sipariş, numara 2 başka siparişte: sayaçtan sıradaki (4)
insert into res select 'p3', public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"orders":[{"id":"e0000000-0000-0000-0000-0000000000a1","customer_id":"c0000000-0000-0000-0000-000000000001","number":2,"status":"draft","order_date":"2026-12-01T10:00:00Z"}]}}');
select is((select v -> 'rejected' from res where k = 'p3'), '[]'::jsonb, '3a: çakışan numara reddedilmez');
select is((select (v -> 'accepted' -> 0 ->> 'number')::int from res where k = 'p3'), 4, '3b: accepted girdisi yeni numarayı taşır');
reset role;
select is((select number from public.orders where id = 'e0000000-0000-0000-0000-0000000000a1'), 4, '3c: yeni sipariş sayaçtaki sıradaki numarayı aldı');
select is((select number from public.orders where id = 'e0000000-0000-0000-0000-000000000002'), 2, '3d: eski sipariş numarası durur');
select is((select next_number from public.order_number_counters where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 5, '3e: sayaç ilerledi');

-- 3f. tablet çekmesi: satır bu işlemde damgalandı (sync_txid), yani sonraki çekmede gelir; tablet yankıyı atlamaz,
-- içerik karşılaştırır (mobile/src/persistence/applyRowOps.ts), numara farklı olduğu için yeni numarayı yazar.
-- (Aynı işlemde sync_pull kendi damgalarını göremez; bu yüzden damga doğrudan okunur.)
select is((select o.sync_txid = pg_current_xact_id() from public.orders o where o.id = 'e0000000-0000-0000-0000-0000000000a1'),
  true, '3f: numara değişen sipariş satırı sync_txid ile damgalandı (çekmede gelir)');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 4. var olan sipariş, yükte farklı numara: bulutta duran korunur, diğer alanlar yazılır
insert into res select 'p4', public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"orders":[{"id":"e0000000-0000-0000-0000-0000000000a1","customer_id":"c0000000-0000-0000-0000-000000000001","number":2,"status":"draft","order_date":"2026-12-01T10:00:00Z","note":"degisti"}]}}');
select is((select v -> 'rejected' from res where k = 'p4'), '[]'::jsonb, '4a: var olan siparişte numara farkı reddedilmez');
reset role;
select is((select number from public.orders where id = 'e0000000-0000-0000-0000-0000000000a1'), 4, '4b: bulutta duran numara korundu');
select is((select note from public.orders where id = 'e0000000-0000-0000-0000-0000000000a1'), 'degisti', '4c: diğer alanlar yazıldı');
select is((select next_number from public.order_number_counters where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 5, '4d: sayaç oynamadı');

-- 5. aynı yükte iki yeni sipariş aynı (boştaki) numarayla: ikisi farklı numara alır
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into res select 'p5', public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"orders":[
  {"id":"e0000000-0000-0000-0000-0000000000b1","customer_id":"c0000000-0000-0000-0000-000000000001","number":9,"status":"draft","order_date":"2026-12-01T10:00:00Z"},
  {"id":"e0000000-0000-0000-0000-0000000000b2","customer_id":"c0000000-0000-0000-0000-000000000001","number":9,"status":"draft","order_date":"2026-12-01T10:00:00Z"}]}}');
reset role;
select is((select count(distinct number)::int from public.orders where id in ('e0000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-0000000000b2')), 2, '5a: iki yeni sipariş farklı numara aldı');
select is((select array_agg(number order by number) from public.orders where id in ('e0000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-0000000000b2')), array[9, 10], '5b: biri 9, çakışan sayaçtan sıradaki (sayaç 10)');

-- 7. D2e: var olan satırda kısmi yük (yalnız id + değişen sütun): değişmeyen sütunlar aynen kalır
update public.orders set delivery_date = '2026-12-20', locked_at = '2026-12-02T10:00:00Z'
 where id = 'e0000000-0000-0000-0000-000000000001';
update public.customers set phone = '0555 000 00 01', address = 'Eski adres'
 where id = 'c0000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into res select 'p7a', public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"orders":[{"id":"e0000000-0000-0000-0000-000000000001","note":"kismi"}]}}');
insert into res select 'p7b', public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"customers":[{"id":"c0000000-0000-0000-0000-000000000001","address":"Yeni adres"}]}}');
reset role;
select is((select v -> 'rejected' from res where k = 'p7a'), '[]'::jsonb, '7a: kısmi sipariş satırı kabul edildi');
select is((select o.note || '|' || o.delivery_date::text || '|' || (o.locked_at is not null)::text || '|' || o.number::text from public.orders o where o.id = 'e0000000-0000-0000-0000-000000000001'),
  'kismi|2026-12-20|true|1', '7b: not değişti; teslim tarihi, kilit ve numara aynen kaldı');
select is((select v -> 'rejected' from res where k = 'p7b'), '[]'::jsonb, '7c: kısmi müşteri satırı kabul edildi');
select is((select c.name || '|' || c.phone || '|' || c.address from public.customers c where c.id = 'c0000000-0000-0000-0000-000000000001'),
  'A Müşteri|0555 000 00 01|Yeni adres', '7d: adres değişti; ad ve telefon aynen kaldı');

-- 8. D2e: kısmi satır başka üyenin tuttuğu siparişte edit_held ile reddedilir, satır değişmez
insert into auth.users (id, email, aud, role) values ('aaaaaaaa-0000-0000-0000-000000000002', 'staff.a@ornek.com', 'authenticated', 'authenticated');
insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Çalışan', 'staff', true);
insert into public.order_edit_holds (order_id, company_id, member_id, client_kind, client_id)
values ('e0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000002', 'tablet', '22222222-2222-2222-2222-222222222222');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into res select 'p8', public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"orders":[{"id":"e0000000-0000-0000-0000-000000000002","note":"yazilmamali"}]}}');
reset role;
select is((select v -> 'rejected' -> 0 ->> 'reason' from res where k = 'p8'), 'edit_held', '8a: kısmi satır tutuş başkasındayken edit_held');
select is((select note from public.orders where id = 'e0000000-0000-0000-0000-000000000002'), null, '8b: satır değişmedi');

-- 9. D2e: başka firmanın müşteri id'siyle kısmi satır reddedilir, satır değişmez
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into res select 'p9', public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"customers":[{"id":"c0000000-0000-0000-0000-000000000003","address":"ele gecirildi"}]}}');
reset role;
select is(jsonb_array_length((select v -> 'rejected' from res where k = 'p9')), 1, '9a: başka firmanın müşterisine kısmi satır reddedildi');
select is((select address from public.customers where id = 'c0000000-0000-0000-0000-000000000003'), null, '9b: satır değişmedi');

select * from finish();
rollback;
