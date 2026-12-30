-- Montaj saati ve takvimden montaj (TM1) pgTAP. Contract: contracts/TAKVIM_MONTAJ_CONTRACT.md §1, §4.
-- Geri alinir; yerel veriye dokunmaz. Gun sabit: D = 2027-03-10.
begin;

create extension if not exists pgtap with schema extensions;

select plan(17);

create schema t;
grant usage on schema t to authenticated;
create function t.id(p text) returns uuid language sql immutable as $$ select md5('tm1' || p)::uuid $$;
grant execute on function t.id(text) to authenticated;

insert into auth.users (id, email, aud, role)
  values (t.id('u'), 'tm1@ornek.com', 'authenticated', 'authenticated');
insert into public.companies (id, subscription_ends_on) values (t.id('c'), date '2028-01-01');
insert into public.members (id, company_id, full_name, role, active) values (t.id('u'), t.id('c'), 'Yönetici', 'owner', true);
insert into public.company_settings (company_id, name, delivery_reminder_days) values (t.id('c'), 'Firma', 3);
insert into public.customers (id, company_id, name, phone, address, created_at, created_by)
  values (t.id('m'), t.id('c'), 'Örnek Müşteri', '0500 000 00 00', 'Örnek Sokak 1', now(), t.id('u'));
insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id)
  values (t.id('o'), t.id('c'), t.id('m'), 1, 'measuring', now(), t.id('u'), t.id('u'));

create function t.at() returns text language sql as $$
  select coalesce(installation_on::text, '-') || '|' || coalesce(to_char(installation_time, 'HH24:MI'), '-')
  from public.orders where id = t.id('o')
$$;
grant execute on function t.at() to authenticated;
create function t.run(p text) returns void language sql as $$
  select app.generate_notifications((p::timestamp) at time zone 'Europe/Istanbul');
  select app.generate_calendar_notifications((p::timestamp) at time zone 'Europe/Istanbul');
$$;
create function t.soon() returns text language sql as $$
  select coalesce(string_agg(title || ' | ' || body, ' ; ' order by title), '')
  from public.notifications where company_id = t.id('c') and kind = 'appointment_soon'
$$;
create function t.push(p_row jsonb) returns int language sql as $$
  select jsonb_array_length(public.sync_push(jsonb_build_object('client_schema', 33,
    'client_id', '11111111-1111-1111-1111-111111111111', 'tables', jsonb_build_object('orders', jsonb_build_array(p_row)))) -> 'accepted')
$$;
grant execute on function t.push(jsonb) to authenticated;

-- 1. Alan
update public.orders set installation_time = '14:00' where id = t.id('o');
select is(t.at(), '-|-', 'gun bosken saat yazilmaz');
update public.orders set installation_on = '2027-03-10', installation_time = '14:00' where id = t.id('o');
select is(t.at(), '2027-03-10|14:00', 'gun ve saat yazilir');

-- 2. Eski istemci saati gondermez
select set_config('request.jwt.claims', json_build_object('sub', t.id('u'), 'role', 'authenticated')::text, true);
set local role authenticated;
select is(t.push(jsonb_build_object('id', t.id('o'), 'note', 'eski istemci', 'installation_on', '2027-03-10', 'deleted', false)),
  1, 'eski istemci yazimi kabul edilir');
select is(t.at(), '2027-03-10|14:00', 'saat korunur');
reset role;

-- 3. Hatirlatma
select t.run('2027-03-10 12:59');
select is(t.soon(), '', 'bir saatten once yok');
select t.run('2027-03-10 13:00');
select t.run('2027-03-10 13:05');
select is(t.soon(), '14:00 Montaj · Örnek Müşteri | 0500 000 00 00' || E'\n' || 'Örnek Sokak 1', 'bir saat kala tek hatirlatma');
select is(
  (select order_id = t.id('o') and ref_id is null and ref_date = date '2027-03-10'
   from public.notifications where company_id = t.id('c') and kind = 'appointment_soon'),
  true, 'is kimligiyle');
select is(
  (select title || '|' || body from app.push_app_text(
     (select id from public.notifications where company_id = t.id('c') and kind = 'appointment_soon'))),
  '14:00 Montaj|Ayrıntı için dokunun.', 'kilit ekrani metni adsiz');
select is(
  (select title from public.notifications where company_id = t.id('c') and kind = 'installation_due'),
  'Örnek Müşteri, montaj günü · 14:00', 'montaj gunu basligi saati yazar');

-- 4. Saat degisince kalkar, yenisi uretilir
update public.orders set installation_time = '14:30' where id = t.id('o');
select is(t.soon(), '', 'saat degisince kalkar');
select t.run('2027-03-10 13:35');
select is(split_part(t.soon(), ' | ', 1), '14:30 Montaj · Örnek Müşteri', 'yeni saat icin yenisi');
update public.orders set note = 'baska alan' where id = t.id('o');
select isnt(t.soon(), '', 'baska alan degisince kalir');

-- 5. Tamamlaninca kalkar, yenisi uretilmez
update public.orders set locked_at = now(), completed_at = now(), completion_kind = 'installed' where id = t.id('o');
select is(t.soon(), '', 'tamamlaninca kalkar');
select t.run('2027-03-10 13:40');
select is(t.soon(), '', 'tamamlanan icin uretilmez');

-- 6. Gun bosalinca saat de bosalir
update public.orders set installation_on = null where id = t.id('o');
select is(t.at(), '-|-', 'gun bosalinca saat bosalir');

-- 7. Iptal
update public.orders set locked_at = null, installation_on = '2027-03-11', installation_time = '10:00' where id = t.id('o');
select t.run('2027-03-11 09:30');
select isnt(t.soon(), '', 'yeni gunde hatirlatma');
update public.orders set cancelled_at = now() where id = t.id('o');
select is(t.soon(), '', 'iptalde kalkar');

select * from finish();
rollback;
