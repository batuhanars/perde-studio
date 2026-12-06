-- Panel W3 pgTAP testleri (contract §2.6): complete_signup, orders_created, plans, account_usage.
begin;

create extension if not exists pgtap with schema extensions;

select plan(52);

-- ---------------------------------------------------------------------------
-- Kullanıcılar (postgres rolüyle). u1: doğrulanmış, tam veri. u2: doğrulanmamış.
-- u3: doğrulanmış ama eksik veri. u4: doğrulanmış, telefon geçersiz.
-- u5: doğrulanmış, ikinci kayıt (başka firma). u6: telefonsuz firma telefonu (cep telefonu devralınır).
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('11111111-0000-0000-0000-000000000001', 'bir@ornek.com', 'authenticated', 'authenticated', now(),
    '{"full_name":"  Ayşe Yılmaz ","phone":"0555 111 22 33","company_name":" Yılmaz Perde ","company_phone":"0352 222 33 44","city":"Kayseri","kvkk_version":"2026-12","terms_version":"2026-12","accepted_at":"2026-12-01T10:00:00Z"}'),
  ('11111111-0000-0000-0000-000000000002', 'iki@ornek.com', 'authenticated', 'authenticated', null,
    '{"full_name":"Bora","phone":"05551112233","company_name":"Bora Perde","company_phone":"","city":"Ankara","kvkk_version":"v1","terms_version":"v1"}'),
  ('11111111-0000-0000-0000-000000000003', 'uc@ornek.com', 'authenticated', 'authenticated', now(),
    '{"full_name":"Cem","phone":"05551112233","company_name":"","city":"Ankara","kvkk_version":"v1","terms_version":"v1"}'),
  ('11111111-0000-0000-0000-000000000004', 'dort@ornek.com', 'authenticated', 'authenticated', now(),
    '{"full_name":"Deniz","phone":"123","company_name":"Deniz Perde","city":"İzmir","kvkk_version":"v1","terms_version":"v1"}'),
  ('11111111-0000-0000-0000-000000000005', 'bes@ornek.com', 'authenticated', 'authenticated', now(),
    '{"full_name":"Ece","phone":"05553334455","company_name":"Ece Perde","company_phone":"","city":"Bursa","kvkk_version":"v1","terms_version":"v1"}'),
  ('11111111-0000-0000-0000-000000000006', 'alti@ornek.com', 'authenticated', 'authenticated', now(),
    '{"full_name":"Fatma","phone":"05556667788","company_name":"Fatma Perde","city":"Adana"}'),
  ('11111111-0000-0000-0000-000000000007', 'yedi@ornek.com', 'authenticated', 'authenticated', now(), null);

