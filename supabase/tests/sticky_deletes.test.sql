-- sync_push: silme kalici ve alta yayilir, cakismada kayit korunur (migration 20270119000000). Fixture sync.test.sql ile ayni.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'staff.a@ornek.com', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'pasif.a@ornek.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner.b@ornek.com', 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-000000000001', 'owner.c@ornek.com', 'authenticated', 'authenticated');

insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date + 30),
  ('b0b0b0b0-0000-0000-0000-00000000000b', current_date + 30),
  ('c0c0c0c0-0000-0000-0000-00000000000c', current_date - 9);

insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Yönetici', 'owner', true),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Çalışan', 'staff', true),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Pasif', 'staff', false),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Yönetici', 'owner', true),
  ('cccccccc-0000-0000-0000-000000000001', 'c0c0c0c0-0000-0000-0000-00000000000c', 'C Yönetici', 'owner', true);

insert into public.company_settings (company_id, name) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A'),
  ('b0b0b0b0-0000-0000-0000-00000000000b', 'Firma B'),
  ('c0c0c0c0-0000-0000-0000-00000000000c', 'Firma C');

create function pg_temp.seed_catalog(p_key text, p_company uuid) returns void language sql as $$
  insert into public.fabrics (id, company_id, brand, model, unit, created_at)
    values (md5(p_key || ':fabric')::uuid, p_company, 'Marka', 'Model', 'mt', now());
  insert into public.fabric_prices (id, company_id, unit_price, price_updated_at)
    values (md5(p_key || ':fabric')::uuid, p_company, 100.00, now());
  insert into public.pleat_types (id, company_id, sort_index, name, ratio)
    values (md5(p_key || ':pleat')::uuid, p_company, 0, 'Pile', 2.5);
  insert into public.product_variants (id, company_id, product_type, sort_index, name)
    values (md5(p_key || ':variant')::uuid, p_company, 'fon', 0, 'Tür');
  insert into public.variant_prices (id, company_id, unit_price)
    values (md5(p_key || ':variant')::uuid, p_company, 20.00);
  insert into public.contract_clauses (id, company_id, sort_index, text)
    values (md5(p_key || ':clause')::uuid, p_company, 0, 'Madde');
$$;

create function pg_temp.seed_order(p_key text, p_company uuid, p_customer uuid, p_member uuid, p_number int)
returns void language sql as $$
  insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id,
                             model_no, note, payment_terms)
    values (md5(p_key)::uuid, p_company, p_customer, p_number, 'draft', now(), p_member, p_member,
            'M-1', 'not', 'vade');
  insert into public.order_prices (id, company_id, order_id, discount, deposit)
    values (md5(p_key)::uuid, p_company, md5(p_key)::uuid, 5.00, 10.00);
  insert into public.rooms (id, company_id, order_id, sort_index, name)
    values (md5(p_key || ':room')::uuid, p_company, md5(p_key)::uuid, 0, 'Salon');
  insert into public.windows (id, company_id, order_id, room_id, sort_index, canvas_x, canvas_y, note)
    values (md5(p_key || ':window')::uuid, p_company, md5(p_key)::uuid, md5(p_key || ':room')::uuid, 0, 0, 0, 'pencere notu');
  insert into public.width_segments (id, company_id, order_id, window_id, sort_index, kind, note)
    values (md5(p_key || ':segment')::uuid, p_company, md5(p_key)::uuid, md5(p_key || ':window')::uuid, 0, 'glass', 'parça notu');
  insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type, side, segment_id, note)
    values (md5(p_key || ':layer')::uuid, p_company, md5(p_key)::uuid, md5(p_key || ':window')::uuid, 0, 'fon', 'left',
            md5(p_key || ':segment')::uuid, 'katman notu');
  insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type)
    values (md5(p_key || ':rustik')::uuid, p_company, md5(p_key)::uuid, md5(p_key || ':window')::uuid, 1, 'rustik');
  insert into public.rustik_attachments (id, company_id, order_id, rustik_layer_id)
    values (md5(p_key || ':layer')::uuid, p_company, md5(p_key)::uuid, md5(p_key || ':rustik')::uuid);
  insert into public.layer_prices (id, company_id, order_id, unit_price)
    values (md5(p_key || ':layer')::uuid, p_company, md5(p_key)::uuid, 50.00);
  insert into public.layer_addons (id, company_id, order_id, layer_id, sort_index, name, unit, source)
    values (md5(p_key || ':addon')::uuid, p_company, md5(p_key)::uuid, md5(p_key || ':layer')::uuid, 0, 'Süs', 'adet', 'manual');
  insert into public.addon_prices (id, company_id, order_id, unit_price)
    values (md5(p_key || ':addon')::uuid, p_company, md5(p_key)::uuid, 7.00);
  insert into public.order_items (id, company_id, order_id, sort_index, name, unit)
    values (md5(p_key || ':item')::uuid, p_company, md5(p_key)::uuid, 0, 'Kalem', 'adet');
  insert into public.order_item_prices (id, company_id, order_id, unit_price)
    values (md5(p_key || ':item')::uuid, p_company, md5(p_key)::uuid, 9.00);
  insert into public.order_payments (id, company_id, order_id, paid_on, amount)
    values (md5(p_key || ':payment')::uuid, p_company, md5(p_key)::uuid, current_date, 25.00);
  insert into public.order_contracts (id, company_id, order_id, snapshot, customer_signature, customer_signed_at,
                                      seller_signature, seller_signed_at, customer_national_id, reopened_at)
    values (md5(p_key || ':contract')::uuid, p_company, md5(p_key)::uuid, '{"a":1}', '{"s":1}', now(),
            '{"s":2}', now(), '11111111111', now());
