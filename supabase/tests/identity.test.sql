-- Kimlik K1 pgTAP testleri (contract §8, 13 madde).
begin;

create extension if not exists pgtap with schema extensions;

select plan(48);

-- ---------------------------------------------------------------------------
-- Test verisi: iki firma (A, B), her birinde yönetici; A'da pasif staff üye.
-- ---------------------------------------------------------------------------

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner.b@ornek.com', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'staff.a@ornek.com', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'extra.a@ornek.com', 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-000000000001', 'nomember@ornek.com', 'authenticated', 'authenticated'),
  ('dddddddd-0000-0000-0000-000000000001', 'New.One@Ornek.com', 'authenticated', 'authenticated'),
  ('dddddddd-0000-0000-0000-000000000002', 'new.two@ornek.com', 'authenticated', 'authenticated');

insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', '2027-03-10'),
  ('b0b0b0b0-0000-0000-0000-00000000000b', '2027-03-10');

insert into public.members (id, company_id, full_name, phone, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'Ayşe Yönetici', '0555 111 11 11', 'owner', true),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0b0b0b0-0000-0000-0000-00000000000b', 'Bora Yönetici', '0555 222 22 22', 'owner', true),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'Pasif Çalışan', null, 'staff', false);

insert into public.company_settings (company_id, name, phone, city, updated_at) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A', '0352 111 00 00', 'Kayseri', '2000-01-01'),
  ('b0b0b0b0-0000-0000-0000-00000000000b', 'Firma B', '0312 222 00 00', 'Ankara', '2000-01-01');

