-- Yonetici kayitlari YK1 pgTAP: hata kaydi + suzgec + e-posta. Contract: §0, §2, §4, §5.
-- Uzak veritabaninda kosmak PM'in isi. Gercek gonderim olmaz (rollback); sirlar uydurmadir.
begin;

create extension if not exists pgtap with schema extensions;

select plan(46);

create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5('yke.' || p)::uuid $$;
grant execute on function t.id(text) to authenticated, anon;
create function t.as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
create function t.server() returns void language sql as $$
  select set_config('request.jwt.claims', '', true), set_config('role', 'postgres', true);
$$;
grant execute on function t.server() to authenticated;
create function t.report(p_message text, p_kind text default 'TypeError') returns void language sql as $$
  select public.report_client_error('panel', '1.2.0', p_kind, p_message, null, '/orders');
$$;
grant execute on function t.report(text, text) to authenticated;

update app.log_settings set enabled = false, server_scanned_at = null;
delete from vault.secrets where name in ('resend_api_key', 'admin_notify_email', 'resend_api_url');
update public.email_outbox set failed_at = now() - interval '2 days' where sent_at is null and failed_at is null;
delete from public.client_errors;
delete from app.error_alerts;

insert into auth.users (id, email, aud, role)
select t.id(k), k || '@ornek.com', 'authenticated', 'authenticated' from unnest(array['a', 'b', 'y', 'n']) k;
insert into public.system_admins (user_id) values (t.id('y'));
insert into public.companies (id, subscription_ends_on) values
  (t.id('ca'), current_date + 30), (t.id('cb'), current_date - 60);
insert into public.members (id, company_id, full_name, role, active) values
  (t.id('a'), t.id('ca'), 'A Sahip', 'owner', true),
  (t.id('b'), t.id('cb'), 'B Sahip', 'owner', true);
insert into public.company_settings (company_id, name) values (t.id('ca'), 'Firma A'), (t.id('cb'), 'Firma B');

-- ---------------------------------------------------------------------------
-- Suzgec
-- ---------------------------------------------------------------------------
select is(app.scrub_text('Müşteri "Ayşe Yılmaz" bulunamadı'), 'Müşteri … bulunamadı', '1: çift tırnak');
select is(app.scrub_text('name = ''Ahmet'' yok'), 'name = … yok', '2: tek tırnak');
select is(app.scrub_text('Can''t find it'), 'Can''t find it', '3: kesme işareti metni bozmaz');
select is(app.scrub_text('yarım "Ayşe Yıl'), 'yarım …', '4: kapanmayan tırnak');
select is(app.scrub_text('mail ali.veli@ornek.com.tr hata'), 'mail … hata', '5: e-posta');
select is(app.scrub_text('tel 0555 123 45 67 ve 42 kaldı'), 'tel … ve 42 kaldı', '6: 3+ haneli sayı, boşluklu telefon');
select is(app.scrub_text('id 3f2504e0-4f89-11d3-9a0c-0305e82c3301 yok'), 'id … yok', '7: uuid');
select is(app.scrub_text('GET /rest/v1/customers?name=eq.Ayşe&limit=1 failed'),
  'GET /rest/v1/customers?… failed', '8: URL sorgusu');
select is(app.scrub_text('jwt eyJhbGciOiJ.eyJzdWIiOiI.SflKxwRJ bad'), 'jwt … bad', '9: JWT');
select is(app.scrub_text('Authorization: Bearer abc.def-ghi'), 'Authorization: Bearer …', '10: bearer');
select is(app.scrub_text('token=abc123 refresh_token: zzz'), 'token=… refresh_token: …', '11: anahtar=değer');
select is(app.scrub_text('Key (name)=(Ayşe Yılmaz) already exists'), 'Key (name)=(…) already exists',
  '12: Postgres ayrıntısı');
select is(
  app.scrub_stack(E'TypeError: "Ayşe" 05551234567\n    at save (https://panel.example/assets/index-Ab1.js?v=ali@x.com:120:15)\n    at /src/views/A.vue:7:3\n    at <anonymous>'),
  E'index-Ab1.js:120\nA.vue:7', '13: yığında yalnız dosya + satır');
