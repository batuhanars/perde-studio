-- Duyuru alici secimi ve okundu bilgisi (DS1) pgTAP. Contract: contracts/DUYURU_SECIM_CONTRACT.md.
-- Gercek gonderim olmaz: pg_net istegi commit'ten sonra gider, dosya rollback ile biter.
begin;

create extension if not exists pgtap with schema extensions;

select plan(75);

-- Firmalar: a, b (suresi dolmus), t (deneme), x (silinmis), n (sahibi pasif). y: sistem yoneticisi.
create schema t;
grant usage on schema t to authenticated, anon, service_role;
create function t.id(p text) returns uuid language sql immutable as $$ select md5('ds.' || p)::uuid $$;
grant execute on function t.id(text) to authenticated, anon, service_role;
create function t.as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;

-- Temiz baslangic (yalniz bu islemde).
update public.companies set deleted_at = now() where deleted_at is null;
delete from public.announcements;

insert into auth.users (id, email, aud, role)
select t.id(k), k || '.ds@ornek.com', 'authenticated', 'authenticated'
from unnest(array['a', 'staff', 'b', 'tt', 'x', 'n', 'y']) k;
insert into public.system_admins (user_id) values (t.id('y'));
insert into public.companies (id, subscription_ends_on, deleted_at, is_test) values
  (t.id('ca'), current_date + 30, null, false),
  (t.id('cb'), current_date - 60, null, false),
  (t.id('ct'), current_date + 30, null, true),
  (t.id('cx'), current_date + 30, now(), false),
  (t.id('cn'), current_date + 30, null, false);
insert into public.members (id, company_id, full_name, role, active) values
  (t.id('a'), t.id('ca'), 'Ayşe', 'owner', true),
  (t.id('staff'), t.id('ca'), 'Çalışan', 'staff', true),
  (t.id('b'), t.id('cb'), 'Burak', 'owner', true),
  (t.id('tt'), t.id('ct'), 'Deneme', 'owner', true),
  (t.id('x'), t.id('cx'), 'Silinen', 'owner', true),
  (t.id('n'), t.id('cn'), 'Pasif', 'owner', false);
insert into public.company_settings (company_id, name) values
  (t.id('ca'), 'Aydın Perde'), (t.id('cb'), 'Bulut Perde'), (t.id('ct'), 'Test Perde'),
  (t.id('cx'), 'Eski Perde'), (t.id('cn'), 'Nil Perde');

create function t.sent(p text) returns text language sql security definer as $$
  select coalesce(string_agg(n.member_id_name, ',' order by n.member_id_name), '')
  from (select k as member_id_name from public.notifications x
        join unnest(array['a', 'staff', 'b', 'tt', 'x', 'n']) k on x.member_id = t.id(k)
        where x.ref_id = t.id(p) and x.kind = 'announcement') n
$$;
create function t.kept(p text) returns text language sql security definer as $$
  select coalesce(string_agg(k, ',' order by k), '') from public.announcement_recipients r
  join unnest(array['a', 'staff', 'b', 'tt', 'x', 'n']) k on r.member_id = t.id(k)
  where r.announcement_id = t.id(p)
$$;
create function t.send(p text, p_audience text, p_ids text[] default null) returns jsonb language sql as $$
  select public.admin_announce(t.id(p), 'Yeni özellik', 'Takvim açıldı.', p_audience,
    case when p_ids is null then null else array(select t.id(i) from unnest(p_ids) i) end)
$$;
create function t.row(p text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.admin_announcements()) e where e ->> 'id' = t.id(p)::text
$$;
grant execute on all functions in schema t to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Yetkiler
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select public.admin_announce(t.id('p'), 'Başlık', 'Metin metin', 'all', null) $$,
  '42501', null, 'anon gonderemez');
select throws_ok($$ select public.admin_announcement_recipients(t.id('p')) $$, '42501', null, 'anon okuyanlari goremez');
select throws_ok($$ select public.admin_announcements() $$, '42501', null, 'anon gecmisi goremez');
reset role;
select t.as('a');
select throws_ok($$ select t.send('p', 'all') $$, 'PY403', null, 'duz uye gonderemez');
select throws_ok($$ select public.admin_announce('Başlık', 'Metin metin') $$, 'PY403', null, 'eski imza da');
select throws_ok($$ select public.admin_announcement_recipients(t.id('p')) $$, 'PY403', null, 'okuyanlar duz uyeye kapali');
select throws_ok($$ select public.admin_announcements() $$, 'PY403', null, 'gecmis duz uyeye kapali');
select throws_ok($$ select app.backfill_announcement_recipients() $$, '42501', null, 'doldurma API disi');
select throws_ok($$ select 1 from public.announcement_recipients $$, '42501', null, 'tablo istemciye kapali');
reset role;
select ok((select relrowsecurity from pg_class where oid = 'public.announcement_recipients'::regclass), 'RLS acik');
select is((select count(*)::int from pg_policies where tablename = 'announcement_recipients'), 0, 'politika yok');

