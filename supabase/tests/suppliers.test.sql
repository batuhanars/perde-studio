-- Tedarikciler (TD) pgTAP: yetki, aynalama, eski istemci, tasima, hesap silme. Contract: contracts/TEDARIKCI_CONTRACT.md.
-- Tum veriler uydurma.
begin;

create extension if not exists pgtap with schema extensions;

select plan(47);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'staff.a@ornek.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner.b@ornek.com', 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-000000000001', 'owner.c@ornek.com', 'authenticated', 'authenticated'),
  ('dddddddd-0000-0000-0000-000000000001', 'owner.d@ornek.com', 'authenticated', 'authenticated');

insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date + 30),
  ('b0b0b0b0-0000-0000-0000-00000000000b', current_date + 30),
  ('c0c0c0c0-0000-0000-0000-00000000000c', current_date - 9),
  ('d0d0d0d0-0000-0000-0000-00000000000d', current_date + 30);

insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Yönetici', 'owner', true),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Çalışan', 'staff', true),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Yönetici', 'owner', true),
  ('cccccccc-0000-0000-0000-000000000001', 'c0c0c0c0-0000-0000-0000-00000000000c', 'C Yönetici', 'owner', true),
  ('dddddddd-0000-0000-0000-000000000001', 'd0d0d0d0-0000-0000-0000-00000000000d', 'D Yönetici', 'owner', true);

insert into public.company_settings (company_id, name) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A'),
  ('b0b0b0b0-0000-0000-0000-00000000000b', 'Firma B'),
  ('c0c0c0c0-0000-0000-0000-00000000000c', 'Firma C'),
  ('d0d0d0d0-0000-0000-0000-00000000000d', 'Firma D');

create temp table r (result jsonb);
grant all on r to authenticated;

create function pg_temp.push(p_tables jsonb) returns jsonb language sql as $$
  select public.sync_push(jsonb_build_object('client_schema', app.min_client_schema(),
    'client_id', '12345678-0000-4000-8000-000000000001', 'tables', p_tables));
$$;

create function pg_temp.as_user(p_sub text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"sub":"' || p_sub || '","role":"authenticated"}', true);
$$;

-- ---------------------------------------------------------------------------
-- 1. Tasima (postgres ile eski hal: supplier_id bos, alanlar markada)
-- ---------------------------------------------------------------------------
insert into public.brands (id, company_id, name, supplier_name, phone, email, address, created_at) values
  ('d1000000-0000-0000-0000-000000000001', 'd0d0d0d0-0000-0000-0000-00000000000d', 'M1', 'Örnek Toptan', '0500 000 00 01', null, null, '2026-01-01'),
  ('d1000000-0000-0000-0000-000000000002', 'd0d0d0d0-0000-0000-0000-00000000000d', 'M2', 'ÖRNEK TOPTAN', null, 'satis@ornek.com', null, '2026-01-02'),
  ('d1000000-0000-0000-0000-000000000003', 'd0d0d0d0-0000-0000-0000-00000000000d', 'M3', 'Örnek Toptan', '0500 000 00 99', null, null, '2026-01-03'),
  ('d1000000-0000-0000-0000-000000000004', 'd0d0d0d0-0000-0000-0000-00000000000d', 'M4', null, '0500 000 00 04', null, 'Örnek Sok. 4', '2026-01-04'),
  ('d1000000-0000-0000-0000-000000000005', 'd0d0d0d0-0000-0000-0000-00000000000d', 'M5', null, null, null, null, '2026-01-05'),
  ('d1000000-0000-0000-0000-000000000006', 'd0d0d0d0-0000-0000-0000-00000000000d', 'M6', '  ', '', null, null, '2026-01-06');

create temp table before_brands as
  select id, name, supplier_name, phone, email, address, note from public.brands
  where company_id = 'd0d0d0d0-0000-0000-0000-00000000000d';
create temp table before_counts as
  select (select count(*) from public.activity_log) as logs, (select count(*) from public.notifications) as notes;

select app.backfill_suppliers();

select is((select count(*)::int from public.suppliers where company_id = 'd0d0d0d0-0000-0000-0000-00000000000d'), 3,
  '1a: iki uyumlu marka birlesir, celisen ayri, adsiz marka kendi kaydi, bos marka kayit uretmez');
