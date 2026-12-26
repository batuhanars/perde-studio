-- Web Destek + Duyuru DT1 pgTAP. Contract: contracts/WEB_DESTEK_CONTRACT.md §1.6.
-- Uzak veritabaninda kosmak PM'in isi. Gercek gonderim olmaz: pg_net istegi commit'ten sonra gider, dosya
-- rollback ile biter. Yanitlar net._http_response'a sahte satirla yazilir. Sirlar uydurmadir.
begin;

create extension if not exists pgtap with schema extensions;

select plan(106);

-- Firmalar: a (aktif; sahip + calisan + pasif), b (suresi dolmus), x (silinmis). y: sistem yoneticisi.
create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5('dt.' || p)::uuid $$;
grant execute on function t.id(text) to authenticated, anon;
-- Oturum degistirme: authenticated + kullanici.
create function t.as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;

-- Temiz baslangic (yalniz bu islemde): baska firmalar ve sirlar sonuclari etkilemesin.
delete from vault.secrets where name in ('resend_api_key', 'admin_notify_email', 'resend_api_url');
update public.support_requests set status = 'closed' where status <> 'closed';
update public.email_outbox set failed_at = now() where sent_at is null and failed_at is null;
update public.companies set deleted_at = now() where deleted_at is null;

insert into auth.users (id, email, aud, role)
select t.id(k), k || '@ornek.com', 'authenticated', 'authenticated'
from unnest(array['a', 'staff', 'off', 'b', 'x', 'y']) k;
insert into public.system_admins (user_id) values (t.id('y'));
insert into public.companies (id, subscription_ends_on, deleted_at) values
  (t.id('ca'), current_date + 30, null),
  (t.id('cb'), current_date - 60, null),
  (t.id('cx'), current_date + 30, now());
insert into public.members (id, company_id, full_name, phone, role, active) values
  (t.id('a'), t.id('ca'), 'A Sahip', '05550000000', 'owner', true),
  (t.id('staff'), t.id('ca'), 'A Çalışan', null, 'staff', true),
  (t.id('off'), t.id('ca'), 'A Pasif', null, 'staff', false),
  (t.id('b'), t.id('cb'), 'B Sahip', null, 'owner', true),
  (t.id('x'), t.id('cx'), 'X Sahip', null, 'owner', true);
insert into public.company_settings (company_id, name) values
  (t.id('ca'), 'Perde <A> & "Oğulları"'), (t.id('cb'), 'Firma B'), (t.id('cx'), 'Firma X');

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;

-- ---------------------------------------------------------------------------
-- Yetki: tablolar, sema erisimi, fonksiyonlar
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int
   from unnest(array['support_requests', 'support_messages', 'email_outbox', 'announcements']) tb,
        unnest(array['anon', 'authenticated']) r
   where has_table_privilege(r, 'public.' || tb, 'select,insert,update,delete')),
  0, '1: anon/authenticated yeni tablolara dokunamaz');
select is(
  (select count(*)::int from pg_class
   where oid in ('public.support_requests'::regclass, 'public.support_messages'::regclass,
                 'public.email_outbox'::regclass, 'public.announcements'::regclass) and relrowsecurity),
  4, '2: RLS açık');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app') and has_function_privilege('anon', p.oid, 'execute')),
  0, '3: anon public/app fonksiyonu çağıramaz');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'app' and p.proname in ('email_html', 'support_email', 'secret', 'send_outbox_email',
     'process_email_outbox', 'queue_support_email', 'support_limit', 'generate_notifications')
     and has_function_privilege('authenticated', p.oid, 'execute')),
  0, '4: authenticated app e-posta/sır yardımcılarını çağıramaz');
select is(
  (select count(*)::int from unnest(array['anon', 'authenticated']) r
   where has_schema_privilege(r, 'vault', 'usage')
      or has_table_privilege(r, 'vault.decrypted_secrets', 'select')
      or has_table_privilege(r, 'vault.secrets', 'select')),
  0, '5: vault istemciye kapalı');
