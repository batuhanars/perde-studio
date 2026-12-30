-- Yonetici kayitlari YK1 pgTAP: islem kaydi. Contract: contracts/YONETICI_KAYITLARI_CONTRACT.md §0, §1, §4, §5.
-- Uzak veritabaninda kosmak PM'in isi.
begin;

create extension if not exists pgtap with schema extensions;

select plan(40);

create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5('yk.' || p)::uuid $$;
grant execute on function t.id(text) to authenticated, anon;
create function t.as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
grant execute on function t.as(text) to authenticated;
-- Oturumsuz (sunucu isi).
create function t.server() returns void language sql as $$
  select set_config('request.jwt.claims', '', true), set_config('role', 'postgres', true),
         set_config('app.client_id', '', true);
$$;
grant execute on function t.server() to authenticated;
-- Kisa sync_push: p_client 'tab' tablet cihazi, 'web' panel.
create function t.push(p_client text, p_tables jsonb) returns jsonb language sql as $$
  select public.sync_push(jsonb_build_object('client_schema', 30, 'client_id', t.id(p_client), 'tables', p_tables));
$$;
grant execute on function t.push(text, jsonb) to authenticated;
create function t.n(p_kind text) returns int language sql as $$
  select count(*)::int from public.activity_log
  where kind = p_kind and company_id in (t.id('ca'), t.id('cb'));
$$;
grant execute on function t.n(text) to authenticated;

update app.log_settings set enabled = false;

insert into auth.users (id, email, aud, role)
select t.id(k), k || '@ornek.com', 'authenticated', 'authenticated' from unnest(array['a', 'b', 'y']) k;
insert into public.system_admins (user_id) values (t.id('y'));
insert into public.companies (id, subscription_ends_on) values
  (t.id('ca'), current_date + 30), (t.id('cb'), current_date + 30);
insert into public.members (id, company_id, full_name, role, active) values
  (t.id('a'), t.id('ca'), 'A Sahip', 'owner', true),
  (t.id('b'), t.id('cb'), 'B Sahip', 'owner', true);
insert into public.company_settings (company_id, name) values (t.id('ca'), 'Firma A'), (t.id('cb'), 'Firma B');
insert into public.client_devices (member_id, company_id, client_id, app_version, app_build, os_version, device_model)
values (t.id('a'), t.id('ca'), t.id('tab'), '1.0.23', 24, '14', 'Tablet');

-- ---------------------------------------------------------------------------
-- Kapali
-- ---------------------------------------------------------------------------
select t.as('a');
select t.push('tab', jsonb_build_object(
  'customers', jsonb_build_array(jsonb_build_object('id', t.id('c0'), 'name', 'Kapalı Müşteri', 'created_at', now())),
  'orders', jsonb_build_array(jsonb_build_object('id', t.id('o0'), 'customer_id', t.id('c0'), 'number', 90,
    'status', 'draft', 'order_date', now()))));
select public.log_sign_in();
select t.server();
insert into public.subscription_changes (company_id, kind, days, old_ends_on, new_ends_on)
values (t.id('ca'), 'trial', 1, current_date, current_date + 1);
select is((select count(*)::int from public.activity_log), 0, '1: anahtar kapalıyken sıfır satır');

update app.log_settings set enabled = true;

-- ---------------------------------------------------------------------------
-- Is olaylari + kaynak
-- ---------------------------------------------------------------------------
select t.as('a');
select t.push('tab', jsonb_build_object(
  'customers', jsonb_build_array(jsonb_build_object('id', t.id('c1'), 'name', 'Gizli Ayşe', 'phone', '05551234567',
    'address', 'Gizli Sokak', 'created_at', now())),
  'orders', jsonb_build_array(
    jsonb_build_object('id', t.id('o1'), 'customer_id', t.id('c1'), 'number', 12, 'status', 'draft',
      'order_date', now(), 'note', 'Gizli not'),
    jsonb_build_object('id', t.id('o2'), 'customer_id', t.id('c1'), 'number', 13, 'status', 'draft',
      'order_date', now(), 'archived_at', now()),
    jsonb_build_object('id', t.id('o3'), 'customer_id', t.id('c1'), 'number', 14, 'status', 'draft',
      'order_date', now(), 'deleted', true)),
  'rooms', jsonb_build_array(
    jsonb_build_object('id', t.id('r1'), 'order_id', t.id('o1'), 'sort_index', 0, 'name', 'Salon'),
    jsonb_build_object('id', t.id('r2'), 'order_id', t.id('o1'), 'sort_index', 1, 'name', 'Oda')),
  'windows', jsonb_build_array(
    jsonb_build_object('id', t.id('w1'), 'order_id', t.id('o1'), 'room_id', t.id('r1'), 'sort_index', 0,
      'canvas_x', 0, 'canvas_y', 0),
    jsonb_build_object('id', t.id('w2'), 'order_id', t.id('o1'), 'room_id', t.id('r2'), 'sort_index', 0,
      'canvas_x', 0, 'canvas_y', 0)),
  'brands', jsonb_build_array(jsonb_build_object('id', t.id('br'), 'name', 'Gizli Marka', 'created_at', now())),
  'fabrics', jsonb_build_array(jsonb_build_object('id', t.id('f1'), 'brand', 'Gizli Marka', 'model', 'Gizli Model',
    'unit', 'mt', 'category', 'fabric', 'created_at', now()))));
