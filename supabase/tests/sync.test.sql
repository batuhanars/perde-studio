-- Senkron K4a pgTAP testleri. Contract §7.
-- Bölüm A (K4a-1): sync_pull, testler 12-15.
begin;

create extension if not exists pgtap with schema extensions;

select plan(52);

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
    'company_settings',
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
  return public.sync_pull(p_after);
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
  21, '13d: farkta 21 tablonun hepsi anahtar olarak var');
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
select throws_ok($$select public.sync_pull(null)$$, '42501', null, '15a: anon sync_pull çağıramaz');
reset role;

select ok(has_function_privilege('authenticated', 'public.sync_pull(text)', 'execute'), '15b: authenticated sync_pull çağırabilir');
select ok(not has_function_privilege('anon', 'public.sync_pull(text)', 'execute'), '15c: anon execute hakkı yok');

select * from finish();
rollback;
