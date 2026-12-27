-- Panel W4 pgTAP testleri (contract §2.11): ödeme bildirimi, yönetici RPC'leri, süre kuralı,
-- payment_reference, account_usage plan_code, e-posta işi SQL'i, RLS.
begin;

create extension if not exists pgtap with schema extensions;

select plan(130);

-- ---------------------------------------------------------------------------
-- Kurulum (postgres rolüyle)
-- ---------------------------------------------------------------------------
create temp table today_t as select app.istanbul_today() as d;
grant select on today_t to authenticated;

-- n: kullanıcı/firma numarası. Firma c0000000-...-0N, sahibi 1111...-0N.
create function pg_temp.mk(p_n int, p_ends date, p_phone text) returns void language plpgsql as $$
declare
  v_uid uuid := ('11111111-0000-0000-0000-0000000000' || lpad(p_n::text, 2, '0'))::uuid;
  v_cid uuid := ('c0000000-0000-0000-0000-0000000000' || lpad(p_n::text, 2, '0'))::uuid;
begin
  insert into auth.users (id, email, aud, role, email_confirmed_at)
    values (v_uid, 'sahip' || p_n || '@ornek.com', 'authenticated', 'authenticated', now());
  insert into public.companies (id, subscription_ends_on) values (v_cid, p_ends);
  insert into public.members (id, company_id, full_name, phone, role, must_change_password)
    values (v_uid, v_cid, 'Sahip ' || p_n, p_phone, 'owner', false);
  insert into public.company_settings (company_id, name, city)
    values (v_cid, 'Firma ' || p_n, 'Kayseri');
end;
$$;

select pg_temp.mk(1, (select d + 3 from today_t), '05551112233');
select pg_temp.mk(2, (select d - 10 from today_t), '0555 111 22 33');
select pg_temp.mk(3, (select d - 1 from today_t), '05553330003');
select pg_temp.mk(4, (select d + 7 from today_t), '05554440004');
select pg_temp.mk(5, (select d + 8 from today_t), '05555550005');
select pg_temp.mk(6, (select d - 1 from today_t), '05556660006');
select pg_temp.mk(7, (select d - 4 from today_t), '05557770007');
select pg_temp.mk(9, '2099-12-31', '05559990009');

-- Firma 1'in çalışanı
insert into auth.users (id, email, aud, role)
  values ('22222222-0000-0000-0000-000000000001', 'calisan@ornek.com', 'authenticated', 'authenticated');
insert into public.members (id, company_id, full_name, role, must_change_password)
  values ('22222222-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Çalışan', 'staff', false);

-- Firma 1'de gizli kalması gereken müşteri adı
insert into public.customers (id, company_id, name, created_at, created_by)
  values (md5('gizli')::uuid, 'c0000000-0000-0000-0000-000000000001', 'GizliMusteriAdi', now(),
          '11111111-0000-0000-0000-000000000001');

-- Sistem yöneticisi: firma üyesi değil
insert into auth.users (id, email, aud, role)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'yonetici@ornek.com', 'authenticated', 'authenticated');
insert into public.system_admins (user_id) values ('aaaaaaaa-0000-0000-0000-000000000001');

-- Kayıt akışıyla açılacak firma (payment_reference yeni firmada dolu gelmeli)
insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data)
  values ('11111111-0000-0000-0000-000000000010', 'yeni@ornek.com', 'authenticated', 'authenticated', now(),
    '{"full_name":"Yeni Sahip","phone":"05558880010","company_name":"Yeni Perde","city":"Ankara","kvkk_version":"v1","terms_version":"v1"}');

-- Hatırlatma sınırları için geçmiş kayıtları (firma 6: dün bitti, 7: 4 gün önce bitti)
insert into public.subscription_changes (company_id, kind, days, old_ends_on, new_ends_on)
  select id, 'trial', 1, subscription_ends_on - 1, subscription_ends_on
  from public.companies where id in ('c0000000-0000-0000-0000-000000000006', 'c0000000-0000-0000-0000-000000000007');