-- ---------------------------------------------------------------------------
-- 1. A yöneticisi yalnız A'yı görür
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is((select count(*) from public.companies), 1::bigint, '1a: A yöneticisi tek firma görür');
select is((select id from public.companies), 'a0a0a0a0-0000-0000-0000-00000000000a'::uuid, '1b: o firma A');
select is((select count(*) from public.company_settings where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 1::bigint, '1c: A ayarlarını görür');
select is((select count(*) from public.members), 1::bigint, '1d: yalnız kendi members satırı');
select is(
  (select (select count(*) from public.companies where id = 'b0b0b0b0-0000-0000-0000-00000000000b')
        + (select count(*) from public.company_settings where company_id = 'b0b0b0b0-0000-0000-0000-00000000000b')
        + (select count(*) from public.members where company_id = 'b0b0b0b0-0000-0000-0000-00000000000b')),
  0::bigint, '1e: B''nin hiçbir satırı görünmez');

-- is_owner
select is(app.is_owner(), true, 'is_owner: aktif yönetici true');

-- ---------------------------------------------------------------------------
-- 4. authenticated hiçbir tabloya yazamaz (izin hatası 42501)
-- ---------------------------------------------------------------------------
select throws_ok($$insert into public.companies (subscription_ends_on) values ('2030-01-01')$$, '42501', null, '4a: companies insert yok');
select throws_ok($$insert into public.company_settings (company_id, name) values ('a0a0a0a0-0000-0000-0000-00000000000a', 'X')$$, '42501', null, '4b: company_settings insert yok');
select throws_ok($$update public.company_settings set name = 'Hack' where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'$$, '42501', null, '4c: kendi company_settings update yok');
select throws_ok($$delete from public.company_settings where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'$$, '42501', null, '4d: company_settings delete yok');
select throws_ok($$insert into public.members (id, company_id, full_name, role) values ('aaaaaaaa-0000-0000-0000-000000000003', 'a0a0a0a0-0000-0000-0000-00000000000a', 'X', 'staff')$$, '42501', null, '4e: members insert yok');
select throws_ok($$update public.members set must_change_password = false$$, '42501', null, '4f: members update yok');
select throws_ok($$delete from public.members$$, '42501', null, '4g: members delete yok');

-- ---------------------------------------------------------------------------
-- 5. authenticated create_company çağıramaz
-- ---------------------------------------------------------------------------
select throws_ok(
  $$select public.create_company('x@ornek.com', 'X', null, 'X', null, null, '2030-01-01')$$,
  '42501', null, '5a: authenticated create_company çağıramaz');

-- ---------------------------------------------------------------------------
-- 10. account_status (A yöneticisi)
-- ---------------------------------------------------------------------------
select is(
  (select full_name || '/' || role || '/' || active || '/' || must_change_password || '/' || company_name || '/' || subscription_ends_on
   from public.account_status()),
  'Ayşe Yönetici/owner/true/true/Firma A/2027-03-10',
  '10a: account_status alanları doğru');
select ok((select server_now is not null from public.account_status()), '10b: server_now dolu');
select is((select company_id from public.account_status()), 'a0a0a0a0-0000-0000-0000-00000000000a'::uuid, '10c: company_id A');

-- 8. password_changed yalnız çağıranın işaretini indirir
select lives_ok($$select public.password_changed()$$, '8a: password_changed çalışır');

-- ---------------------------------------------------------------------------
-- 3. Pasif üye hiçbir şey görmez; account_status ona active=false döner
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is((select count(*) from public.companies), 0::bigint, '3a: pasif üye companies görmez');
select is((select count(*) from public.company_settings), 0::bigint, '3b: pasif üye company_settings görmez');
select is((select count(*) from public.members), 0::bigint, '3c: pasif üye members görmez');
select is(
  (select count(*) || '/' || min(active::text) from public.account_status()),
  '1/false', '3d: account_status pasif üyeye tek satır, active=false');
select is(app.is_owner(), false, 'is_owner: pasif staff false');

-- ---------------------------------------------------------------------------
-- 10. members satırı olmayan kullanıcıya satır dönmez
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"cccccccc-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.account_status()), 0::bigint, '10d: üyesiz kullanıcıya satır dönmez');

-- ---------------------------------------------------------------------------
-- 2. anon: üç tablodan hiçbir şey (izin hatası 42501)
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok($$select * from public.companies$$, '42501', null, '2a: anon companies okuyamaz');
select throws_ok($$select * from public.company_settings$$, '42501', null, '2b: anon company_settings okuyamaz');
select throws_ok($$select * from public.members$$, '42501', null, '2c: anon members okuyamaz');

-- 5. anon create_company çağıramaz
select throws_ok(
  $$select public.create_company('x@ornek.com', 'X', null, 'X', null, null, '2030-01-01')$$,
  '42501', null, '5b: anon create_company çağıramaz');

reset role;

-- ---------------------------------------------------------------------------
-- 8. password_changed sonucu (postgres olarak denetle)
-- ---------------------------------------------------------------------------
select is((select must_change_password from public.members where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  false, '8b: A''nın işareti indi');
select is((select must_change_password from public.members where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  true, '8c: B''nin işareti değişmedi');

-- ---------------------------------------------------------------------------
-- 6. create_company
-- ---------------------------------------------------------------------------
select throws_ok(
  $$select public.create_company('yok@ornek.com', 'Yok', null, 'Yok', null, null, '2030-01-01')$$,
  'P0001', 'Kullanıcı bulunamadı: önce Authentication → Add user',
  '6a: bilinmeyen e-postada hata');

create temp table created_company as
  select public.create_company(
    'NEW.ONE@ORNEK.COM', 'Yeni Yönetici', '0555 333 33 33', 'Yeni Perde', '', 'Kayseri', '2027-01-31'
  ) as id;

select ok((select id is not null from created_company), '6b: büyük/küçük harf farklı e-posta bulundu, firma id döndü');
select is(
  (select m.role || '/' || m.must_change_password || '/' || m.active || '/' || (m.company_id = c.id)
   from public.members m, created_company c
   where m.id = 'dddddddd-0000-0000-0000-000000000001'),
  'owner/true/true/true', '6c: members satırı doğru');
select is(
  (select s.name || '/' || s.phone || '/' || s.city
   from public.company_settings s, created_company c where s.company_id = c.id),
  'Yeni Perde/0555 333 33 33/Kayseri', '6d: firma telefonu boşsa kişi telefonu yazıldı');
select is(
  (select co.subscription_ends_on from public.companies co, created_company c where co.id = c.id),
  '2027-01-31'::date, '6e: companies bitiş günü doğru');
select throws_ok(
  $$select public.create_company('new.one@ornek.com', 'Yeni', null, 'Yeni', null, null, '2030-01-01')$$,
  'P0001', 'Bu kullanıcı zaten bir firmaya bağlı',
  '6f: ikinci kez aynı kullanıcıda hata');
select is(
  (select public.create_company('new.two@ornek.com', 'İkinci', '0555 444 44 44', 'İkinci Perde', '0352 000 00 00', null, '2027-02-01') is not null),
  true, '6g: firma telefonu verilince kabul edilir');
select is(
  (select s.phone from public.company_settings s join public.members m on m.company_id = s.company_id
   where m.id = 'dddddddd-0000-0000-0000-000000000002'),
  '0352 000 00 00', '6h: verilen firma telefonu kullanıldı');

-- ---------------------------------------------------------------------------
-- 7. Aynı firmaya ikinci owner eklenemez; staff eklenebilir
-- ---------------------------------------------------------------------------
select throws_ok(
  $$insert into public.members (id, company_id, full_name, role)
    values ('aaaaaaaa-0000-0000-0000-000000000003', 'a0a0a0a0-0000-0000-0000-00000000000a', 'İkinci Patron', 'owner')$$,
  '23505', null, '7a: ikinci owner eklenemez');
select is((select role from public.members where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  'staff', '7b: rol kısıtı staff''ı kabul eder');

-- ---------------------------------------------------------------------------
-- 9. company_writable (bitiş günü D = 2027-03-10, İstanbul saati)
-- ---------------------------------------------------------------------------
select is(app.company_writable('a0a0a0a0-0000-0000-0000-00000000000a', '2027-03-10 00:00:00+03'), true, '9a: D günü yazılabilir');
select is(app.company_writable('a0a0a0a0-0000-0000-0000-00000000000a', '2027-03-17 23:59:59+03'), true, '9b: D+7 günü 23:59 yazılabilir');
select is(app.company_writable('a0a0a0a0-0000-0000-0000-00000000000a', '2027-03-18 00:00:00+03'), false, '9c: D+8 günü 00:00 yazılamaz');
select is(app.company_writable('a0a0a0a0-0000-0000-0000-00000000000a', '2027-03-17 20:59:59+00'), true, '9d: UTC karşılığı D+7 23:59:59 yazılabilir');
select is(app.company_writable('99999999-0000-0000-0000-000000000000', '2027-03-10 00:00:00+03'), false, '9e: bilinmeyen firma yazılamaz');

-- ---------------------------------------------------------------------------
-- 11. updated_at tetikleyiciyle değişir (elle eski değer yazılsa bile)
-- ---------------------------------------------------------------------------
update public.company_settings
  set city = 'İstanbul', updated_at = '2001-01-01'
  where company_id = 'b0b0b0b0-0000-0000-0000-00000000000b';
select ok(
  (select updated_at > '2020-01-01'::timestamptz from public.company_settings where company_id = 'b0b0b0b0-0000-0000-0000-00000000000b'),
  '11: updated_at sunucu saatiyle yazıldı');

-- ---------------------------------------------------------------------------
-- 12. Koruma: public'teki her tabloda RLS açık
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  0::bigint, '12: public şemasındaki her tabloda RLS açık');

-- ---------------------------------------------------------------------------
-- 13. Koruma: anon'un execute hakkı olan fonksiyon yok (public + app)
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app') and has_function_privilege('anon', p.oid, 'execute')),
  0::bigint, '13: public ve app şemalarında anon execute hakkı yok');

select * from finish();
rollback;
