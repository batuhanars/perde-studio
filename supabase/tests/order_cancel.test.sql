-- Teslim Revize BE pgTAP: orders.cancelled_at, sync_push iptalde tutus duser, iptal siparise yazim reddedilmez.
-- Contract: contracts/TESLIM_REVIZE_BE_CONTRACT.md. (Yerelde kosulmadi: Docker/psql yok; PM calistirir.)
begin;

create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated');
insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date + 30);
insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Yönetici', 'owner', true);
insert into public.company_settings (company_id, name) values ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A');
insert into public.customers (id, company_id, name, created_at, created_by) values
  ('c0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Müşteri', now(), 'aaaaaaaa-0000-0000-0000-000000000001');
insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id) values
  ('e0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 1, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 2, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');
insert into public.order_edit_holds (order_id, company_id, member_id, client_kind, client_id) values
  ('e0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'tablet', '11111111-1111-1111-1111-111111111111'),
  ('e0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'tablet', '11111111-1111-1111-1111-111111111111');

select has_column('public', 'orders', 'cancelled_at', '1: orders.cancelled_at var');
select col_is_null('public', 'orders', 'cancelled_at', '2: cancelled_at null olabilir');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 3. iptal: kabul edilir ve tutuş düşer
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"orders":[{"id":"e0000000-0000-0000-0000-000000000001","cancelled_at":"2026-12-24T10:00:00Z"}]}}') -> 'accepted'),
  1, '3: iptal yazımı kabul edilir');
reset role;
select is((select count(*)::int from public.order_edit_holds where order_id = 'e0000000-0000-0000-0000-000000000001'), 0, '4: iptalde tutuş düştü');
select is((select count(*)::int from public.order_edit_holds where order_id = 'e0000000-0000-0000-0000-000000000002'), 1, '5: iptal edilmeyen siparişin tutuşu durur');

-- 6. iptal siparişe yazım REDDEDİLMEZ (sahibi kararı)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"22222222-2222-2222-2222-222222222222","tables":{"orders":[{"id":"e0000000-0000-0000-0000-000000000001","note":"iptal siparişe not"}]}}') -> 'rejected'),
  0, '6: iptal siparişe yazım reddedilmez');

-- 7. sync_pull cancelled_at'i döndürür. Yalnız bitmiş işlemlerin satırı döndüğünden (sync_txid < xmin) bu firmanın
-- siparişleri eskitilir.
reset role;
alter table public.orders disable trigger orders_stamp_row;
update public.orders set sync_txid = '3'::xid8 where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a';
alter table public.orders enable trigger orders_stamp_row;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select r ->> 'cancelled_at' is not null from jsonb_array_elements(public.sync_pull(null, 30) -> 'tables' -> 'orders') r where r ->> 'id' = 'e0000000-0000-0000-0000-000000000001'),
  true, '7: sync_pull cancelled_at döner');
reset role;

select * from finish();
rollback;
