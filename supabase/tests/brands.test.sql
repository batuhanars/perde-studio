-- Teslim Revize BB pgTAP: marka tablosu, brand_key, fabrics tetigi, sync_pull/push. Contract: contracts/TESLIM_REVIZE_BB_CONTRACT.md.
begin;

create extension if not exists pgtap with schema extensions;

select plan(30);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner.b@ornek.com', 'authenticated', 'authenticated');

insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date + 30),
  ('b0b0b0b0-0000-0000-0000-00000000000b', current_date + 30);

insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Yönetici', 'owner', true),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0b0b0b0-0000-0000-0000-00000000000b', 'B Yönetici', 'owner', true);

insert into public.company_settings (company_id, name) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A'),
  ('b0b0b0b0-0000-0000-0000-00000000000b', 'Firma B');

-- 1. brand_key: tabletteki shared/domain/brand.ts ile ayni ornekler
select is(app.brand_key('Dowry Art'), 'dowryart', '1a: Dowry Art');
select is(app.brand_key('DowryArt'), 'dowryart', '1b: DowryArt');
select is(app.brand_key('Taç'), 'tac', '1c: Taç');
select is(app.brand_key('TAÇ'), 'tac', '1d: TAÇ');
select is(app.brand_key('A-OK'), 'aok', '1e: A-OK');
select is(app.brand_key('WinPlus'), app.brand_key('Winplus'), '1f: WinPlus = Winplus');
select is(app.brand_key('Mercan 50'), 'mercan50', '1g: rakam korunur');
select is(app.brand_key('  '), '', '1h: bosluk');
select is(app.brand_key('IŞIK'), 'isik', '1i: I ve Ş katlanir');

-- 2. fabrics tetigi: metinden coz
insert into public.fabrics (id, company_id, brand, model, unit, created_at) values
  ('f0000000-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'Dowry Art', 'M1', 'mt', now()),
  ('f0000000-0000-0000-0000-000000000002', 'a0a0a0a0-0000-0000-0000-00000000000a', 'DowryArt', 'M2', 'mt', now()),
  ('f0000000-0000-0000-0000-000000000003', 'a0a0a0a0-0000-0000-0000-00000000000a', 'dowry art', 'M3', 'mt', now());

select is((select count(*)::int from public.brands where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 1, '2a: uc yazilis tek marka');
select is((select brand from public.fabrics where id = 'f0000000-0000-0000-0000-000000000002'), 'Dowry Art', '2b: metin marka adina esitlenir');
select is((select count(distinct brand_id)::int from public.fabrics where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 1, '2c: hepsi ayni brand_id');
select is((select name from public.brands where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 'Dowry Art', '2d: ilk yazilis marka adi');

-- brand_id dolu + uyumlu metin: dokunulmaz
update public.fabrics set model = 'M1b' where id = 'f0000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.brands where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 1, '2e: uyumlu guncelleme marka uretmez');

-- eski istemci metni degistirir (brand_id eski): metin kazanir, yeniden cozulur
update public.fabrics set brand = 'Mercan' where id = 'f0000000-0000-0000-0000-000000000001';
select is((select name from public.brands b join public.fabrics f on f.brand_id = b.id where f.id = 'f0000000-0000-0000-0000-000000000001'), 'Mercan', '2f: metin degisince yeni markaya baglanir');
select is((select count(*)::int from public.brands where company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 2, '2g: Mercan olustu');

-- silinmis marka eslesmez, arsivli eslesir
update public.brands set deleted = true where name = 'Mercan' and company_id = 'a0a0a0a0-0000-0000-0000-00000000000a';
insert into public.fabrics (id, company_id, brand, model, unit, created_at) values
  ('f0000000-0000-0000-0000-000000000004', 'a0a0a0a0-0000-0000-0000-00000000000a', 'Mercan', 'M4', 'mt', now());
select is((select count(*)::int from public.brands where name = 'Mercan' and not deleted and company_id = 'a0a0a0a0-0000-0000-0000-00000000000a'), 1, '2h: silinmis marka eslesmedi, yeni olustu');
update public.brands set archived_at = now() where name = 'Dowry Art' and company_id = 'a0a0a0a0-0000-0000-0000-00000000000a';
insert into public.fabrics (id, company_id, brand, model, unit, created_at) values
  ('f0000000-0000-0000-0000-000000000005', 'a0a0a0a0-0000-0000-0000-00000000000a', 'DOWRY ART', 'M5', 'mt', now());
select is((select b.name from public.brands b join public.fabrics f on f.brand_id = b.id where f.id = 'f0000000-0000-0000-0000-000000000005'), 'Dowry Art', '2i: arsivli marka eslesir');

-- firma ayrimi
insert into public.fabrics (id, company_id, brand, model, unit, created_at) values
  ('f0000000-0000-0000-0000-000000000006', 'b0b0b0b0-0000-0000-0000-00000000000b', 'Dowry Art', 'M6', 'mt', now());
select is((select count(*)::int from public.brands where company_id = 'b0b0b0b0-0000-0000-0000-00000000000b'), 1, '2j: B firmasinin kendi markasi');

-- 3. sync_push (eski istemci: brand_id gondermez) + sync_pull
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"fabrics":[{"id":"f0000000-0000-0000-0000-000000000007","brand":"Yeni Marka","model":"P1","unit":"mt","created_at":"2026-12-01T10:00:00Z"}]}}') -> 'accepted'),
  1, '3a: brand_id gondermeyen ekleme kabul');
reset role;
select is((select b.name from public.brands b join public.fabrics f on f.brand_id = b.id where f.id = 'f0000000-0000-0000-0000-000000000007'), 'Yeni Marka', '3b: eklemede tetik baglar');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"fabrics":[{"id":"f0000000-0000-0000-0000-000000000007","model":"P1b"}]}}') -> 'accepted'),
  1, '3c: brand_id gondermeyen guncelleme kabul');
