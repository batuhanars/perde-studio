-- Montaj ve Tamamlandi MT1 pgTAP. Contract: contracts/MONTAJ_VE_TAMAMLANDI_CONTRACT.md §1, §6, §8.
-- Uzak veritabaninda kosmak PM'in isi. Gun sabit: D = 2027-03-10.
begin;

create extension if not exists pgtap with schema extensions;

select plan(49);

create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5(p)::uuid $$;
grant execute on function t.id(text) to authenticated;

insert into auth.users (id, email, aud, role)
  values (t.id('u'), 'mt1@ornek.com', 'authenticated', 'authenticated');
insert into public.companies (id, subscription_ends_on) values (t.id('c'), current_date + 400);
insert into public.members (id, company_id, full_name, role, active) values (t.id('u'), t.id('c'), 'Yönetici', 'owner', true);
insert into public.company_settings (company_id, name, delivery_reminder_days) values (t.id('c'), 'Firma', 3);

-- ---------------------------------------------------------------------------
-- 1. Eksik hesabi: ortak ornekler (mobile/src/persistence/legacyLocks.test.ts ayni listeyi okur)
-- ---------------------------------------------------------------------------
create table t.cases (n serial, c jsonb);
insert into t.cases (c) select value from jsonb_array_elements($cases$[
  {"name":"bos is","contract":false,"expect":{"sizes":0,"prices":0,"content":false,"result":"reopened"},"rooms":[],"items":[]},
  {"name":"penceresiz oda","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[{"windows":[]}],"items":[]},
  {"name":"eksiksiz stor","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"stor","w":100,"h":200,"qty":1,"price":10}]}]}],"items":[]},
  {"name":"sifir fiyat dolu sayilir","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"stor","w":100,"h":200,"qty":1,"price":0}]}]}],"items":[]},
  {"name":"parca genisligi ve yukseklik eksik","contract":false,"expect":{"sizes":3,"prices":0,"content":true,"result":"reopened"},"rooms":[{"windows":[{"left":null,"right":260,"widths":[null,null],"layers":[{"type":"stor","w":100,"h":200,"qty":1,"price":10}]}]}],"items":[]},
  {"name":"olcusu istenmeyen turler","contract":false,"expect":{"sizes":0,"prices":1,"content":true,"result":"reopened"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"tul","w":null,"h":null,"qty":1,"price":10},{"type":"guneslik","w":null,"h":null,"qty":1,"price":10},{"type":"rustik","w":null,"h":null,"qty":1,"price":null}]}]}],"items":[]},
  {"name":"stor olcusu ve miktari eksik","contract":false,"expect":{"sizes":2,"prices":1,"content":true,"result":"reopened"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"stor","w":null,"h":null,"qty":null,"price":10}]}]}],"items":[]},
  {"name":"dahil olmayan sayilmaz","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"stor","w":100,"h":200,"qty":1,"price":10},{"type":"zebra","w":null,"h":null,"qty":null,"price":null,"included":false,"addons":[{"qty":null,"price":null}]}]}]}],"items":[]},
  {"name":"fon esinden dolar","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"fon","w":100,"h":200,"qty":1,"price":10,"side":"left"},{"type":"fon","w":null,"h":null,"qty":1,"price":10,"side":"right"}]}]}],"items":[]},
  {"name":"dahil olmayan es de deger verir","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"fon","w":100,"h":200,"qty":1,"price":10,"side":"left","included":false},{"type":"fon","w":null,"h":null,"qty":1,"price":10,"side":"right"}]}]}],"items":[]},
  {"name":"fon eksenleri ayri ayri dolar","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"fon","w":100,"h":null,"qty":1,"price":10,"side":"left"},{"type":"fon","w":null,"h":200,"qty":1,"price":10,"side":"right"}]}]}],"items":[]},
  {"name":"iki fon da bos","contract":false,"expect":{"sizes":4,"prices":0,"content":true,"result":"reopened"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"fon","w":null,"h":null,"qty":1,"price":10,"side":"left"},{"type":"fon","w":null,"h":null,"qty":1,"price":10,"side":"right"}]}]}],"items":[]},
  {"name":"tek fon","contract":false,"expect":{"sizes":2,"prices":0,"content":true,"result":"reopened"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"fon","w":null,"h":null,"qty":1,"price":10,"side":"left"}]}]}],"items":[]},
  {"name":"ayni tarafta iki fon es degil","contract":false,"expect":{"sizes":2,"prices":0,"content":true,"result":"reopened"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"fon","w":100,"h":200,"qty":1,"price":10,"side":"left"},{"type":"fon","w":null,"h":null,"qty":1,"price":10,"side":"left"}]}]}],"items":[]},
  {"name":"farkli yerdeki fonlar es degil","contract":false,"expect":{"sizes":2,"prices":0,"content":true,"result":"reopened"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[60,40,60],"layers":[{"type":"fon","w":100,"h":200,"qty":1,"price":10,"side":"left"},{"type":"fon","w":null,"h":null,"qty":1,"price":10,"side":"right","wall":1}]}]}],"items":[]},
  {"name":"duvardaki fon cifti es","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[60,40,60],"layers":[{"type":"fon","w":100,"h":200,"qty":1,"price":10,"side":"left","wall":1},{"type":"fon","w":null,"h":null,"qty":1,"price":10,"side":"right","wall":1}]}]}],"items":[]},
  {"name":"uc fonda es yok","contract":false,"expect":{"sizes":2,"prices":0,"content":true,"result":"reopened"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"fon","w":100,"h":200,"qty":1,"price":10,"side":"left"},{"type":"fon","w":100,"h":200,"qty":1,"price":10,"side":"left"},{"type":"fon","w":null,"h":null,"qty":1,"price":10,"side":"right"}]}]}],"items":[]},
  {"name":"ek kalem eksikleri","contract":false,"expect":{"sizes":0,"prices":2,"content":true,"result":"reopened"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"stor","w":100,"h":200,"qty":1,"price":10,"addons":[{"qty":1,"price":5},{"qty":null,"price":5},{"qty":1,"price":null},{"qty":null,"price":null,"deleted":true}]}]}]}],"items":[]},
  {"name":"yalniz aksesuar","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[],"items":[{"qty":1,"price":5}]},
  {"name":"aksesuar eksikleri","contract":false,"expect":{"sizes":0,"prices":2,"content":true,"result":"reopened"},"rooms":[],"items":[{"qty":null,"price":5},{"qty":1,"price":null},{"qty":null,"price":null,"deleted":true}]},
  {"name":"silinen ust satirlar sayilmaz","contract":false,"expect":{"sizes":0,"prices":0,"content":true,"result":"completed"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"stor","w":100,"h":200,"qty":1,"price":10},{"type":"zebra","w":null,"h":null,"qty":null,"price":10,"deleted":true}]},{"left":null,"right":260,"widths":[120],"layers":[{"type":"stor","w":null,"h":null,"qty":1,"price":null}],"deleted":true}]},{"windows":[{"left":260,"right":260,"widths":[null],"layers":[{"type":"stor","w":null,"h":null,"qty":1,"price":10}]}],"deleted":true}],"items":[]},
  {"name":"yalniz silinmis icerik bos sayilir","contract":false,"expect":{"sizes":0,"prices":0,"content":false,"result":"reopened"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"stor","w":100,"h":200,"qty":1,"price":10}]}],"deleted":true}],"items":[{"qty":1,"price":5,"deleted":true}]},
  {"name":"eksik ama sozlesmeli","contract":true,"expect":{"sizes":2,"prices":0,"content":true,"result":"approved"},"rooms":[{"windows":[{"left":260,"right":260,"widths":[120],"layers":[{"type":"stor","w":null,"h":null,"qty":1,"price":10}]}]}],"items":[]},
  {"name":"bos ama sozlesmeli","contract":true,"expect":{"sizes":0,"prices":0,"content":false,"result":"approved"},"rooms":[],"items":[]}
]$cases$::jsonb);