-- ---------------------------------------------------------------------------
-- 1. Yönetici olmayan: bütün admin_* çağrıları reddedilir
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(public.is_system_admin(), false, '1a: sahip yönetici değil');
select throws_ok($$select * from public.admin_payment_notices('pending')$$, 'PY403', 'forbidden', '1b: admin_payment_notices reddedilir');
select throws_ok($$select public.admin_approve_payment(md5('x')::uuid)$$, 'PY403', 'forbidden', '1c: admin_approve_payment reddedilir');
select throws_ok($$select public.admin_reject_payment(md5('x')::uuid, 'n')$$, 'PY403', 'forbidden', '1d: admin_reject_payment reddedilir');
select throws_ok($$select * from public.admin_companies(null)$$, 'PY403', 'forbidden', '1e: admin_companies reddedilir');
select throws_ok($$select public.admin_company('c0000000-0000-0000-0000-000000000001')$$, 'PY403', 'forbidden', '1f: admin_company reddedilir');
select throws_ok($$select public.admin_grant_trial('c0000000-0000-0000-0000-000000000001', 5, null)$$, 'PY403', 'forbidden', '1g: admin_grant_trial reddedilir');
select throws_ok($$select public.admin_update_billing('A', 'B', 'TR330006100519786457841326')$$, 'PY403', 'forbidden', '1h: admin_update_billing reddedilir');
select throws_ok($$select public.admin_update_plan('monthly', 'Aylık', null, '{}', 1, 30, null, true)$$, 'PY403', 'forbidden', '1i: admin_update_plan reddedilir');
select throws_ok($$select * from public.admin_plans()$$, 'PY403', 'forbidden', '1j: admin_plans reddedilir');

-- ---------------------------------------------------------------------------
-- 2. billing_info + IBAN boşken bildirim reddi + çalışan reddi
-- ---------------------------------------------------------------------------
select is((select payment_reference from public.billing_info()),
          (select payment_reference from public.companies), '2a: billing_info firmanın referansını verir');
select is((select iban from public.billing_info()), '', '2b: IBAN henüz boş');
select throws_ok($$select public.report_payment('monthly', 999, null)$$, 'PY412', 'billing_not_ready', '2c: IBAN boşken bildirim açılmaz');

select set_config('request.jwt.claims', '{"sub":"22222222-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select public.report_payment('monthly', 999, null)$$, 'PY403', 'forbidden', '2d: çalışan bildirim açamaz');

-- ---------------------------------------------------------------------------
-- 3. Yönetici: ayarlar
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.is_system_admin(), true, '3a: yönetici tanınır');
select throws_ok($$select public.admin_update_billing('Alıcı', 'Banka', 'TR12 3456')$$, 'PY422', 'invalid_iban', '3b: kısa IBAN reddedilir');
select throws_ok($$select public.admin_update_billing('Alıcı', 'Banka', 'DE330006100519786457841326')$$, 'PY422', 'invalid_iban', '3c: TR olmayan IBAN reddedilir');
select lives_ok($$select public.admin_update_billing(' Perde Studio ', 'Örnek Bankası', 'tr33 0006 1005 1978 6457 8413 26')$$, '3d: boşluklu küçük harfli IBAN kabul edilir');
select is((select iban from public.billing_settings), 'TR330006100519786457841326', '3e: IBAN normalize saklanır');
select is((select account_holder from public.billing_settings), 'Perde Studio', '3f: alıcı adı kırpıldı');
select throws_ok($$select public.admin_update_plan('monthly', 'Aylık', null, '{}', 1500, 30, 5, true)$$, 'PY422', 'invalid_input', '3g: ücretlide sınır reddedilir');
select throws_ok($$select public.admin_update_plan('monthly', 'Aylık', null, '{}', -1, 30, null, true)$$, 'PY422', 'invalid_price', '3h: negatif fiyat reddedilir');
select throws_ok($$select public.admin_update_plan('monthly', 'Aylık', null, '{}', 1500, null, null, true)$$, 'PY422', 'invalid_input', '3i: ücretlide süre zorunlu');
select lives_ok($$select public.admin_update_plan('monthly', 'Aylık', 'Her ay', array['Bir', ' ', 'İki '], 1500, 30, null, true)$$, '3j: aylık güncellendi');
select is((select features from public.plans where code = 'monthly'), array['Bir', 'İki'], '3k: özellik satırları kırpıldı, boşlar atıldı');
select is((select price_try from public.plans where code = 'monthly'), 1500::numeric, '3l: fiyat değişti');
select throws_ok($$select public.admin_update_plan('free', 'Ücretsiz', null, array['5 siparişe kadar'], 0, null, 5, true)$$, 'PY422', 'invalid_input', '3m: sipariş sınırı artık kabul edilmez');
select throws_ok($$select public.admin_update_plan('free', 'Ücretsiz', null, '{}', 0, null, 5, false)$$, 'PY422', 'invalid_input', '3n: pasif ücretsiz paket düzenlenmez');
select is((select count(*) from public.admin_plans()), 4::bigint, '3o: admin_plans dört satırı verir (pasif ücretsiz dahil)');

