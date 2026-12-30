-- Beklemede ve on odeme (BO1) pgTAP. Contract: contracts/BEKLEMEDE_VE_ON_ODEME_CONTRACT.md §1, §2.
-- Gun sabit: D = 2027-03-10.
begin;

create extension if not exists pgtap with schema extensions;

select plan(23);

create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5(p)::uuid $$;
grant execute on function t.id(text) to authenticated;

insert into auth.users (id, email, aud, role)
  values (t.id('u'), 'bo1@ornek.com', 'authenticated', 'authenticated');
insert into public.companies (id, subscription_ends_on) values (t.id('c'), current_date + 400);
insert into public.members (id, company_id, full_name, role, active) values (t.id('u'), t.id('c'), 'Yönetici', 'owner', true);
insert into public.company_settings (company_id, name, delivery_reminder_days) values (t.id('c'), 'Firma', 3);

create function t.ord(p text, p_number int, p_delivery date default null) returns void language sql as $$
  insert into public.customers (id, company_id, name, created_at, created_by)
    values (t.id(p), t.id('c'), 'Müşteri ' || p, now(), t.id('u'));
  insert into public.orders (id, company_id, customer_id, number, status, order_date, delivery_date, created_by, assignee_id)
    values (t.id(p), t.id('c'), t.id(p), p_number, 'measuring', now(), p_delivery, t.id('u'), t.id('u'));
$$;
create function t.push(p_table text, p_rows jsonb) returns int language sql as $$
  select jsonb_array_length(public.sync_push(jsonb_build_object('client_schema', 30,
    'client_id', '11111111-1111-1111-1111-111111111111', 'tables', jsonb_build_object(p_table, p_rows))) -> 'accepted')
$$;
grant execute on function t.push(text, jsonb) to authenticated;
create function t.claims() returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id('u'), 'role', 'authenticated')::text, true)
$$;
grant execute on function t.claims() to authenticated;
create function t.state(p text) returns text language sql as $$
  select concat_ws('|', (on_hold_at is not null)::text, coalesce(on_hold_note, '-'), coalesce(deposit_on::text, '-'))
  from public.orders where id = t.id(p)
$$;

-- ---------------------------------------------------------------------------
-- 1. Yazim: yeni istemci yazar, eski istemci korur
-- ---------------------------------------------------------------------------
select t.ord('s1', 101);
set local role authenticated;
select t.claims();
select is(t.push('orders', jsonb_build_array(jsonb_build_object('id', t.id('s1'), 'on_hold_at', '2027-03-01T10:00:00Z',
  'on_hold_note', 'Gelecek', 'deposit_on', '2027-03-02'))), 1, 'yeni istemci uc sutunu yazar');
select is(t.push('order_prices', jsonb_build_array(jsonb_build_object('id', t.id('s1'), 'order_id', t.id('s1'), 'deposit', 500))), 1,
  'kapora yazilir');
reset role;
select is(t.state('s1'), 'true|Gelecek|2027-03-02', 'sutunlar yerinde');

set local role authenticated;
select t.claims();
select is(t.push('orders', jsonb_build_array(jsonb_build_object('id', t.id('s1'), 'note', 'eski istemci'))), 1, 'eski istemci yazimi kabul');
select is(t.push('order_prices', jsonb_build_array(jsonb_build_object('id', t.id('s1'), 'deposit', 700))), 1, 'eski istemci tutari degistirir');
reset role;
select is(t.state('s1'), 'true|Gelecek|2027-03-02', 'gonderilmeyen sutunlar korunur');

set local role authenticated;
select t.claims();
select is(t.push('order_prices', jsonb_build_array(jsonb_build_object('id', t.id('s1'), 'deposit', null))), 1, 'eski istemci kaporayi siler');
reset role;
select is(t.state('s1'), 'true|Gelecek|-', 'kapora bosalinca gunu de bosalir');

set local role authenticated;
select t.claims();
select is(t.push('orders', jsonb_build_array(jsonb_build_object('id', t.id('s1'), 'locked_at', '2027-03-03T10:00:00Z'))), 1,
  'eski istemci bekleyen isi onaylar');
reset role;
select is(t.state('s1'), 'false|-|-', 'onay bekletmeyi temizler');