create function t.load(p_n int, c jsonb) returns uuid language plpgsql as $$
declare
  v_company uuid := t.id('c');
  v_order uuid := t.id('case' || p_n);
  r jsonb; w jsonb; l jsonb; a jsonb; s jsonb;
  ri int; wi int; si int; li int; ai int;
  v_key text; v_window uuid; v_layer uuid; v_id uuid;
begin
  insert into public.customers (id, company_id, name, created_at, created_by)
    values (v_order, v_company, c ->> 'name', now(), t.id('u'));
  insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id)
    values (v_order, v_company, v_order, p_n, 'measuring', now(), t.id('u'), t.id('u'));
  for r, ri in select value, ordinality from jsonb_array_elements(c -> 'rooms') with ordinality loop
    v_key := p_n || 'r' || ri;
    insert into public.rooms (id, company_id, order_id, sort_index, name, deleted)
      values (t.id(v_key), v_company, v_order, ri, 'Oda', coalesce((r ->> 'deleted')::boolean, false));
    for w, wi in select value, ordinality from jsonb_array_elements(r -> 'windows') with ordinality loop
      v_window := t.id(v_key || 'w' || wi);
      insert into public.windows (id, company_id, order_id, room_id, sort_index, canvas_x, canvas_y, left_height, right_height, deleted)
        values (v_window, v_company, v_order, t.id(v_key), wi, 0, 0, (w ->> 'left')::numeric, (w ->> 'right')::numeric,
                coalesce((w ->> 'deleted')::boolean, false));
      for s, si in select value, ordinality from jsonb_array_elements(w -> 'widths') with ordinality loop
        insert into public.width_segments (id, company_id, order_id, window_id, sort_index, kind, width)
          values (t.id(v_window::text || 's' || (si - 1)), v_company, v_order, v_window, si, 'wall', (s #>> '{}')::numeric);
      end loop;
      for l, li in select value, ordinality from jsonb_array_elements(w -> 'layers') with ordinality loop
        v_layer := t.id(v_window::text || 'l' || li);
        insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type, side, segment_id, width, height, quantity, included, deleted)
          values (v_layer, v_company, v_order, v_window, li, l ->> 'type', l ->> 'side',
                  case when l ->> 'wall' is not null then t.id(v_window::text || 's' || (l ->> 'wall')) end,
                  (l ->> 'w')::numeric, (l ->> 'h')::numeric, (l ->> 'qty')::numeric,
                  coalesce((l ->> 'included')::boolean, true), coalesce((l ->> 'deleted')::boolean, false));
        insert into public.layer_prices (id, company_id, order_id, unit_price)
          values (v_layer, v_company, v_order, (l ->> 'price')::numeric);
        for a, ai in select value, ordinality from jsonb_array_elements(coalesce(l -> 'addons', '[]')) with ordinality loop
          v_id := t.id(v_layer::text || 'a' || ai);
          insert into public.layer_addons (id, company_id, order_id, layer_id, sort_index, name, unit, source, quantity, deleted)
            values (v_id, v_company, v_order, v_layer, ai, 'Ek', 'adet', 'manual', (a ->> 'qty')::numeric,
                    coalesce((a ->> 'deleted')::boolean, false));
          insert into public.addon_prices (id, company_id, order_id, unit_price)
            values (v_id, v_company, v_order, (a ->> 'price')::numeric);
        end loop;
      end loop;
    end loop;
  end loop;
  for a, ai in select value, ordinality from jsonb_array_elements(c -> 'items') with ordinality loop
    v_id := t.id(p_n || 'i' || ai);
    insert into public.order_items (id, company_id, order_id, sort_index, name, unit, quantity, deleted)
      values (v_id, v_company, v_order, ai, 'Kalem', 'adet', (a ->> 'qty')::numeric, coalesce((a ->> 'deleted')::boolean, false));
    insert into public.order_item_prices (id, company_id, order_id, unit_price)
      values (v_id, v_company, v_order, (a ->> 'price')::numeric);
  end loop;
  return v_order;
end;
$$;

select t.load(n, c) from t.cases order by n;

select is(
  (select m.sizes || '/' || m.prices || '/' || m.has_content from app.order_missing(t.id('case' || x.n)) m),
  (x.c -> 'expect' ->> 'sizes') || '/' || (x.c -> 'expect' ->> 'prices') || '/' || (x.c -> 'expect' ->> 'content'),
  'eksik: ' || (x.c ->> 'name'))
from t.cases x order by x.n;

-- ---------------------------------------------------------------------------
-- 2. sync_push: eski istemci (1.0.41 / 1.0.42) uc sutunu gondermez
-- ---------------------------------------------------------------------------
create function t.push(p_orders jsonb) returns int language sql as $$
  select jsonb_array_length(public.sync_push(jsonb_build_object('client_schema', 30,
    'client_id', '11111111-1111-1111-1111-111111111111', 'tables', jsonb_build_object('orders', p_orders))) -> 'accepted')
$$;
grant execute on function t.push(jsonb) to authenticated;
create function t.state(p text) returns text language sql as $$
  select concat_ws('|', coalesce(installation_on::text, '-'), (locked_at is not null)::text,
                   (completed_at is not null)::text, coalesce(completion_kind, '-'))
  from public.orders where id = t.id(p)
$$;
create function t.ord(p text, p_number int, p_delivery date default null) returns void language sql as $$
  insert into public.customers (id, company_id, name, created_at, created_by)
    values (t.id(p), t.id('c'), 'Müşteri ' || p, now(), t.id('u'));
  insert into public.orders (id, company_id, customer_id, number, status, order_date, delivery_date, created_by, assignee_id)
    values (t.id(p), t.id('c'), t.id(p), p_number, 'measuring', now(), p_delivery, t.id('u'), t.id('u'));
$$;
create function t.claims() returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id('u'), 'role', 'authenticated')::text, true)
$$;
grant execute on function t.claims() to authenticated;