-- ---------------------------------------------------------------------------
-- 4. account_usage: ücretsiz (firma 2, süresi geçmiş), paid (pilot, firma 9)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select plan_code from public.account_usage()), 'expired', '4a: 7 günü aşmış = expired');
select is((select order_limit from public.account_usage()), null, '4b: sipariş sınırı yok');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000009","role":"authenticated"}', true);
select is((select plan_code from public.account_usage()), 'paid', '4c: kayıt yoksa (pilot) paid');
select is((select order_limit from public.account_usage()), null, '4d: ücretlide sınır yok');

-- ---------------------------------------------------------------------------
-- 5. Bildirim: doğrulamalar ve mutlu yol (firma 1)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select public.report_payment('free', 10, null)$$, 'PY404', 'plan_unavailable', '5a: ücretsiz için bildirim yok');
select throws_ok($$select public.report_payment('zzz', 10, null)$$, 'PY404', 'plan_unavailable', '5b: bilinmeyen paket');
select throws_ok($$select public.report_payment('monthly', 0, null)$$, 'PY422', 'invalid_amount', '5c: sıfır tutar');
select throws_ok($$select public.report_payment('monthly', null, null)$$, 'PY422', 'invalid_amount', '5d: tutar yok');
select throws_ok($$select public.report_payment('monthly', 1500, repeat('x', 201))$$, 'PY422', 'invalid_note', '5e: 201 karakterlik not');

create temp table notice1 as select public.report_payment('monthly', 1400.5, '  Dekont ekte ') as id;
grant select on notice1 to authenticated;
select is((select status from public.payment_notices where id = (select id from notice1)), 'pending', '5f: bildirim beklemede');
select is((select plan_price_try from public.payment_notices where id = (select id from notice1)), 1500::numeric, '5g: bildirim anındaki fiyat saklandı');
select is((select amount_try from public.payment_notices where id = (select id from notice1)), 1400.5, '5h: bildirilen tutar farklı olabilir');
select is((select note from public.payment_notices where id = (select id from notice1)), 'Dekont ekte', '5i: not kırpıldı');
select throws_ok($$select public.report_payment('yearly', 9990, null)$$, 'PY409', 'pending_exists', '5j: ikinci bekleyen bildirim açılmaz');

-- Başka firma: göremez, geri çekemez
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*) from public.payment_notices), 0::bigint, '5k: başka firma bildirimi görmez');
select throws_ok($$select public.cancel_payment((select id from notice1))$$, 'PY409', 'not_pending', '5l: başka firmanın bildirimi geri çekilemez');

-- ---------------------------------------------------------------------------
-- 6. E-posta işi: yönetici özeti (postgres)
-- ---------------------------------------------------------------------------
reset role;
select is((select count(*) from app.pending_admin_notices()), 1::bigint, '6a: bildirilmemiş bekleyen bildirim var');
select is(app.mark_admin_notified(array[(select id from notice1)]), 1, '6b: bildirildi olarak işaretlendi');
select is((select count(*) from app.pending_admin_notices()), 0::bigint, '6c: ikinci çalıştırmada yok');

-- ---------------------------------------------------------------------------
-- 7. Onay: aktif firma (firma 1: bitiş bugün + 3, aylık 30 gün)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.admin_payment_notices('pending')), 1::bigint, '7a: bekleyen liste 1');
select is((select new_ends_on from public.admin_payment_notices('pending')), (select d + 33 from today_t), '7b: önizleme bitiş + 30');
select is((select payment_reference from public.admin_payment_notices('pending')),
          (select payment_reference from public.admin_companies('Firma 1') where name = 'Firma 1'), '7c: bildirimde firma referansı');