-- ---------------------------------------------------------------------------
-- Gecersiz istekler: hicbir sey yazilmaz
-- ---------------------------------------------------------------------------
select t.as('y');
select throws_ok($$ select t.send('bad', null) $$, 'PY422', 'invalid_input', 'tur null');
select throws_ok($$ select t.send('bad', 'some') $$, 'PY422', 'invalid_input', 'bilinmeyen tur');
select throws_ok($$ select t.send('bad', 'only') $$, 'PY422', 'invalid_input', 'only: liste null');
select throws_ok($$ select t.send('bad', 'only', '{}') $$, 'PY422', 'invalid_input', 'only: liste bos');
select throws_ok($$ select t.send('bad', 'except', '{}') $$, 'PY422', 'invalid_input', 'except: liste bos');
select throws_ok($$ select public.admin_announce(t.id('bad'), 'Başlık', 'Metin metin', 'only', array[null]::uuid[]) $$,
  'PY422', 'invalid_input', 'listede null');
select throws_ok($$ select t.send('bad', 'only', '{ca,yok}') $$, 'PY404', 'not_found', 'bilinmeyen firma atlanmaz');
select throws_ok($$ select t.send('bad', 'except', '{cx}') $$, 'PY404', 'not_found', 'silinmis firma hata');
select throws_ok($$ select t.send('bad', 'all', '{ca}') $$, 'PY422', 'invalid_input', 'all listeyle gelirse gonderilmez');
select throws_ok($$ select t.send('bad', 'test', '{ct}') $$, 'PY422', 'invalid_input', 'test listeyle gelmez');
select throws_ok($$ select t.send('bad', 'only', '{ca,cn}') $$, 'PY422', 'company_without_owner',
  'aktif sahibi olmayan secili firma atlanmaz');
select throws_ok($$ select t.send('bad', 'except', '{ca,cb,ct}') $$, 'PY422', 'no_recipients', 'alici sifir');
select throws_ok($$ select public.admin_announce(null, 'Başlık', 'Metin metin', 'all') $$,
  'PY422', 'invalid_input', 'kimlik null');
select throws_ok($$ select public.admin_announce(t.id('bad'), 'ab', 'Metin metin', 'all') $$, 'PY422', null, 'kisa baslik');
reset role;
select is((select count(*)::int from public.announcements), 0, 'hatali istek duyuru birakmaz');
select is((select count(*)::int from public.notifications where ref_id = t.id('bad')), 0, 'bildirim de birakmaz');
select is((select count(*)::int from public.announcement_recipients), 0, 'alici satiri da');

-- ---------------------------------------------------------------------------
-- Dort alici turu + anlik bildirim yolu
-- ---------------------------------------------------------------------------
update public.push_config set secret = 'sir', function_url = 'http://127.0.0.1:9/push';
insert into public.push_subscriptions (endpoint, member_id, p256dh, auth)
values ('https://ornek.test/push/ds', t.id('a'), 'BPanahtar', 'gizli');
insert into public.app_push_devices (token, member_id) values ('fcm-token-ds-ornek-000000', t.id('a'));
create temp table calls as select count(*) as n from net.http_request_queue;

select t.as('y');
select is(t.send('all', 'all'), '{"sent": 3, "repeated": false, "audience": "all"}'::jsonb, 'all: 3 firma');
reset role;
select is(t.sent('all'), 'a,b,tt', 'all: silinmemis firmalarin aktif sahipleri');
select is(t.kept('all'), 'a,b,tt', 'all: alici satirlari');
select is((select count(*) - (select n from calls) from net.http_request_queue), 1::bigint,
  'gonderim basina tek anlik bildirim cagrisi');