select is(app.scrub_route('/orders/3f2504e0-4f89-11d3-9a0c-0305e82c3301/measure?q=Ayşe#x'), '/orders/:id/measure',
  '14: rota kalıbı');
select is(app.scrub_route('/customers/42/Ayşe%20Y'), '/customers/:id/…', '15: tanınmayan parça atılır');

-- ---------------------------------------------------------------------------
-- Bildirim
-- ---------------------------------------------------------------------------
select t.as('a');
select lives_ok($$select t.report('x')$$, '16: kapalıyken hata dönmez');
select t.server();
select is((select count(*)::int from public.client_errors), 0, '17: kapalıyken sıfır satır');
update app.log_settings set enabled = true;

select t.as('a');
select public.report_client_error('panel', '1.0.23 (24)', 'TypeError',
  'Kayıt "Ayşe" 05551234567 ' || repeat('uzun ', 100), E'at f (a.js:1:2)', '/orders/42');
select public.report_client_error('panel', '1.0.23 (24)', 'TypeError',
  'Kayıt "Fatma" 05550000000 ' || repeat('uzun ', 100), E'at f (a.js:9:2)', '/orders/43');
select t.server();
select is(
  (select count(*) || ',' || max(count) || ',' || max(length(message)) || ',' || max(route) || ',' || max(version)
   from public.client_errors),
  '1,2,300,/orders/:id,1.0.23 (24)', '18: aynı parmak izi tek satırda sayılır; sınırlar');
select is((select count(*)::int from public.client_errors where to_jsonb(client_errors)::text ~ '(Ayşe|Fatma|0555)'),
  0, '19: kişisel veri tabloya girmez');

select t.as('b');
select t.report('Kayıt "x" … ayrı firma', 'Error');
select t.server();
select is((select count(*)::int from public.client_errors where company_id = t.id('cb')), 1,
  '20: salt okunur firmanın hatası da yazılır');

select t.as('n');
select lives_ok($$select t.report('üye değil')$$, '21: üyesiz çağrı sessiz');
select t.as('a');
select lives_ok($$select public.report_client_error('server', '1', 'x', 'sahte sunucu', null, null)$$,
  '22: geçersiz kaynak sessiz');
select t.server();
select is((select count(*)::int from public.client_errors where message in ('üye değil', 'sahte sunucu')), 0,
  '23: ikisi de yazılmaz');

-- saatlik sinir: a su ana kadar 2 bildirim; 28 tane daha kabul, sonrasi duser
select t.as('a');
select t.report('sınır') from generate_series(1, 40);
select t.server();
select is((select count from public.client_errors where message = 'sınır'), 28, '24: üye başına saatte 30');

select t.as('a');
select throws_ok($$select public.admin_errors_list()$$, 'PY403', 'forbidden', '25: firma üyesi okuyamaz');
select throws_ok($$select public.admin_error_resolve(1)$$, 'PY403', 'forbidden', '26: çözüldü işaretleyemez');
select throws_ok($$select count(*) from public.client_errors$$, '42501', null, '27: doğrudan okuma yok');
select t.server();

select t.as('y');
select is(
  (select (r ->> 'total') || ',' || (r ->> 'enabled') || ',' || jsonb_array_length(r -> 'kinds')
   from (select public.admin_errors_list() r) x), '3,true,2', '28: yönetici listesi');
select is((public.admin_errors_list(t.id('cb'), 'Error', 'panel') ->> 'total')::int, 1, '29: süzgeçler');
select public.admin_error_resolve((public.admin_errors_list(t.id('cb')) -> 'items' -> 0 ->> 'id')::bigint);
select is((public.admin_errors_list() ->> 'total')::int, 2, '30: çözülen gizlenir');
select t.server();
update app.client_error_rate set n = 0;
select t.as('b');
select t.report('Kayıt "x" … ayrı firma', 'Error');
select t.server();
select is((select (resolved_at is null) || ',' || count from public.client_errors where company_id = t.id('cb')),
  'true,2', '31: aynı hata yeniden gelince geri döner');

-- ---------------------------------------------------------------------------
-- E-posta
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.email_outbox where kind = 'error_alert'), 3,
  '32: parmak izi başına günde 1 e-posta');
