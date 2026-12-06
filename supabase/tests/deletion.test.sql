-- Panel W5a pgTAP testleri (contract §2.5): hesap silme talebi, 30 gün kuralı, silme, yetki.
begin;

create extension if not exists pgtap with schema extensions;

select plan(42);

-- ---------------------------------------------------------------------------
-- Kurulum (postgres rolüyle). A: owner + staff, tam veri. B: owner + veri. Y: sistem yöneticisi.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'staff.a@ornek.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner.b@ornek.com', 'authenticated', 'authenticated'),
  ('eeeeeeee-0000-0000-0000-000000000001', 'yonetici@ornek.com', 'authenticated', 'authenticated'),
  ('dddddddd-0000-0000-0000-000000000001', 'owner.d@ornek.com', 'authenticated', 'authenticated');
insert into public.system_admins (user_id) values ('eeeeeeee-0000-0000-0000-000000000001');

insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date + 30),
  ('b0b0b0b0-0000-0000-0000-00000000000b', current_date + 30),
  ('d0d0d0d0-0000-0000-0000-00000000000d', current_date + 30);
insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Sahip', 'owner', true),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Çalışan', 'staff', true),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Sahip', 'owner', true),
  ('dddddddd-0000-0000-0000-000000000001', 'd0d0d0d0-0000-0000-0000-00000000000d', 'D Sahip', 'owner', true);
insert into public.company_settings (company_id, name) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A'),
  ('b0b0b0b0-0000-0000-0000-00000000000b', 'Firma B'),
  ('d0d0d0d0-0000-0000-0000-00000000000d', 'Firma D');
insert into public.consents (member_id, document, version, accepted_at)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'kvkk', 'v1', now());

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
insert into public.customers (id, company_id, name, created_at, created_by) values
  (md5('A:c1')::uuid, 'a0a0a0a0-0000-0000-0000-00000000000a', 'M1', now(), 'aaaaaaaa-0000-0000-0000-000000000001'),
  (md5('B:c1')::uuid, 'b0b0b0b0-0000-0000-0000-00000000000b', 'M1', now(), 'bbbbbbbb-0000-0000-0000-000000000001');
select pg_temp.seed_order('A:o1', 'a0a0a0a0-0000-0000-0000-00000000000a', md5('A:c1')::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', 1);
select pg_temp.seed_order('B:o1', 'b0b0b0b0-0000-0000-0000-00000000000b', md5('B:c1')::uuid, 'bbbbbbbb-0000-0000-0000-000000000001', 1);

-- Ödeme kayıtları (silmeden sonra kalmalı)
insert into public.payment_notices (company_id, plan_code, amount_try, plan_price_try, status, created_by)
  values ('a0a0a0a0-0000-0000-0000-00000000000a', 'monthly', 999, 999, 'approved', 'aaaaaaaa-0000-0000-0000-000000000001');
insert into public.subscription_changes (company_id, kind, plan_code, days, old_ends_on, new_ends_on, created_by)
  values ('a0a0a0a0-0000-0000-0000-00000000000a', 'payment', 'monthly', 30, current_date, current_date + 30, 'aaaaaaaa-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------
-- 1. Talep açma: yalnız owner
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$select public.request_account_deletion()$$, 'PY403', 'forbidden', '1a: çalışan talep açamaz');
select throws_ok($$select public.cancel_account_deletion()$$, 'PY403', 'forbidden', '1b: çalışan vazgeçemez');

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.request_account_deletion(), (now() at time zone 'Europe/Istanbul')::date + 30, '1c: owner talep açar, silme günü bugün + 30');
select throws_ok($$select public.request_account_deletion()$$, 'PY409', 'pending_exists', '1d: tek bekleyen talep');
select is((select count(*) from public.account_deletion_requests), 1::bigint, '1e: üye kendi firmasının talebini görür');
select is((select status from public.account_deletion_requests), 'pending', '1f: durum pending');

-- ---------------------------------------------------------------------------
-- 2. Vazgeçme ve yeniden açma
-- ---------------------------------------------------------------------------
select lives_ok($$select public.cancel_account_deletion()$$, '2a: owner vazgeçer');
select is((select status from public.account_deletion_requests order by requested_at limit 1), 'cancelled', '2b: durum cancelled');
select throws_ok($$select public.cancel_account_deletion()$$, 'PY404', 'not_found', '2c: bekleyen yokken vazgeçilemez');
select lives_ok($$select public.request_account_deletion()$$, '2d: vazgeçtikten sonra yeniden açılır');

