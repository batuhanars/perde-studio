-- sync_pull: ust kaydi silinmis canli alt satirlar (migration 20270118000000). Fixture sync.test.sql ile ayni.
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


-- Her durum ayri siparis: biri silinmis siparis, biri silinmis oda, pencere, katman, parca, ek, kalem; biri saglam.
select pg_temp.seed_order('S:' || k, 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c2')::uuid,
                          'aaaaaaaa-0000-0000-0000-000000000001', n::int)
from unnest(array['siparis', 'oda', 'pencere', 'katman', 'rustik', 'parca', 'ek', 'kalem', 'saglam']) with ordinality as e(k, n);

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


-- Siparis agacindan gelen satirlar: durum, tablo, silinmis mi.
create function t.rows_of(p_pull jsonb, p_case text) returns table (tbl text, id text, deleted boolean) language sql as $$
  select e.k, r ->> 'id', (r ->> 'deleted')::boolean
  from jsonb_each(p_pull -> 'tables') as e(k, v), jsonb_array_elements(e.v) r
  where coalesce(r ->> 'order_id', r ->> 'id') = md5('S:' || p_case)::uuid::text;
$$;
-- Canli gelen tablolarin listesi (ayni tablodan iki satir iki kez yazilir).
create function t.live(p_pull jsonb, p_case text) returns text language sql as $$
  select coalesce(string_agg(tbl, ',' order by tbl), '') from t.rows_of(p_pull, p_case) where not deleted;
$$;
create function t.dead(p_pull jsonb, p_case text) returns text language sql as $$
  select coalesce(string_agg(tbl, ',' order by tbl), '') from t.rows_of(p_pull, p_case) where deleted;
$$;
-- Yerel veritabaninin yabanci anahtarlari: canli gelen satirin ustu da canli gelmis mi (tam indirme).
create function t.orphans(p jsonb) returns text language sql as $$
  with fk(child, col, parent) as (values
    ('orders','customer_id','customers'), ('rooms','order_id','orders'), ('windows','room_id','rooms'), ('windows','order_id','orders'),
    ('width_segments','window_id','windows'), ('width_segments','order_id','orders'),
    ('product_layers','window_id','windows'), ('product_layers','order_id','orders'), ('product_layers','segment_id','width_segments'),
    ('product_layers','fabric_id','fabrics'), ('product_layers','pleat_type_id','pleat_types'), ('product_layers','variant_id','product_variants'),
    ('rustik_attachments','id','product_layers'), ('rustik_attachments','rustik_layer_id','product_layers'), ('rustik_attachments','order_id','orders'),
    ('layer_addons','layer_id','product_layers'), ('layer_addons','order_id','orders'),
    ('layer_prices','id','product_layers'), ('layer_prices','order_id','orders'), ('addon_prices','id','layer_addons'), ('addon_prices','order_id','orders'),
    ('order_items','order_id','orders'), ('order_item_prices','id','order_items'), ('order_item_prices','order_id','orders'),
    ('order_prices','id','orders'), ('order_payments','order_id','orders'), ('order_contracts','order_id','orders'),
    ('fabric_prices','id','fabrics'), ('variant_prices','id','product_variants'), ('fabrics','brand_id','brands'))
  select coalesce(string_agg(distinct child || '.' || col, ',' order by child || '.' || col), '')
  from fk, jsonb_array_elements(p -> 'tables' -> child) c
  where not (c ->> 'deleted')::boolean and c ->> col is not null
    and not exists (select 1 from jsonb_array_elements(p -> 'tables' -> parent) x
                    where x ->> 'id' = c ->> col and not (x ->> 'deleted')::boolean);
$$;
grant execute on all functions in schema t to authenticated;

-- Yalniz ust silinir, altlari bilerek canli kalir.
update public.orders set deleted = true where id = md5('S:siparis')::uuid;
update public.rooms set deleted = true where id = md5('S:oda:room')::uuid;
update public.windows set deleted = true where id = md5('S:pencere:window')::uuid;
update public.product_layers set deleted = true where id = md5('S:katman:layer')::uuid;
update public.product_layers set deleted = true where id = md5('S:rustik:rustik')::uuid;
update public.width_segments set deleted = true where id = md5('S:parca:segment')::uuid;
update public.layer_addons set deleted = true where id = md5('S:ek:addon')::uuid;
update public.order_items set deleted = true where id = md5('S:kalem:item')::uuid;

update public.product_variants set deleted = true where id = md5('A:variant')::uuid;

select t.backdate_all('5');
-- Marka en son silinir: kumasa sonradan dokunulursa fabrics_brand_link ona yeni marka acar.
update public.brands set deleted = true where id = (select brand_id from public.fabrics where id = md5('A:fabric')::uuid);
select t.backdate_touched('5');
select ok((select b.deleted from public.fabrics f join public.brands b on b.id = f.brand_id where f.id = md5('A:fabric')::uuid),
  'hazirlik: kumas silinmis markaya bagli');