select is((select supplier_id from public.brands where name = 'M1'), (select supplier_id from public.brands where name = 'M2'),
  '1b: ayni katlanmis ad + celismeyen alan tek tedarikci');
select isnt((select supplier_id from public.brands where name = 'M1'), (select supplier_id from public.brands where name = 'M3'),
  '1c: celisen telefon ayri tedarikci');
select is((select s.name from public.suppliers s join public.brands b on b.supplier_id = s.id where b.name = 'M4'), 'M4',
  '1d: tedarikci adi bos ise marka adi');
select is((select count(*)::int from public.brands where name in ('M5', 'M6') and supplier_id is null), 2, '1e: bos marka baglanmaz');
select is((
  select count(*)::int from before_brands o join public.brands n using (id)
  where (nullif(btrim(o.supplier_name), '') is not null and app.brand_fold(o.supplier_name) is distinct from app.brand_fold(n.supplier_name))
     or (nullif(btrim(o.phone), '') is not null and o.phone is distinct from n.phone)
     or (nullif(btrim(o.email), '') is not null and o.email is distinct from n.email)
     or (nullif(btrim(o.address), '') is not null and o.address is distinct from n.address)
     or o.name is distinct from n.name or o.note is distinct from n.note), 0,
  '1f: hicbir marka alani deger kaybetmez');
select is((select phone || '/' || email from public.brands where name = 'M2'), '0500 000 00 01/satis@ornek.com',
  '1g: birlesen markanin bos alani tedarikciden dolar');

select app.backfill_suppliers();
select is((select count(*)::int from public.suppliers where company_id = 'd0d0d0d0-0000-0000-0000-00000000000d'), 3,
  '1h: tekrar kosu cift kayit uretmez');
select is((select (select count(*) from public.activity_log) - logs from before_counts), 0::bigint, '1i: islem kaydi uretmez');
select is((select (select count(*) from public.notifications) - notes from before_counts), 0::bigint, '1j: bildirim uretmez');

-- ---------------------------------------------------------------------------
-- 2. Yonetici yazar, marka baglanir, aynalanir
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');

insert into r select pg_temp.push(jsonb_build_object(
  'suppliers', jsonb_build_array(jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000001', 'name', 'Örnek Kumaş Ltd.',
    'phone', '0500 000 00 10', 'email', 'bilgi@ornek.com', 'address', 'Örnek Cad. 1', 'tax_office', 'Örnek VD', 'tax_number', '1234567890')),
  'brands', jsonb_build_array(jsonb_build_object('id', 'a2000000-0000-0000-0000-000000000001', 'name', 'Marka A',
    'supplier_id', 'a1000000-0000-0000-0000-000000000001', 'created_at', '2026-12-01T10:00:00Z'))));

select is((select jsonb_array_length(result -> 'rejected') from r), 0, '2a: tedarikci + bagli marka tek yukte kabul');
select is((select supplier_name || '|' || phone || '|' || email || '|' || address from public.brands where name = 'Marka A'),
  'Örnek Kumaş Ltd.|0500 000 00 10|bilgi@ornek.com|Örnek Cad. 1', '2b: marka alanlari aynalanir');

