-- Bulut K3a pgTAP testleri (contract §8: 7–10, 12–14).
begin;

create extension if not exists pgtap with schema extensions;

select plan(42);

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

-- ---------------------------------------------------------------------------
-- 8. Sunucu alanları (postgres ile; yazma grant'i olmadığından updated_by,
--    tetikleyici postgres rolünde çalışırken request.jwt.claims ile taklit edilir)
-- ---------------------------------------------------------------------------

-- Taklit yok: updated_by null. Eski updated_at ve sahte row_version ezilir.
insert into public.rooms (id, company_id, order_id, sort_index, name, updated_at, row_version, updated_by)
values (md5('t8:room')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o1')::uuid, 5, 'Oda 8',
        '2000-01-01', 999999999999, 'aaaaaaaa-0000-0000-0000-000000000002');

select ok((select updated_at > '2020-01-01'::timestamptz from public.rooms where id = md5('t8:room')::uuid),
  '8a: insert: eski updated_at sunucu saatiyle ezildi');
select ok((select row_version < 999999999999 and row_version > 0 from public.rooms where id = md5('t8:room')::uuid),
  '8b: insert: sahte row_version sunucu sırasıyla ezildi');
select is((select updated_by from public.rooms where id = md5('t8:room')::uuid), null::uuid,
  '8c: taklit yokken updated_by null (verilen değer de ezilir)');

create temp table t8_rv as select row_version as rv from public.rooms where id = md5('t8:room')::uuid;
update public.rooms set name = 'Oda 8b', updated_at = '2001-01-01', row_version = 1 where id = md5('t8:room')::uuid;
select ok((select r.row_version > t.rv and r.updated_at > '2020-01-01'::timestamptz
           from public.rooms r, t8_rv t where r.id = md5('t8:room')::uuid),
  '8d: update: row_version büyür, updated_at sunucu saati');

-- Üye taklidi: auth.uid() claims'ten okur
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
update public.rooms set name = 'Oda 8c', updated_by = 'aaaaaaaa-0000-0000-0000-000000000002' where id = md5('t8:room')::uuid;
select is((select updated_by from public.rooms where id = md5('t8:room')::uuid),
  'aaaaaaaa-0000-0000-0000-000000000001'::uuid, '8e: update: updated_by taklit edilen üye (verilen değer ezildi)');
