-- Web Takvim (TK) pgTAP. Contract: contracts/WEB_TAKVIM_CONTRACT.md. Uretici gunu sabit: 2027-03-10.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5(p)::uuid $$;
grant execute on function t.id(text) to authenticated, anon;
create function t.firm(k text, p_ends date) returns void language sql as $$
  insert into auth.users (id, email, aud, role) values (t.id('u' || k), 'tk.' || k || '@ornek.com', 'authenticated', 'authenticated');
  insert into public.companies (id, subscription_ends_on) values (t.id('c' || k), p_ends);
  insert into public.members (id, company_id, full_name, role, active) values (t.id('u' || k), t.id('c' || k), 'Yönetici', 'owner', true);
  insert into public.company_settings (company_id, name) values (t.id('c' || k), 'Firma ' || k);
  insert into public.customers (id, company_id, name, phone, address, created_at, created_by)
    values (t.id('m' || k), t.id('c' || k), 'Müşteri ' || k, '0555', 'Adres ' || k, now(), t.id('u' || k));
$$;
-- a: aktif, b: baska firma, r: salt okunur
select t.firm('a', '2099-12-31'), t.firm('b', '2099-12-31'), t.firm('r', '2020-01-01');
insert into auth.users (id, email, aud, role) values (t.id('staff'), 'tk.staff@ornek.com', 'authenticated', 'authenticated');
insert into public.members (id, company_id, full_name, role, active) values (t.id('staff'), t.id('ca'), 'Çalışan', 'staff', true);
insert into public.brands (id, company_id, name, created_at) values (t.id('br'), t.id('ca'), 'Marka', now());

create function t.login(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true);
$$;
grant execute on function t.login(text) to authenticated;
create function t.save(p_id text, p_kind text, p_day date, p_time time, p_customer text, p_brand text default null, p_title text default null)
returns void language sql as $$
  select public.calendar_save(t.id(p_id), p_kind, p_day, p_time, t.id(p_customer), t.id(p_brand), p_title, null);
$$;
grant execute on function t.save(text, text, date, time, text, text, text) to authenticated;

set local role anon;
select throws_ok($$ select public.calendar_list('2027-03-01', '2027-03-31') $$, '42501', null, 'anon okuyamaz');
set local role authenticated;
select t.login('ua');
select throws_ok($$ select * from public.calendar_entries $$, '42501', null, 'tabloya dogrudan erisim yok');

-- Yazma ve dogrulama
select lives_ok($$ select t.save('e1', 'measure', '2027-03-10', '14:00', 'ma') $$, 'olcu randevusu eklenir');
select lives_ok($$ select t.save('e2', 'arrival', '2027-03-10', null, 'ma', 'br') $$, 'urun gelisi markayla eklenir');
select lives_ok($$ select t.save('e3', 'other', '2027-03-11', '10:00', null, null, '  Kumaşçı   uğrayacak ') $$, 'diger eklenir');
select throws_ok($$ select t.save('x', 'measure', '2027-03-10', null, null) $$, 'PY422', 'invalid_input', 'musterisiz randevu olmaz');
select throws_ok($$ select t.save('x', 'arrival', '2027-03-10', null, null) $$, 'PY422', 'invalid_input', 'marka ya da baslik gerekir');
select throws_ok($$ select t.save('x', 'other', '2027-03-10', null, null, null, '  ') $$, 'PY422', 'invalid_input', 'baslik gerekir');
select throws_ok($$ select t.save('x', 'party', '2027-03-10', null, 'ma') $$, 'PY422', 'invalid_input', 'bilinmeyen tur');
select throws_ok($$ select t.save('x', 'measure', '2027-03-10', null, 'mb') $$, 'PY404', 'not_found', 'baska firmanin musterisi');
select throws_ok($$ select public.calendar_list('2027-01-01', '2027-12-31') $$, 'PY422', 'invalid_input', 'aralik siniri');

select is(jsonb_array_length(public.calendar_list('2027-03-01', '2027-03-31')), 3, 'uc kayit listelenir');
select is(public.calendar_list('2027-03-10', '2027-03-10') -> 0 ->> 'time', '14:00', 'saat HH:MM, saatsiz sonda');
select is(public.calendar_list('2027-03-10', '2027-03-10') -> 1 ->> 'customer_id', null, 'ture ait olmayan alan yazilmaz');
select is(public.calendar_list('2027-03-11', '2027-03-11') -> 0 ->> 'title', 'Kumaşçı uğrayacak', 'baslik temizlenir');

-- Firma ayrimi ve yetki
select t.login('ub');
select is(public.calendar_list('2027-03-01', '2027-03-31'), '[]'::jsonb, 'baska firma goremez');
select throws_ok($$ select t.save('e1', 'measure', '2027-03-20', null, 'mb') $$, 'PY404', 'not_found', 'baska firma ustune yazamaz');
select throws_ok($$ select public.calendar_set_done(t.id('e1'), true) $$, 'PY404', 'not_found', 'baska firma isaretleyemez');
select lives_ok($$ select public.calendar_delete(t.id('e1')) $$, 'baska firmanin silmesi etkisiz');
select t.login('staff');
select is(jsonb_array_length(public.calendar_list('2027-03-01', '2027-03-31')), 3, 'calisan okur, kayitlar yerinde');
select throws_ok($$ select t.save('x', 'measure', '2027-03-10', null, 'ma') $$, 'PY403', 'forbidden', 'calisan yazamaz');
select t.login('ur');
select throws_ok($$ select t.save('x', 'measure', '2027-03-10', null, 'mr') $$, 'PY403', 'forbidden', 'salt okunur yazamaz');
select lives_ok($$ select public.calendar_list('2027-03-01', '2027-03-31') $$, 'salt okunur okur');

