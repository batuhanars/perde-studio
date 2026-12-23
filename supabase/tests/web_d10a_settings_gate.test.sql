-- Web D10a pgTAP: ayar tablolari abonelik kapisindan muaf. Contract: contracts/WEB_D10A_AYARLAR_FIRMA_CONTRACT.md §2 (a)-(e).
begin;

create extension if not exists pgtap with schema extensions;

select plan(11);

-- Firma R: suresi dolmus (salt okunur), r_owner + r_staff. Firma A: aktif, a_owner.
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-000000000001', 'owner.r@ornek.com', 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-000000000002', 'staff.r@ornek.com', 'authenticated', 'authenticated');

insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date + 30),
  ('c0c0c0c0-0000-0000-0000-00000000000c', current_date - 60);

insert into public.members (id, company_id, full_name, role, active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Yonetici', 'owner', true),
  ('cccccccc-0000-0000-0000-000000000001', 'c0c0c0c0-0000-0000-0000-00000000000c', 'R Yonetici', 'owner', true),
  ('cccccccc-0000-0000-0000-000000000002', 'c0c0c0c0-0000-0000-0000-00000000000c', 'R Calisan', 'staff', true);

insert into public.company_settings (company_id, name) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A'),
  ('c0c0c0c0-0000-0000-0000-00000000000c', 'Firma R');

create schema t;
grant usage on schema t to authenticated;
create function t.push(p jsonb) returns jsonb language plpgsql as $$
begin
  return public.sync_push(p || '{"client_schema":30,"client_id":"99999999-9999-9999-9999-999999999999"}'::jsonb);
end;
$$;
grant execute on function t.push(jsonb) to authenticated;

-- (a) salt okunur firmada yalniz company_settings yuku kabul
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is((t.push('{"company_settings":{"name":"Yeni Ad","phone":"0532"}}'::jsonb)) -> 'rejected', '[]'::jsonb,
  'a1: salt okunur firma, yalniz company_settings: reddedilen yok');
reset role;
select is((select name from public.company_settings where company_id = 'c0c0c0c0-0000-0000-0000-00000000000c'), 'Yeni Ad',
  'a2: salt okunur firmada firma adi yazildi');

-- (c) salt okunur firmada pleat_types kabul
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(jsonb_array_length((t.push('{"tables":{"pleat_types":[{"id":"44444444-4444-4444-4444-444444444444","sort_index":0,"name":"Pile","ratio":2.5}]}}'::jsonb)) -> 'accepted'), 1,
  'c1: salt okunur firma: pleat_types kabul');
reset role;
select is((select count(*)::int from public.pleat_types where id = '44444444-4444-4444-4444-444444444444'), 1,
  'c2: pleat_types satiri yazildi');

-- (b) company_settings + customers karisik yuk reddedilir, ayar da yazilmaz
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select t.push('{"company_settings":{"name":"Karisik Ad"},"tables":{"customers":[{"id":"33333333-3333-3333-3333-333333333333","name":"x","created_at":"2026-11-01T10:00:00Z"}]}}'::jsonb)$$,
  'P0001', 'Abonelik süresi dolmuş', 'b1: karisik yuk reddedilir');
reset role;
select is((select name from public.company_settings where company_id = 'c0c0c0c0-0000-0000-0000-00000000000c'), 'Yeni Ad',
  'b2: karisik yukte ayar da yazilmadi');
select is((select count(*)::int from public.customers where id = '33333333-3333-3333-3333-333333333333'), 0,
  'b3: musteri yazilmadi');

-- katalog (fabrics) muaf degil
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select t.push('{"tables":{"fabrics":[{"id":"55555555-5555-5555-5555-555555555555","brand":"M","model":"X","unit":"mt","created_at":"2026-11-01T10:00:00Z"}]}}'::jsonb)$$,
  'P0001', 'Abonelik süresi dolmuş', 'b4: fabrics muaf degil');

-- (d) aktif firmada davranis ayni
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(jsonb_array_length((t.push('{"company_settings":{"name":"A Yeni"},"tables":{"customers":[{"id":"66666666-6666-6666-6666-666666666666","name":"y","created_at":"2026-11-01T10:00:00Z"}]}}'::jsonb)) -> 'accepted'), 2,
  'd1: aktif firma: ayar + musteri kabul');

-- (e) yonetici olmayan uye salt okunur firmada company_settings: permission reddi
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((t.push('{"company_settings":{"name":"Calisan Ad"}}'::jsonb)) -> 'rejected' -> 0 ->> 'reason', 'permission',
  'e1: calisan salt okunurda company_settings: permission');
reset role;
select is((select name from public.company_settings where company_id = 'c0c0c0c0-0000-0000-0000-00000000000c'), 'Yeni Ad',
  'e2: calisan ayari degistiremedi');

select * from finish();
rollback;
