-- Senkron K4a pgTAP testleri. Contract §7.
-- Bölüm A (K4a-1): sync_pull, testler 12-15.
begin;

create extension if not exists pgtap with schema extensions;

select plan(146);

-- ---------------------------------------------------------------------------
-- Test verisi (postgres rolüyle), K3 fixture deseni.
-- Firma A: a_owner, aktif a_staff, pasif a_pasif. Firma B: b_owner. Firma C: süresi 9 gün önce dolmuş.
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

-- A:o1 = c2'ye a_owner sorumlu; A:o2 = c1'e a_staff sorumlu.
select pg_temp.seed_order('A:o1', 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c2')::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', 1);
select pg_temp.seed_order('A:o2', 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c1')::uuid, 'aaaaaaaa-0000-0000-0000-000000000002', 2);
select pg_temp.seed_order('B:o1', 'b0b0b0b0-0000-0000-0000-00000000000b', md5('B:c1')::uuid, 'bbbbbbbb-0000-0000-0000-000000000001', 1);

-- Silinmiş müşteri (a_owner'ın): tam indirmede gelmemeli, farkta gelmeli.
insert into public.customers (id, company_id, name, created_at, created_by, deleted) values
  (md5('A:c5')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M5', now(), 'aaaaaaaa-0000-0000-0000-000000000001', true);

-- ---------------------------------------------------------------------------
-- Test yardımcıları
-- ---------------------------------------------------------------------------
-- pgTAP tek işlemde koşar; satırlar test işleminin xid'ini taşır ve sync_pull'un üst sınırı
-- (xmin) bu xid'den büyük olamaz. Bu yüzden satırlar "eskitilir": stamp_row tetikleyicisi
-- geçici kapatılıp sync_txid elle yazılır (yalnız bu yardımcıların içinde).

create schema t;
grant usage on schema t to authenticated, anon;

create function t.all_tables() returns text[] language sql as $$
  select array[
    'company_settings', 'suppliers', 'brands',
    'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
    'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
    'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
    'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
  ];
$$;

-- Bütün satırların sync_txid'i p_txid olur.
create function t.backdate_all(p_txid text) returns void language plpgsql as $$
declare x text;
begin
  foreach x in array t.all_tables() loop
    execute format('alter table public.%I disable trigger %I', x, x || '_stamp_row');
    execute format('update public.%I set sync_txid = %L::xid8', x, p_txid);
    execute format('alter table public.%I enable trigger %I', x, x || '_stamp_row');
  end loop;
end;
$$;

-- Yalnız bu işlemde (stamp_row ile) yazılmış satırların sync_txid'i p_txid olur.
create function t.backdate_touched(p_txid text) returns void language plpgsql as $$
declare x text;
begin
  foreach x in array t.all_tables() loop
    execute format('alter table public.%I disable trigger %I', x, x || '_stamp_row');
    execute format('update public.%I set sync_txid = %L::xid8 where sync_txid = pg_current_xact_id()', x, p_txid);
    execute format('alter table public.%I enable trigger %I', x, x || '_stamp_row');
  end loop;
end;
$$;

-- Pull sonucundaki tablo satır sayısı (tables.<ad> dizisi uzunluğu)
create function t.pull_n(p_pull jsonb, p_table text) returns int language sql as $$
  select jsonb_array_length(p_pull -> 'tables' -> p_table);
$$;

-- Pull sonucundaki bütün tabloların toplam satır sayısı
create function t.pull_total(p_pull jsonb) returns int language sql as $$
  select coalesce(sum(jsonb_array_length(v)), 0)::int from jsonb_each(p_pull -> 'tables') as e(k, v);
$$;

-- Sonuç saklama (rol değiştirdikten sonra da okunur)
create table t.res (k text primary key, v jsonb);
grant all on t.res to authenticated, anon;

create function t.pull(p_after text default null) returns jsonb language plpgsql as $$
begin
  return public.sync_pull(p_after, 30);
end;
$$;
grant execute on function t.pull(text) to authenticated, anon;
grant execute on function t.pull_n(jsonb, text), t.pull_total(jsonb) to authenticated, anon;

select t.backdate_all('1');

-- ---------------------------------------------------------------------------
-- 12. Çekme — tam indirme
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t.res values ('a_owner_full', t.pull(null));

select is(t.pull_n(v, x), e, '12a: a_owner tam çekme: ' || x || ' sayısı')
from (select v from t.res where k = 'a_owner_full') r,
     (values
       ('fabrics', 1), ('pleat_types', 1), ('product_variants', 1), ('contract_clauses', 1),
       ('fabric_prices', 1), ('variant_prices', 1),
       ('customers', 3), ('orders', 1), ('rooms', 1), ('windows', 1), ('width_segments', 1),
       ('product_layers', 2), ('layer_addons', 1), ('rustik_attachments', 1), ('order_items', 1),
       ('order_payments', 1), ('order_contracts', 1),
       ('layer_prices', 1), ('addon_prices', 1), ('order_item_prices', 1), ('order_prices', 1)
     ) as e(x, e);

select is((v -> 'company_settings' ->> 'name'), 'Firma A', '12b: firma ayarı gelir (kendi firması)')
from t.res where k = 'a_owner_full';

select is(
  (select count(*)::int from t.res, jsonb_array_elements(v -> 'tables' -> 'customers') c
   where k = 'a_owner_full' and (c ->> 'deleted')::boolean),
  0, '12c: silinmiş müşteri tam indirmede gelmez');

select is(
  (select count(*)::int from t.res, jsonb_each(v -> 'tables') e(tbl, rows), jsonb_array_elements(e.rows) r
   where k = 'a_owner_full'
     and (r ->> 'company_id') is distinct from 'a0a0a0a0-0000-0000-0000-00000000000a'),
  0, '12d: B''nin hiçbir satırı yok (hepsi A firmasının)');

select is(
  (select count(*)::int from t.res, jsonb_array_elements(v -> 'tables' -> 'orders') o
   where k = 'a_owner_full' and (o ->> 'id') = md5('A:o2')::text::uuid::text),
  0, '12e: a_staff''ın siparişi a_owner''ın çekmesinde yok');

select is(
  (select count(*)::int from t.res, jsonb_each(v -> 'tables') e(tbl, rows), jsonb_array_elements(e.rows) r
   where k = 'a_owner_full' and r ? 'sync_txid'),
  0, '12f: sync_txid satırlarda taşınmaz (xid8 JSON''da güvenli değil)');

select ok(
  (select (v ->> 'cursor') ~ '^[0-9]+$' and (v ->> 'server_now') is not null from t.res where k = 'a_owner_full'),
  '12g: cursor sayısal metin, server_now dolu');

-- a_staff: yalnız kendi siparişi, katalog ve firma ayarı aynı
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
insert into t.res values ('a_staff_full', t.pull(null));
select is(t.pull_n(v, 'orders'), 1, '12h: a_staff yalnız kendi siparişini çeker')
from t.res where k = 'a_staff_full';
select is(
  (select (o ->> 'id') from t.res, jsonb_array_elements(v -> 'tables' -> 'orders') o where k = 'a_staff_full'),
  md5('A:o2')::text::uuid::text, '12i: a_staff''ın siparişi A:o2');
select is(t.pull_n(v, 'fabrics'), 1, '12j: a_staff kataloğu görür')
from t.res where k = 'a_staff_full';

-- b_owner: yalnız B
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t.res values ('b_owner_full', t.pull(null));
select is(
  (select count(*)::int from t.res, jsonb_each(v -> 'tables') e(tbl, rows), jsonb_array_elements(e.rows) r
   where k = 'b_owner_full'
     and (r ->> 'company_id') is distinct from 'b0b0b0b0-0000-0000-0000-00000000000b'),
  0, '12k: b_owner yalnız B satırlarını çeker');
select is(t.pull_n(v, 'orders'), 1, '12l: b_owner kendi siparişini çeker')
from t.res where k = 'b_owner_full';

-- pasif üye: hiçbir şey
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}', true);
insert into t.res values ('pasif_full', t.pull(null));
select is(t.pull_total(v), 0, '12m: pasif üye hiçbir satır çekmez')
from t.res where k = 'pasif_full';
select is((select v -> 'company_settings' from t.res where k = 'pasif_full'), 'null'::jsonb, '12n: pasif üyede firma ayarı null');

-- ---------------------------------------------------------------------------
-- 13. Çekme — fark
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 13a: tam çekmeden dönen cursor ile hemen tekrar çekme: her tablo boş
insert into t.res
  select 'a_owner_again', t.pull((v ->> 'cursor')) from t.res where k = 'a_owner_full';
select is(t.pull_total(v), 0, '13a: cursor ile hemen tekrar çekme: bütün tablolar boş')
from t.res where k = 'a_owner_again';
select is((select v -> 'company_settings' from t.res where k = 'a_owner_again'), 'null'::jsonb,
  '13b: firma ayarı değişmediyse farkta gelmez');
select is(
  (select count(*)::int from t.res, jsonb_object_keys(v -> 'tables') where k = 'a_owner_again'),
  23, '13d: farkta 23 tablonun hepsi anahtar olarak var');
select cmp_ok(
  (select (v ->> 'cursor')::numeric from t.res where k = 'a_owner_again'), '>=',
  (select (v ->> 'cursor')::numeric from t.res where k = 'a_owner_full'),
  '13e: yeni cursor öncekinden küçük değil');

-- Güncelleme + silme: postgres ile yapılır, "cursor'dan sonra commit olmuş" gibi eskitilir.
-- U = tam çekmenin cursor'ı. Değişen satırlar U-1'e yazılır, çağıran "önceki cursor" olarak 2 verir
-- (taban satırlar 1'de, yani zaten görülmüş).
reset role;
update public.orders set note = 'degisti' where id = md5('A:o1')::uuid;
update public.customers set deleted = true where id = md5('A:c3')::uuid;
select t.backdate_touched(((select (v ->> 'cursor')::numeric from t.res where k = 'a_owner_full') - 1)::text);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t.res values ('a_owner_diff', t.pull('2'));

select is(t.pull_n(v, 'orders'), 1, '13f: güncellenen sipariş farkta gelir')
from t.res where k = 'a_owner_diff';
select is((select o ->> 'note' from t.res, jsonb_array_elements(v -> 'tables' -> 'orders') o where k = 'a_owner_diff'),
  'degisti', '13g: güncel değer gelir');
select is(t.pull_n(v, 'customers'), 1, '13h: silinen müşteri farkta gelir (silinmiş dahil)')
from t.res where k = 'a_owner_diff';
select is((select (c ->> 'deleted')::boolean from t.res, jsonb_array_elements(v -> 'tables' -> 'customers') c where k = 'a_owner_diff'),
  true, '13i: gelen müşteri deleted = true');
select is((select c ->> 'name' from t.res, jsonb_array_elements(v -> 'tables' -> 'customers') c where k = 'a_owner_diff'),
  '', '13j: silinen müşterinin adı purge ile boş');
select is(
  (select coalesce(sum(jsonb_array_length(val)), 0)::int from t.res, jsonb_each(v -> 'tables') e(tbl, val)
   where k = 'a_owner_diff' and tbl not in ('orders', 'customers')),
  0, '13k: başka tablodan satır gelmez');

-- Firma ayarı değişince farkta gelir
reset role;
update public.company_settings set name = 'Firma A yeni' where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a';
select t.backdate_touched(((select (v ->> 'cursor')::numeric from t.res where k = 'a_owner_full') - 1)::text);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t.res values ('a_owner_diff2', t.pull('2'));
select is((select v -> 'company_settings' ->> 'name' from t.res where k = 'a_owner_diff2'), 'Firma A yeni',
  '13l: değişen firma ayarı farkta gelir');

-- Başka firmanın değişikliği A'nın farkına girmez
reset role;
update public.orders set note = 'b degisti' where id = md5('B:o1')::uuid;
select t.backdate_touched(((select (v ->> 'cursor')::numeric from t.res where k = 'a_owner_full') - 1)::text);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from t.pull('2') p, jsonb_array_elements(p -> 'tables' -> 'orders') o where o ->> 'note' = 'b degisti'),
  0, '13m: B''nin değişikliği A''nın farkında yok');

-- ---------------------------------------------------------------------------
-- 14. İmleç güvenliği
-- ---------------------------------------------------------------------------
-- Eşzamanlı işlem pgTAP'ta kurulamaz (tek işlem). Kurulabilen sınır: bu test işlemi hâlâ açık
-- ve kendi xid'ini taşıyan satırlar yazdı. Açık işlemin xid'i snapshot xmin'ini aşağıda tutar;
-- bu yüzden sync_pull'un cursor'ı bu xid'den büyük olamaz ve bu işlemin (henüz commit olmamış)
-- satırı hiçbir çekmede (tam ya da fark) görünmez.

reset role;
insert into public.customers (id, company_id, name, created_at, created_by) values
  (md5('A:acik')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'Acik islem', now(), 'aaaaaaaa-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t.res values ('a_owner_open', t.pull(null));

select ok((select (v ->> 'cursor')::xid8 <= pg_current_xact_id() from t.res where k = 'a_owner_open'),
  '14a: cursor, açık işlemin kendi xid''inden büyük değil');
select is(
  (select count(*)::int from t.res, jsonb_array_elements(v -> 'tables' -> 'customers') c
   where k = 'a_owner_open' and c ->> 'name' = 'Acik islem'),
  0, '14b: açık işlemin satırı tam çekmede görünmez');
select is(
  (select count(*)::int from t.pull('1') p, jsonb_array_elements(p -> 'tables' -> 'customers') c where c ->> 'name' = 'Acik islem'),
  0, '14c: açık işlemin satırı fark çekmede de görünmez (imleç onu geçmez)');

-- ---------------------------------------------------------------------------
-- 15. İzin
-- ---------------------------------------------------------------------------

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select public.sync_pull(null, 30)$$, '42501', null, '15a: anon sync_pull çağıramaz');
reset role;

select ok(has_function_privilege('authenticated', 'public.sync_pull(text, int)', 'execute'), '15b: authenticated sync_pull çağırabilir');
select ok(not has_function_privilege('anon', 'public.sync_pull(text, int)', 'execute'), '15c: anon execute hakkı yok');

-- ===========================================================================
-- Bölüm B (K4a-2): sync_push, testler 1-11 (+ 15'in sync_push kısmı)
-- Firma D: d_owner (yönetici), d_staff (çalışan). A, B, C yukarıdaki fixture'dan.
-- ===========================================================================

reset role;

insert into auth.users (id, email, aud, role) values
  ('dddddddd-0000-0000-0000-000000000001', 'owner.d@ornek.com', 'authenticated', 'authenticated'),
  ('dddddddd-0000-0000-0000-000000000002', 'staff.d@ornek.com', 'authenticated', 'authenticated');
insert into public.companies (id, subscription_ends_on) values
  ('d0d0d0d0-0000-0000-0000-00000000000d', current_date + 30);
insert into public.members (id, company_id, full_name, role, active) values
  ('dddddddd-0000-0000-0000-000000000001', 'd0d0d0d0-0000-0000-0000-00000000000d', 'D Yönetici', 'owner', true),
  ('dddddddd-0000-0000-0000-000000000002', 'd0d0d0d0-0000-0000-0000-00000000000d', 'D Çalışan', 'staff', true);
-- create_company'nin açtığı gibi: firma ayarı satırı ad ile var
insert into public.company_settings (company_id, name) values ('d0d0d0d0-0000-0000-0000-00000000000d', 'Firma D');

-- Yük kurucuları. Tablet satırları bulut sütun adlarıyla gönderir.
create function t.merge_tables(a jsonb, b jsonb) returns jsonb language sql as $$
  select coalesce(jsonb_object_agg(k, coalesce(a -> k, '[]'::jsonb) || coalesce(b -> k, '[]'::jsonb)), '{}'::jsonb)
  from (select jsonb_object_keys(a) as k union select jsonb_object_keys(b)) s;
$$;

create function t.catalog_tables(p_key text) returns jsonb language sql as $$
  select jsonb_build_object(
    'fabrics', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':fabric'), 'brand', 'Marka', 'model', 'Model',
      'unit', 'mt', 'created_at', '2026-11-01T10:00:00Z')),
    'fabric_prices', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':fabric'), 'unit_price', 100.5,
      'price_updated_at', '2026-11-01T10:00:00Z')),
    'pleat_types', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':pleat'), 'sort_index', 0, 'name', 'Pile', 'ratio', 2.5)),
    'product_variants', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':variant'), 'product_type', 'fon',
      'sort_index', 0, 'name', 'Tür')),
    'variant_prices', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':variant'), 'unit_price', 20)),
    'contract_clauses', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':clause'), 'sort_index', 0, 'text', 'Madde'))
  );
