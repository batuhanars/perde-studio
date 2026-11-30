-- Bulut K3b pgTAP testleri (contract §8: 1–6, 11, 14).
begin;

create extension if not exists pgtap with schema extensions;

select plan(208);

-- ---------------------------------------------------------------------------
-- Test verisi (postgres rolüyle). Firma A: a_owner + aktif staff a_staff + pasif a_pasif;
-- firma B: b_owner; firma C: abonelik 9 gün önce bitmiş, c_owner.
-- Kimlikler: a_owner ...0001, a_staff ...0002, a_pasif ...0003 (aaaaaaaa-0000-0000-0000-00000000000x)
-- ---------------------------------------------------------------------------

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

-- Katalog + katalog fiyatları: id'ler md5(anahtar)::uuid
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

-- Bir siparişin bütün zinciri (her tabloda tam bir satır; layer'dan 2: fon + rustik).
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

-- Firma A müşterileri: c1/c3 a_owner açtı, c2/c4 a_staff açtı.
insert into public.customers (id, company_id, name, phone, address, created_at, created_by) values
  (md5('A:c1')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M1', '0555', 'adres', now(), 'aaaaaaaa-0000-0000-0000-000000000001'),
  (md5('A:c2')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M2', '0555', 'adres', now(), 'aaaaaaaa-0000-0000-0000-000000000002'),
  (md5('A:c3')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M3', null, null, now(), 'aaaaaaaa-0000-0000-0000-000000000001'),
  (md5('A:c4')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M4', null, null, now(), 'aaaaaaaa-0000-0000-0000-000000000002'),
  (md5('B:c1')::uuid, 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Müşteri', null, null, now(), 'bbbbbbbb-0000-0000-0000-000000000001');

-- A:o1 = c2'ye (a_staff'ın müşterisi) a_owner sorumlu; A:o2 = c1'e (a_owner'ın müşterisi) a_staff sorumlu.
select pg_temp.seed_order('A:o1', 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c2')::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', 1);
select pg_temp.seed_order('A:o2', 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c1')::uuid, 'aaaaaaaa-0000-0000-0000-000000000002', 2);
select pg_temp.seed_order('B:o1', 'b0b0b0b0-0000-0000-0000-00000000000b', md5('B:c1')::uuid, 'bbbbbbbb-0000-0000-0000-000000000001', 1);

-- Test yardımcısı: rol değiştirdikten sonra da çağrılabilen sayaç (tabloya firma süzgeciyle).
create schema t;
grant usage on schema t to authenticated, anon;
create function t.cnt(p_table text, p_company uuid) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where company_id = %L', p_table, p_company) into n;
  return n;
end;
$$;
grant execute on function t.cnt(text, uuid) to authenticated, anon;

-- Sipariş altı sayaç yardımcısı (sipariş süzgeciyle)
create function t.cnt_order(p_table text, p_order uuid) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where order_id = %L', p_table, p_order) into n;
  return n;
end;
$$;
grant execute on function t.cnt_order(text, uuid) to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 1. Firma ayrımı (22 tablo, iki yön)
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(t.cnt(x, 'b0b0b0b0-0000-0000-0000-00000000000b'), 0::bigint, '1a: a_owner B''nin ' || x || ' satırını görmez')
from unnest(array[
  'company_settings', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
  'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
  'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
  'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
]) as x;

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(t.cnt(x, 'a0a0a0a0-0000-0000-0000-00000000000a'), 0::bigint, '1b: b_owner A''nın ' || x || ' satırını görmez')
from unnest(array[
  'company_settings', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
  'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
  'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
  'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
]) as x;

-- Anlamlı kontrol: b_owner kendi satırlarını görüyor (boş küme değil)
select is(t.cnt(x, 'b0b0b0b0-0000-0000-0000-00000000000b'), 1::bigint, '1c: b_owner kendi ' || x || ' satırını görür')
from unnest(array[
  'company_settings', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
  'customers', 'orders', 'rooms', 'windows', 'width_segments',
  'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
  'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
]) as x;

-- ---------------------------------------------------------------------------
-- 2. Sorumlu kuralı + 5. Fiyat tabloları siparişle aynı kuralla (a_owner)
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(t.cnt(v.tbl, 'a0a0a0a0-0000-0000-0000-00000000000a'), v.expected, '2a: a_owner yalnız kendi siparişinin ' || v.tbl || ' satırlarını görür')
from (values
  ('orders', 1::bigint), ('rooms', 1::bigint), ('windows', 1::bigint), ('width_segments', 1::bigint),
  ('product_layers', 2::bigint), ('layer_addons', 1::bigint), ('rustik_attachments', 1::bigint),
  ('order_items', 1::bigint), ('order_payments', 1::bigint), ('order_contracts', 1::bigint),
  ('layer_prices', 1::bigint), ('addon_prices', 1::bigint), ('order_item_prices', 1::bigint), ('order_prices', 1::bigint)
) as v(tbl, expected);

select is(t.cnt_order(x, md5('A:o2')::uuid), 0::bigint, '2b: a_owner a_staff''ın siparişinin ' || x || ' satırını görmez')
from unnest(array[
  'orders', 'rooms', 'windows', 'width_segments', 'product_layers', 'layer_addons', 'rustik_attachments',
  'order_items', 'order_payments', 'order_contracts', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
]) as x
where x <> 'orders';
select is((select count(*) from public.orders where id = md5('A:o2')::uuid), 0::bigint, '2b2: a_owner a_staff''ın siparişini görmez');

-- a_staff: tersi
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is(t.cnt(v.tbl, 'a0a0a0a0-0000-0000-0000-00000000000a'), v.expected, '2c: a_staff yalnız kendi siparişinin ' || v.tbl || ' satırlarını görür')
from (values
  ('orders', 1::bigint), ('rooms', 1::bigint), ('windows', 1::bigint), ('width_segments', 1::bigint),
  ('product_layers', 2::bigint), ('layer_addons', 1::bigint), ('rustik_attachments', 1::bigint),
  ('order_items', 1::bigint), ('order_payments', 1::bigint), ('order_contracts', 1::bigint),
  ('layer_prices', 1::bigint), ('addon_prices', 1::bigint), ('order_item_prices', 1::bigint), ('order_prices', 1::bigint)
) as v(tbl, expected);

select is(t.cnt_order(x, md5('A:o1')::uuid), 0::bigint, '2d: a_staff a_owner''ın siparişinin ' || x || ' satırını görmez')
from unnest(array[
  'rooms', 'windows', 'width_segments', 'product_layers', 'layer_addons', 'rustik_attachments',
  'order_items', 'order_payments', 'order_contracts', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
]) as x;
select is((select count(*) from public.orders where id = md5('A:o1')::uuid), 0::bigint, '2d2: a_staff a_owner''ın siparişini görmez');

-- ---------------------------------------------------------------------------
-- 3. Müşteri kuralı
-- ---------------------------------------------------------------------------

-- a_staff: c2 (kendi açtığı, siparişi başkasında), c4 (kendi açtığı, siparişsiz), c1 (başkasının açtığı, sorumlusu kendisi olan sipariş var)
select is((select count(*) from public.customers where id = md5('A:c1')::uuid), 1::bigint, '3a: başkasının açtığı müşteri, sorumlusu ben olan sipariş varsa görünür');
select is((select count(*) from public.customers where id = md5('A:c2')::uuid), 1::bigint, '3b: kendi açtığım müşteri (sipariş başkasında) görünür');
select is((select count(*) from public.customers where id = md5('A:c4')::uuid), 1::bigint, '3c: kendi açtığım siparişsiz müşteri görünür');
select is((select count(*) from public.customers where id = md5('A:c3')::uuid), 0::bigint, '3d: başkasının açtığı, siparişi bende olmayan müşteri görünmez');
select is((select count(*) from public.customers), 3::bigint, '3e: a_staff toplam 3 müşteri görür');

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.customers where id = md5('A:c2')::uuid), 1::bigint, '3f: a_owner: staff''ın açtığı müşteri, sorumlusu ben olan sipariş var, görünür');
select is((select count(*) from public.customers where id = md5('A:c3')::uuid), 1::bigint, '3g: a_owner: kendi açtığı siparişsiz müşteri görünür');
select is((select count(*) from public.customers where id = md5('A:c4')::uuid), 0::bigint, '3h: a_owner: staff''ın açtığı siparişsiz müşteri görünmez');
select is((select count(*) from public.customers), 3::bigint, '3i: a_owner toplam 3 müşteri görür');

-- ---------------------------------------------------------------------------
-- 4. Katalog: iki üye de firmanın kataloğunu görür
-- ---------------------------------------------------------------------------

select is(t.cnt(x, 'a0a0a0a0-0000-0000-0000-00000000000a'), 1::bigint, '4a: a_owner A ' || x || ' görür')
from unnest(array['company_settings', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses', 'fabric_prices', 'variant_prices']) as x;

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is(t.cnt(x, 'a0a0a0a0-0000-0000-0000-00000000000a'), 1::bigint, '4b: a_staff A ' || x || ' görür')
from unnest(array['company_settings', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses', 'fabric_prices', 'variant_prices']) as x;

-- ---------------------------------------------------------------------------
-- 6. Pasif üye ve anon hiçbir tablodan satır görmez
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is(t.cnt(x, 'a0a0a0a0-0000-0000-0000-00000000000a'), 0::bigint, '6a: pasif üye ' || x || ' satırı görmez')
from unnest(array[
  'company_settings', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
  'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
  'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
  'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
]) as x;

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(format('select count(*) from public.%I', x), '42501', null, '6b: anon ' || x || ' okuyamaz')
from unnest(array[
  'company_settings', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
  'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
  'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
  'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices',
  'order_number_counters'
]) as x;
reset role;

-- Her tabloda <tablo>_select politikası var
select is(
  (select count(*) from pg_policies
   where schemaname = 'public' and cmd = 'SELECT' and policyname = tablename || '_select'
     and tablename in (
       'company_settings', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
       'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
       'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
       'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices')),
  22::bigint, '6c: 22 tablonun hepsinde <tablo>_select politikası var');
select is((select count(*) from pg_policies where schemaname = 'public' and cmd <> 'SELECT'), 0::bigint,
  '6d: select dışında hiçbir politika yok');

-- ---------------------------------------------------------------------------
-- 11. Sipariş numarası
-- ---------------------------------------------------------------------------

-- A'da 1 ve 2 var; 3–41'i ekle (ilk yükleme benzetimi)
insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id)
select md5('A:n' || g)::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c3')::uuid, g, 'draft', now(),
       'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001'
from generate_series(3, 41) as g;

select is((select next_number from public.order_number_counters where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'),
  42, '11a: 1–41 yazılınca sayaç 42');
select is((select next_number from public.order_number_counters where company_id = 'b0b0b0b0-0000-0000-0000-00000000000b'),
  2, '11b: B''nin sayacı kendi numarasından (1 → 2)');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is((select first_number || '-' || last_number from public.reserve_order_numbers()), '42-51', '11c: ilk blok 42–51');
select is((select first_number || '-' || last_number from public.reserve_order_numbers()), '52-61', '11d: ikinci blok 52–61');
select is((select first_number || '-' || last_number from public.reserve_order_numbers(1)), '62-62', '11e: tek numaralık blok');
select throws_ok($$select * from public.reserve_order_numbers(0)$$, 'P0001', null, '11f: p_count = 0 hata');
select throws_ok($$select * from public.reserve_order_numbers(51)$$, 'P0001', null, '11g: p_count = 51 hata');
select is((select first_number || '-' || last_number from public.reserve_order_numbers(50)), '63-112', '11h: p_count = 50 geçer');

-- Sayaç tablosu API'den okunamaz
select throws_ok($$select * from public.order_number_counters$$, '42501', null, '11i: authenticated sayaç tablosunu okuyamaz');

-- Firma C: abonelik 9 gün önce bitti; D+7 aşıldı
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select * from public.reserve_order_numbers()$$, 'P0001', 'Abonelik süresi dolmuş', '11j: süresi dolmuş firmada hata');

-- Pasif üye
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}', true);
select throws_ok($$select * from public.reserve_order_numbers()$$, 'P0001', 'Hesap aktif değil', '11k: pasif üyede hata');

-- anon
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from public.reserve_order_numbers()$$, '42501', null, '11l: anon çağıramaz');
reset role;

-- Numara benzersizliği firma içinde; farklı firmada serbest
select throws_ok($$
  insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id)
  values (md5('t11:dup')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c3')::uuid, 7, 'draft', now(),
          'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001')$$,
  '23505', null, '11m: aynı firmada number tekrarı hata');
select lives_ok($$
  insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id)
  values (md5('t11:b')::uuid, 'b0b0b0b0-0000-0000-0000-00000000000b', md5('B:c1')::uuid, 2, 'draft', now(),
          'bbbbbbbb-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001')$$,
  '11n: farklı firmada aynı numara serbest');

-- Sayaç geri gitmez: düşük numaralı sipariş sayacı düşürmez
select is((select next_number from public.order_number_counters where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'),
  113, '11o: sayaç blokların sonunda (113), düşük numara eklenince geri gitmez');

-- ---------------------------------------------------------------------------
-- 14. Koruma testleri yeni tablo ve fonksiyonlarla (K1 §8.12-13)
-- ---------------------------------------------------------------------------

select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  0::bigint, '14a: public şemasındaki her tabloda RLS açık (sayaç dahil)');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app') and has_function_privilege('anon', p.oid, 'execute')),
  0::bigint, '14b: public ve app şemalarında anon execute hakkı yok');

select * from finish();
rollback;