-- net semasi: platform (supabase_admin) anon/authenticated'a acar, geri alinamaz. Istemcinin oraya giden tek yolu
-- API'nin gosterdigi public fonksiyonlaridir: hicbiri net/vault/sir yardimcisina dokunmaz.
select is(
  (select coalesce(string_agg(p.proname, ','), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosrc ~* '(\mnet\.|\mvault\.|app\.secret)'
     and has_function_privilege('authenticated', p.oid, 'execute')),
  '', '6: public RPC''lerin hiçbiri net ya da vault''a dokunmaz');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app')
     and (p.proname like '%support%' or p.proname like '%announce%' or p.proname in
          ('secret', 'send_outbox_email', 'process_email_outbox', 'require_system_admin'))
     and p.prolang <> (select oid from pg_language where lanname = 'sql')
     and not (p.prosecdef and p.proconfig @> array['search_path=""'])),
  0, '7: yeni fonksiyonlar security definer + boş search_path');

set local role anon;
select throws_ok($$select public.support_list()$$, '42501', null, '8: anon support_list çağıramaz');
select throws_ok($$select public.admin_announce('Başlık', 'Metin metin')$$, '42501', null, '9: anon duyuramaz');
reset role;

select t.as('off');
select throws_ok($$select public.support_create('panel', 'Konu', 'İçerik metni')$$, 'PY403', null, '10: pasif üye açamaz');
select throws_ok($$select public.support_list()$$, 'PY403', null, '11: pasif üye listeyemez');
select t.as('a');
select throws_ok($$select public.admin_support_list('open')$$, 'PY403', null, '12: yönetici olmayan liste alamaz');
select throws_ok($$select public.admin_support_waiting_count()$$, 'PY403', null, '13: ... sayaç');
select throws_ok(format('select public.admin_support_get(%L)', t.id('yok')), 'PY403', null, '14: ... talep');
select throws_ok(format('select public.admin_support_reply(%L, %L)', t.id('yok'), 'cevap metni'), 'PY403', null, '15: ... cevap');
select throws_ok(format('select public.admin_support_close(%L)', t.id('yok')), 'PY403', null, '16: ... kapatma');
select throws_ok($$select public.admin_announce('Başlık', 'Metin metin')$$, 'PY403', null, '17: ... duyuru');
select throws_ok($$select public.admin_announcements()$$, 'PY403', null, '18: ... duyuru listesi');
select throws_ok(format('select public.admin_announcement_delete(%L)', t.id('yok')), 'PY403', null, '19: ... duyuru silme');

-- ---------------------------------------------------------------------------
-- Doğrulama + anahtarsız çalışma
-- ---------------------------------------------------------------------------
select throws_ok($$select public.support_create('other_x', 'Konu', 'İçerik metni')$$, 'PY422', null, '20: kategori');
select throws_ok($$select public.support_create('panel', '  ab  ', 'İçerik metni')$$, 'PY422', null, '21: konu kısa');
select throws_ok($$select public.support_create('panel', repeat('k', 121), 'İçerik metni')$$, 'PY422', null, '22: konu uzun');
select throws_ok($$select public.support_create('panel', 'Konu', E' \n abcd \n ')$$, 'PY422', null, '23: içerik kısa');
select throws_ok($$select public.support_create('panel', 'Konu', repeat('i', 5001))$$, 'PY422', null, '24: içerik uzun');

insert into ids select 'r1', public.support_create(
  'tablet', E'  Ölçü <ekranı> & "açılmıyor"\n ', E'  <script>alert(1)</script>\r\nikinci ''satır''  ');
reset role;
select is((select subject || '|' || status || '|' || category from public.support_requests where id = (select v from ids where k = 'r1')),
  'Ölçü <ekranı> & "açılmıyor"|waiting|tablet', '25: konu kırpılır, tek satır, durum waiting');
select is((select body from public.support_messages where request_id = (select v from ids where k = 'r1')),
  E'<script>alert(1)</script>\nikinci ''satır''', '26: içerik kırpılır, satır sonu korunur');