select is(public.admin_approve_payment((select id from notice1)), (select d + 33 from today_t), '7d: aktif abonelik bitişin üstüne eklenir');
select throws_ok($$select public.admin_approve_payment((select id from notice1))$$, 'PY409', 'not_pending', '7e: çift onay reddedilir');
select throws_ok($$select public.admin_reject_payment((select id from notice1), 'geç')$$, 'PY409', 'not_pending', '7f: onaylı bildirim reddedilemez');
select throws_ok($$select public.admin_approve_payment(md5('yok')::uuid)$$, 'PY404', 'not_found', '7g: olmayan bildirim');
select is((select count(*) from public.admin_payment_notices('pending')), 0::bigint, '7h: bekleyen kalmadı');
select is((select count(*) from public.admin_payment_notices('all')), 1::bigint, '7i: tümü 1');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select plan_code from public.account_usage()), 'monthly', '7j: account_usage aylık');
select is((select subscription_ends_on from public.account_usage()), (select d + 33 from today_t), '7k: bitiş uzadı');
select is((select status from public.payment_notices where id = (select id from notice1)), 'approved', '7l: firma onayı görür');

-- Süresi geçmiş firma (firma 2): bitiş bugünden başlar → (bugün - 1) + 365
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
create temp table notice2 as select public.report_payment('yearly', 9990, null) as id;
grant select on notice2 to authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select new_ends_on from public.admin_payment_notices('pending')), (select d + 364 from today_t), '7m: önizleme süresi geçmiş firmada bugünden');
select is(public.admin_approve_payment((select id from notice2)), (select d + 364 from today_t), '7n: süresi geçmiş firmada süre bugünden başlar');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select plan_code from public.account_usage()), 'yearly', '7o: account_usage yıllık');

-- ---------------------------------------------------------------------------
-- 8. Reddet ve geri çek (firma 1)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temp table notice3 as select public.report_payment('yearly', 9990, null) as id;
grant select on notice3 to authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select public.admin_reject_payment((select id from notice3), '  ')$$, 'PY422', 'invalid_note', '8a: red notu zorunlu');
select lives_ok($$select public.admin_reject_payment((select id from notice3), 'Havale görünmüyor')$$, '8b: red');
select throws_ok($$select public.admin_reject_payment((select id from notice3), 'tekrar')$$, 'PY409', 'not_pending', '8c: ikinci red');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select decision_note from public.payment_notices where id = (select id from notice3)), 'Havale görünmüyor', '8d: firma red notunu görür');
select is((select ends from (select subscription_ends_on as ends from public.account_usage()) q), (select d + 33 from today_t), '8e: red bitişi değiştirmez');

create temp table notice4 as select public.report_payment('monthly', 1500, null) as id;
grant select on notice4 to authenticated;
select lives_ok($$select public.cancel_payment((select id from notice4))$$, '8f: geri çekme');
select is((select status from public.payment_notices where id = (select id from notice4)), 'cancelled', '8g: durum cancelled');
select throws_ok($$select public.cancel_payment((select id from notice4))$$, 'PY409', 'not_pending', '8h: ikinci geri çekme');
select lives_ok($$select public.report_payment('monthly', 1500, null)$$, '8i: geri çekmeden sonra yeni bildirim açılabilir');
select is((select count(*) from public.payment_notices), 4::bigint, '8j: firma 1 dört bildirim görür');

-- ---------------------------------------------------------------------------
-- 9. Deneme ver (firma 1: bitiş bugün + 33 → + 47)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select public.admin_grant_trial('c0000000-0000-0000-0000-000000000001', 0, null)$$, 'PY422', 'invalid_days', '9a: 0 gün');
select throws_ok($$select public.admin_grant_trial('c0000000-0000-0000-0000-000000000001', 366, null)$$, 'PY422', 'invalid_days', '9b: 366 gün');
select throws_ok($$select public.admin_grant_trial(md5('yok')::uuid, 5, null)$$, 'PY404', 'not_found', '9c: olmayan firma');
select is(public.admin_grant_trial('c0000000-0000-0000-0000-000000000001', 14, 'Tanışma'), (select d + 47 from today_t), '9d: deneme 14 gün eklenir');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select plan_code from public.account_usage()), 'trial', '9e: account_usage trial');