-- ---------------------------------------------------------------------------
-- 3. İzolasyon ve yetki
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.account_deletion_requests), 0::bigint, '3a: başka firmanın talebi görünmez');
select throws_ok($$select public.admin_deletion_requests()$$, 'PY403', 'forbidden', '3b: yönetici olmayan admin_deletion_requests çağıramaz');
select throws_ok($$select public.admin_complete_deletion('00000000-0000-0000-0000-000000000000')$$, 'PY403', 'forbidden', '3c: yönetici olmayan silemez');
select throws_ok($$select public.admin_deleted_companies()$$, 'PY403', 'forbidden', '3d: yönetici olmayan silinenleri göremez');
select throws_ok($$insert into public.account_deletion_requests (company_id, delete_after) values ('b0b0b0b0-0000-0000-0000-00000000000b', current_date)$$, '42501', null, '3e: doğrudan yazma yok');

-- ---------------------------------------------------------------------------
-- 4. Yönetici: 30 gün dolmadan silme reddi
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.admin_deletion_requests('pending')), 1::bigint, '4a: yönetici bekleyen talebi görür');
select is((select can_delete from public.admin_deletion_requests('pending')), false, '4b: süre dolmadan can_delete false');
select throws_ok(format($$select public.admin_complete_deletion(%L)$$, (select id from public.admin_deletion_requests('pending'))), 'PY412', 'too_early', '4c: 30 gün dolmadan silme reddedilir');
select is((select (public.admin_company('a0a0a0a0-0000-0000-0000-00000000000a') -> 'deletion' ->> 'status')), 'pending', '4d: firma detayında talep durumu');

-- ---------------------------------------------------------------------------
-- 5. Silme (delete_after geçmişe çekilir)
-- ---------------------------------------------------------------------------
reset role;
update public.account_deletion_requests set delete_after = app.istanbul_today() - 1 where status = 'pending';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select can_delete from public.admin_deletion_requests('pending')), true, '5a: süre dolunca can_delete true');
select lives_ok(format($$select public.admin_complete_deletion(%L)$$, (select id from public.admin_deletion_requests('pending'))), '5b: yönetici siler');

reset role;
select is((select count(*) from public.orders where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 0::bigint, '5c: sipariş satırları yok');
select is((select count(*) from public.customers where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a')
        + (select count(*) from public.fabrics where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a')
        + (select count(*) from public.order_contracts where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a')
        + (select count(*) from public.company_settings where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 0::bigint, '5d: müşteri, katalog, sözleşme, ayar yok');
select is((select count(*) from public.order_number_counters where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 0::bigint, '5d2: sipariş numarası sayacı yok');
select is((select count(*) from public.members where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 0::bigint, '5e: üyeler yok');
select is((select count(*) from auth.users where email like '%.a@ornek.com'), 0::bigint, '5f: auth kullanıcıları yok');
select is((select count(*) from public.consents), 0::bigint, '5g: onay kayıtları yok');
select is((select count(*) from public.payment_notices where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 1::bigint, '5h: ödeme bildirimi kaldı');
select is((select count(*) from public.subscription_changes where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 1::bigint, '5i: abonelik kaydı kaldı');
select is((select deleted_name from public.companies where id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 'Firma A', '5j: deleted_name dolu');
select is((select status from public.account_deletion_requests where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a' and status <> 'cancelled'), 'completed', '5k: talep completed');
select is((select count(*) from public.account_deletion_requests where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a' and (owner_email is not null or owner_name is not null)), 0::bigint, '5k2: talep kayıtlarında sahip bilgisi kalmaz');
select is((select count(*) from public.orders where company_id = 'b0b0b0b0-0000-0000-0000-00000000000b'), 1::bigint, '5l: başka firmanın verisi durur');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.admin_companies(null) where id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 0::bigint, '5m: silinen firma varsayılan listede yok');
select is((select name from public.admin_deleted_companies()), 'Firma A', '5n: Silinenler listesinde ad görünür');
reset role;
select is((select count(*) from app.due_reminders() where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 0::bigint, '5o: silinen firmaya e-posta yok');

-- ---------------------------------------------------------------------------
-- 6. E-posta işi: yeni talep ve silinebilir hale gelen talep
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.request_account_deletion();
reset role;
select is((select kind from app.pending_deletion_notices()), 'new', '6a: yeni talep bildirimi');
select is(app.mark_deletion_notified((select array_agg(id) from app.pending_deletion_notices()), 'new'), 1, '6b: işaretlendi');
select is((select count(*) from app.pending_deletion_notices()), 0::bigint, '6c: bildirim bir kez gider');
update public.account_deletion_requests set delete_after = app.istanbul_today() where status = 'pending';
select is((select kind from app.pending_deletion_notices()), 'ripe', '6d: silinebilir hale gelen talep bildirimi');
select is(app.mark_deletion_notified((select array_agg(id) from app.pending_deletion_notices()), 'ripe'), 1, '6e: ripe işaretlendi');
select is((select count(*) from app.pending_deletion_notices()), 0::bigint, '6f: ripe bir kez gider');

select * from finish();
rollback;