-- Var olan firma (başka kullanıcı): u1'in çağrısı ona dokunmamalı.
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@ornek.com', 'authenticated', 'authenticated');
insert into public.companies (id, subscription_ends_on) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', current_date + 30);
insert into public.members (id, company_id, full_name, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0a0a0a0-0000-0000-0000-00000000000a', 'A Yönetici', 'owner');
insert into public.company_settings (company_id, name) values
  ('a0a0a0a0-0000-0000-0000-00000000000a', 'Firma A');

-- ---------------------------------------------------------------------------
-- 1. complete_signup mutlu yol (u1)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temp table result as select public.complete_signup() as company_id;
grant select on result to authenticated;

select ok((select company_id is not null from result), '1a: firma kimliği döndü');
select is((select count(*) from public.companies), 1::bigint, '1b: kişi yalnız kendi firmasını görür');
select is((select company_id from public.members), (select company_id from result), '1c: members satırı o firmaya bağlı');
select is((select role from public.members), 'owner', '1d: yönetici');
select is((select must_change_password from public.members), false, '1e: zorunlu parola değişimi yok');
select is((select full_name from public.members), 'Ayşe Yılmaz', '1f: ad kırpıldı');
select is((select phone from public.members), '05551112233', '1g: cep telefonu rakamlara indirgendi');
select is((select name from public.company_settings), 'Yılmaz Perde', '1h: firma adı kırpıldı');
select is((select phone from public.company_settings), '03522223344', '1i: firma telefonu');
select is((select city from public.company_settings), 'Kayseri', '1j: şehir');
select is((select subscription_ends_on from public.companies), (now() at time zone 'Europe/Istanbul')::date + 29, '1k: deneme, bitiş bugün + 29');
select is((select count(*) from public.consents), 2::bigint, '1l: iki onay satırı');
select is((select array_agg(document order by document) from public.consents), array['kvkk', 'terms'], '1m: kvkk ve terms');
select is((select min(version) from public.consents), '2026-12', '1n: sürüm yazıldı');
select is((select min(accepted_at) from public.consents), '2026-12-01T10:00:00Z'::timestamptz, '1o: onay anı istemciden');
select is((select count(*) from public.account_status()), 1::bigint, '1p: account_status satırı var (eski tablet sözleşmesi)');

-- ---------------------------------------------------------------------------
-- 2. İkinci çağrı: aynı firma, hiçbir şey yazılmaz
-- ---------------------------------------------------------------------------
select is(public.complete_signup(), (select company_id from result), '2a: ikinci çağrı aynı firmayı döndürür');
select is((select count(*) from public.consents), 2::bigint, '2b: onay satırı çoğalmadı');

-- ---------------------------------------------------------------------------
-- 3. Doğrulanmamış kullanıcı reddi (u2)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$select public.complete_signup()$$, 'SU401', 'email_not_confirmed', '3a: doğrulanmamış e-posta reddedilir');
select is((select count(*) from public.members), 0::bigint, '3b: üye açılmadı');

-- ---------------------------------------------------------------------------
-- 4. Eksik / geçersiz veri reddi
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000003","role":"authenticated"}', true);
select throws_ok($$select public.complete_signup()$$, 'SU400', 'signup_incomplete', '4a: firma adı boş');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000004","role":"authenticated"}', true);
select throws_ok($$select public.complete_signup()$$, 'SU400', 'signup_incomplete', '4b: telefon geçersiz');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000006","role":"authenticated"}', true);
select throws_ok($$select public.complete_signup()$$, 'SU400', 'signup_incomplete', '4c: onay sürümü yok');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000007","role":"authenticated"}', true);
select throws_ok($$select public.complete_signup()$$, 'SU400', 'signup_incomplete', '4d: kayıt verisi hiç yok');
select is((select count(*) from public.members), 0::bigint, '4e: hiçbirinde üye açılmadı');

-- Oturumsuz
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok($$select public.complete_signup()$$, 'SU403', 'not_authenticated', '4f: oturumsuz reddedilir');

-- ---------------------------------------------------------------------------
-- 5. Başka kullanıcının firmasına dokunamama (u5 kendi firmasını kurar, u1'inkini görmez)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000005","role":"authenticated"}', true);
create temp table result5 as select public.complete_signup() as company_id;
grant select on result5 to authenticated;
select isnt((select company_id from result5), (select company_id from result), '5a: ayrı firma kuruldu');
select is((select count(*) from public.companies), 1::bigint, '5b: yalnız kendi firması görünür');
select is((select phone from public.company_settings), '05553334455', '5c: firma telefonu boşsa cep telefonu devralınır');
select is((select count(*) from public.consents), 2::bigint, '5d: yalnız kendi onay satırları görünür');
select throws_ok($$insert into public.consents (member_id, document, version, accepted_at) values ('11111111-0000-0000-0000-000000000005', 'kvkk', 'x', now())$$, '42501', null, '5e: consents yazılamaz');

-- ---------------------------------------------------------------------------
-- 6. plans RLS: okunur, yazılamaz, pasif görünmez
-- ---------------------------------------------------------------------------
select is((select count(*) from public.plans), 3::bigint, '6a: üç paket okunur');
select is((select array_agg(code order by sort) from public.plans), array['trial', 'monthly', 'yearly'], '6b: sıra ve kodlar (ücretsiz pasif)');
select throws_ok($$update public.plans set price_try = 1$$, '42501', null, '6c: plans update yok');
select throws_ok($$insert into public.plans (code, name, price_try, sort) values ('free', 'X', 0, 9)$$, '42501', null, '6d: plans insert yok');