$$;

create function t.customer_tables(p_key text, p_name text, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('customers', jsonb_build_array(
    jsonb_build_object('id', md5(p_key), 'name', p_name, 'phone', '0555', 'address', 'adres',
      'created_at', '2026-11-01T10:00:00Z') || p_extra));
$$;

-- Bir siparişin bütün zinciri (15 satır)
create function t.order_tables(p_key text, p_customer text, p_number int, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object(
    'orders', jsonb_build_array(jsonb_build_object('id', md5(p_key), 'customer_id', p_customer, 'number', p_number,
      'status', 'draft', 'order_date', '2026-11-01T10:00:00Z', 'model_no', 'M-1', 'note', 'not') || p_extra),
    'order_prices', jsonb_build_array(jsonb_build_object('id', md5(p_key), 'order_id', md5(p_key), 'discount', 5, 'deposit', 10)),
    'rooms', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':room'), 'order_id', md5(p_key), 'sort_index', 0, 'name', 'Salon')),
    'windows', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':window'), 'order_id', md5(p_key),
      'room_id', md5(p_key || ':room'), 'sort_index', 0, 'canvas_x', 0, 'canvas_y', 0)),
    'width_segments', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':segment'), 'order_id', md5(p_key),
      'window_id', md5(p_key || ':window'), 'sort_index', 0, 'kind', 'glass', 'width', 120.5)),
    'product_layers', jsonb_build_array(
      jsonb_build_object('id', md5(p_key || ':layer'), 'order_id', md5(p_key), 'window_id', md5(p_key || ':window'),
        'sort_index', 0, 'type', 'fon', 'side', 'left', 'segment_id', md5(p_key || ':segment')),
      jsonb_build_object('id', md5(p_key || ':rustik'), 'order_id', md5(p_key), 'window_id', md5(p_key || ':window'),
        'sort_index', 1, 'type', 'rustik')),
    'rustik_attachments', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':layer'), 'order_id', md5(p_key),
      'rustik_layer_id', md5(p_key || ':rustik'))),
    'layer_prices', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':layer'), 'order_id', md5(p_key), 'unit_price', 50)),
    'layer_addons', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':addon'), 'order_id', md5(p_key),
      'layer_id', md5(p_key || ':layer'), 'sort_index', 0, 'name', 'Süs', 'unit', 'adet', 'source', 'manual')),
    'addon_prices', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':addon'), 'order_id', md5(p_key), 'unit_price', 7)),
    'order_items', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':item'), 'order_id', md5(p_key),
      'sort_index', 0, 'name', 'Kalem', 'unit', 'adet')),
    'order_item_prices', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':item'), 'order_id', md5(p_key), 'unit_price', 9)),
    'order_payments', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':payment'), 'order_id', md5(p_key),
      'paid_on', '2026-11-02', 'amount', 25, 'method', 'cash')),
    'order_contracts', jsonb_build_array(jsonb_build_object('id', md5(p_key || ':contract'), 'order_id', md5(p_key),
      'snapshot', '{"a":1}'::jsonb))
  );