select t.server();
select is(t.n('order_created'), 1, '2: yalnız canlı INSERT order_created üretir');
select is(t.n('order_archived') + t.n('order_deleted') + t.n('customer_archived'), 0,
  '3: ilk yüklemede arşivli/silinmiş satır olay üretmez');
select is(
  (select source || ',' || actor || ',' || order_number || ',' || (member_id = t.id('a'))
   from public.activity_log where kind = 'order_created'),
  'tablet,member,12,true', '4: tablet kaynağı, üye, iş numarası');

select t.as('a');
select t.push('web', jsonb_build_object('orders', jsonb_build_array(
  jsonb_build_object('id', t.id('o1'), 'locked_at', now(), 'completed_at', now(), 'completion_kind', 'installed'))));
select t.push('web', jsonb_build_object('orders', jsonb_build_array(
  jsonb_build_object('id', t.id('o1'), 'locked_at', null, 'cancelled_at', now()))));
select t.push('web', jsonb_build_object('orders', jsonb_build_array(
  jsonb_build_object('id', t.id('o1'), 'cancelled_at', null, 'archived_at', now()))));
select t.push('web', jsonb_build_object('orders', jsonb_build_array(
  jsonb_build_object('id', t.id('o1'), 'archived_at', null))));
-- ayni deger yeniden: olay yok
select t.push('web', jsonb_build_object('orders', jsonb_build_array(
  jsonb_build_object('id', t.id('o1'), 'note', 'başka'))));
select t.server();
select is(
  (select string_agg(kind, ',' order by id) from public.activity_log where entity_id = t.id('o1')),
  'order_created,order_completed,order_reopened,order_cancelled,order_uncancelled,order_archived,order_unarchived',
  '5: iş durum olayları sırasıyla, değişmeyen yazımda olay yok');
select is(
  (select count(*)::int from public.activity_log where entity_id = t.id('o1') and kind <> 'order_created'
     and source = 'panel'), 6, '6: cihaz listesinde olmayan istemci panel');

select t.as('a');
select t.push('tab', jsonb_build_object('windows', jsonb_build_array(
  jsonb_build_object('id', t.id('w1'), 'deleted', true))));
select t.push('tab', jsonb_build_object(
  'rooms', jsonb_build_array(jsonb_build_object('id', t.id('r2'), 'deleted', true)),
  'windows', jsonb_build_array(jsonb_build_object('id', t.id('w2'), 'deleted', true))));
select t.server();
select is(t.n('window_deleted'), 1, '7: pencere silme; odasıyla silinen pencere ayrıca yazılmaz');
select is(
  (select string_agg(order_number::text, ',') from public.activity_log where kind = 'room_deleted'), '12',
  '8: oda silme iş numarasıyla');

select t.as('a');
select t.push('tab', jsonb_build_object(
  'orders', jsonb_build_array(jsonb_build_object('id', t.id('o1'), 'deleted', true)),
  'rooms', jsonb_build_array(jsonb_build_object('id', t.id('r1'), 'deleted', true))));
select t.server();
select is(t.n('order_deleted'), 1, '9: iş silme');
select is(t.n('room_deleted'), 1, '10: silinen işin odası ayrıca yazılmaz');

select t.as('a');
select t.push('web', jsonb_build_object('customers', jsonb_build_array(
  jsonb_build_object('id', t.id('c1'), 'archived_at', now()))));
select t.push('web', jsonb_build_object('customers', jsonb_build_array(
  jsonb_build_object('id', t.id('c1'), 'archived_at', null))));
select t.push('web', jsonb_build_object('customers', jsonb_build_array(
  jsonb_build_object('id', t.id('c1'), 'deleted', true))));
select t.push('web', jsonb_build_object(
  'brands', jsonb_build_array(jsonb_build_object('id', t.id('br'), 'deleted', true)),
  'fabrics', jsonb_build_array(jsonb_build_object('id', t.id('f1'), 'deleted', true))));