select is((select o.kind || '|' || o.attempts || '|' || (o.net_request_id is null) || '|' || (o.sent_at is null and o.failed_at is null)
           from public.email_outbox o join public.support_messages m on m.id = o.message_id
           where m.request_id = (select v from ids where k = 'r1')),
  'support_admin|0|true|true', '27: anahtar yokken satır bekler, deneme sayılmaz');
select app.process_email_outbox(now() + interval '2 days');
select is((select count(*)::int from public.email_outbox where attempts = 0 and failed_at is null and sent_at is null),
  1, '28: anahtarsız bekleyen satırın süresi dolmaz');

-- ---------------------------------------------------------------------------
-- Gönderim isteği: yöneticiye
-- ---------------------------------------------------------------------------
select vault.create_secret('test-anahtar-uydurma', 'resend_api_key');
select app.process_email_outbox(now() + interval '2 days');
select is((select count(*)::int from public.email_outbox where attempts = 0 and sent_at is null), 1,
  '29: yönetici adresi yokken de bekler');
select vault.create_secret('yonetici.deneme@ornek.com', 'admin_notify_email');
select app.process_email_outbox(now() + interval '2 days');

create function t.outbox(p_request text) returns setof public.email_outbox language sql as $$
  select o.* from public.email_outbox o join public.support_messages m on m.id = o.message_id
  where m.request_id = (select v from ids where k = p_request) order by m.created_at
$$;
create temp view queued as
  select q.id, q.url, q.headers, convert_from(q.body, 'UTF8')::jsonb as body from net.http_request_queue q;

select is((select attempts from t.outbox('r1')), 1, '30: anahtar gelince gönderilir');
select is((select q.url || '|' || (q.headers ->> 'Authorization') || '|' || (q.headers ->> 'Idempotency-Key' = o.id::text)
           from queued q, t.outbox('r1') o where q.id = o.net_request_id),
  'https://api.resend.com/emails|Bearer test-anahtar-uydurma|true', '31: adres, yetki, Idempotency-Key = outbox kimliği');
select is((select (q.body ->> 'from') || '|' || (q.body -> 'to' ->> 0) || '|' || (q.body ->> 'subject')
           from queued q, t.outbox('r1') o, public.support_requests r
           where q.id = o.net_request_id and r.id = (select v from ids where k = 'r1')),
  'Perde Studio <bildirim@perdestudio.com.tr>|yonetici.deneme@ornek.com|Destek talebi #'
    || (select no from public.support_requests where id = (select v from ids where k = 'r1'))
    || ': Ölçü <ekranı> & "açılmıyor"', '32: gönderen, alıcı, konu');
select ok((select (q.body ->> 'html') !~ '<script>' and (q.body ->> 'html') ~ '&lt;script&gt;alert\(1\)&lt;/script&gt;<br>ikinci &#39;satır&#39;'
           from queued q, t.outbox('r1') o where q.id = o.net_request_id), '33: metin kaçırılır, satır sonu <br>');
select ok((select (q.body ->> 'html') ~ 'Perde &lt;A&gt; &amp; &quot;Oğulları&quot;' and (q.body ->> 'html') ~ 'Ölçü &lt;ekranı&gt; &amp; &quot;'
                  and (q.body ->> 'html') ~ 'Tablet uygulaması'
           from queued q, t.outbox('r1') o where q.id = o.net_request_id), '34: firma, konu, kategori kaçışlı');
select ok((select position('/admin/support/' || (select v from ids where k = 'r1') in q.body ->> 'html') > 0
                  and (q.body ->> 'text') ~ 'Talebi Aç: https://panel.perdestudio.com.tr/admin/support/'
                  and (q.body ->> 'text') ~ '<script>alert\(1\)</script>'
           from queued q, t.outbox('r1') o where q.id = o.net_request_id), '35: düğme adresi ve düz metin karşılığı');

