-- Panel ortam bilgisi: tanımlı adres kaydedilmez, tanımsız adres Hatalar'a bir satır olur.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);
update app.log_settings set enabled = true;
delete from vault.secrets where name in ('resend_api_key', 'admin_notify_email', 'resend_api_url');
update public.email_outbox set failed_at = now() where sent_at is null and failed_at is null;
delete from public.client_errors;
delete from app.error_alerts;

select public.report_client_environment(h, '2026.12.28+1449') from unnest(array[
  'panel.perdestudio.com.tr', 'PERDESTUDIO.com.tr', 'abc123.perde-studio-panel.pages.dev', 'localhost',
  'a.localhost', '192.168.1.5', 'panel-perdestudio-com-tr.translate.goog', '', 'bozuk adres', 'x.com/yol', repeat('a.', 200) || 'com']) h;
select public.report_client_environment(null);
select is((select count(*)::int from public.client_errors), 0, '1: tanımlı ve bozuk adres kaydedilmez');

select public.report_client_environment('Ornek-Site.com', '2026.12.28+1449');
select is((select message from public.client_errors), 'Tanımsız ortam: ornek-site.com', '2: alan adı kaydedilir');
select is((select version from public.client_errors), '2026.12.28+1449', '3: sürüm kaydedilir');
select ok((select company_id is null and member_id is null and source = 'panel' from public.client_errors), '4: firmaya bağlanmaz');
select is((select count(*)::int from public.email_outbox where kind = 'error_alert' and error_id in (select id from public.client_errors)), 1, '5: e-posta kuyruğa girer');
select public.report_client_environment('ornek-site.com', '<script>');
select is((select count from public.client_errors), 2, '6: aynı adres sayılır');
select is((select count(*)::int from public.email_outbox where kind = 'error_alert' and error_id in (select id from public.client_errors)), 1, '7: aynı gün ikinci e-posta yok');
select is((select version from public.client_errors), null, '8: bozuk sürüm yazılmaz');
select public.report_client_environment('perdestudio.com.tr.ornek.com');
select is((select count(*)::int from public.client_errors), 2, '9: adı benzeyen adres kaydedilir');
select public.report_client_environment('s' || n || '.ornek.com') from generate_series(1, 20) n;
select is((select count(*)::int from public.client_errors), 5, '10: günde en çok 5 adres');
select public.report_client_environment('ornek-site.com');
select is((select count from public.client_errors where message like '%ornek-site.com'), 3, '11: sınırdan sonra bilinen adres sayılır');
select ok(not has_function_privilege('anon', 'public.report_client_environment(text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.report_client_environment(text, text)', 'execute'), '12: istemci doğrudan çağıramaz');
select * from finish();
rollback;