-- ---------------------------------------------------------------------------
-- 10. Yönetici listeleri: arama, aynı telefon, içerik gizliliği
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.admin_companies(null)), 8::bigint, '10a: sekiz firma listelenir');
select is((select count(*) from public.admin_companies('sahip4@')), 1::bigint, '10b: e-posta ile arama');
select is((select count(*) from public.admin_companies('555 444')), 1::bigint, '10c: telefon ile arama (rakamlar)');
select is((select count(*) from public.admin_companies('PS-')), 8::bigint, '10d: referans ile arama');
select is((select count(*) from public.admin_companies('%')), 0::bigint, '10e: joker karakter eşleşmez');
select is((select same_phone from public.admin_companies('Firma 1') where name = 'Firma 1'), true, '10f: aynı telefon işareti (1)');
select is((select same_phone from public.admin_companies('Firma 2') where name = 'Firma 2'), true, '10g: aynı telefon işareti (2)');
select is((select same_phone from public.admin_companies('Firma 4') where name = 'Firma 4'), false, '10h: tek telefonda işaret yok');
select is((select plan_code from public.admin_companies('Firma 1') where name = 'Firma 1'), 'trial', '10i: liste paket durumu');
select is((select status from public.admin_companies('Firma 3') where name = 'Firma 3'), 'grace', '10j: liste durumu grace');
select is((select count(*) from public.admin_companies(null) where is_test), 0::bigint, '10m: firma varsayılan olarak test değildir');
reset role;
update public.companies set is_test = true where id = (select company_id from public.company_settings where name = 'Firma 2');
set local role authenticated;
select is((select array_agg(name) from public.admin_companies(null) where is_test), array['Firma 2'], '10n: test firması listede işaretli kalır');

select is((public.admin_company('c0000000-0000-0000-0000-000000000001') -> 'counts' ->> 'customers')::int, 1, '10k: müşteri sayısı');
select is(jsonb_array_length(public.admin_company('c0000000-0000-0000-0000-000000000001') -> 'notices'), 4, '10l: bildirim geçmişi');
select is(jsonb_array_length(public.admin_company('c0000000-0000-0000-0000-000000000001') -> 'changes'), 2, '10m: abonelik değişiklikleri (onay + deneme)');
select ok(position('GizliMusteriAdi' in public.admin_company('c0000000-0000-0000-0000-000000000001')::text) = 0, '10n: müşteri adı sızmaz');
select throws_ok($$select public.admin_company(md5('yok')::uuid)$$, 'PY404', 'not_found', '10o: olmayan firma');

-- ---------------------------------------------------------------------------
-- 11. payment_reference
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000010","role":"authenticated"}', true);
select ok((select public.complete_signup()) is not null, '11a: kayıt firması açıldı');
select ok((select payment_reference ~ '^PS-[0-9]{4}$' from public.companies), '11b: yeni firmada referans dolu ve biçimli');
reset role;
select is((select count(*) from public.companies where payment_reference !~ '^PS-[1-9][0-9]{3}$'), 0::bigint, '11c: bütün referanslar PS-1000..9999');
select is((select count(distinct payment_reference) from public.companies), (select count(*) from public.companies), '11d: referanslar tekil');
select throws_ok($$update public.companies set payment_reference = 'PS-1234' where id = 'c0000000-0000-0000-0000-000000000001'$$, 'PY403', 'payment_reference_immutable', '11e: referans değişmez');
select throws_ok($$update public.companies set payment_reference = (select payment_reference from public.companies where id = 'c0000000-0000-0000-0000-000000000002') where id = 'c0000000-0000-0000-0000-000000000001'$$, null, null, '11f: tekrar eden referans yazılamaz');

-- ---------------------------------------------------------------------------
-- 12. Denetim kaydı (postgres okur)
-- ---------------------------------------------------------------------------
select is((select count(*) from public.subscription_changes where company_id = 'c0000000-0000-0000-0000-000000000001'), 2::bigint, '12a: firma 1 iki değişiklik');
select is((select old_ends_on from public.subscription_changes where kind = 'payment' and company_id = 'c0000000-0000-0000-0000-000000000001'), (select d + 3 from today_t), '12b: onay eski bitiş');
select is((select new_ends_on from public.subscription_changes where kind = 'payment' and company_id = 'c0000000-0000-0000-0000-000000000001'), (select d + 33 from today_t), '12c: onay yeni bitiş');
select is((select note from public.subscription_changes where kind = 'trial' and company_id = 'c0000000-0000-0000-0000-000000000001'), 'Tanışma', '12d: deneme notu');
select is((select created_by from public.subscription_changes where kind = 'trial' and company_id = 'c0000000-0000-0000-0000-000000000001'), 'aaaaaaaa-0000-0000-0000-000000000001'::uuid, '12e: işlemi yapan yönetici');