select t.server();
select is(t.n('customer_archived') || ',' || t.n('customer_unarchived') || ',' || t.n('customer_deleted'),
  '1,1,1', '11: müşteri olayları');
select is(t.n('brand_deleted') || ',' || t.n('fabric_deleted'), '1,1', '12: katalog silme olayları');

-- ---------------------------------------------------------------------------
-- Abonelik, odeme, hesap silme, giris
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', t.id('y'), 'role', 'authenticated')::text, true);
insert into public.subscription_changes (company_id, kind, days, old_ends_on, new_ends_on)
values (t.id('ca'), 'payment', 30, current_date, current_date + 30);
select is(
  (select actor || ',' || (member_id is null) || ',' || (detail ->> 'type') || ',' || (detail ->> 'days') || ','
          || (detail ->> 'new_ends_on')
   from public.activity_log where kind = 'subscription_extended'),
  'admin,true,payment,30,' || (current_date + 30), '13: abonelik uzatma: tür, gün, bitiş; aktör yönetici');

insert into public.payment_notices (id, company_id, plan_code, amount_try, plan_price_try, created_by)
values (t.id('p1'), t.id('ca'), 'monthly', 1234.56, 999, t.id('a'));
update public.payment_notices set status = 'approved' where id = t.id('p1');
insert into public.payment_notices (id, company_id, plan_code, amount_try, plan_price_try, created_by)
values (t.id('p2'), t.id('ca'), 'monthly', 1234.56, 999, t.id('a'));
update public.payment_notices set status = 'rejected' where id = t.id('p2');
insert into public.payment_notices (id, company_id, plan_code, amount_try, plan_price_try, created_by)
values (t.id('p3'), t.id('ca'), 'monthly', 1234.56, 999, t.id('a'));
update public.payment_notices set status = 'cancelled' where id = t.id('p3');
update public.payment_notices set admin_notified_at = now() where id = t.id('p3');
select is(
  t.n('payment_reported') || ',' || t.n('payment_approved') || ',' || t.n('payment_rejected') || ','
    || t.n('payment_cancelled'), '3,1,1,1', '14: ödeme olayları');

select t.server();
select t.as('a');
select public.request_account_deletion();
select public.cancel_account_deletion();
select t.server();
select t.as('a');
select public.log_sign_in();
select t.server();
select is(t.n('deletion_requested') || ',' || t.n('deletion_cancelled'), '1,1', '15: hesap silme talebi ve vazgeçme');
select is(
  (select actor || ',' || source from public.activity_log where kind = 'sign_in'), 'member,panel',
  '16: panel girişi');
select t.as('a');
select public.log_sign_in();
select t.server();
select is(t.n('sign_in'), 1, '16b: 1 dakika içinde ikinci panel girişi yazılmaz');
update public.activity_log set at = now() - interval '2 minutes' where kind = 'sign_in' and company_id = t.id('ca');
select t.as('a');
select public.log_sign_in();
select t.server();
select is(t.n('sign_in'), 2, '16c: 1 dakikadan sonra yeniden yazılır');

insert into public.client_devices (member_id, company_id, client_id, app_version, app_build, os_version, device_model)
values (t.id('b'), t.id('cb'), t.id('tab2'), '1.0.23', 24, '14', 'Tablet');
update public.client_devices set last_seen_at = now() where client_id = t.id('tab2');
select is(
  (select count(*) || ',' || min(source) || ',' || min(detail ->> 'app_version') from public.activity_log
   where kind = 'sign_in' and company_id = t.id('cb')),
  '1,tablet,1.0.23', '17: yeni tablet cihazı bir giriş; güncelleme yazmaz');

update public.orders set archived_at = now() where id = t.id('o0');
select is(
  (select actor || ',' || (source is null) from public.activity_log
   where kind = 'order_archived' and entity_id = t.id('o0')),
  'system,true', '18: oturumsuz yazım sistem, kaynak boş');

-- ---------------------------------------------------------------------------
-- Kisisel veri, yetki
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from public.activity_log a
   where to_jsonb(a)::text ~* '(gizli|ayşe|05551234567|1234\.56|salon|başka)'),
  0, '19: ad, telefon, adres, not, tutar, marka/ürün adı yazılmaz');
select is((select max(octet_length(detail::text)) <= 1024 from public.activity_log), true, '20: detail ≤ 1 KB');
select is(
  (select count(*)::int from unnest(array['anon', 'authenticated']) r,
        unnest(array['public.activity_log', 'public.client_errors', 'app.log_settings']) tb
   where has_table_privilege(r, tb, 'select,insert,update,delete')),
  0, '21: istemci tabloları ve anahtarı okuyamaz/yazamaz');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'app' and (p.proname like 'log\_%' or p.proname in ('logging_enabled', 'purge_logs'))
     and has_function_privilege('authenticated', p.oid, 'execute')),
  0, '22: authenticated app kayıt yardımcılarını çağıramaz');