-- ---------------------------------------------------------------------------
-- Kuyruk durumları
-- ---------------------------------------------------------------------------
select app.process_email_outbox(now() + interval '2 days 1 minute');
select is((select attempts || '|' || (last_error is null) from t.outbox('r1')), '1|true', '36: yanıt beklenirken dokunulmaz');
-- 500: hata kodu yazılır, 2 dk sonra yeniden
insert into net._http_response (id, status_code, content, timed_out)
  select net_request_id, 500, 'gizli@ornek.com', false from t.outbox('r1');
select app.process_email_outbox(now() + interval '2 days 2 minutes');
select is((select last_error || '|' || (net_request_id is null) || '|' || (next_attempt_at = now() + interval '2 days 4 minutes') from t.outbox('r1')),
  'http_500|true|true', '37: hata: yalnız kod yazılır, artan aralık');
select app.process_email_outbox(now() + interval '2 days 3 minutes');
select is((select attempts from t.outbox('r1')), 1, '38: aralık dolmadan denenmez');
select app.process_email_outbox(now() + interval '2 days 4 minutes');
select is((select attempts || '|' || (net_request_id is not null) from t.outbox('r1')), '2|true', '39: aralık dolunca yeniden');
-- 5 dakikada yanıt yok
select app.process_email_outbox(now() + interval '2 days 10 minutes');
select is((select last_error || '|' || attempts from t.outbox('r1')), 'no_response|2', '40: 5 dakikada yanıt yok');
select app.process_email_outbox(now() + interval '2 days 14 minutes');
select is((select attempts from t.outbox('r1')), 3, '41: üçüncü deneme (4 dk sonra)');
insert into net._http_response (id, status_code, timed_out) select net_request_id, null, true from t.outbox('r1');
select app.process_email_outbox(now() + interval '2 days 15 minutes');
select is((select last_error from t.outbox('r1')), 'timeout', '42: zaman aşımı');
select app.process_email_outbox(now() + interval '2 days 23 minutes');
insert into net._http_response (id, status_code, timed_out) select net_request_id, 200, false from t.outbox('r1');
select app.process_email_outbox(now() + interval '2 days 24 minutes');
select is((select attempts || '|' || (sent_at is not null) || '|' || (failed_at is null) || '|' || (last_error is null) from t.outbox('r1')),
  '4|true|true|true', '43: 2xx: gitti');

-- ---------------------------------------------------------------------------
-- Süresi dolmuş firma, anında gönderim, 23 saat
-- ---------------------------------------------------------------------------
select t.as('b');
insert into ids select 'rb', public.support_create('billing', 'Ödeme sorusu', 'Aboneliğim bitti, ne yapayım?');
reset role;
select is((select attempts || '|' || (net_request_id is not null) from t.outbox('rb')), '1|true',
  '44: süresi dolmuş firma açar; istek aynı işlemde kuyruğa girer');
select app.process_email_outbox(now() + interval '23 hours 1 minute');
select is((select (failed_at is not null) || '|' || (sent_at is null) || '|' || last_error from t.outbox('rb')),
  'true|true|no_response', '45: 23 saatte gitmeyen failed');

-- ---------------------------------------------------------------------------
-- Gönderim hatası mesajı geri almaz
-- ---------------------------------------------------------------------------
create function t.boom() returns trigger language plpgsql as $$ begin raise exception 'patladi gizli@ornek.com'; end $$;
create trigger boom before update of net_request_id on public.email_outbox
  for each row when (new.net_request_id is not null) execute function t.boom();
select t.as('a');
insert into ids select 'r2', public.support_create('other', 'Hata denemesi', 'Gönderim patlasa da yazılır');
reset role;
drop trigger boom on public.email_outbox;
select is((select count(*)::int from public.support_messages where request_id = (select v from ids where k = 'r2')), 1,
  '46: gönderim hatası mesajı geri almaz');
select is((select last_error || '|' || attempts || '|' || (net_request_id is null) from t.outbox('r2')),
  'send_error|1|true', '47: hata metni değil kısa kod');

