-- Otomatik hesap silme pgTAP testleri (contracts/OTOMATIK_SILME_CONTRACT.md §2, §5.1).
begin;

create extension if not exists pgtap with schema extensions;

select plan(23);

-- Kurulum: E (otomatik silinecek, ödeme kaydı var), F (uyarı/silme listesi denemeleri), Y (yönetici).
insert into auth.users (id, email, aud, role) values
  ('e1e1e1e1-0000-0000-0000-000000000001', 'owner.e@ornek.com', 'authenticated', 'authenticated'),
  ('f1f1f1f1-0000-0000-0000-000000000001', 'owner.f@ornek.com', 'authenticated', 'authenticated'),
  ('eeeeeeee-0000-0000-0000-0000000000a1', 'yonetici2@ornek.com', 'authenticated', 'authenticated');
insert into public.system_admins (user_id) values ('eeeeeeee-0000-0000-0000-0000000000a1');
insert into public.companies (id, subscription_ends_on) values
  ('e0e0e0e0-0000-0000-0000-00000000000e', current_date + 30),
  ('f0f0f0f0-0000-0000-0000-00000000000f', current_date + 30);
insert into public.members (id, company_id, full_name, role, active) values
  ('e1e1e1e1-0000-0000-0000-000000000001', 'e0e0e0e0-0000-0000-0000-00000000000e', 'E Sahip', 'owner', true),
  ('f1f1f1f1-0000-0000-0000-000000000001', 'f0f0f0f0-0000-0000-0000-00000000000f', 'F Sahip', 'owner', true);
insert into public.company_settings (company_id, name) values
  ('e0e0e0e0-0000-0000-0000-00000000000e', 'Firma E'),
  ('f0f0f0f0-0000-0000-0000-00000000000f', 'Firma F');
insert into public.customers (id, company_id, name, created_at, created_by)
  values (md5('E:c1')::uuid, 'e0e0e0e0-0000-0000-0000-00000000000e', 'M1', now(), 'e1e1e1e1-0000-0000-0000-000000000001');