reset role;
update public.plans set active = false where code = 'yearly';
set local role authenticated;
select is((select count(*) from public.plans), 2::bigint, '6e: pasif paket görünmez');

-- ---------------------------------------------------------------------------
-- 7. account_usage (u5: ücretsiz, 0 sipariş)
-- ---------------------------------------------------------------------------
select is((select plan_code from public.account_usage()), 'trial', '7a: deneme paketi');
select is((select order_limit from public.account_usage()), null, '7b: sınır yok');
select is((select orders_created from public.account_usage()), 0, '7c: sipariş sayısı 0');

-- ---------------------------------------------------------------------------
-- 8. orders_created: insert artırır, silme azaltmaz, upsert tekrar saymaz
-- ---------------------------------------------------------------------------
reset role;
insert into public.customers (id, company_id, name, created_at, created_by)
  select md5('cust')::uuid, company_id, 'Müşteri', now(), '11111111-0000-0000-0000-000000000005' from result5;

create function pg_temp.add_order(p_key text, p_number int) returns void language sql as $$
  insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id)
    select md5(p_key)::uuid, company_id, md5('cust')::uuid, p_number, 'draft', now(),
           '11111111-0000-0000-0000-000000000005', '11111111-0000-0000-0000-000000000005'
    from result5;
$$;

select pg_temp.add_order('o1', 1);
select is((select orders_created from public.companies where id = (select company_id from result5)), 1, '8a: insert sayacı 1 yaptı');

select pg_temp.add_order('o2', 2);
select is((select orders_created from public.companies where id = (select company_id from result5)), 2, '8b: ikinci insert 2');

-- Aynı kimlikle upsert (senkronun yolu): tekrar saymaz.
insert into public.orders (id, company_id, customer_id, number, status, order_date, created_by, assignee_id, note)
  select md5('o1')::uuid, company_id, md5('cust')::uuid, 1, 'draft', now(),
         '11111111-0000-0000-0000-000000000005', '11111111-0000-0000-0000-000000000005', 'güncel'
  from result5
  on conflict (id) do update set note = excluded.note;
select is((select note from public.orders where id = md5('o1')::uuid), 'güncel', '8c: upsert satırı güncelledi');
select is((select orders_created from public.companies where id = (select company_id from result5)), 2, '8d: tekrar eden upsert saymadı');

-- Düz tekrar insert birincil anahtardan düşer, sayaç oynamaz.
select throws_ok($$select pg_temp.add_order('o1', 9)$$, '23505', null, '8e: aynı sipariş ikinci kez eklenemez');
select is((select orders_created from public.companies where id = (select company_id from result5)), 2, '8f: reddedilen insert saymadı');

-- Silme (deleted = true güncellemesi ve gerçek delete) azaltmaz.
update public.orders set deleted = true where id = md5('o1')::uuid;
select is((select orders_created from public.companies where id = (select company_id from result5)), 2, '8g: tombstone güncellemesi azaltmadı');
delete from public.orders where id = md5('o2')::uuid;
select is((select orders_created from public.companies where id = (select company_id from result5)), 2, '8h: gerçek silme azaltmadı');

-- ---------------------------------------------------------------------------
-- 9. account_usage sayıyı yansıtır; abonelik aktifse paid ve sınırsız
-- ---------------------------------------------------------------------------
set local role authenticated;
select is((select orders_created from public.account_usage()), 2, '9a: account_usage sayacı gösterir');
select is((select order_limit from public.account_usage()), null, '9b: sınır hâlâ yok');

reset role;
update public.companies set subscription_ends_on = current_date + 10 where id = (select company_id from result5);
set local role authenticated;
select is((select plan_code from public.account_usage()), 'trial', '9c: aktif abonelikte son kayıt deneme');
select is((select order_limit from public.account_usage()), null, '9d: ücretlide sınır yok');
select is((select subscription_ends_on from public.account_usage()), current_date + 10, '9e: bitiş günü döner');

select * from finish();
rollback;