-- ---------------------------------------------------------------------------
-- Firma yalnız kendi talebini görür; çalışan firmanınkini görür
-- ---------------------------------------------------------------------------
select t.as('b');
select throws_ok(format('select public.support_get(%L)', (select v from ids where k = 'r1')), 'PY404', null, '48: başkasının talebi 404');
select throws_ok(format('select public.support_reply(%L, %L)', (select v from ids where k = 'r1'), 'merhaba'), 'PY404', null, '49: cevap 404');
select throws_ok(format('select public.support_close(%L)', (select v from ids where k = 'r1')), 'PY404', null, '50: kapatma 404');
select throws_ok(format('select public.support_mark_seen(%L)', (select v from ids where k = 'r1')), 'PY404', null, '51: görüldü 404');
select is(jsonb_array_length(public.support_list()), 1, '52: B yalnız kendininkini listeler');
select t.as('staff');
select is(jsonb_array_length(public.support_list()), 2, '53: çalışan firmanın taleplerini görür');
select is(public.support_get((select v from ids where k = 'r1')) -> 'messages' -> 0 ->> 'author', 'customer', '54: yazışma');

-- ---------------------------------------------------------------------------
-- Yönetici: liste, ayrıntı, cevap
-- ---------------------------------------------------------------------------
reset role;
update public.support_requests set last_message_at = now() - interval '3 hours' where id = (select v from ids where k = 'rb');
update public.support_requests set last_message_at = now() - interval '2 hours' where id = (select v from ids where k = 'r1');
insert into public.client_devices (member_id, company_id, client_id, app_version, app_build, os_version, device_model, last_seen_at) values
  (t.id('a'), t.id('ca'), t.id('d1'), '1.0.20', 21, '14', 'eski', now() - interval '9 days'),
  (t.id('staff'), t.id('ca'), t.id('d2'), '1.0.22', 23, '14', 'samsung SM-X210', now() - interval '1 day');
select t.as('y');
select is(public.admin_support_waiting_count(), 3, '55: bekleyen sayısı');
select is((select string_agg(e ->> 'company_id', ',') from jsonb_array_elements(public.admin_support_list('open') -> 'items') e),
  concat_ws(',', t.id('cb'), t.id('ca'), t.id('ca')), '56: bekleyenler en eski üstte');
select is(public.admin_support_list('open', 2) ->> 'total' || '|' || jsonb_array_length(public.admin_support_list('open', 2) -> 'items'),
  '3|0', '57: sayfalama');
select throws_ok($$select public.admin_support_list('bekleyen')$$, 'PY422', null, '58: bilinmeyen süzgeç');
-- Gelen kutusu (DG): özet, sekme sayıları, arama.
select is((select bool_and((e ->> 'message_count')::int >= 1 and e ->> 'last_author' in ('customer', 'admin') and length(e ->> 'last_body') between 1 and 200)
  from jsonb_array_elements(public.admin_support_list('all') -> 'items') e), true, 'DG1: son ileti ve sayı her satırda');
select is((select (j -> 'counts' ->> 'open')::int + (j -> 'counts' ->> 'answered')::int + (j -> 'counts' ->> 'closed')::int
  from public.admin_support_list('open') j), (public.admin_support_list('all') ->> 'total')::int, 'DG2: sekme sayıları toplamı');
select is(public.admin_support_list('open') -> 'counts' ->> 'open', '3', 'DG3: bekleyen sayısı');
select is(public.admin_support_list('all', 1, 'zzyokzz') ->> 'total', '0', 'DG4: eşleşmeyen arama boş');
select is(public.admin_support_list('all', 1, 'zzyokzz') -> 'counts' ->> 'all', '0', 'DG5: sayılar aramaya uyar');
select is((select bool_or(e ->> 'id' = (select v::text from ids where k = 'r1'))
  from jsonb_array_elements(public.admin_support_list('all', 1,
    '#' || (public.admin_support_get((select v from ids where k = 'r1')) ->> 'no')) -> 'items') e), true, 'DG6: numarayla bulunur');
select is((select bool_or(e ->> 'id' = (select v::text from ids where k = 'r1'))
  from jsonb_array_elements(public.admin_support_list('all', 1,
    upper(public.admin_support_get((select v from ids where k = 'r1')) -> 'messages' -> 0 ->> 'body')) -> 'items') e), true,
  'DG7: ileti metniyle bulunur');