insert into public.payment_notices (company_id, plan_code, amount_try, plan_price_try, status, created_by)
  values ('e0e0e0e0-0000-0000-0000-00000000000e', 'monthly', 999, 999, 'approved', 'e1e1e1e1-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------
-- 1. Uyarı listesi (F firması)
-- ---------------------------------------------------------------------------
insert into public.account_deletion_requests (id, company_id, delete_after, owner_email, owner_name)
  values ('f2f2f2f2-0000-0000-0000-000000000001', 'f0f0f0f0-0000-0000-0000-00000000000f',
          app.istanbul_today() + 8, 'owner.f@ornek.com', 'F Sahip');
select is((select count(*) from app.pending_deletion_warnings()), 0::bigint, '1a: 8. günde uyarı yok');
update public.account_deletion_requests set delete_after = app.istanbul_today() + 7;
select is((select count(*) from app.pending_deletion_warnings()), 1::bigint, '1b: 7. günde uyarı var');
select is((select owner_email from app.pending_deletion_warnings()), 'owner.f@ornek.com', '1c: uyarı sahibin adresine');
update public.account_deletion_requests set owner_email = null;
select is((select count(*) from app.pending_deletion_warnings()), 0::bigint, '1d: e-postasız talep uyarılmaz');
update public.account_deletion_requests set owner_email = 'owner.f@ornek.com', status = 'cancelled', cancelled_at = now();
select is((select count(*) from app.pending_deletion_warnings()), 0::bigint, '1e: vazgeçilen talep uyarılmaz');
update public.account_deletion_requests set status = 'pending', cancelled_at = null;
select is(app.mark_deletion_warning_sent(array['f2f2f2f2-0000-0000-0000-000000000001']::uuid[]), 1, '1f: uyarı işaretlendi');
select is((select count(*) from app.pending_deletion_warnings()), 0::bigint, '1g: gönderilen uyarı tekrar listelenmez');
select is(app.mark_deletion_warning_sent(array['f2f2f2f2-0000-0000-0000-000000000001']::uuid[]), 0, '1h: ikinci işaretleme etkisiz');

-- ---------------------------------------------------------------------------
-- 2. Silme listesi
-- ---------------------------------------------------------------------------
update public.account_deletion_requests
  set delete_after = app.istanbul_today() - 1, warning_sent_at = null;
select is((select count(*) from app.due_account_deletions()), 0::bigint, '2a: süre dolmuş ama uyarısız talep silinmez');
update public.account_deletion_requests set warning_sent_at = now() - interval '6 days';
select is((select count(*) from app.due_account_deletions()), 0::bigint, '2b: uyarı 6 gün önceyse silinmez');
update public.account_deletion_requests set warning_sent_at = now() - interval '8 days';
select is((select count(*) from app.due_account_deletions()), 1::bigint, '2c: uyarı 7+ gün önce ve süre dolmuş: silinir');
update public.account_deletion_requests set delete_after = app.istanbul_today() + 1;
select is((select count(*) from app.due_account_deletions()), 0::bigint, '2d: süre dolmamışsa silinmez');
update public.account_deletion_requests set status = 'cancelled', delete_after = app.istanbul_today() - 1;
select is((select count(*) from app.due_account_deletions()), 0::bigint, '2e: vazgeçilen talep silinmez');

-- ---------------------------------------------------------------------------
-- 3. Otomatik silme (E firması, sistem: actor null)
-- ---------------------------------------------------------------------------
insert into public.account_deletion_requests (id, company_id, delete_after, owner_email, owner_name, warning_sent_at)
  values ('e2e2e2e2-0000-0000-0000-000000000001', 'e0e0e0e0-0000-0000-0000-00000000000e',
          app.istanbul_today() - 1, 'owner.e@ornek.com', 'E Sahip', now() - interval '8 days');
select is((select id from app.due_account_deletions()), 'e2e2e2e2-0000-0000-0000-000000000001'::uuid, '3a: E silme listesinde');
select lives_ok($$select app.complete_account_deletion('e2e2e2e2-0000-0000-0000-000000000001', null)$$, '3b: sistem siler');
select is((select count(*) from public.customers where company_id = 'e0e0e0e0-0000-0000-0000-00000000000e')
        + (select count(*) from public.members where company_id = 'e0e0e0e0-0000-0000-0000-00000000000e')
        + (select count(*) from auth.users where email = 'owner.e@ornek.com'), 0::bigint, '3c: veri, üye, auth kullanıcısı yok');
select is((select count(*) from public.payment_notices where company_id = 'e0e0e0e0-0000-0000-0000-00000000000e'), 1::bigint, '3d: ödeme kaydı kaldı');
select is((select count(*) from public.account_deletion_requests
           where id = 'e2e2e2e2-0000-0000-0000-000000000001' and status = 'completed' and completed_by is null
             and owner_email is null and completed_at is not null), 1::bigint, '3e: completed, completed_by null, sahip bilgisi temiz');

-- ---------------------------------------------------------------------------
-- 4. "completed" bildirim türü
-- ---------------------------------------------------------------------------
select is((select count(*) from app.pending_deletion_notices() where kind = 'completed' and company_name = 'Firma E'), 1::bigint, '4a: completed bildirimi bir kez görünür');
select is(app.mark_deletion_notified(array['e2e2e2e2-0000-0000-0000-000000000001']::uuid[], 'completed'), 1, '4b: işaretlendi');
select is((select count(*) from app.pending_deletion_notices() where kind = 'completed'), 0::bigint, '4c: işaretlenince kaybolur');

-- ---------------------------------------------------------------------------
-- 5. İstemci rolleri yeni fonksiyonları çağıramaz
-- ---------------------------------------------------------------------------
set local role authenticated;
select throws_ok($$select app.due_account_deletions()$$, '42501', null, '5a: authenticated silme listesini çağıramaz');
select throws_ok($$select app.complete_account_deletion('e2e2e2e2-0000-0000-0000-000000000001', null)$$, '42501', null, '5b: authenticated otomatik silmeyi çağıramaz');
reset role;

select * from finish();
rollback;