$$;

create function t.push(p jsonb) returns jsonb language plpgsql as $$
begin
  return public.sync_push(p || '{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999"}'::jsonb);
end;
$$;
create function t.rej(p_res jsonb, p_table text, p_id text) returns text language sql as $$
  select r ->> 'reason' from jsonb_array_elements(p_res -> 'rejected') r
  where r ->> 'table' = p_table and (p_id is null or r ->> 'id' = p_id::uuid::text) limit 1;
$$;
create function t.acc(p_res jsonb, p_table text) returns int language sql as $$
  select count(*)::int from jsonb_array_elements(p_res -> 'accepted') r where r ->> 'table' = p_table;
$$;
create function t.cnt(p_table text, p_company uuid) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where company_id = %L', p_table, p_company) into n;
  return n;
end;
$$;
grant execute on function
  t.push(jsonb), t.rej(jsonb, text, text), t.acc(jsonb, text), t.cnt(text, uuid),
  t.merge_tables(jsonb, jsonb), t.catalog_tables(text), t.customer_tables(text, text, jsonb),
  t.order_tables(text, text, int, jsonb)
to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 1. İlk yükleme benzetimi (d_owner): firma ayarı + katalog + 2 müşteri + 2 sipariş (no 1, 41) + altlar
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t.res
select 'payload1', jsonb_build_object(
  'company_settings', jsonb_build_object('name', 'Firma D', 'address', 'Adres 1', 'tax_office', 'Vergi', 'tax_number', '123',
    'fabric_allowance_cm', 20, 'delivery_reminder_days', 3),
  'tables', t.merge_tables(
    t.merge_tables(t.catalog_tables('D'), t.merge_tables(t.customer_tables('D:c1', 'Müşteri 1'), t.customer_tables('D:c2', 'Müşteri 2'))),
    t.merge_tables(t.order_tables('D:o1', md5('D:c1'), 1), t.order_tables('D:o2', md5('D:c2'), 41)))
) ;