reset role;
select is(app.fold_tr('IĞDIR İstanbul Çağrı ŞÜKÖ'), 'igdir istanbul cagri suko', 'DG8: Türkçe katlama');
select t.as('a');
select throws_ok($$select public.admin_support_list('all', 1, 'a')$$, 'PY403', null, 'DG9: yönetici olmayan arayamaz');
select t.as('y');
select is(
  (select (j -> 'company' ->> 'owner_email') || '|' || (j -> 'company' ->> 'owner_phone') || '|' || (j -> 'company' ->> 'account_state')
          || '|' || (j -> 'device' ->> 'app_version') || '|' || (j -> 'device' ->> 'device_model')
          || '|' || (j ->> 'member_name') || '|' || (j -> 'messages' -> 0 ->> 'email_status')
   from public.admin_support_get((select v from ids where k = 'r1')) j),
  'a@ornek.com|05550000000|active|1.0.22|samsung SM-X210|A Sahip|sent', '59: firma, son cihaz, e-posta gitti');
select is(public.admin_support_get((select v from ids where k = 'rb')) -> 'messages' -> 0 ->> 'email_status', 'failed', '60: gönderilemedi');
select is(public.admin_support_get((select v from ids where k = 'r2')) -> 'messages' -> 0 ->> 'email_status', 'pending', '61: bekliyor');
select throws_ok(format('select public.admin_support_reply(%L, %L)', t.id('yok'), 'cevap metni'), 'PY404', null, '62: olmayan talep');

reset role;
delete from realtime.messages;
select t.as('y');
insert into ids select 'm-admin', public.admin_support_reply((select v from ids where k = 'r1'), E'Merhaba <b>A</b>,\nbakıyoruz.');
reset role;
select is((select status from public.support_requests where id = (select v from ids where k = 'r1')), 'answered', '63: cevaplandı');
select is((select member_id || '|' || title || '|' || body from public.notifications where ref_id = (select v from ids where k = 'r1')),
  t.id('a') || '|Destek talebiniz cevaplandı|Ölçü <ekranı> & "açılmıyor"', '64: bildirim talebi açana');
select is((select count(*)::int from realtime.messages where topic = 'company:' || t.id('ca')::text and payload ->> 'kind' = 'notice'),
  1, '65: firma kanalına sinyal');
select ok((select (q.body -> 'to' ->> 0) = 'a@ornek.com'
              and (q.body ->> 'subject') like 'Destek talebiniz cevaplandı (#%)'
              and (q.body ->> 'html') ~ 'Merhaba &lt;b&gt;A&lt;/b&gt;,<br>bakıyoruz\.'
              and position('/support/' || (select v from ids where k = 'r1') in q.body ->> 'html') > 0
              and (q.body ->> 'html') !~ '/admin/'
              and (q.body ->> 'text') ~ 'Bu e-postaya yazılan cevaplar bize ulaşmaz, lütfen panelden cevaplayın\.'
           from public.email_outbox o join queued q on q.id = o.net_request_id
           where o.message_id = (select v from ids where k = 'm-admin') and o.kind = 'support_reply'),
  '66: cevap e-postası');

-- Bildirim tekilliği
update public.notifications set created_at = now() - interval '1 day' where ref_id = (select v from ids where k = 'r1');
select t.as('y');
select public.admin_support_reply((select v from ids where k = 'r1'), 'İkinci cevap burada.');
reset role;
select is((select count(*)::int || '|' || bool_and(created_at > now() - interval '1 minute') from public.notifications
           where ref_id = (select v from ids where k = 'r1')), '1|true', '67: okunmamışken ikinci satır açılmaz, üste çıkar');