-- Uretici
reset role;
insert into public.orders (id, company_id, customer_id, number, status, order_date, delivery_date, locked_at, completed_at, completion_kind, created_by, assignee_id)
select t.id('o' || n), t.id('ca'), t.id('ma'), n, 'measuring', now(), d, l, l, case when l is not null then 'installed' end, t.id('ua'), t.id('ua')
from (values (1, date '2027-03-09', null::timestamptz), (2, date '2027-03-09', now()), (3, date '2027-03-10', null),
             (4, date '2027-03-01', null)) v (n, d, l);
create function t.kinds() returns text language sql as $$
  select coalesce(string_agg(kind, ',' order by kind), '') from public.notifications where company_id = t.id('ca');
$$;
create function t.run(p text) returns void language sql as $$
  select app.generate_calendar_notifications((p::timestamp) at time zone 'Europe/Istanbul');
$$;
select t.run('2027-03-10 08:55');
select is(t.kinds(), '', '09:00 oncesi uretim yok');
select t.run('2027-03-10 09:00');
select is(t.kinds(), 'agenda_today,delivery_overdue', 'gunun ozeti + yalniz dun gecen tamamlanmamis is');
select is((select title from public.notifications where kind = 'agenda_today' and company_id = t.id('ca')),
  'Bugün 2 takvim kaydınız var', 'ozet basligi');
select is((select body from public.notifications where kind = 'agenda_today' and company_id = t.id('ca')),
  E'14:00 Ölçü · Müşteri a\nÜrün gelecek · Marka', 'ozet metni saat sirasinda');
select is((select order_id from public.notifications where kind = 'delivery_overdue' and company_id = t.id('ca')), t.id('o1'), 'geciken is');
select t.run('2027-03-10 09:05');
select is(t.kinds(), 'agenda_today,delivery_overdue', 'ikinci kosu tekrar uretmez');
select t.run('2027-03-10 12:55');
select is(t.kinds(), 'agenda_today,delivery_overdue', '1 saatten once hatirlatma yok');
select t.run('2027-03-10 13:00');
select is((select title || '|' || body from public.notifications where kind = 'appointment_soon' and company_id = t.id('ca')),
  E'14:00 Ölçü · Müşteri a|0555\nAdres a', '1 saat kala hatirlatma telefon ve adresle');

-- Saat degisince eski hatirlatma silinir, yenisi uretilir; yapildi olan hatirlatilmaz
set local role authenticated;
select t.login('ua');
select t.save('e1', 'measure', '2027-03-10', '16:00', 'ma');
reset role;
select is(t.kinds(), 'agenda_today,delivery_overdue', 'saat degisti, eski hatirlatma silindi');
select t.run('2027-03-10 15:10');
select is((select left(title, 5) from public.notifications where kind = 'appointment_soon' and company_id = t.id('ca')), '16:00', 'yeni saatle uretilir');
set local role authenticated;
select public.calendar_set_done(t.id('e3'), true);
reset role;
update public.orders set locked_at = now(), completed_at = now(), completion_kind = 'installed' where id = t.id('o1');
select t.run('2027-03-11 09:30');
select is((select count(*)::int from public.notifications where company_id = t.id('ca') and ref_date = '2027-03-11'), 0, 'yapilan kayit bildirilmez');
select is((select string_agg(order_id::text, ',') from public.notifications where kind = 'delivery_overdue' and company_id = t.id('ca')),
  t.id('o3')::text, 'tamamlanan isin uyarisi kalkar, yeni geciken eklenir');

-- Silme
set local role authenticated;
select public.calendar_delete(t.id('e1'));
reset role;
select is((select count(*)::int from public.notifications where kind = 'appointment_soon' and company_id = t.id('ca')), 0, 'silinen kaydin hatirlatmasi gider');
delete from public.brands where id = t.id('br');
select is((select brand_id from public.calendar_entries where id = t.id('e2')), null, 'marka silinince bag kopar');
select ok(exists (select 1 from public.calendar_entries where id = t.id('e2')), 'kayit durur');

-- Hesap silme takvimi de goturur
insert into public.account_deletion_requests (id, company_id, requested_by, delete_after)
  values (t.id('del'), t.id('ca'), t.id('ua'), app.istanbul_today() - 1);
select lives_ok($$ select app.complete_account_deletion(t.id('del'), null) $$, 'hesap silme calisir');
select is((select count(*)::int from public.calendar_entries where company_id = t.id('ca')), 0, 'takvim kaydi kalmaz');

select * from finish();
rollback;