insert into t.res select 'push1', t.push(v) from t.res where k = 'payload1';

select is(jsonb_array_length(v -> 'rejected'), 0, '1a: ilk yükleme: hiçbir satır reddedilmedi')
from t.res where k = 'push1';
select is(jsonb_array_length(v -> 'accepted'), 39, '1b: 39 satır kabul (1 ayar + 6 katalog + 2 müşteri + 2x15 sipariş)')
from t.res where k = 'push1';

select is(t.cnt(x.tbl, 'd0d0d0d0-0000-0000-0000-00000000000d'), x.n::bigint, '1c: ' || x.tbl || ' sayısı')
from (values
  ('company_settings', 1), ('fabrics', 1), ('pleat_types', 1), ('product_variants', 1), ('contract_clauses', 1),
  ('fabric_prices', 1), ('variant_prices', 1), ('customers', 2), ('orders', 2), ('order_prices', 2),
  ('rooms', 2), ('windows', 2), ('width_segments', 2), ('product_layers', 4), ('rustik_attachments', 2),
  ('layer_prices', 2), ('layer_addons', 2), ('addon_prices', 2), ('order_items', 2), ('order_item_prices', 2),
  ('order_payments', 2), ('order_contracts', 2)
) as x(tbl, n);

select is(
  (select count(*)::int from public.orders
   where created_by = 'dddddddd-0000-0000-0000-000000000001' and assignee_id = 'dddddddd-0000-0000-0000-000000000001'),
  2, '1d: siparişlerde created_by = assignee_id = d_owner');