set local role service_role;
create temp table claimed as select public.push_claim('sir') as j;
reset role;
select is((select jsonb_array_length(j) from claimed), 1, 'push: yalniz cihazi olanin bildirimi');
select is((select (j -> 0) - 'id' - 'ref_date' from claimed),
  jsonb_build_object('kind', 'announcement', 'order_id', null, 'ref_id', t.id('all'),
    'title', 'Yeni özellik', 'body', 'Takvim açıldı.',
    'devices', jsonb_build_array(jsonb_build_object(
      'endpoint', 'https://ornek.test/push/ds', 'p256dh', 'BPanahtar', 'auth', 'gizli')),
    'app_devices', jsonb_build_array('fcm-token-ds-ornek-000000'),
    'app_title', 'Yeni özellik', 'app_body', 'Takvim açıldı.'),
  'push yuku web ve uygulama alanlariyla ayni');

select t.as('y');
select is(t.send('only', 'only', '{ca,ct,ca}') ->> 'sent', '2', 'only: tekrarlanan kimlik bir sayilir');
select is(t.send('except', 'except', '{ca}') ->> 'sent', '2', 'except');
select is(t.send('test', 'test') ->> 'sent', '1', 'test');
reset role;
select is(t.sent('only'), 'a,tt', 'only: secilenler');
select is(t.sent('except'), 'b,tt', 'except: haric olan almaz');
select is(t.sent('test'), 'tt', 'test: yalniz deneme firmasi');
select is(t.kept('except'), 'b,tt', 'except: alici satirlari');

-- ---------------------------------------------------------------------------
-- Ayni kimlikle tekrar
-- ---------------------------------------------------------------------------
select t.as('y');
select is(t.send('only', 'only', '{ca,ct}'), '{"sent": 2, "repeated": true, "audience": "only"}'::jsonb, 'tekrar: ilk sonuc');
select is(t.send('test', 'all'), '{"sent": 1, "repeated": true, "audience": "test"}'::jsonb,
  'baska turle tekrar da gondermez');
reset role;
select is((select count(*)::int from public.notifications where ref_id in (t.id('only'), t.id('test'))), 3,
  'yeni bildirim yok');

-- ---------------------------------------------------------------------------
-- Okuma yollari
-- ---------------------------------------------------------------------------
create temp table one as select id from public.notifications where ref_id = t.id('all') and member_id = t.id('a');
grant select on one to authenticated;
select t.as('a');
select public.notifications_mark_read(array(select id from one));
reset role;
select is((select string_agg(announcement_id::text, ',') from public.announcement_recipients where read_at is not null),
  t.id('all')::text, 'tek okuma yalniz o duyurunun satirini doldurur');
select t.as('b');
select public.notifications_mark_read();
reset role;
select is((select count(*)::int from public.announcement_recipients
           where member_id = t.id('b') and read_at is not null), 2, 'tumunu okundu');
select is((select count(*)::int from public.announcement_recipients
           where member_id = t.id('tt') and read_at is not null), 0, 'digerleri okunmamis');

select t.as('y');
select is(t.row('all') - 'id' - 'created_at' - 'title' - 'body',
  '{"recipient_count": 3, "audience": "all", "company_count": 3, "read_count": 2, "company_names": null}'::jsonb,
  'gecmis: sayilar');
select is(t.row('only') -> 'company_names', '["Aydın Perde", "Test Perde"]'::jsonb, 'only: adlar');
select is(t.row('except') -> 'company_names', '["Aydın Perde"]'::jsonb, 'except: haric tutulanlarin adlari');
select is(t.row('only') ->> 'read_count', '0', 'kimse okumadiysa 0');
select is((select string_agg((e ->> 'company_name') || ':' || (e ->> 'read'), ', ' order by n)
           from jsonb_array_elements(public.admin_announcement_recipients(t.id('all'))) with ordinality as x(e, n)),
  'Test Perde:false, Aydın Perde:true, Bulut Perde:true', 'okumayan ustte');
select ok((select (e ->> 'read_at') is not null from jsonb_array_elements(
  public.admin_announcement_recipients(t.id('all'))) e where e ->> 'company_id' = t.id('ca')::text), 'ne zaman');
select throws_ok($$ select public.admin_announcement_recipients(t.id('yok')) $$, 'PY404', 'not_found', 'duyuru yok');

