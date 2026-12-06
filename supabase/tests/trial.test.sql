-- Panel W4c pgTAP testleri (contract §2.7): deneme, durum sınırları, plan_code, admin_update_plan,
-- deneme/ücretli hatırlatma ayrımı.
begin;

create extension if not exists pgtap with schema extensions;

select plan(27);

-- ---------------------------------------------------------------------------
-- Kurulum: kayıt yapacak kullanıcılar, yönetici, bir ücretli firma
-- ---------------------------------------------------------------------------
create temp table today_t as select app.istanbul_today() as d;
grant select on today_t to authenticated;

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('22222222-0000-0000-0000-000000000001', 'k1@ornek.com', 'authenticated', 'authenticated', now(),
    '{"full_name":"Kayıt Bir","phone":"05551110001","company_name":"Kayıt Bir Perde","city":"Kayseri","kvkk_version":"v1","terms_version":"v1"}'),
  ('22222222-0000-0000-0000-000000000002', 'k2@ornek.com', 'authenticated', 'authenticated', now(),
    '{"full_name":"Kayıt İki","phone":"05551110002","company_name":"Kayıt İki Perde","city":"Kayseri","kvkk_version":"v1","terms_version":"v1"}'),
  ('22222222-0000-0000-0000-000000000003', 'k3@ornek.com', 'authenticated', 'authenticated', now(),
    '{"full_name":"Kayıt Üç","phone":"05551110003","company_name":"Kayıt Üç Perde","city":"Kayseri","kvkk_version":"v1","terms_version":"v1"}'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@ornek.com', 'authenticated', 'authenticated', now(), null);
insert into public.system_admins (user_id) values ('aaaaaaaa-0000-0000-0000-000000000001');

-- Durum sınırları
select is(app.account_state((select d from today_t)), 'active', '1a: bitiş bugün = active');
select is(app.account_state((select d - 1 from today_t)), 'grace', '1b: bitiş dün = grace');
select is(app.account_state((select d - 7 from today_t)), 'grace', '1c: e+7 = grace');
select is(app.account_state((select d - 8 from today_t)), 'read_only', '1d: e+8 = read_only');

-- ---------------------------------------------------------------------------
-- 2. Kayıt: bitiş bugün + 29, trial satırı
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.complete_signup();
select is((select subscription_ends_on from public.account_usage()), (select d + 29 from today_t), '2a: bitiş bugün + 29');
select is((select plan_code from public.account_usage()), 'trial', '2b: plan_code trial');
select is((select status from public.account_usage()), 'active', '2c: status active');
select is((select read_only_from from public.account_usage()), (select d + 37 from today_t), '2d: read_only_from = bitiş + 8');
select is((select order_limit from public.account_usage()), null, '2e: sipariş sınırı yok');

reset role;
select is((select count(*) from public.subscription_changes where kind = 'trial'), 1::bigint, '2f: bir trial satırı');
select is((select days from public.subscription_changes), 30, '2g: days = 30');
select is((select note from public.subscription_changes), 'Kayıt denemesi', '2h: not');
select is((select new_ends_on - old_ends_on from public.subscription_changes), 30, '2i: eski/yeni bitiş farkı');

-- ---------------------------------------------------------------------------
-- 3. plan_code ve status: bitişi elle oynat
-- ---------------------------------------------------------------------------
update public.companies set subscription_ends_on = (select d - 1 from today_t);
set local role authenticated;
select is((select status from public.account_usage()), 'grace', '3a: dün bitti = grace');
select is((select plan_code from public.account_usage()), 'trial', '3b: grace iken plan korunur');
reset role;
update public.companies set subscription_ends_on = (select d - 8 from today_t);
set local role authenticated;
select is((select status from public.account_usage()), 'read_only', '3c: 8 gün önce = read_only');
select is((select plan_code from public.account_usage()), 'expired', '3d: read_only iken expired');
reset role;
insert into public.subscription_changes (company_id, kind, plan_code, days, old_ends_on, new_ends_on)
  select id, 'payment', 'monthly', 30, (select d - 8 from today_t), (select d + 22 from today_t) from public.companies;
update public.companies set subscription_ends_on = (select d + 22 from today_t);
set local role authenticated;
select is((select plan_code from public.account_usage()), 'monthly', '3e: ücretli: son kayıt paket');
reset role;

-- ---------------------------------------------------------------------------
-- 4. Yönetici: deneme süresi ve kısıtlar
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select public.admin_update_plan('trial', 'Deneme', null, '{}', 0, 0, null, true)$$, 'PY422', 'invalid_input', '4a: süre 0 reddedilir');
select throws_ok($$select public.admin_update_plan('trial', 'Deneme', null, '{}', 0, 91, null, true)$$, 'PY422', 'invalid_input', '4b: süre 91 reddedilir');
select throws_ok($$select public.admin_update_plan('trial', 'Deneme', null, '{}', 10, 30, null, true)$$, 'PY422', 'invalid_input', '4c: deneme fiyatı 0 olmalı');
select throws_ok($$select public.admin_update_plan('trial', 'Deneme', null, '{}', 0, 30, 3, true)$$, 'PY422', 'invalid_input', '4d: sipariş sınırı reddedilir');
select lives_ok($$select public.admin_update_plan('trial', 'Deneme', null, array['14 gün'], 0, 14, null, true)$$, '4e: süre 14');

reset role;
select set_config('request.jwt.claims', '{"sub":"22222222-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select public.complete_signup();
select is((select subscription_ends_on from public.account_usage()), (select d + 13 from today_t), '4f: yeni kayıt bugün + 13');

-- Pasif / eksik satır: 30 gün
reset role;
update public.plans set active = false where code = 'trial';
select set_config('request.jwt.claims', '{"sub":"22222222-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select public.complete_signup();
select is((select subscription_ends_on from public.account_usage()), (select d + 29 from today_t), '4g: pasif deneme satırı: 30 gün');

-- ---------------------------------------------------------------------------
-- 5. Hatırlatma: deneme / ücretli ayrımı
-- ---------------------------------------------------------------------------
reset role;
update public.companies set subscription_ends_on = (select d + 3 from today_t)
  where id = (select company_id from public.members where id = '22222222-0000-0000-0000-000000000002');
update public.companies set subscription_ends_on = (select d + 3 from today_t)
  where id = (select company_id from public.members where id = '22222222-0000-0000-0000-000000000001');
select is((select is_trial from app.due_reminders() where email = 'k2@ornek.com'), true, '5a: deneme firması is_trial');
select is((select is_trial from app.due_reminders() where email = 'k1@ornek.com'), false, '5b: ücretli firma is_trial değil');

select * from finish();
rollback;
