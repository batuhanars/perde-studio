-- Teslim Revize BM pgTAP: product_layers CHECK'leri 'katlama'yi kabul eder, bilinmeyen turu reddeder.
-- Contract: contracts/TESLIM_REVIZE_BM_CONTRACT.md §5.
begin;

create extension if not exists pgtap with schema extensions;

select plan(8);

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
  ('e0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 1, 'draft', now(), 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');
insert into public.rooms (id, company_id, order_id, sort_index, name) values
  ('f0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 0, 'Salon');
insert into public.windows (id, company_id, order_id, room_id, sort_index, canvas_x, canvas_y) values
  ('f1000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 0, 0, 0);
insert into public.width_segments (id, company_id, order_id, window_id, sort_index, kind) values
  ('f2000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 0, 'glass');

-- 1. katlama, cam parçası ve zincir yönüyle yazılır
select lives_ok($$ insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type, segment_id, chain_side) values
  ('f3000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 0, 'katlama', 'f2000000-0000-0000-0000-000000000001', 'left') $$,
  '1: katlama + segment_id + chain_side kabul');

-- 2. bilinmeyen tür
select throws_ok($$ insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type) values
  ('f3000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 1, 'romen') $$,
  '23514', null, '2: bilinmeyen tür reddedilir');

-- 3-4. diğer iki kısıt gevşemedi
select throws_ok($$ insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type, segment_id) values
  ('f3000000-0000-0000-0000-000000000003', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 2, 'tul', 'f2000000-0000-0000-0000-000000000001') $$,
  '23514', null, '3: tülde segment_id hâlâ reddedilir');
select throws_ok($$ insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type, chain_side) values
  ('f3000000-0000-0000-0000-000000000004', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 3, 'tul', 'left') $$,
  '23514', null, '4: tülde chain_side hâlâ reddedilir');

-- 5. katlama fon değildir: taraf alamaz
select throws_ok($$ insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type, side) values
  ('f3000000-0000-0000-0000-000000000005', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 4, 'katlama', 'left') $$,
  '23514', null, '5: katlamada side reddedilir');

-- 6. eski kısıtlar kalmadı: listeli CHECK'ler üç tane ve hepsi katlama'lı
select is((select count(*)::int from pg_catalog.pg_constraint c
   where c.conrelid = 'public.product_layers'::regclass and c.contype = 'c'
     and pg_get_constraintdef(c.oid) like '%''plise''%'), 3, '6: listeli CHECK sayısı üç');
select is((select count(*)::int from pg_catalog.pg_constraint c
   where c.conrelid = 'public.product_layers'::regclass and c.contype = 'c'
     and pg_get_constraintdef(c.oid) like '%''katlama''%'), 3, '7: üçü de katlama içerir');

-- 8. sürüm kapısı yükselmedi
select is(app.min_client_schema(), 27, '8: min_client_schema 27');

select * from finish();
rollback;