select t.as('a');
select throws_ok($$select public.admin_activity_list()$$, 'PY403', 'forbidden', '23: firma üyesi listeyi okuyamaz');
select throws_ok($$select count(*) from public.activity_log$$, '42501', null, '24: doğrudan okuma yok');
select t.server();
select t.as('y');
select is(
  (select (r ->> 'enabled') || ',' || (r ->> 'page_size') || ',' || (r -> 'items' -> 0 ->> 'company_name')
   from (select public.admin_activity_list(t.id('cb')) r) x),
  'true,50,Firma B', '25: yönetici listesi firma süzgeciyle');
select is(
  (public.admin_activity_list(t.id('ca'), 'order_created', 'tablet', current_date - 1, current_date + 1) ->> 'total')::int,
  1, '26: tür, kaynak, tarih süzgeci');
select is(
  (public.admin_activity_list(t.id('ca'), null, null, current_date + 2, null) ->> 'total')::int, 0,
  '27: tarih dışı boş');
select is(
  jsonb_array_length(public.admin_activity_list(t.id('ca'), null, null, null, null, 2) -> 'items'), 0,
  '28: ikinci sayfa boş (50 altı)');
select t.server();

-- ---------------------------------------------------------------------------
-- Kayit hatasi yazmayi bozmaz
-- ---------------------------------------------------------------------------
-- Onceki panel girisi eskitilir ki 1 dakika kurali 30. denetimde yazmayi atlamasin.
update public.activity_log set at = now() - interval '2 minutes' where kind = 'sign_in' and company_id = t.id('ca');
alter table public.activity_log add constraint yk_boom check (false) not valid;
select t.as('a');
select is(
  (select jsonb_array_length(r -> 'accepted') || ',' || jsonb_array_length(r -> 'rejected')
   from (select t.push('tab', jsonb_build_object(
     'customers', jsonb_build_array(jsonb_build_object('id', t.id('c2'), 'name', 'Hata Müşteri', 'created_at', now())),
     'orders', jsonb_build_array(jsonb_build_object('id', t.id('o4'), 'customer_id', t.id('c2'), 'number', 40,
       'status', 'draft', 'order_date', now())))) r) x),
  '2,0', '29: tetik hatasında sync_push başarılı');
select lives_ok($$select public.log_sign_in()$$, '30: giriş kaydı hatası girişi engellemez');
select t.server();
select is((select count(*)::int from public.orders where id = t.id('o4')), 1, '31: satır yazıldı');
select is((select count(*)::int from public.activity_log where entity_id = t.id('o4')), 0, '32: kayıt düşmedi');
alter table public.activity_log drop constraint yk_boom;

-- ---------------------------------------------------------------------------
-- Saklama ve hesap silme
-- ---------------------------------------------------------------------------
insert into public.activity_log (at, company_id, actor, kind) values
  (now() - interval '91 days', t.id('cb'), 'system', 'sign_in'),
  (now() - interval '89 days', t.id('cb'), 'system', 'sign_in');
select app.purge_logs();
select is(
  (select count(*) filter (where at < now() - interval '90 days') || ','
          || count(*) filter (where at < now() - interval '88 days')
   from public.activity_log where company_id = t.id('cb')),
  '0,1', '33: 90 günden eski silinir');
select is((select schedule from cron.job where jobname = 'purge-logs'), '30 1 * * *', '34: günlük iş');

select t.as('a');
select public.request_account_deletion();
select t.server();
insert into public.payment_notices (id, company_id, plan_code, amount_try, plan_price_try, created_by)
values (t.id('p4'), t.id('ca'), 'monthly', 999, 999, t.id('a'));
update public.account_deletion_requests set delete_after = app.istanbul_today() - 1
where company_id = t.id('ca') and status = 'pending';
select cmp_ok((select count(*)::int from public.activity_log where company_id = t.id('ca')), '>', 0,
  '35: silmeden önce kayıt var');
select lives_ok(
  format($$select app.complete_account_deletion(%L, null)$$,
    (select id from public.account_deletion_requests where company_id = t.id('ca') and status = 'pending')),
  '36: hesap silme çalışır');
select is((select count(*)::int from public.activity_log where company_id = t.id('ca')), 0,
  '37: hesap silme işlem kaydını da siler');
select cmp_ok((select count(*)::int from public.activity_log where company_id = t.id('cb')), '>', 0,
  '38: başka firmanın kaydı durur');

select * from finish();
rollback;