$$;

select pg_temp.seed_catalog('A', 'a0a0a0a0-0000-0000-0000-00000000000a');
select pg_temp.seed_catalog('B', 'b0b0b0b0-0000-0000-0000-00000000000b');

insert into public.customers (id, company_id, name, phone, address, created_at, created_by) values
  (md5('A:c1')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M1', '0555', 'adres', now(), 'aaaaaaaa-0000-0000-0000-000000000001'),
  (md5('A:c2')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M2', '0555', 'adres', now(), 'aaaaaaaa-0000-0000-0000-000000000002'),
  (md5('A:c3')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M3', null, null, now(), 'aaaaaaaa-0000-0000-0000-000000000001'),
  (md5('A:c4')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M4', null, null, now(), 'aaaaaaaa-0000-0000-0000-000000000002'),
  (md5('B:c1')::uuid, 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Müşteri', null, null, now(), 'bbbbbbbb-0000-0000-0000-000000000001');



select pg_temp.seed_order('S:' || k, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c2')::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', n::int)
from unnest(array['siparis', 'oda', 'eski', 'pencere', 'saglam', 'odayeni', 'yedek']) with ordinality as e(k, n);
select pg_temp.seed_order('M:is', 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c1')::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', 20);

create schema t;
grant usage on schema t to authenticated;
create function t.push(p_tables jsonb, p_extra jsonb default '{}') returns jsonb language sql as $$
  select public.sync_push(jsonb_build_object('client_schema', 35, 'client_id', '99999999-9999-9999-9999-999999999999', 'tables', p_tables) || p_extra);
$$;
create function t.row(variadic p text[]) returns jsonb language sql as $$ select jsonb_build_array(jsonb_object(p)); $$;
-- Siparisin altinda canli kalan satir sayisi (siparis haric)
create function t.live(p text) returns int language sql security definer as $$
  select (select count(*) from public.rooms where order_id = o and not deleted) + (select count(*) from public.windows where order_id = o and not deleted)
       + (select count(*) from public.width_segments where order_id = o and not deleted) + (select count(*) from public.product_layers where order_id = o and not deleted)
       + (select count(*) from public.layer_prices where order_id = o and not deleted) + (select count(*) from public.layer_addons where order_id = o and not deleted)
       + (select count(*) from public.addon_prices where order_id = o and not deleted) + (select count(*) from public.rustik_attachments where order_id = o and not deleted)
       + (select count(*) from public.order_items where order_id = o and not deleted) + (select count(*) from public.order_item_prices where order_id = o and not deleted)
       + (select count(*) from public.order_prices where order_id = o and not deleted) + (select count(*) from public.order_payments where order_id = o and not deleted)
       + (select count(*) from public.order_contracts where order_id = o and not deleted)
  from (select md5('S:' || p)::uuid as o) x;
$$;
create function t.room(p uuid) returns text language sql security definer as $$ select name || '/' || deleted from public.rooms where id = p $$;
create function t.cust(p uuid) returns text language sql security definer as $$ select name || '/' || coalesce(phone, '-') || '/' || deleted from public.customers where id = p $$;
create function t.dead(p_table text, p uuid) returns boolean language plpgsql security definer as $$
declare v boolean; begin execute format('select deleted from public.%I where id = $1', p_table) into v using p; return v; end; $$;
create function t.owner() returns text language sql as $$
  select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true); $$;
grant execute on all functions in schema t to authenticated;
create temp table r (k text primary key, v jsonb); grant all on r to authenticated;

set local role authenticated;
select t.owner();

-- 1. Siparis silme alta yayilir (cihazin bilmedigi satirlar dahil)
select is(t.live('siparis'), 14, 'hazirlik: siparisin altinda 14 canli satir');
insert into r select '1', t.push(jsonb_build_object('orders', jsonb_build_array(jsonb_build_object('id', md5('S:siparis')::uuid, 'deleted', true))));
select is(jsonb_array_length(v -> 'rejected'), 0, '1a: ret yok') from r where k = '1';
select is(t.live('siparis'), 0, '1b: altindaki her sey silindi');
select is(t.live('saglam'), 14, '1c: baska siparise dokunulmadi');

-- 2. Eski kopya silinmis siparisi diriltemez; satirlar ret DEGIL
insert into r select '2', t.push(jsonb_build_object(
  'orders', jsonb_build_array(jsonb_build_object('id', md5('S:siparis')::uuid, 'deleted', false, 'note', 'eski kopya')),
  'order_prices', jsonb_build_array(jsonb_build_object('id', md5('S:siparis')::uuid, 'order_id', md5('S:siparis')::uuid, 'discount', 1)),
  'rooms', jsonb_build_array(jsonb_build_object('id', md5('yeni oda')::uuid, 'order_id', md5('S:siparis')::uuid, 'sort_index', 5, 'name', 'Yeni'))));
select is(jsonb_array_length(v -> 'accepted'), 3, '2a: uc satir da kabul') from r where k = '2';
select ok(t.dead('orders', md5('S:siparis')::uuid), '2b: siparis silinmis kaldi');
select is(t.live('siparis'), 0, '2c: altina canli satir yazilmadi');

-- 3. Yedekten geri yukleme silinmis siparisi geri getirir
insert into r select '3a', t.push(jsonb_build_object('orders', jsonb_build_array(jsonb_build_object('id', md5('S:yedek')::uuid, 'deleted', true))));
insert into r select '3b', t.push(jsonb_build_object(
  'orders', jsonb_build_array(jsonb_build_object('id', md5('S:yedek')::uuid, 'deleted', false)),
  'rooms', jsonb_build_array(jsonb_build_object('id', md5('S:yedek:room')::uuid, 'order_id', md5('S:yedek')::uuid, 'deleted', false, 'name', 'Salon'))),
  '{"restore": true}');
select ok(not t.dead('orders', md5('S:yedek')::uuid), '3a: restore ile siparis geldi');
select is(t.room(md5('S:yedek:room')::uuid), 'Salon/false', '3b: odasi da geldi');

-- 4. Oda silme: cihazin bilmedigi yeni pencere bulutta -> oda adiyla kalir, soru acilir
insert into r select '4a', t.push(jsonb_build_object('windows', jsonb_build_array(jsonb_build_object(
  'id', md5('yeni pencere')::uuid, 'order_id', md5('S:oda')::uuid, 'room_id', md5('S:oda:room')::uuid, 'sort_index', 1, 'canvas_x', 0, 'canvas_y', 0))));
insert into r select '4b', t.push(jsonb_build_object(
  'rooms', jsonb_build_array(jsonb_build_object('id', md5('S:oda:room')::uuid, 'order_id', md5('S:oda')::uuid, 'deleted', true, 'name', '')),
  'windows', jsonb_build_array(jsonb_build_object('id', md5('S:oda:window')::uuid, 'order_id', md5('S:oda')::uuid, 'deleted', true))));
select is(t.room(md5('S:oda:room')::uuid), 'Salon/false', '4a: oda adiyla kaldi');
select ok(t.dead('windows', md5('S:oda:window')::uuid) and not t.dead('windows', md5('yeni pencere')::uuid), '4b: eski pencere silindi, yenisi durdu');
select ok(t.dead('product_layers', md5('S:oda:layer')::uuid) and t.dead('layer_prices', md5('S:oda:layer')::uuid), '4c: silinen pencerenin alti da silindi');

-- 5. Ters sira: oda silinmis, sonra baska cihazdan yeni pencere; adi cihaz `parents` ile verir
insert into r select '5a', t.push(jsonb_build_object(
  'rooms', jsonb_build_array(jsonb_build_object('id', md5('S:odayeni:room')::uuid, 'order_id', md5('S:odayeni')::uuid, 'deleted', true)),
  'windows', jsonb_build_array(jsonb_build_object('id', md5('S:odayeni:window')::uuid, 'order_id', md5('S:odayeni')::uuid, 'deleted', true))));
select is(t.room(md5('S:odayeni:room')::uuid), '/true', '5a: cakisma yokken oda silindi');
insert into r select '5b', t.push(jsonb_build_object('windows', jsonb_build_array(jsonb_build_object(
  'id', md5('yeni pencere 2')::uuid, 'order_id', md5('S:odayeni')::uuid, 'room_id', md5('S:odayeni:room')::uuid, 'sort_index', 1, 'canvas_x', 0, 'canvas_y', 0))),
  jsonb_build_object('parents', jsonb_build_object('rooms', jsonb_build_array(jsonb_build_object('id', md5('S:odayeni:room')::uuid, 'name', 'Mutfak')))));
select is(t.room(md5('S:odayeni:room')::uuid), 'Mutfak/false', '5b: oda geri geldi');
select ok(t.dead('windows', md5('S:odayeni:window')::uuid), '5c: eski pencere silinmis kaldi');

-- 6. Silinmis odanin eski penceresine duzeltme odayi geri getirmez
insert into r select '6a', t.push(jsonb_build_object(
  'rooms', jsonb_build_array(jsonb_build_object('id', md5('S:eski:room')::uuid, 'order_id', md5('S:eski')::uuid, 'deleted', true)),
  'windows', jsonb_build_array(jsonb_build_object('id', md5('S:eski:window')::uuid, 'order_id', md5('S:eski')::uuid, 'deleted', true))));
insert into r select '6b', t.push(jsonb_build_object('windows', jsonb_build_array(jsonb_build_object(
  'id', md5('S:eski:window')::uuid, 'order_id', md5('S:eski')::uuid, 'room_id', md5('S:eski:room')::uuid, 'deleted', false, 'note', 'eski'))));
select ok(t.dead('rooms', md5('S:eski:room')::uuid) and t.dead('windows', md5('S:eski:window')::uuid), '6a: ikisi de silinmis kaldi');
-- Geri al: oda ve penceresi ayni yukte canli gelir
insert into r select '6c', t.push(jsonb_build_object(
  'rooms', jsonb_build_array(jsonb_build_object('id', md5('S:eski:room')::uuid, 'order_id', md5('S:eski')::uuid, 'deleted', false, 'name', 'Salon')),
  'windows', jsonb_build_array(jsonb_build_object('id', md5('S:eski:window')::uuid, 'order_id', md5('S:eski')::uuid, 'deleted', false))));
select ok(not t.dead('rooms', md5('S:eski:room')::uuid) and not t.dead('windows', md5('S:eski:window')::uuid), '6b: geri al calisiyor');

-- 7. Musteri silinirken cihazin bilmedigi canli isi var -> bilgileriyle kalir
insert into r select '7', t.push(jsonb_build_object('customers', jsonb_build_array(
  jsonb_build_object('id', md5('A:c1')::uuid, 'name', '', 'phone', null, 'deleted', true))));
select is(t.cust(md5('A:c1')::uuid), 'M1/0555/false', '7a: musteri adi ve telefonuyla kaldi');
-- Isleriyle birlikte silinen musteri gercekten silinir
insert into r select '7b', t.push(jsonb_build_object(
  'customers', jsonb_build_array(jsonb_build_object('id', md5('A:c1')::uuid, 'name', '', 'deleted', true)),
  'orders', jsonb_build_array(jsonb_build_object('id', md5('M:is')::uuid, 'deleted', true))));
select is(t.cust(md5('A:c1')::uuid), '/-/true', '7b: isleriyle silinen musteri silindi');

-- 8. Silinmis musteriye sonradan is acilmis: bilgi yoksa yer tutucu ad, `parents` varsa gercek ad
insert into r select '8a', t.push(jsonb_build_object('customers', jsonb_build_array(
  jsonb_build_object('id', md5('A:c1')::uuid, 'deleted', true), jsonb_build_object('id', md5('A:c3')::uuid, 'deleted', true))));
insert into r select '8b', t.push(jsonb_build_object('orders', jsonb_build_array(
  jsonb_build_object('id', md5('yeni is')::uuid, 'customer_id', md5('A:c1')::uuid, 'number', 50, 'status', 'draft', 'order_date', now()),
  jsonb_build_object('id', md5('yeni is 2')::uuid, 'customer_id', md5('A:c3')::uuid, 'number', 51, 'status', 'draft', 'order_date', now()))),
  jsonb_build_object('parents', jsonb_build_object('customers', jsonb_build_array(jsonb_build_object('id', md5('A:c1')::uuid, 'name', 'Ayşe', 'phone', '0532')))));
select is(t.cust(md5('A:c1')::uuid), 'Ayşe/0532/false', '8a: musteri bilgileriyle geri geldi');
select is(t.cust(md5('A:c3')::uuid), 'İsimsiz Müşteri/-/false', '8b: bilgi yoksa yer tutucu ad');

-- 9. Sorular: yalniz gercek cakismalar
select is((select string_agg(x ->> 'kind' || ':' || (x ->> 'name'), ',' order by x ->> 'kind', x ->> 'name' collate "C") from jsonb_array_elements((public.sync_pull(null, 35) -> 'conflicts')) x),
  'customer:Ayşe,customer:İsimsiz Müşteri,room:Mutfak,room:Salon', '9a: dort soru');
select public.sync_conflict_resolve((select (x ->> 'id')::uuid from jsonb_array_elements((public.sync_pull(null, 35) -> 'conflicts')) x where x ->> 'name' = 'Mutfak'), false, '99999999-9999-9999-9999-999999999999');
select is(jsonb_array_length((public.sync_pull(null, 35) -> 'conflicts')), 3, '9b: Kalsin soruyu kapatir');
select is(t.room(md5('S:odayeni:room')::uuid), 'Mutfak/false', '9c: Kalsin kayda dokunmaz');
select public.sync_conflict_resolve((select (x ->> 'id')::uuid from jsonb_array_elements((public.sync_pull(null, 35) -> 'conflicts')) x where x ->> 'kind' = 'room'), true, '99999999-9999-9999-9999-999999999999');
select is(t.room(md5('S:oda:room')::uuid), '/true', '9d: Yine de Sil odayi siler');
select is(jsonb_array_length((public.sync_pull(null, 35) -> 'conflicts')), 2, '9e: silinen kaydin sorusu duser');

select ok(t.dead('windows', md5('yeni pencere')::uuid), '9f: odanin yeni penceresi de silindi');
select public.sync_conflict_resolve((select (x ->> 'id')::uuid from jsonb_array_elements((public.sync_pull(null, 35) -> 'conflicts')) x where x ->> 'name' = 'Ayşe'), true, '99999999-9999-9999-9999-999999999999');
select is(t.cust(md5('A:c1')::uuid), '/-/true', '9g: Yine de Sil musteriyi siler');
select ok(t.dead('orders', md5('yeni is')::uuid), '9h: yeni isi de silinir');
select is(t.cust(md5('A:c3')::uuid), 'İsimsiz Müşteri/-/false', '9i: oteki musteriye dokunulmaz');
create temp table c3 as select (public.sync_pull(null, 35) -> 'conflicts' -> 0 ->> 'id')::uuid as id;
select lives_ok('select public.sync_conflict_resolve(gen_random_uuid(), true, gen_random_uuid())', '9j: kapanmis soru sessizce gecer');

-- 10. Yetki
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((public.sync_pull(null, 35) -> 'conflicts'), '[]'::jsonb, '10a: baska firma soru gormez');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((public.sync_pull(null, 35) -> 'conflicts'), '[]'::jsonb, '10b: sorumlusu olmayan uye gormez');
select public.sync_conflict_resolve((select id from c3), true, gen_random_uuid());
select is(t.cust(md5('A:c3')::uuid), 'İsimsiz Müşteri/-/false', '10e: sorumlusu olmayan uye cevaplayamaz');
select throws_ok('select * from public.sync_conflicts', '42501', null, '10c: tablo dogrudan okunmaz');
reset role;
select ok(not has_function_privilege('anon', 'public.sync_conflict_resolve(uuid,boolean,uuid)', 'execute')
  and not has_function_privilege('authenticated', 'app.settle_deletions(uuid,uuid[],uuid[],jsonb,jsonb)', 'execute'), '10d: izinler');

select * from finish();
rollback;