select t.ord('s1', 101);
update public.orders set installation_on = '2027-03-10', locked_at = '2027-03-01T10:00:00Z',
  completed_at = '2027-03-02T10:00:00Z', completion_kind = 'installed' where id = t.id('s1');

set local role authenticated;
select t.claims();
select is(t.push(jsonb_build_array(jsonb_build_object('id', t.id('s1'), 'note', 'eski istemci',
  'locked_at', '2027-03-01T10:00:00Z'))), 1, 'eski istemci yazimi kabul');
reset role;
select is(t.state('s1'), '2027-03-10|true|true|installed', 'gonderilmeyen uc sutun bosaltilmaz');

set local role authenticated;
select t.claims();
select is(t.push(jsonb_build_array(jsonb_build_object('id', t.id('s1'), 'locked_at', null))), 1, 'eski istemci isi acar');
reset role;
select is(t.state('s1'), '2027-03-10|false|false|-', 'acilan iste tamamlanma kalkar, montaj gunu kalir');

set local role authenticated;
select t.claims();
select is(t.push(jsonb_build_array(jsonb_build_object('id', t.id('s2'), 'customer_id', t.id('s1'), 'number', 102,
  'status', 'draft', 'order_date', now()))), 1, 'eski istemci yeni is acar');
select is(t.push(jsonb_build_array(jsonb_build_object('id', t.id('s1'), 'locked_at', '2027-03-03T10:00:00Z',
  'installation_on', '2027-03-12', 'completed_at', '2027-03-04T10:00:00Z', 'completion_kind', 'delivered'))), 1,
  'yeni istemci uc sutunu yazar');