create temp table v as select row_version from public.brands where name = 'Marka A';
grant all on v to authenticated;
delete from r;
insert into r select pg_temp.push(jsonb_build_object('suppliers', jsonb_build_array(
  jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000001', 'phone', '0500 000 00 11', 'email', null))));
select is((select phone from public.brands where name = 'Marka A'), '0500 000 00 11', '2c: tedarikci degisince marka guncellenir');
select is((select email from public.brands where name = 'Marka A'), null, '2d: silinen e-posta markada da bosalir');
select ok((select b.row_version > v.row_version from public.brands b, v where b.name = 'Marka A'), '2e: marka row_version artar');

-- eski istemci: tam marka satiri, supplier_id bilmez, eski degerleri yazar
delete from r;
insert into r select pg_temp.push(jsonb_build_object('brands', jsonb_build_array(jsonb_build_object(
  'id', 'a2000000-0000-0000-0000-000000000001', 'name', 'Marka A2', 'supplier_name', 'Eski Ad', 'phone', '0500 111 11 11',
  'email', 'eski@ornek.com', 'address', null, 'note', 'tablet notu', 'created_at', '2026-12-01T10:00:00Z', 'archived_at', null, 'deleted', false))));
select is((select jsonb_array_length(result -> 'rejected') from r), 0, '2f: eski istemci yazimi reddedilmez');
select is((select supplier_name || '|' || phone || '|' || coalesce(email, '-') || '|' || address from public.brands
           where id = 'a2000000-0000-0000-0000-000000000001'),
  'Örnek Kumaş Ltd.|0500 000 00 11|-|Örnek Cad. 1', '2g: tedarikci kazanir, deger geri konur');
select is((select name || '|' || note || '|' || supplier_id::text from public.brands where id = 'a2000000-0000-0000-0000-000000000001'),
  'Marka A2|tablet notu|a1000000-0000-0000-0000-000000000001', '2h: diger alanlar yazilir, bag korunur');

-- bagsiz marka eskisi gibi
delete from r;
insert into r select pg_temp.push(jsonb_build_object('brands', jsonb_build_array(jsonb_build_object(
  'id', 'a2000000-0000-0000-0000-000000000002', 'name', 'Marka B', 'supplier_name', 'Serbest Ad', 'phone', '0500 222 22 22',
  'created_at', '2026-12-01T10:00:00Z'))));
select is((select supplier_name || '|' || phone from public.brands where name = 'Marka B'), 'Serbest Ad|0500 222 22 22',
  '2i: bagsiz marka oldugu gibi kalir');

-- pull
-- (ayni islemde yazilan satir imlecin disinda kalir; burada yalniz anahtar denetlenir)
select ok((public.sync_pull(null, app.min_client_schema()) -> 'tables') ? 'suppliers', '2j: sync_pull suppliers anahtarini dondurur');

-- vergi numarasi
delete from r;
insert into r select pg_temp.push(jsonb_build_object('suppliers', jsonb_build_array(
  jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000002', 'name', 'On Bir', 'tax_number', '12345678901'),
  jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000003', 'name', 'Dokuz', 'tax_number', '123456789'),
  jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000004', 'name', 'Harfli', 'tax_number', '12345abcde'),
  jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000005', 'name', '  '))));
select is((select jsonb_array_length(result -> 'accepted') from r), 1, '3a: yalniz 11 haneli kabul');
select is((select jsonb_array_length(result -> 'rejected') from r), 3, '3b: 9 hane, harf, bos ad reddedilir');

-- silme: markasi olan silinmez, markasiz silinen kisisel alan birakmaz
delete from r;
insert into r select pg_temp.push(jsonb_build_object('suppliers', jsonb_build_array(
  jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000001', 'deleted', true),
  jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000002', 'deleted', true))));
select is((select result -> 'rejected' -> 0 ->> 'id' from r), 'a1000000-0000-0000-0000-000000000001', '3c: markasi olan silinemez');
select is((select name || '|' || coalesce(tax_number, '-') from public.suppliers where id = 'a1000000-0000-0000-0000-000000000002'),
  '|-', '3d: silinen tedarikcide kisisel alan kalmaz');
delete from r;
insert into r select pg_temp.push(jsonb_build_object('brands', jsonb_build_array(
  jsonb_build_object('id', 'a2000000-0000-0000-0000-000000000002', 'supplier_id', 'a1000000-0000-0000-0000-000000000002'))));
select is((select jsonb_array_length(result -> 'rejected') from r), 1, '3e: silinmis tedarikciye baglanamaz');

-- arsivleme baga dokunmaz
delete from r;
insert into r select pg_temp.push(jsonb_build_object('suppliers', jsonb_build_array(
  jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000001', 'archived_at', '2026-12-30T10:00:00Z'))));
select is((select supplier_id from public.brands where id = 'a2000000-0000-0000-0000-000000000001'),
  'a1000000-0000-0000-0000-000000000001'::uuid, '3f: arsivleme bagi korur');

-- ---------------------------------------------------------------------------
-- 4. Yetki
-- ---------------------------------------------------------------------------
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000002');
delete from r;
insert into r select pg_temp.push(jsonb_build_object('suppliers', jsonb_build_array(
  jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000009', 'name', 'Çalışan Kaydı'))));
select is((select result -> 'rejected' -> 0 ->> 'reason' from r), 'permission', '4a: calisan yazamaz');
select ok((select count(*) from public.suppliers) > 0, '4b: calisan gorur');

select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from public.suppliers), 0, '4c: baska firma goremez');
delete from r;
insert into r select pg_temp.push(jsonb_build_object(
  'suppliers', jsonb_build_array(jsonb_build_object('id', 'a1000000-0000-0000-0000-000000000001', 'name', 'Ele Geçirme')),
  'brands', jsonb_build_array(jsonb_build_object('id', 'b2000000-0000-0000-0000-000000000001', 'name', 'B Marka',
    'supplier_id', 'a1000000-0000-0000-0000-000000000001', 'created_at', '2026-12-01T10:00:00Z'))));
select is((select jsonb_array_length(result -> 'rejected') from r), 2, '4d: baska firmanin kaydina yazamaz ve baglanamaz');
select is((select count(*)::int from public.brands where name = 'B Marka'), 0, '4e: bagli marka olusmaz');

select pg_temp.as_user('cccccccc-0000-0000-0000-000000000001');
select throws_ok($$select pg_temp.push('{"suppliers":[{"id":"c1000000-0000-0000-0000-000000000001","name":"Salt Okunur"}]}'::jsonb)$$,
  'P0001', 'Abonelik süresi dolmuş', '4f: salt okunur hesap yazamaz');

select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$insert into public.suppliers (id, company_id, name, row_version) values (gen_random_uuid(), 'a0a0a0a0-0000-0000-0000-00000000000a', 'x', 1)$$,
  '42501', null, '4g: dogrudan insert yok');
select throws_ok($$update public.suppliers set name = 'x'$$, '42501', null, '4h: dogrudan update yok');
select throws_ok($$delete from public.suppliers$$, '42501', null, '4i: dogrudan delete yok');
select throws_ok($$select app.backfill_suppliers()$$, '42501', null, '4j: tasima fonksiyonu kapali');

reset role;
select ok(not has_table_privilege('anon', 'public.suppliers', 'select'), '4k: anon okuyamaz');
select ok(not has_function_privilege('anon', 'app.backfill_suppliers()', 'execute'), '4l: anon tasima calistiramaz');
select ok(not has_function_privilege('authenticated', 'app.supplier_mirror_brands()', 'execute'), '4m: tetik fonksiyonu kapali');
select ok(not has_function_privilege('authenticated', 'app.brand_mirror_supplier()', 'execute'), '4n: tetik fonksiyonu kapali (marka)');
select ok(not has_function_privilege('anon', 'public.sync_push(jsonb)', 'execute'), '4o: anon sync_push yok');
select ok(not has_function_privilege('anon', 'public.sync_pull(text, int)', 'execute'), '4p: anon sync_pull yok');

-- bag kaldirma: aynalanan alanlar bosalir
update public.brands set supplier_id = null where id = 'a2000000-0000-0000-0000-000000000001';
select is((select coalesce(supplier_name, '-') || coalesce(phone, '-') || coalesce(email, '-') || coalesce(address, '-')
           from public.brands where id = 'a2000000-0000-0000-0000-000000000001'), '----', '5a: bag kaldirilinca aynalanan alanlar bosalir');

-- yabanci firma bagi veritabani duzeyinde de reddedilir
select throws_ok($$update public.brands set supplier_id = 'a1000000-0000-0000-0000-000000000001'
  where company_id = 'd0d0d0d0-0000-0000-0000-00000000000d'$$, '23503', null, '5b: bilesik fk');

-- ---------------------------------------------------------------------------
-- 6. Hesap silme
-- ---------------------------------------------------------------------------
insert into public.account_deletion_requests (id, company_id, delete_after)
values ('d9000000-0000-0000-0000-000000000001', 'd0d0d0d0-0000-0000-0000-00000000000d', app.istanbul_today());
select lives_ok($$select app.complete_account_deletion('d9000000-0000-0000-0000-000000000001', null)$$, '6a: hesap silinir');
select is((select count(*)::int from public.suppliers where company_id = 'd0d0d0d0-0000-0000-0000-00000000000d'), 0,
  '6b: tedarikciler silinir');
select ok((select count(*) from public.suppliers where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a') > 0,
  '6c: baska firmanin kayitlari durur');

select * from finish();
rollback;