select t.as('staff');
select public.support_get((select v from ids where k = 'r1'));
select public.support_mark_seen((select v from ids where k = 'r1'));
select t.as('a');
select public.support_get((select v from ids where k = 'r1'));
select is((public.notifications_list() ->> 'unread_count') || '|' || (public.notifications_list() -> 'items' -> 0 ->> 'ref_id'),
  '1|' || (select v from ids where k = 'r1'), '68: support_get okundu yapmaz; listede ref_id');
select is(public.support_mark_seen((select v from ids where k = 'r1')), 0, '69: support_mark_seen okundu yapar');
select t.as('y');
select public.admin_support_reply((select v from ids where k = 'r1'), 'Üçüncü cevap burada.');
reset role;
select is((select count(*)::int || '|' || bool_and(read_at is null) from public.notifications where ref_id = (select v from ids where k = 'r1')),
  '1|true', '70: aynı gün okunmuş satır yeniden okunmamış olur');

-- ---------------------------------------------------------------------------
-- Durum geçişleri
-- ---------------------------------------------------------------------------
select t.as('a');
select public.support_close((select v from ids where k = 'r1'));
select is(public.support_get((select v from ids where k = 'r1')) ->> 'status', 'closed', '71: firma kapatır');
select public.support_reply((select v from ids where k = 'r1'), 'Sorun devam ediyor.');
select is((select (j ->> 'status') || '|' || (j ->> 'closed_at' is null) from public.support_get((select v from ids where k = 'r1')) j),
  'waiting|true', '72: yazınca yeniden açılır');
select t.as('y');
select public.admin_support_close((select v from ids where k = 'r1'));
select is(public.admin_support_get((select v from ids where k = 'r1')) ->> 'status', 'closed', '73: yönetici kapatır');
select is((select e ->> 'status' from jsonb_array_elements(public.admin_support_list('all') -> 'items') with ordinality x(e, n)
           order by n desc limit 1), 'closed', '74: hepsinde bekleyenler önce');

-- ---------------------------------------------------------------------------
-- Cevap uzunluğu: 1–5000 (iki taraf); yeni talep 5–5000 kalır
-- ---------------------------------------------------------------------------
select t.as('a');
select lives_ok(format('select public.support_reply(%L, %L)', (select v from ids where k = 'r1'), ' e '), '94: firma tek karakter yazar');
select throws_ok(format('select public.support_reply(%L, %L)', (select v from ids where k = 'r1'), E' \n '), 'PY422', null, '95: boş cevap');
select t.as('y');
select lives_ok(format('select public.admin_support_reply(%L, %L)', (select v from ids where k = 'r1'), 'O'), '96: yönetici tek karakter yazar');
select throws_ok(format('select public.admin_support_reply(%L, %L)', (select v from ids where k = 'r1'), repeat('a', 5001)), 'PY422', null,
  '97: cevap üst sınırı');
reset role;
delete from public.support_messages where body in ('e', 'O');
update public.support_requests set status = 'closed' where id = (select v from ids where k = 'r1');

-- ---------------------------------------------------------------------------
-- Sınırlar (firma başına)
-- ---------------------------------------------------------------------------
select t.as('staff');
select public.support_create('other', 'Konu ' || i, 'İçerik metni') from generate_series(1, 8) i;
select throws_ok($$select public.support_create('other', 'On birinci', 'İçerik metni')$$, 'PY429', null, '75: 24 saatte 10 talep');
select t.as('b');
select lives_ok($$select public.support_create('other', 'B ikinci', 'İçerik metni')$$, '76: sınır firma başına');
reset role;
-- A: su an 11 firma mesaji (r1 2 + r2 1 + 8); 30'a tamamla.
insert into public.support_messages (request_id, author, body)
select (select v from ids where k = 'r2'), 'customer', 'dolgu metni' from generate_series(1, 19);
select t.as('a');
select throws_ok(format('select public.support_reply(%L, %L)', (select v from ids where k = 'r2'), 'bir tane daha'), 'PY429', null,
  '77: saatte 30 mesaj');
reset role;
update public.support_messages set created_at = now() - interval '2 hours' where body = 'dolgu metni';
select t.as('a');
select lives_ok(format('select public.support_reply(%L, %L)', (select v from ids where k = 'r2'), 'bir tane daha'), '78: pencere kayar');