create temp table before_rows on commit drop as select id, deleted, row_version from public.order_prices
  union all select id, deleted, row_version from public.windows union all select id, deleted, row_version from public.fabrics;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t.res values ('tam', t.pull(null)), ('fark', t.pull('2')), ('bos', t.pull('6'));

-- Tam indirme: yeni cihaz bosa yazabilmeli.
select is(t.orphans(v), '', 'tam: ustu gelmeyen canli satir yok') from t.res where k = 'tam';
select is((select count(*)::int from t.rows_of(v, 'siparis')), 0, 'tam: silinmis siparisin hicbir satiri gelmez') from t.res where k = 'tam';
select is(t.live(v, 'oda'), 'order_contracts,order_item_prices,order_items,order_payments,order_prices,orders',
  'tam: silinmis odanin altindakiler gelmez, siparis gelir') from t.res where k = 'tam';
select is((select r ->> 'brand_id' from jsonb_array_elements(v -> 'tables' -> 'fabrics') r), null, 'tam: silinmis marka bagi null') from t.res where k = 'tam';
select is(jsonb_array_length(v -> 'tables' -> 'fabrics'), 1, 'tam: kumas canli gelir') from t.res where k = 'tam';
select is(jsonb_array_length(v -> 'tables' -> 'variant_prices'), 0, 'tam: silinmis turun fiyati gelmez') from t.res where k = 'tam';

-- Fark: takili cihaz, ayni satirlari silinmis olarak alir.
select is(t.orphans(v), '', 'fark: ustu silinmis canli satir yok') from t.res where k = 'fark';
select is(t.live(v, 'siparis'), '', 'fark: silinmis sipariste canli satir yok') from t.res where k = 'fark';
select is((select count(*)::int from t.rows_of(v, 'siparis')), (select count(*)::int from t.rows_of(v, 'saglam')),
  'fark: silinmis siparisin butun satirlari silinmis olarak gelir') from t.res where k = 'fark';
select is(t.dead(v, 'oda'), 'addon_prices,layer_addons,layer_prices,product_layers,product_layers,rooms,rustik_attachments,width_segments,windows',
  'fark: silinmis oda') from t.res where k = 'fark';
select is(t.dead(v, 'pencere'), 'addon_prices,layer_addons,layer_prices,product_layers,product_layers,rustik_attachments,width_segments,windows',
  'fark: silinmis pencere') from t.res where k = 'fark';
select is(t.dead(v, 'katman'), 'addon_prices,layer_addons,layer_prices,product_layers,rustik_attachments', 'fark: silinmis katman') from t.res where k = 'fark';
select is(t.dead(v, 'rustik'), 'product_layers,rustik_attachments', 'fark: silinmis rustik katmani yalniz bagi dusurur') from t.res where k = 'fark';
select is(t.dead(v, 'ek'), 'addon_prices,layer_addons', 'fark: silinmis ek') from t.res where k = 'fark';
select is(t.dead(v, 'kalem'), 'order_item_prices,order_items', 'fark: silinmis kalem') from t.res where k = 'fark';
select is(t.dead(v, 'parca'), 'width_segments', 'fark: silinmis parca katmani dusurmez') from t.res where k = 'fark';
select is((select r ->> 'segment_id' from jsonb_array_elements(v -> 'tables' -> 'product_layers') r where r ->> 'id' = md5('S:parca:layer')::uuid::text),
  null, 'fark: silinmis parca bagi null') from t.res where k = 'fark';
select is((select r ->> 'segment_id' from jsonb_array_elements(v -> 'tables' -> 'product_layers') r where r ->> 'id' = md5('S:saglam:layer')::uuid::text),
  md5('S:saglam:segment')::uuid::text, 'fark: canli parca bagi korunur') from t.res where k = 'fark';
select is(t.dead(v, 'saglam'), '', 'fark: saglam sipariste hicbir sey silinmez') from t.res where k = 'fark';
select is(t.pull_total(v), 0, 'fark: degisiklik yoksa bos') from t.res where k = 'bos';
select is((select count(*)::int from t.res, jsonb_each(v -> 'tables') e(tbl, rows), jsonb_array_elements(e.rows) r where r ? 'sync_txid'), 0,
  'sync_txid tasinmaz');

reset role;
select is((select count(*)::int from before_rows b join (select id, deleted, row_version from public.order_prices
  union all select id, deleted, row_version from public.windows union all select id, deleted, row_version from public.fabrics) n
  using (id, deleted, row_version)), (select count(*)::int from before_rows), 'cekme hicbir satiri degistirmez');
select ok(not has_function_privilege('anon', 'public.sync_pull(text, int)', 'execute'), 'anon hala cagiramaz');

select * from finish();
rollback;