-- ---------------------------------------------------------------------------
-- 13. Hatırlatmalar: 7. gün evet, 8. gün hayır, ücretsiz kayıt hayır, ikinci çalıştırmada hayır
-- ---------------------------------------------------------------------------
select is((select array_agg(kind order by kind) from app.due_reminders()), array['expired', 'expiry_7d'], '13a: yalnız firma 4 (7. gün) ve firma 6 (dün bitti)');
select is((select count(*) from app.due_reminders() where company_id = 'c0000000-0000-0000-0000-000000000005'), 0::bigint, '13b: 8. gün yok');
select is((select count(*) from app.due_reminders() where company_id = 'c0000000-0000-0000-0000-000000000003'), 0::bigint, '13c: ücretsiz kayıtlı firma yok');
select is((select count(*) from app.due_reminders() where company_id = 'c0000000-0000-0000-0000-000000000007'), 0::bigint, '13d: 4 gün önce bitmiş firma yok');
select is((select email from app.due_reminders() where kind = 'expiry_7d'), 'sahip4@ornek.com', '13e: alıcı aktif sahibi');
select is((select ref_date from app.due_reminders() where kind = 'expired'), (select d - 1 from today_t), '13f: ref_date = bitiş');
select lives_ok($$select app.log_email(kind, company_id, ref_date) from app.due_reminders()$$, '13g: gönderim kaydı');
select is((select count(*) from app.due_reminders()), 0::bigint, '13h: ikinci çalıştırmada yok');
select lives_ok($$select app.log_email('expiry_7d', 'c0000000-0000-0000-0000-000000000004', (select d + 7 from today_t))$$, '13i: aynı kayıt iki kez yazılırsa hata yok');
select is((select count(*) from public.email_log), 2::bigint, '13j: kayıt çoğalmadı');

-- Bitiş değişince (yeni ref_date) yeniden gönderilebilir
update public.companies set subscription_ends_on = (select d + 5 from today_t) where id = 'c0000000-0000-0000-0000-000000000004';
select is((select count(*) from app.due_reminders() where kind = 'expiry_7d'), 1::bigint, '13k: yeni bitiş tarihi için yeniden uygun');

-- ---------------------------------------------------------------------------
-- 14. RLS ve izinler (firma sahibi olarak)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$select count(*) from public.subscription_changes$$, '42501', null, '14a: subscription_changes okunamaz');
select throws_ok($$select count(*) from public.email_log$$, '42501', null, '14b: email_log okunamaz');
select throws_ok($$select count(*) from public.system_admins$$, '42501', null, '14c: system_admins okunamaz');
select throws_ok($$select decided_by from public.payment_notices$$, '42501', null, '14d: iç sütunlar okunamaz');
select throws_ok($$insert into public.payment_notices (company_id, plan_code, amount_try, plan_price_try, created_by) values ('c0000000-0000-0000-0000-000000000001', 'monthly', 1, 1, '11111111-0000-0000-0000-000000000001')$$, '42501', null, '14e: doğrudan bildirim yazılamaz');
select throws_ok($$update public.payment_notices set status = 'approved'$$, '42501', null, '14f: doğrudan onay yazılamaz');
select throws_ok($$update public.billing_settings set iban = 'x'$$, '42501', null, '14g: banka bilgisi doğrudan yazılamaz');
select throws_ok($$update public.plans set price_try = 1$$, '42501', null, '14h: plans yazılamaz');
select throws_ok($$select * from app.due_reminders()$$, '42501', null, '14i: e-posta SQL''i çalıştırılamaz');
select throws_ok($$select app.log_email('expired', 'c0000000-0000-0000-0000-000000000001', current_date)$$, '42501', null, '14j: log_email çalıştırılamaz');
select throws_ok($$select * from app.pending_admin_notices()$$, '42501', null, '14k: pending_admin_notices çalıştırılamaz');
select is((select count(*) from public.payment_notices), 4::bigint, '14l: yalnız kendi firmasının bildirimleri');
select is((select count(*) from public.billing_settings), 1::bigint, '14m: banka bilgisi okunur');

select * from finish();
rollback;