reset role;
select is(t.state('s2'), '-|false|false|-', 'yeni satirda sutunlar bos');
select is(t.state('s1'), '2027-03-12|true|true|delivered', 'yeni istemci yazimi yerinde');

select throws_ok($$ update public.orders set completed_at = now(), completion_kind = null where id = t.id('s1') $$,
  '23514', null, 'tur olmadan tamamlanma yazilmaz');
select throws_ok($$ update public.orders set completion_kind = 'other' where id = t.id('s1') $$,
  '23514', null, 'bilinmeyen tur reddedilir');

-- ---------------------------------------------------------------------------
-- 3. Kayit: onay yazilmaz, tamamlanma ve geri acilma yazilir
-- ---------------------------------------------------------------------------
select t.ord('k1', 201);
update app.log_settings set enabled = true;
update public.orders set locked_at = now() where id = t.id('k1');
select is((select count(*)::int from public.activity_log where entity_id = t.id('k1') and kind <> 'order_created'), 0,
  'onay kayit uretmez');
update public.orders set completed_at = now(), completion_kind = 'installed' where id = t.id('k1');
update public.orders set locked_at = null where id = t.id('k1');
select is(
  (select string_agg(kind, ',' order by id) from public.activity_log where entity_id = t.id('k1') and kind <> 'order_created'),
  'order_completed,order_reopened', 'tamamlanma ve geri acilma');
update app.log_settings set enabled = false;

-- ---------------------------------------------------------------------------
-- 4. Montaj gunu bildirimi
-- ---------------------------------------------------------------------------
update public.orders set deleted = true where company_id = t.id('c');
delete from public.notifications where company_id = t.id('c');
select t.ord('m1', 301), t.ord('m2', 302), t.ord('m3', 303), t.ord('m4', 304), t.ord('m5', 305);
update public.orders set installation_on = '2027-03-10' where id in (t.id('m1'), t.id('m2'), t.id('m3'), t.id('m4'));
update public.orders set installation_on = '2027-03-08' where id = t.id('m5');
update public.orders set locked_at = now(), completed_at = now(), completion_kind = 'installed' where id = t.id('m2');
update public.orders set cancelled_at = now() where id = t.id('m3');
update public.orders set archived_at = now() where id = t.id('m4');

create function t.run(p text) returns void language sql as $$
  select app.generate_notifications((p::timestamp) at time zone 'Europe/Istanbul');
  select app.generate_calendar_notifications((p::timestamp) at time zone 'Europe/Istanbul');