select t.ord('s2', 102);
update public.orders set on_hold_at = now(), on_hold_note = 'n' where id = t.id('s2');
update public.orders set cancelled_at = now() where id = t.id('s2');
select is(t.state('s2'), 'false|-|-', 'iptal bekletmeyi temizler');
update public.orders set cancelled_at = null, on_hold_note = 'tek basina' where id = t.id('s2');
select is(t.state('s2'), 'false|-|-', 'bekletilmeyen iste not kalmaz');

select t.ord('s3', 103);
select throws_ok($$ update public.orders set on_hold_at = now(), on_hold_note = repeat('a', 201) where id = t.id('s3') $$,
  '23514', null, '200 karakterden uzun not reddedilir');
select throws_ok($$ update public.orders set on_hold_at = now(), on_hold_note = '' where id = t.id('s3') $$,
  '23514', null, 'bos not yazilmaz');
update public.orders set on_hold_at = now(), on_hold_note = 'kisisel' where id = t.id('s3');
update public.orders set deleted = true where id = t.id('s3');
select is((select on_hold_note from public.orders where id = t.id('s3')), null, 'silinen iste not temizlenir');

-- ---------------------------------------------------------------------------
-- 2. Yetki
-- ---------------------------------------------------------------------------
select ok(not has_function_privilege('authenticated', 'app.orders_hold_guard()', 'execute')
  and not has_function_privilege('authenticated', 'app.order_prices_deposit_day()', 'execute'), 'tetik islevleri cagrilamaz');
insert into auth.users (id, email, aud, role) values (t.id('x'), 'bo1x@ornek.com', 'authenticated', 'authenticated');
insert into public.companies (id, subscription_ends_on) values (t.id('cx'), current_date + 400);
insert into public.members (id, company_id, full_name, role, active) values (t.id('x'), t.id('cx'), 'Başka', 'owner', true);
select t.ord('s4', 104);
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', t.id('x'), 'role', 'authenticated')::text, true);
select is(t.push('orders', jsonb_build_array(jsonb_build_object('id', t.id('s4'), 'on_hold_at', now()))), 0,
  'baska firma bekletemez');
reset role;
select is(t.state('s4'), 'false|-|-', 'is degismedi');

-- ---------------------------------------------------------------------------
-- 3. Bildirimler bekleyen isi atlar
-- ---------------------------------------------------------------------------
update public.orders set deleted = true where company_id = t.id('c');
delete from public.notifications where company_id = t.id('c');
select t.ord('b1', 201, '2027-03-13'), t.ord('b2', 202, '2027-03-13'), t.ord('g1', 203, '2027-03-09'), t.ord('g2', 204, '2027-03-09');
insert into public.order_items (id, company_id, order_id, sort_index, name, unit, supply_status)
  values (t.id('b1i'), t.id('c'), t.id('b1'), 0, 'Kalem', 'adet', 'not_ordered'),
         (t.id('b2i'), t.id('c'), t.id('b2'), 0, 'Kalem', 'adet', 'not_ordered');
update public.orders set on_hold_at = now() where id in (t.id('b2'), t.id('g2'));

create function t.run(p text) returns void language sql as $$
  select app.generate_notifications((p::timestamp) at time zone 'Europe/Istanbul');
  select app.generate_calendar_notifications((p::timestamp) at time zone 'Europe/Istanbul');
$$;
create function t.notes(p_kind text) returns text language sql as $$
  select coalesce(string_agg(o.number::text, ',' order by o.number), '')
  from public.notifications n join public.orders o on o.id = n.order_id
  where n.company_id = t.id('c') and n.kind = p_kind
$$;

select t.run('2027-03-10 09:00');
select is(t.notes('delivery_due'), '201', 'teslim hatirlatmasi bekleyene gitmez');
select is(t.notes('delivery_overdue'), '203', 'gecikme bekleyene gitmez');
update public.orders set on_hold_at = now() where id in (t.id('b1'), t.id('g1'));
select t.run('2027-03-10 10:00');
select is(t.notes('delivery_due') || '/' || t.notes('delivery_overdue'), '/', 'bekletilince var olan bildirim kalkar');
update public.orders set on_hold_at = null where id in (t.id('b1'), t.id('g1'));
select t.run('2027-03-10 11:00');
select is(t.notes('delivery_due') || '/' || t.notes('delivery_overdue'), '201/203', 'devam edince yeniden');
select is((select delivery_date::text from public.orders where id = t.id('b2')), '2027-03-13', 'teslim tarihi silinmez');

select * from finish();
rollback;
