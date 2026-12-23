-- Urun Takibi UT1 pgTAP: supply_ordered_at. Contract: contracts/URUN_TAKIBI_CONTRACT.md §1.
-- Not: pgTAP tek islemde kosar, now() sabittir. "Eski deger korunur" denetimleri icin tarih tetik kapaliyken
-- gecmise cekilir.
begin;

create extension if not exists pgtap with schema extensions;

select plan(36);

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
  ('10000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 0, 'Salon');
insert into public.windows (id, company_id, order_id, room_id, sort_index, canvas_x, canvas_y) values
  ('20000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 0, 0, 0);

select has_column('public', 'product_layers', 'supply_ordered_at', '1a: product_layers sütunu');
select has_column('public', 'layer_addons', 'supply_ordered_at', '1b: layer_addons sütunu');
select has_column('public', 'order_items', 'supply_ordered_at', '1c: order_items sütunu');
select col_is_null('public', 'order_items', 'supply_ordered_at', '1d: null olabilir');
select triggers_are('public', 'product_layers', array['product_layers_purge_tombstone', 'product_layers_stamp_row', 'product_layers_supply_date'], '1e: katman tetikleri');
select triggers_are('public', 'layer_addons', array['layer_addons_stamp_row', 'layer_addons_supply_date'], '1f: ek kalem tetikleri');
select triggers_are('public', 'order_items', array['order_items_purge_tombstone', 'order_items_stamp_row', 'order_items_supply_date'], '1g: aksesuar tetikleri');

-- 2. doğum: not_ordered -> null (istemci değeri yok sayılır), başka durum -> now()
insert into public.order_items (id, company_id, order_id, sort_index, name, unit, supply_ordered_at) values
  ('50000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 0, 'Korniş', 'adet', '2020-01-01Z');
insert into public.order_items (id, company_id, order_id, sort_index, name, unit, supply_status, supply_ordered_at) values
  ('50000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 1, 'Halka', 'adet', 'ordered', '2020-01-01Z'),
  ('50000000-0000-0000-0000-000000000003', 'a0a0a0a0-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 2, 'Kanca', 'adet', 'in_shop', null);
select is((select supply_ordered_at from public.order_items where id = '50000000-0000-0000-0000-000000000001'), null, '2a: not_ordered doğan satır tarihsiz');
select is((select supply_ordered_at from public.order_items where id = '50000000-0000-0000-0000-000000000002'), now(), '2b: ordered doğan satır now(), istemci değeri yok sayılır');
select is((select supply_ordered_at from public.order_items where id = '50000000-0000-0000-0000-000000000003'), now(), '2c: in_shop doğan satır now()');
select is((select supply_ordered_at = updated_at from public.order_items where id = '50000000-0000-0000-0000-000000000002'), true, '2d: stamp_row ile birlikte çalışır');

-- Yardımcı: satırı verilen durum ve eski tarihle hazırlar (tetik kapalı).
create function pg_temp.seed(p_status text) returns void language plpgsql as $$
begin
  alter table public.order_items disable trigger order_items_supply_date;
  update public.order_items
     set supply_status = p_status,
         supply_ordered_at = case when p_status = 'not_ordered' then null else timestamptz '2026-01-01Z' end
   where id = '50000000-0000-0000-0000-000000000001';
  alter table public.order_items enable trigger order_items_supply_date;
end;
$$;

-- Bir geçişin sonucu: 'null', 'now' ya da 'old'. İstemci her seferinde uydurma bir tarih gönderir.
create function pg_temp.move(p_from text, p_to text) returns text language plpgsql as $$
declare
  v timestamptz;
begin
  perform pg_temp.seed(p_from);
  update public.order_items set supply_status = p_to, supply_ordered_at = '2019-05-05Z'
   where id = '50000000-0000-0000-0000-000000000001'
  returning supply_ordered_at into v;
  return case when v is null then 'null' when v = now() then 'now' when v = timestamptz '2026-01-01Z' then 'old' else v::text end;
end;
$$;

-- 3. bütün geçişler (16)
select is(pg_temp.move(f, t),
          case when t = 'not_ordered' then 'null' when f = 'not_ordered' then 'now' else 'old' end,
          format('3: %s -> %s', f, t))
from unnest(array['not_ordered', 'ordered', 'in_production', 'in_shop']) with ordinality a(f, i),
     unnest(array['not_ordered', 'ordered', 'in_production', 'in_shop']) with ordinality b(t, j)
order by i, j;

-- 4. durum göndermeyen yazım tarihi korur; silinen satırda da korunur
select pg_temp.seed('ordered');
update public.order_items set name = 'Yeni ad', supply_ordered_at = null where id = '50000000-0000-0000-0000-000000000001';
select is((select supply_ordered_at from public.order_items where id = '50000000-0000-0000-0000-000000000001'), timestamptz '2026-01-01Z', '4a: durum değişmeyen yazım tarihi korur');
update public.order_items set deleted = true where id = '50000000-0000-0000-0000-000000000001';
select results_eq(
  $$select name, supply_ordered_at from public.order_items where id = '50000000-0000-0000-0000-000000000001'$$,
  $$values (''::text, timestamptz '2026-01-01Z')$$,
  '4b: silinen satırda ad temizlenir, tarih korunur');

-- 5. eski tablet: sütunu göndermeden yazar (yeni satır = insert + on conflict yolu; var olan = kısmi update)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{
  "product_layers":[{"id":"30000000-0000-0000-0000-000000000001","order_id":"e0000000-0000-0000-0000-000000000001","window_id":"20000000-0000-0000-0000-000000000001","sort_index":0,"type":"tul","quantity_manual":false,"included":true,"supply_status":"ordered","deleted":false}],
  "layer_addons":[{"id":"40000000-0000-0000-0000-000000000001","order_id":"e0000000-0000-0000-0000-000000000001","layer_id":"30000000-0000-0000-0000-000000000001","sort_index":0,"name":"Motor","unit":"adet","source":"manual","supply_status":"not_ordered","deleted":false}]}}') -> 'accepted'),
  2, '5a: sütunsuz yeni satırlar kabul');
reset role;
select is((select supply_ordered_at from public.product_layers where id = '30000000-0000-0000-0000-000000000001'), now(), '5b: ordered doğan katman now()');
select is((select supply_ordered_at from public.layer_addons where id = '40000000-0000-0000-0000-000000000001'), null, '5c: not_ordered ek kalem tarihsiz');

alter table public.product_layers disable trigger product_layers_supply_date;
update public.product_layers set supply_ordered_at = '2026-01-01Z' where id = '30000000-0000-0000-0000-000000000001';
alter table public.product_layers enable trigger product_layers_supply_date;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{
  "product_layers":[{"id":"30000000-0000-0000-0000-000000000001","width":250,"supply_status":"in_production"}],
  "layer_addons":[{"id":"40000000-0000-0000-0000-000000000001","supply_status":"ordered","supply_ordered_at":"2019-05-05T00:00:00Z"}]}}') -> 'accepted'),
  2, '5d: var olan satıra yazım kabul (istemci tarihi gönderse de)');
reset role;
select is((select supply_ordered_at from public.product_layers where id = '30000000-0000-0000-0000-000000000001'), timestamptz '2026-01-01Z', '5e: ileri geçiş tarihi korur');
select is((select supply_ordered_at from public.layer_addons where id = '40000000-0000-0000-0000-000000000001'), now(), '5f: not_ordered -> ordered now(), istemci değeri yok sayılır');

-- 6. sync_pull sütunu döndürür (yalnız bitmiş işlemlerin satırı döndüğünden eskitilir)
alter table public.product_layers disable trigger product_layers_stamp_row;
update public.product_layers set sync_txid = '3'::xid8 where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a';
alter table public.product_layers enable trigger product_layers_stamp_row;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select (r ->> 'supply_ordered_at')::timestamptz from jsonb_array_elements(public.sync_pull(null, 30) -> 'tables' -> 'product_layers') r where r ->> 'id' = '30000000-0000-0000-0000-000000000001'),
  timestamptz '2026-01-01Z', '6: sync_pull tarihi döndürür (istemci 30)');
reset role;

select * from finish();
rollback;