-- ---------------------------------------------------------------------------
-- Duyuru
-- ---------------------------------------------------------------------------
reset role;
delete from realtime.messages;
select t.as('y');
select throws_ok($$select public.admin_announce('ab', 'Metin metin')$$, 'PY422', null, '79: başlık kısa');
select throws_ok($$select public.admin_announce('Başlık', repeat('m', 1001))$$, 'PY422', null, '80: metin uzun');
select is(public.admin_announce('Bakım <duyurusu>', E'Bu gece 23:00\'te kısa bakım.'), 2, '81: silinmemiş firmaların aktif sahipleri');
select is((select (e ->> 'title') || '|' || (e ->> 'recipient_count') from jsonb_array_elements(public.admin_announcements()) e limit 1),
  'Bakım <duyurusu>|2', '82: liste');
reset role;
select is((select string_agg(member_id::text, ',' order by member_id) from public.notifications where kind = 'announcement'
           and title = 'Bakım <duyurusu>'),
  (select string_agg(u::text, ',' order by u) from unnest(array[t.id('a'), t.id('b')]) u), '83: alıcılar: çalışan, pasif, silinmiş firma yok');
select is((select count(*)::int from realtime.messages where payload ->> 'kind' = 'notice'
           and topic in ('company:' || t.id('ca')::text, 'company:' || t.id('cb')::text)), 2, '84: firma başına sinyal');
select t.as('y');
select public.admin_announce('İkinci duyuru', 'İkinci duyuru metni.');
reset role;
select is((select count(*)::int from public.notifications where kind = 'announcement' and member_id = t.id('a')), 2,
  '85: aynı gün iki duyuru iki bildirim');
select t.as('y');
select public.admin_announcement_delete((select (e ->> 'id')::uuid from jsonb_array_elements(public.admin_announcements()) e
                                         where e ->> 'title' = 'Bakım <duyurusu>'));
select throws_ok(format('select public.admin_announcement_delete(%L)', t.id('yok')), 'PY404', null, '86: olmayan duyuru');
reset role;
select is((select string_agg(distinct title, ',') from public.notifications where kind = 'announcement'
           and member_id in (t.id('a'), t.id('b'))), 'İkinci duyuru', '87: geri al yalnız o duyurunun bildirimlerini siler');

-- Üretici yeni tekillikle çalışır, 30 gün temizliği yeni türleri de siler.
select lives_ok($$select app.generate_notifications(now())$$, '88: generate_notifications yeni hedefle çalışır');
select app.generate_notifications(now() + interval '31 days');
select is((select count(*)::int from public.notifications where kind in ('support_reply', 'announcement')
           and member_id in (t.id('a'), t.id('b'))), 0, '89: 30 gün temizliği');

-- ---------------------------------------------------------------------------
-- Hesap silme: talep, mesaj, kuyruk ve bildirim temizlenir (silme fonksiyonu değişmedi)
-- ---------------------------------------------------------------------------
select t.as('y');
select public.admin_support_reply((select v from ids where k = 'r1'), 'Silmeden önce cevap.');
reset role;
insert into public.account_deletion_requests (id, company_id, requested_by, delete_after)
values (t.id('del'), t.id('ca'), t.id('a'), current_date - 5);
select lives_ok(format('select app.complete_account_deletion(%L, null)', t.id('del')), '90: hesap silinir');
select is((select count(*)::int from public.support_requests where company_id = t.id('ca')), 0, '91: talepler gider');
select is((select count(*)::int from public.support_messages m
           where m.request_id in (select v from ids where k in ('r1', 'r2'))), 0, '92: mesajlar gider');
select is((select count(*)::int from public.email_outbox o
           left join public.support_messages m on m.id = o.message_id
           join public.support_requests r on r.id = m.request_id where r.company_id = t.id('ca'))
        + (select count(*)::int from public.email_outbox where message_id = (select v from ids where k = 'm-admin')),
  0, '93: kuyruk satırları gider');

select * from finish();
rollback;