reset role;
select isnt((select brand_id from public.fabrics where id = 'f0000000-0000-0000-0000-000000000007'), null, '3d: guncelleme bagi silmedi');

-- brands push: yonetici markayi gonderir; brands fabrics'ten once
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(jsonb_array_length(public.sync_push('{"client_schema":30,"client_id":"11111111-1111-1111-1111-111111111111","tables":{"fabrics":[{"id":"f0000000-0000-0000-0000-000000000008","brand":"Ozel","brand_id":"b1000000-0000-0000-0000-000000000001","model":"P2","unit":"mt","created_at":"2026-12-01T10:00:00Z"}],"brands":[{"id":"b1000000-0000-0000-0000-000000000001","name":"Ozel","supplier_name":"Tedarikci","created_at":"2026-12-01T10:00:00Z"}]}}') -> 'accepted'),
  2, '3e: brands ve fabrics ayni yukte kabul (brands once)');
reset role;
select is((select supplier_name from public.brands where id = 'b1000000-0000-0000-0000-000000000001'), 'Tedarikci', '3f: tedarikci alani yazildi');
select is((select brand_id from public.fabrics where id = 'f0000000-0000-0000-0000-000000000008'), 'b1000000-0000-0000-0000-000000000001'::uuid, '3g: gonderilen brand_id korundu');

-- sync_pull yalnız bitmiş işlemlerin satırını döndürür (sync_txid < xmin); bu test tek işlemde yazıp okuduğu için
-- iki firmanın satırları eskitilir (B de: 3j baska firmanin markasi varken sinansin).
reset role;
alter table public.brands disable trigger brands_stamp_row;
alter table public.fabrics disable trigger fabrics_stamp_row;
update public.brands set sync_txid = '3'::xid8
  where company_id in ('a0a0a0a0-0000-0000-0000-00000000000a', 'b0b0b0b0-0000-0000-0000-00000000000b');
update public.fabrics set sync_txid = '3'::xid8
  where company_id in ('a0a0a0a0-0000-0000-0000-00000000000a', 'b0b0b0b0-0000-0000-0000-00000000000b');
alter table public.brands enable trigger brands_stamp_row;
alter table public.fabrics enable trigger fabrics_stamp_row;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temp table pulled on commit drop as select public.sync_pull(null, 30) as v;
select ok((select v -> 'tables' ? 'brands' from pulled), '3h: sync_pull brands anahtari');
select ok((select jsonb_array_length(v -> 'tables' -> 'brands') >= 3 from pulled), '3i: A firmasinin markalari gelir (silinmisler gelmez)');
select is((select count(*)::int from pulled, jsonb_array_elements(v -> 'tables' -> 'brands') e where e ->> 'company_id' <> 'a0a0a0a0-0000-0000-0000-00000000000a'), 0, '3j: baska firma markasi gelmez');
select ok((select (v -> 'tables' -> 'fabrics' -> 0) ? 'brand_id' from pulled), '3k: fabrics satirinda brand_id');
reset role;

select * from finish();
rollback;