select t.as('b');
select t.report('sınır', 'TypeError');
select t.server();
select is((select count(*)::int from public.email_outbox where kind = 'error_alert'), 3,
  '33: parmak izi firma fark etmeden bir kez');
select vault.create_secret('test-anahtari', 'resend_api_key');
select vault.create_secret('yonetici@ornek.com', 'admin_notify_email');
update app.client_error_rate set n = 0;
select t.as('a');
select t.report('harf ' || chr(64 + g), 'Error') from generate_series(1, 12) g;
select t.server();
select is((select count(*)::int from public.email_outbox where kind = 'error_alert'), 10, '34: günde en fazla 10');
select is(
  (select (body ->> 'subject') || '|' || ((body ->> 'text') like '%Firma: Firma A%')
          || '|' || ((body ->> 'text') like '%/admin/logs?tab=errors%')
   from (select convert_from(q.body, 'UTF8')::jsonb as body from net.http_request_queue q
         order by q.id desc limit 1) x),
  'Hata kaydı: Error|true|true', '35: e-posta konu, firma adı, bağlantı');
select is((select count(*)::int from public.email_outbox where kind = 'error_alert' and message_id is not null), 0,
  '36: hata e-postasında message_id boş');

-- ---------------------------------------------------------------------------
-- Sunucu hatalari
-- ---------------------------------------------------------------------------
insert into cron.job_run_details (jobid, runid, job_pid, database, username, command, status, return_message, start_time, end_time)
values ((select jobid from cron.job where jobname = 'purge-logs'), 9000000001, 1, 'postgres', 'postgres', 'x', 'failed',
  'ERROR: Key (email)=(ali@ornek.com) duplicate', now() - interval '2 minutes', now() - interval '1 minute');
update public.email_outbox set failed_at = now() - interval '1 minute', last_error = 'http_429'
where id = (select id from public.email_outbox where kind = 'error_alert' order by id limit 1);
select app.collect_server_errors(now());
select is(
  (select count(*) || ',' || min(message) from public.client_errors where source = 'server'),
  '1,purge-logs: ERROR: Key (email)=(…) duplicate',
  '37: başarısız iş süzülerek yazılır; hata e-postasının başarısızlığı yeni hata üretmez');
select app.collect_server_errors(now());
select is((select sum(count)::int from public.client_errors where source = 'server'), 1, '38: aynı kayıt iki kez sayılmaz');
select is(
  (select (company_id is null)::text from public.client_errors where source = 'server'), 'true', '39: firma boş');
select is((select schedule from cron.job where jobname = 'collect-server-errors'), '*/15 * * * *', '40: 15 dakikalık iş');

-- ---------------------------------------------------------------------------
-- Saklama ve hesap silme
-- ---------------------------------------------------------------------------
update public.client_errors set last_at = now() - interval '91 days' where company_id = t.id('cb');
select app.purge_logs();
select is((select count(*)::int from public.client_errors where company_id = t.id('cb')), 0, '41: 90 gün');

select t.as('a');
select public.request_account_deletion();
select t.server();
update public.account_deletion_requests set delete_after = app.istanbul_today() - 1
where company_id = t.id('ca') and status = 'pending';
select cmp_ok((select count(*)::int from public.client_errors where company_id = t.id('ca')), '>', 0,
  '42: silmeden önce hata kaydı var');
select lives_ok(
  format($$select app.complete_account_deletion(%L, null)$$,
    (select id from public.account_deletion_requests where company_id = t.id('ca') and status = 'pending')),
  '43: hesap silme çalışır');
select is((select count(*)::int from public.client_errors where company_id = t.id('ca')), 0,
  '44: hata kaydı silinir');
select is((select count(*)::int from app.client_error_rate where member_id = t.id('a')), 0, '45: sayaç silinir');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'app' and (p.proname like 'scrub\_%' or p.proname in
     ('record_error', 'queue_error_alert', 'collect_server_errors'))
     and has_function_privilege('authenticated', p.oid, 'execute')),
  0, '46: authenticated hata yardımcılarını çağıramaz');

select * from finish();
rollback;