$$;
create function t.notes(p_kind text) returns text language sql as $$
  select coalesce(string_agg(o.number || case when n.ref_id is null then '' else '+' end, ',' order by o.number, n.ref_id nulls first), '')
  from public.notifications n join public.orders o on o.id = n.order_id
  where n.company_id = t.id('c') and n.kind = p_kind
$$;

select t.run('2027-03-10 08:59');
select is(t.notes('installation_due'), '', '09:00 oncesi yok');
select t.run('2027-03-10 09:00');
select t.run('2027-03-10 15:00');
select is(t.notes('installation_due'), '301', 'montaj gunu tek bildirim; tamamlanan, iptal, arsiv, eski gun yok');
select is((select title || ' | ' || body from public.notifications where order_id = t.id('m1') and kind = 'installation_due'),
  'Müşteri m1, montaj günü | Montaj yapıldı mı? Yapılmadıysa yeni tarih belirleyin.', 'metin');
select is(
  (select title || '|' || body from app.push_app_text((select id from public.notifications where order_id = t.id('m1') and kind = 'installation_due'))),
  'Montaj günü|Montaj yapıldı mı? Yapılmadıysa yeni tarih belirleyin.', 'uygulama anlik metni adsiz');
select t.run('2027-03-11 09:00');
select t.run('2027-03-11 12:00');
select is(t.notes('installation_due'), '301,301+', 'cevapsizsa ertesi gun bir kez daha');
select t.run('2027-03-12 09:00');
select is(t.notes('installation_due'), '301,301+', 'ucuncu gun yeni bildirim yok');
update public.orders set installation_on = '2027-03-15' where id = t.id('m1');
select t.run('2027-03-12 10:00');
select is(t.notes('installation_due'), '', 'tarih degisince silinir');
select t.run('2027-03-15 09:00');
select is(t.notes('installation_due'), '301', 'yeni gunde yeniden');
update public.orders set locked_at = now(), completed_at = now(), completion_kind = 'installed' where id = t.id('m1');
select t.run('2027-03-15 10:00');
select is(t.notes('installation_due'), '', 'tamamlaninca silinir');

-- ---------------------------------------------------------------------------
-- 5. Teslim bildirimleri artik completed_at'e bakar
-- ---------------------------------------------------------------------------
update public.orders set deleted = true where company_id = t.id('c');
delete from public.notifications where company_id = t.id('c');
-- Gecikme: onayli, ileri montajli, bugun montajli, tamamlanmis.
select t.ord('g1', 401, '2027-03-09'), t.ord('g2', 402, '2027-03-09'), t.ord('g3', 403, '2027-03-09'),
       t.ord('g4', 404, '2027-03-09');
update public.orders set locked_at = now() where id = t.id('g1');
update public.orders set installation_on = '2027-03-13' where id = t.id('g2');
update public.orders set installation_on = '2027-03-10' where id = t.id('g3');
update public.orders set locked_at = now(), completed_at = now(), completion_kind = 'installed' where id = t.id('g4');
-- Teslim hatirlatmasi: onayli ve tamamlanmis.
select t.ord('g5', 405, '2027-03-13'), t.ord('g6', 406, '2027-03-13');
insert into public.order_items (id, company_id, order_id, sort_index, name, unit, supply_status)
  values (t.id('g5i'), t.id('c'), t.id('g5'), 0, 'Kalem', 'adet', 'in_production'),
         (t.id('g6i'), t.id('c'), t.id('g6'), 0, 'Kalem', 'adet', 'not_ordered');
update public.orders set locked_at = now() where id = t.id('g5');
update public.orders set locked_at = now(), completed_at = now(), completion_kind = 'delivered' where id = t.id('g6');

select t.run('2027-03-10 09:00');
select is(t.notes('delivery_overdue'), '401,403', 'gecikme: onayli uyarilir; ileri montajli ve tamamlanan uyarilmaz');
select is(t.notes('delivery_due'), '405', 'teslim hatirlatmasi: onayli evet, tamamlanan hayir');
select is((select body from public.notifications where order_id = t.id('g5') and kind = 'delivery_due'),
  '1 ürün henüz mağazada değil: 1 atölyede', 'metin atolyede');
update public.orders set installation_on = '2027-03-20' where id = t.id('g1');
update public.orders set locked_at = now(), completed_at = now(), completion_kind = 'installed' where id = t.id('g3');
select t.run('2027-03-10 10:00');
select is(t.notes('delivery_overdue'), '', 'ileri montaj ve tamamlanma gecikme uyarisini kaldirir');

select * from finish();
rollback;