select is(
  (select count(*)::int from public.customers where created_by = 'dddddddd-0000-0000-0000-000000000001'),
  2, '1e: müşterilerde created_by = d_owner');
select is(
  (select address || '/' || fabric_allowance_cm::text from public.company_settings), 'Adres 1/20',
  '1f: firma ayarı alanları yazıldı');
select ok((select bool_and(row_version is not null and updated_by = 'dddddddd-0000-0000-0000-000000000001') from public.orders),
  '1g: sunucu damgası (row_version, updated_by) yazıldı');
select is((select first_number || '-' || last_number from public.reserve_order_numbers()), '42-51',
  '1h: reserve_order_numbers 42-51 (sipariş 1 ve 41 yazıldı)');

-- ---------------------------------------------------------------------------
-- 2. İdempotans
-- ---------------------------------------------------------------------------

insert into t.res select 'before2',
  to_jsonb((select sum(t.cnt(x, 'd0d0d0d0-0000-0000-0000-00000000000d'))::int from unnest(t.all_tables()) x));
insert into t.res select 'push2', t.push(v) from t.res where k = 'payload1';
select is(jsonb_array_length(v -> 'rejected'), 0, '2a: aynı yük ikinci kez: reddedilen yok') from t.res where k = 'push2';
select is(jsonb_array_length(v -> 'accepted'), 39, '2b: aynı yük ikinci kez: aynı kabul sayısı') from t.res where k = 'push2';
select is(
  (select sum(t.cnt(x, 'd0d0d0d0-0000-0000-0000-00000000000d'))::int from unnest(t.all_tables()) x),
  40, '2c: toplam 40 (39 gönderilen + fabrics tetiğinin açtığı 1 marka)');