-- ---------------------------------------------------------------------------
-- 30 gun temizligi
-- ---------------------------------------------------------------------------
reset role;
select app.generate_notifications(now() + interval '31 days');
select is((select count(*)::int from public.notifications where kind = 'announcement'), 0, 'bildirimler silindi');
select t.as('y');
select is(t.row('all') ->> 'read_count', '2', 'okunma kalir');
select is(t.row('all') ->> 'company_count', '3', 'alici sayisi kalir');

-- ---------------------------------------------------------------------------
-- Geri alma ve firma silinmesi
-- ---------------------------------------------------------------------------
select t.send('back', 'all');
select lives_ok($$ select public.admin_announcement_delete(t.id('back')) $$, 'geri alinir');
reset role;
select is((select count(*)::int from public.announcement_recipients where announcement_id = t.id('back')), 0,
  'alici satirlari silinir');
select is((select count(*)::int from public.notifications where ref_id = t.id('back')), 0, 'bildirimleri de');

insert into public.account_deletion_requests (company_id, requested_by, delete_after)
values (t.id('cb'), t.id('b'), current_date - 1);
select lives_ok($$ select app.complete_account_deletion(
  (select id from public.account_deletion_requests where company_id = t.id('cb')), t.id('y')) $$, 'firma silinir');
select is((select count(*)::int from public.announcement_recipients where company_id = t.id('cb')), 0,
  'silinen firmanin satirlari gider');
select t.as('y');
select is(t.row('all') ->> 'company_count', '2', 'sayim silinen firmasiz');
select is(t.row('all') ->> 'read_count', '1', 'okuyan da');
reset role;
update public.companies set deleted_at = now() where id = t.id('ca');
select t.as('y');
select is(jsonb_array_length(public.admin_announcement_recipients(t.id('all'))), 1, 'isaretli silinmis firma listede yok');
select is(t.row('except') -> 'company_names', '[]'::jsonb, 'adlarda da yok');
reset role;
update public.companies set deleted_at = null where id = t.id('ca');

-- Eski iki parametreli surum.
select t.as('y');
select is(public.admin_announce('Eski panel', 'Metin metin'), 2, 'eski imza firma sayisi doner');
reset role;
select is((select count(*)::int from public.announcement_recipients r
           join public.announcements a on a.id = r.announcement_id
           where a.title = 'Eski panel' and a.audience = 'all'), 2, 'eski imza alici satiri yazar');

-- ---------------------------------------------------------------------------
-- Eldeki veriyi doldurma
-- ---------------------------------------------------------------------------
delete from public.announcements;
delete from public.notifications where kind = 'announcement';
insert into public.announcements (id, title, body, created_by, recipient_count)
select t.id(k), 'Eski duyuru', 'Eski metin', null, 3 from unnest(array['old', 'gone']) k;
-- old: a okudu, tt okumadi, silinmis firma x. gone: bildirimi silinmis. Ayrica ref_id'siz ve duyurusuz bildirim.
insert into public.notifications (company_id, member_id, kind, ref_date, ref_id, title, body, read_at)
values
  (t.id('ca'), t.id('a'), 'announcement', current_date, t.id('old'), 'B', 'M', now() - interval '1 day'),
  (t.id('ct'), t.id('tt'), 'announcement', current_date, t.id('old'), 'B', 'M', null),
  (t.id('cx'), t.id('x'), 'announcement', current_date, t.id('old'), 'B', 'M', null),
  (t.id('ca'), t.id('a'), 'announcement', current_date - 1, null, 'B', 'M', null),
  (t.id('ca'), t.id('a'), 'announcement', current_date - 2, t.id('retracted'), 'B', 'M', null);
select is(app.backfill_announcement_recipients(), 2, 'yalniz bildirimi duran, silinmemis firmalar');
select is(t.kept('old'), 'a,tt', 'silinmis firma yazilmaz');
select is(app.backfill_announcement_recipients(), 0, 'tekrar calisinca cogalmaz');
select t.as('y');
select is(t.row('old') - 'id' - 'created_at' - 'title' - 'body',
  '{"recipient_count": 3, "audience": "all", "company_count": 2, "read_count": 1, "company_names": null}'::jsonb,
  'eski duyuru: okunma tasindi');
select is(t.row('gone') ->> 'read_count', null, 'bildirimi silinmis: okunma bilinmiyor, 0 degil');
select is(t.row('gone') ->> 'company_count', '3', 'gonderim sayisi gosterilir');
select is(public.admin_announcement_recipients(t.id('gone')), '[]'::jsonb, 'alici listesi bos');

select * from finish();
rollback;