insert into public.rooms (id, company_id, order_id, sort_index, name)
values (md5('t8:room2')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o1')::uuid, 6, 'Oda 8d');
select is((select updated_by from public.rooms where id = md5('t8:room2')::uuid),
  'aaaaaaaa-0000-0000-0000-000000000001'::uuid, '8f: insert: updated_by taklit edilen üye');
select set_config('request.jwt.claims', '', true);

-- company_settings: K1'in updated_at tetikleyicisi yerine stamp_row
create temp table t8_cs as
  select row_version as rv from public.company_settings where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a';
update public.company_settings set city = 'Kayseri', updated_at = '2001-01-01'
  where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a';
select ok((select s.updated_at > '2020-01-01'::timestamptz and s.row_version > t.rv
           from public.company_settings s, t8_cs t where s.company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'),
  '8g: company_settings: updated_at ve row_version sunucu değeri');
select is(
  (select count(*) from pg_trigger where tgrelid = 'public.company_settings'::regclass and tgname = 'company_settings_touch_updated_at'),
  0::bigint, '8h: K1 updated_at tetikleyicisi kaldırıldı');

-- ---------------------------------------------------------------------------
-- 9. Zincir bütünlüğü (bileşik fk) — hepsi 23503
-- ---------------------------------------------------------------------------

select throws_ok($$
  insert into public.windows (id, company_id, order_id, room_id, sort_index, canvas_x, canvas_y)
  values (md5('t9:w')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o1')::uuid, md5('A:o2:room')::uuid, 9, 0, 0)$$,
  '23503', null, '9a: başka siparişin odasına bağlı pencere reddedilir');
select throws_ok($$
  insert into public.rooms (id, company_id, order_id, sort_index, name)
  values (md5('t9:r')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('B:o1')::uuid, 9, 'X')$$,
  '23503', null, '9b: başka firmanın siparişine bağlı oda reddedilir');
select throws_ok($$
  insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id)
  values (md5('t9:o')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('B:c1')::uuid, 90, 'draft', now(),
          'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001')$$,
  '23503', null, '9c: başka firmanın müşterisine bağlı sipariş reddedilir');
select throws_ok($$
  insert into public.layer_prices (id, company_id, order_id, unit_price)
  values (md5('A:o1:rustik')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o2')::uuid, 1.00)$$,
  '23503', null, '9d: ana satırla farklı order_id''li fiyat satırı reddedilir');
select throws_ok($$
  insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type, fabric_id)
  values (md5('t9:l')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o1')::uuid, md5('A:o1:window')::uuid, 9, 'tul',
          md5('B:fabric')::uuid)$$,
  '23503', null, '9e: başka firmanın kumaşına bağlı katman reddedilir');
select throws_ok($$
  insert into public.order_prices (id, company_id, order_id)
  values (md5('A:o2')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o1')::uuid)$$,
  '23514', null, '9f: order_prices.order_id id''ye eşit olmalı');
select lives_ok($$
  insert into public.windows (id, company_id, order_id, room_id, sort_index, canvas_x, canvas_y)
  values (md5('t9:ok')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o1')::uuid, md5('A:o1:room')::uuid, 9, 0, 0)$$,
  '9g: doğru zincir kabul edilir');

-- ---------------------------------------------------------------------------
-- 10. Silme temizliği (§5)
-- ---------------------------------------------------------------------------

update public.order_contracts set deleted = true where id = md5('A:o1:contract')::uuid;
select ok((select snapshot = '{}'::jsonb and customer_signature is null and customer_signed_at is null
                  and seller_signature is null and seller_signed_at is null
                  and customer_national_id is null and reopened_at is null
           from public.order_contracts where id = md5('A:o1:contract')::uuid),
  '10a: order_contracts: imza, kimlik, snapshot temizlendi');
select is((select order_id from public.order_contracts where id = md5('A:o1:contract')::uuid), md5('A:o1')::uuid,
  '10a2: order_contracts: order_id korundu');

update public.customers set deleted = true where id = md5('A:c1')::uuid;
select ok((select name = '' and phone is null and address is null and created_by = 'aaaaaaaa-0000-0000-0000-000000000001'
           from public.customers where id = md5('A:c1')::uuid),
  '10b: customers: ad boş, telefon/adres null; created_by korundu');

update public.orders set deleted = true where id = md5('A:o1')::uuid;
select ok((select note is null and payment_terms is null and model_no is null and number = 1 and status = 'draft'
           from public.orders where id = md5('A:o1')::uuid),
  '10c: orders: not/vade/model temizlendi; number ve status korundu');

update public.rooms set deleted = true where id = md5('A:o1:room')::uuid;
select ok((select name = '' and sort_index = 0 from public.rooms where id = md5('A:o1:room')::uuid),
  '10d: rooms: ad boş, sort_index korundu');

update public.windows set deleted = true where id = md5('A:o1:window')::uuid;
select ok((select note is null and canvas_x = 0 from public.windows where id = md5('A:o1:window')::uuid),
  '10e: windows: not temizlendi, canvas_x korundu');

update public.width_segments set deleted = true where id = md5('A:o1:segment')::uuid;
select ok((select note is null and kind = 'glass' from public.width_segments where id = md5('A:o1:segment')::uuid),
  '10f: width_segments: not temizlendi, kind korundu');

update public.product_layers set deleted = true where id = md5('A:o1:layer')::uuid;
select ok((select note is null and type = 'fon' and side = 'left' from public.product_layers where id = md5('A:o1:layer')::uuid),
  '10g: product_layers: not temizlendi, type/side korundu');

update public.order_items set deleted = true where id = md5('A:o1:item')::uuid;
select ok((select name = '' and unit = 'adet' from public.order_items where id = md5('A:o1:item')::uuid),
  '10h: order_items: ad boş, unit korundu');

-- Listede olmayan tablolara dokunmaz
update public.layer_addons set deleted = true where id = md5('A:o1:addon')::uuid;
select is((select name from public.layer_addons where id = md5('A:o1:addon')::uuid), 'Süs',
  '10i: layer_addons (listede yok): ad korundu');
update public.fabrics set deleted = true where id = md5('A:fabric')::uuid;
select is((select brand from public.fabrics where id = md5('A:fabric')::uuid), 'Marka',
  '10j: fabrics (listede yok): marka korundu');

-- Canlı satıra dokunmaz
update public.windows set canvas_x = 5 where id = md5('A:o2:window')::uuid;
update public.orders set status = 'measuring' where id = md5('A:o2')::uuid;
select ok((select w.note = 'pencere notu' and o.note = 'not' and o.model_no = 'M-1'
           from public.windows w, public.orders o where w.id = md5('A:o2:window')::uuid and o.id = md5('A:o2')::uuid),
  '10k: canlı satırlarda alanlar korunur');

-- Doğrudan deleted = true ile eklenen satır da temizlenir
insert into public.rooms (id, company_id, order_id, sort_index, name, deleted)
values (md5('t10:room')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o2')::uuid, 7, 'Gizli', true);
select is((select name from public.rooms where id = md5('t10:room')::uuid), '', '10l: deleted = true ile eklenen satır temizlenir');

-- Geri alma: deleted = false ile yeniden yazılırsa gönderim alanları yeniden yazar, tetikleyici dokunmaz
update public.customers set deleted = false, name = 'Geri', phone = '0555' where id = md5('A:c1')::uuid;
select ok((select name = 'Geri' and phone = '0555' from public.customers where id = md5('A:c1')::uuid),
  '10m: geri alınan satır yazılan değerleri korur');

-- ---------------------------------------------------------------------------
-- 7. Yazma yok: authenticated ve anon hiçbir yeni tabloya yazamaz
-- ---------------------------------------------------------------------------

select is(
  (select count(*)
   from (select tbl, priv, r
         from unnest(array[
           'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
           'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
           'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
           'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
         ]) as tbl
         cross join unnest(array['insert', 'update', 'delete', 'truncate']) as priv
         cross join unnest(array['authenticated', 'anon']) as r) x
   where has_table_privilege(x.r, 'public.' || x.tbl, x.priv)),
  0::bigint, '7a: yeni tablolarda authenticated/anon için insert/update/delete/truncate grant''i yok');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$insert into public.rooms (id, company_id, order_id, sort_index, name)
  values (md5('t7:r')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o1')::uuid, 1, 'X')$$,
  '42501', null, '7b: authenticated rooms insert yok');
select throws_ok($$update public.orders set note = 'hack'$$, '42501', null, '7c: authenticated orders update yok');
select throws_ok($$delete from public.customers$$, '42501', null, '7d: authenticated customers delete yok');
select throws_ok($$update public.order_prices set discount = 0$$, '42501', null, '7e: authenticated order_prices update yok');
select throws_ok($$insert into public.fabrics (id, company_id, brand, model, unit, created_at)
  values (md5('t7:f')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'X', 'Y', 'mt', now())$$,
  '42501', null, '7f: authenticated fabrics insert yok');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$insert into public.rooms (id, company_id, order_id, sort_index, name)
  values (md5('t7:r2')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:o1')::uuid, 1, 'X')$$,
  '42501', null, '7g: anon rooms insert yok');
reset role;

-- ---------------------------------------------------------------------------
-- 12. Boş ölçü NULL: ölçü/miktar/fiyat sütunlarında varsayılan yok
-- ---------------------------------------------------------------------------

select is(
  (select count(*) from information_schema.columns
   where table_schema = 'public' and column_default is not null
     and column_name in ('width', 'height', 'left_height', 'right_height', 'canvas_x', 'canvas_y', 'quantity',
                         'unit_price', 'amount', 'discount', 'discount_percent', 'discount_divisor', 'deposit',
                         'ratio', 'fabric_allowance_cm', 'min_plise_m2', 'min_mechanical_m2',
                         'quantity_round_step', 'ribbon_spacing_cm', 'delivery_reminder_days')),
  0::bigint, '12a: ölçü/miktar/fiyat sütunlarında column_default yok');
select ok(
  (select count(*) >= 20 from information_schema.columns
   where table_schema = 'public'
     and column_name in ('width', 'height', 'left_height', 'right_height', 'canvas_x', 'canvas_y', 'quantity',
                         'unit_price', 'amount', 'discount', 'discount_percent', 'discount_divisor', 'deposit',
                         'ratio', 'fabric_allowance_cm', 'min_plise_m2', 'min_mechanical_m2',
                         'quantity_round_step', 'ribbon_spacing_cm', 'delivery_reminder_days')),
  '12b: denetlenen sütunlar gerçekten var (boş küme değil)');

-- ---------------------------------------------------------------------------
-- 13. Logo sınırı
-- ---------------------------------------------------------------------------

select lives_ok($$update public.company_settings set logo = repeat('a', 262144)
  where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'$$, '13a: 262144 karakter geçer');
select throws_ok($$update public.company_settings set logo = repeat('a', 262145)
  where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'$$, '23514', null, '13b: 262145 karakter hata');

-- ---------------------------------------------------------------------------
-- 14. Koruma testleri yeni tablo ve fonksiyonlarla (K1 §8.12-13)
-- ---------------------------------------------------------------------------

select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  0::bigint, '14a: public şemasındaki her tabloda RLS açık');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app') and has_function_privilege('anon', p.oid, 'execute')),
  0::bigint, '14b: public ve app şemalarında anon execute hakkı yok');

select * from finish();
rollback;