select is(
  (select sum(t.cnt(x, 'd0d0d0d0-0000-0000-0000-00000000000d'))::int from unnest(t.all_tables()) x),
  (select (v #>> '{}')::int from t.res where k = 'before2'), '2d: ikinci push kopya satır oluşturmadı');

-- ---------------------------------------------------------------------------
-- 3. Sunucu alanları yok sayılır
-- ---------------------------------------------------------------------------

insert into t.res select 'push3', t.push(jsonb_build_object('tables', t.merge_tables(
  t.customer_tables('D:c3', 'Sahte', jsonb_build_object(
    'company_id', 'b0b0b0b0-0000-0000-0000-00000000000b', 'created_by', 'dddddddd-0000-0000-0000-000000000002', 'row_version', 1)),
  t.order_tables('D:o3', md5('D:c3'), 5, jsonb_build_object(
    'company_id', 'b0b0b0b0-0000-0000-0000-00000000000b', 'created_by', 'dddddddd-0000-0000-0000-000000000002',
    'assignee_id', 'dddddddd-0000-0000-0000-000000000002', 'row_version', 1, 'sync_txid', '5')))));

select is(jsonb_array_length(v -> 'rejected'), 0, '3a: sahte alanlı satırlar kabul (alanlar yok sayıldı)') from t.res where k = 'push3';
select is(
  (select company_id::text || '/' || created_by::text || '/' || assignee_id::text from public.orders where id = md5('D:o3')::uuid),
  'd0d0d0d0-0000-0000-0000-00000000000d/dddddddd-0000-0000-0000-000000000001/dddddddd-0000-0000-0000-000000000001',
  '3b: sipariş: company_id, created_by, assignee_id sunucudan');
select is(
  (select company_id::text || '/' || created_by::text from public.customers where id = md5('D:c3')::uuid),
  'd0d0d0d0-0000-0000-0000-00000000000d/dddddddd-0000-0000-0000-000000000001',
  '3c: müşteri: company_id, created_by sunucudan');
select isnt((select row_version from public.orders where id = md5('D:o3')::uuid), 1::bigint, '3d: row_version sunucu sırasından');

-- ---------------------------------------------------------------------------
-- 4. Firma adı
-- ---------------------------------------------------------------------------

insert into t.res select 'push4a', t.push('{"company_settings": {"name": null, "address": "Adres 2"}}');
select is((select name || '/' || address from public.company_settings), 'Firma D/Adres 2', '4a: name null: mevcut ad korunur, diğer alan güncellenir');
select is(jsonb_array_length(v -> 'rejected'), 0, '4b: name null reddedilmez') from t.res where k = 'push4a';
select t.push('{"company_settings": {"name": "   ", "address": "Adres 3"}}');
select is((select name || '/' || address from public.company_settings), 'Firma D/Adres 3', '4c: name boşluk: mevcut ad korunur');
select t.push('{"company_settings": {"name": "Firma D Yeni"}}');
select is((select name from public.company_settings), 'Firma D Yeni', '4d: dolu name güncellenir');
select is((select address from public.company_settings), 'Adres 3', '4e: gönderilmeyen alan değişmez');

-- ---------------------------------------------------------------------------
-- 5. Çalışan katalog ve firma ayarı yazamaz; kendi siparişi kabul
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000002","role":"authenticated"}', true);
insert into t.res select 'push5', t.push(jsonb_build_object(
  'company_settings', jsonb_build_object('name', 'Çalışan adı'),
  'tables', t.merge_tables(
    jsonb_build_object('fabrics', jsonb_build_array(jsonb_build_object('id', md5('D:s:fabric'), 'brand', 'X', 'model', 'Y',
      'unit', 'mt', 'created_at', '2026-11-01T10:00:00Z'))),
    t.merge_tables(t.customer_tables('D:sc1', 'Çalışan müşterisi'), t.order_tables('D:s1', md5('D:sc1'), 100)))));

select is(t.rej(v, 'company_settings', null), 'permission', '5a: çalışan company_settings: permission') from t.res where k = 'push5';
select is(t.rej(v, 'fabrics', md5('D:s:fabric')), 'permission', '5b: çalışan katalog: permission') from t.res where k = 'push5';
select is(jsonb_array_length(v -> 'rejected'), 2, '5c: yalnız iki red') from t.res where k = 'push5';
select is(jsonb_array_length(v -> 'accepted'), 16, '5d: çalışanın müşterisi + siparişi (1 + 15) kabul') from t.res where k = 'push5';
select is((select name from public.company_settings), 'Firma D Yeni', '5e: firma adı değişmedi');
select is((select assignee_id::text from public.orders where id = md5('D:s1')::uuid), 'dddddddd-0000-0000-0000-000000000002',
  '5f: çalışanın siparişinin sorumlusu çalışan');

-- ---------------------------------------------------------------------------
-- 6. Devredilmiş sipariş: kısmi kabul
-- ---------------------------------------------------------------------------

reset role;
update public.orders set assignee_id = 'dddddddd-0000-0000-0000-000000000002' where id = md5('D:o1')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t.res select 'push6', t.push(jsonb_build_object('tables', jsonb_build_object(
  'orders', jsonb_build_array(
    jsonb_build_object('id', md5('D:o1'), 'customer_id', md5('D:c1'), 'number', 1, 'status', 'measuring',
      'order_date', '2026-11-01T10:00:00Z', 'note', 'owner yazdi'),
    jsonb_build_object('id', md5('D:o2'), 'customer_id', md5('D:c2'), 'number', 41, 'status', 'measuring',
      'order_date', '2026-11-01T10:00:00Z', 'note', 'owner yazdi')),
  'rooms', jsonb_build_array(
    jsonb_build_object('id', md5('D:o1:room'), 'order_id', md5('D:o1'), 'sort_index', 0, 'name', 'Yeni oda adi'),
    jsonb_build_object('id', md5('D:o2:room'), 'order_id', md5('D:o2'), 'sort_index', 0, 'name', 'Oda 2 yeni')))));

select is(t.rej(v, 'orders', md5('D:o1')), 'not_assignee', '6a: devredilmiş sipariş: not_assignee') from t.res where k = 'push6';
select is(t.rej(v, 'rooms', md5('D:o1:room')), 'not_assignee', '6b: devredilmiş siparişin odası: not_assignee') from t.res where k = 'push6';
select is(t.acc(v, 'orders') + t.acc(v, 'rooms'), 2, '6c: kendi siparişi ve odası kabul (kısmi kabul)') from t.res where k = 'push6';
reset role;
select is((select note from public.orders where id = md5('D:o1')::uuid), 'not', '6d: devredilmiş siparişin notu değişmedi');
select is((select note from public.orders where id = md5('D:o2')::uuid), 'owner yazdi', '6e: kabul edilen siparişin notu yazıldı');

-- ---------------------------------------------------------------------------
-- 7. Başka firma
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t.res select 'push7', t.push(jsonb_build_object('tables', jsonb_build_object(
  'orders', jsonb_build_array(jsonb_build_object('id', md5('D:o2'), 'customer_id', md5('B:c1'), 'number', 77, 'status', 'draft',
    'order_date', '2026-11-01T10:00:00Z', 'note', 'b saldirisi')),
  'rooms', jsonb_build_array(jsonb_build_object('id', md5('D:o2:room'), 'order_id', md5('D:o2'), 'sort_index', 0, 'name', 'b oda')),
  'customers', jsonb_build_array(jsonb_build_object('id', md5('D:c2'), 'name', 'b musteri', 'created_at', '2026-11-01T10:00:00Z')),
  'fabrics', jsonb_build_array(jsonb_build_object('id', md5('D:fabric'), 'brand', 'b', 'model', 'b', 'unit', 'mt',
    'created_at', '2026-11-01T10:00:00Z')))));

select is(t.rej(v, 'orders', md5('D:o2')), 'not_assignee', '7a: B, D''nin siparişine yazamaz: not_assignee') from t.res where k = 'push7';
select is(t.rej(v, 'rooms', md5('D:o2:room')), 'not_assignee', '7b: B, D''nin odasına yazamaz: not_assignee') from t.res where k = 'push7';
select is(t.rej(v, 'customers', md5('D:c2')), 'not_visible', '7c: B, D''nin müşterisine yazamaz: not_visible') from t.res where k = 'push7';
select is(t.rej(v, 'fabrics', md5('D:fabric')), 'invalid', '7d: B, D''nin kumaşına yazamaz: invalid') from t.res where k = 'push7';
select is(jsonb_array_length(v -> 'accepted'), 0, '7e: hiçbir satır kabul edilmedi') from t.res where k = 'push7';
reset role;
select is(
  (select o.note || '/' || r.name || '/' || c.name || '/' || f.brand
   from public.orders o, public.rooms r, public.customers c, public.fabrics f
   where o.id = md5('D:o2')::uuid and r.id = md5('D:o2:room')::uuid and c.id = md5('D:c2')::uuid and f.id = md5('D:fabric')::uuid),
  'owner yazdi/Oda 2 yeni/Müşteri 2/Marka', '7f: D''nin satırları değişmedi');

-- ---------------------------------------------------------------------------
-- 8. Kısıt hatası tek satırı düşürür
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t.res select 'push8', t.push(jsonb_build_object('tables', jsonb_build_object(
  'orders', jsonb_build_array(
    -- geçersiz status: check ihlali (yinelenen numara D2'den beri reddedilmez, yeniden numaralanır)
    jsonb_build_object('id', md5('D:bad'), 'customer_id', md5('D:c1'), 'number', 41, 'status', 'bogus', 'order_date', '2026-11-01T10:00:00Z')),
  'rooms', jsonb_build_array(
    jsonb_build_object('id', md5('D:bad:room'), 'order_id', md5('D:bad'), 'sort_index', 0, 'name', 'Yetim oda'),
    jsonb_build_object('id', md5('D:o2:room2'), 'order_id', md5('D:o2'), 'sort_index', 1, 'name', 'Iyi oda')),
  'order_payments', jsonb_build_array(
    jsonb_build_object('id', md5('D:o2:pay-bad'), 'order_id', md5('D:o2'), 'paid_on', '2026-11-02', 'amount', 10, 'method', 'cek'),
    jsonb_build_object('id', md5('D:o2:pay-ok'), 'order_id', md5('D:o2'), 'paid_on', '2026-11-02', 'amount', 10, 'method', 'card')))));

select is(t.rej(v, 'order_payments', md5('D:o2:pay-bad')), 'invalid', '8a: bilinmeyen ödeme türü: invalid') from t.res where k = 'push8';
select ok((select r ->> 'detail' from t.res, jsonb_array_elements(v -> 'rejected') r
           where k = 'push8' and r ->> 'table' = 'order_payments') ~* 'check', '8b: detail Postgres hata mesajını taşır')
;
select is(t.rej(v, 'orders', md5('D:bad')), 'invalid', '8c: geçersiz status (check ihlali): invalid') from t.res where k = 'push8';
select is(t.rej(v, 'rooms', md5('D:bad:room')), 'invalid', '8d: reddedilen ebeveynin çocuğu da invalid') from t.res where k = 'push8';
select is(t.acc(v, 'rooms') + t.acc(v, 'order_payments'), 2, '8e: aynı yükteki diğer satırlar (iyi oda, iyi ödeme) yazıldı') from t.res where k = 'push8';
select is((select count(*)::int from public.rooms where id in (md5('D:bad:room')::uuid, md5('D:o2:room2')::uuid)), 1,
  '8f: yetim oda yok, iyi oda var');

-- ---------------------------------------------------------------------------
-- 9. order_id değiştirilemez
-- ---------------------------------------------------------------------------

insert into t.res select 'push9', t.push(jsonb_build_object('tables', jsonb_build_object(
  'rooms', jsonb_build_array(jsonb_build_object('id', md5('D:o2:room'), 'order_id', md5('D:o3'), 'sort_index', 0, 'name', 'tasindi')))));
select is(t.rej(v, 'rooms', md5('D:o2:room')), 'invalid', '9a: mevcut odanın order_id''si başka siparişle: invalid') from t.res where k = 'push9';
select is((select order_id::text from public.rooms where id = md5('D:o2:room')::uuid), md5('D:o2')::uuid::text, '9b: oda yerinde kaldı');

-- ---------------------------------------------------------------------------
-- 10. Silme
-- ---------------------------------------------------------------------------

-- Canlı işi olan müşteri tek başına silinmez (20270119000000, bkz. sticky_deletes.test.sql): burada işi olmayan müşteri.
insert into t.res select 'push10a', t.push(jsonb_build_object('tables', jsonb_build_object(
  'customers', jsonb_build_array(jsonb_build_object('id', md5('D:c-sil'), 'name', 'Ahmet', 'phone', '0555', 'address', 'x',
    'created_at', '2026-11-01T10:00:00Z')))));
insert into t.res select 'push10', t.push(jsonb_build_object('tables', jsonb_build_object(
  'customers', jsonb_build_array(jsonb_build_object('id', md5('D:c-sil'), 'name', 'Ahmet', 'phone', '0555', 'address', 'x',
    'created_at', '2026-11-01T10:00:00Z', 'deleted', true)))));
select is(jsonb_array_length(v -> 'accepted'), 1, '10a: silinmiş müşteri kabul') from t.res where k = 'push10';
select is((select name || '/' || coalesce(phone, 'null') || '/' || coalesce(address, 'null') || '/' || deleted::text
           from public.customers where id = md5('D:c-sil')::uuid), '/null/null/true', '10b: silinen müşteri purge edildi');
-- sunucuda hiç olmayan satırın silinmiş hâli de yazılabilir
insert into t.res select 'push10b', t.push(jsonb_build_object('tables', jsonb_build_object(
  'customers', jsonb_build_array(jsonb_build_object('id', md5('D:c-hic'), 'name', 'Hic', 'created_at', '2026-11-01T10:00:00Z', 'deleted', true)))));
select is(jsonb_array_length(v -> 'accepted'), 1, '10c: sunucuda olmayan satırın silinmiş hâli yazılır') from t.res where k = 'push10b';

-- ---------------------------------------------------------------------------
-- 11. Çağrı düzeyi
-- ---------------------------------------------------------------------------

select throws_ok(
  $$select public.sync_push('{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999","tables":{"foo":[]}}')$$, 'P0001', 'Bilinmeyen tablo: foo', '11a: bilinmeyen tablo adı: hata');
select throws_ok(
  $$select public.sync_push('{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999","tables":{"customers":[{"id":"11111111-1111-1111-1111-111111111111","name":"yazilmamali","created_at":"2026-11-01T10:00:00Z"}],"foo":[]}}')$$,
  'P0001', 'Bilinmeyen tablo: foo', '11b: bilinmeyen tablo ile birlikte gelen geçerli satır da yazılmaz');
select is((select count(*)::int from public.customers where id = '11111111-1111-1111-1111-111111111111'), 0, '11c: hiçbir şey yazılmadı');
select is((public.sync_push('{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999"}')) -> 'accepted', '[]'::jsonb, '11d: boş yük geçerli: accepted boş');
select is((public.sync_push('{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999"}')) -> 'rejected', '[]'::jsonb, '11e: boş yük geçerli: rejected boş');
select ok((public.sync_push('{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999"}')) -> 'server_now' is not null, '11f: null yük de boş sayılır, server_now var');

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}', true);
select throws_ok(
  $$select public.sync_push('{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999","tables":{"customers":[{"id":"22222222-2222-2222-2222-222222222222","name":"pasif","created_at":"2026-11-01T10:00:00Z"}]}}')$$,
  'P0001', 'Hesap aktif değil', '11g: pasif üye: Hesap aktif değil');

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.sync_push('{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999","tables":{"customers":[{"id":"33333333-3333-3333-3333-333333333333","name":"suresi dolmus","created_at":"2026-11-01T10:00:00Z"}]}}')$$,
  'P0001', 'Abonelik süresi dolmuş', '11h: süresi dolmuş firma: Abonelik süresi dolmuş');
reset role;
select is((select count(*)::int from public.customers where id in
  ('22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333')), 0, '11i: pasif ve süresi dolmuş çağrıda hiçbir satır yazılmadı');

-- ---------------------------------------------------------------------------
-- 15 (devam). anon sync_push çağıramaz; çalışan firma için pull sonrası push sonucu görünür
-- ---------------------------------------------------------------------------

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select public.sync_push('{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999"}')$$, '42501', null, '15e: anon sync_push çağıramaz');
reset role;
select ok(has_function_privilege('authenticated', 'public.sync_push(jsonb)', 'execute'), '15f: authenticated sync_push çağırabilir');
select ok(not has_function_privilege('anon', 'public.sync_push(jsonb)', 'execute'), '15g: anon sync_push execute hakkı yok');

-- Push edilen satırlar sync_pull ile aynı çağıranın görünürlüğünde geri gelir (sync_txid damgası çalışıyor):
-- bu işlemin xid'ini taşıdıkları için çekmede yok; eskitilince tam çekmede görünür.
select t.backdate_touched('1');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t.res select 'd_full', t.pull(null);
select is(t.pull_n(v, 'orders'), 2, '15h: push edilen siparişler geri çekilir: d_owner o2 + o3 görür (o1 devredildi, bad yok)')
from t.res where k = 'd_full';
reset role;

-- ---------------------------------------------------------------------------
-- K5-1. Sürüm kapısı (contract SENKRON_SURUM_CONTRACT §2a)
-- ---------------------------------------------------------------------------

select is(app.min_client_schema(), 30, 'K5a: min_client_schema bugün 30');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.sync_push('{"tables":{"customers":[{"id":"44444444-4444-4444-4444-444444444444","name":"kapi","created_at":"2026-11-01T10:00:00Z"}]}}')$$,
  'SY426', 'update_required', 'K5b: client_schema yok: SY426 update_required');
select throws_ok(
  $$select public.sync_push('{"client_schema":29,"tables":{"customers":[{"id":"44444444-4444-4444-4444-444444444444","name":"kapi","created_at":"2026-11-01T10:00:00Z"}]}}')$$,
  'SY426', 'update_required', 'K5c: client_schema 29: SY426');
select throws_ok(
  $$select public.sync_push('{"client_schema":"30"}')$$,
  'SY426', 'update_required', 'K5d: client_schema sayı değil: SY426');
select throws_ok($$select public.sync_push(null)$$, 'SY426', 'update_required', 'K5e: null yük: SY426');
reset role;
select is((select count(*)::int from public.customers where id = '44444444-4444-4444-4444-444444444444'), 0,
  'K5f: reddedilen çağrılarda hiçbir satır yazılmadı');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  jsonb_array_length((public.sync_push('{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999","tables":{"customers":[{"id":"44444444-4444-4444-4444-444444444444","name":"kapi","created_at":"2026-11-01T10:00:00Z"}]}}')) -> 'accepted'),
  1, 'K5g: client_schema 30: bugünkü davranış, satır kabul edilir');
select throws_ok($$select public.sync_pull(null, null)$$, 'SY426', 'update_required', 'K5h: pull client yok: SY426');
select throws_ok($$select public.sync_pull(null, 29)$$, 'SY426', 'update_required', 'K5i: pull 29: SY426');
select throws_ok($$select public.sync_pull('1', 29)$$, 'SY426', 'update_required', 'K5j: fark çekme 29: SY426');
select ok((public.sync_pull(null, 30)) ->> 'cursor' is not null, 'K5k: pull 30: cursor döner');
reset role;

select * from finish();
rollback;
