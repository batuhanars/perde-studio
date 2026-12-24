-- Destek rozetleri (DR) pgTAP: yonetici "admin" kanali sinyali + okuma politikasi.
-- Contract: contracts/DESTEK_ROZET_CONTRACT.md §1. Uzak veritabaninda kosmak PM'in isi.
begin;

create extension if not exists pgtap with schema extensions;

select plan(20);

-- Firmalar a (sahip + calisan + pasif) ve b. y: firmasiz sistem yoneticisi. b sahibi de sistem yoneticisi.
create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5('dr.' || p)::uuid $$;
grant execute on function t.id(text) to authenticated, anon;
create function t.as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
-- "admin" konusunda, o anki oturumla gorunen mesaj sayisi (realtime kanal yetkilendirmesi gibi).
create function t.seen(p_topic text) returns int language plpgsql as $$
declare v int;
begin
  perform set_config('realtime.topic', p_topic, true);
  select count(*)::int into v from realtime.messages where topic = p_topic;
  return v;
end;
$$;
grant execute on function t.seen(text) to authenticated, anon;
create function t.admin_signals() returns int language sql as $$
  select count(*)::int from realtime.messages where topic = 'admin'
$$;

insert into auth.users (id, email, aud, role)
select t.id(k), 'dr-' || k || '@ornek.com', 'authenticated', 'authenticated'
from unnest(array['a', 'staff', 'off', 'b', 'y']) k;
insert into public.system_admins (user_id) values (t.id('y'));
insert into public.companies (id, subscription_ends_on) values
  (t.id('ca'), current_date + 30), (t.id('cb'), current_date + 30);
insert into public.members (id, company_id, full_name, role, active) values
  (t.id('a'), t.id('ca'), 'A Sahip', 'owner', true),
  (t.id('staff'), t.id('ca'), 'A Çalışan', 'staff', true),
  (t.id('off'), t.id('ca'), 'A Pasif', 'staff', false),
  (t.id('b'), t.id('cb'), 'B Sahip', 'owner', true);
insert into public.company_settings (company_id, name) values (t.id('ca'), 'Firma A'), (t.id('cb'), 'Firma B');

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;

-- ---------------------------------------------------------------------------
-- Sinyal: acma, yanit, kapatma
-- ---------------------------------------------------------------------------
delete from realtime.messages;
select t.as('a');
insert into ids values ('r', public.support_create('panel', 'Rozet denemesi', 'Rozet için deneme talebi.'));
reset role;
select is(t.admin_signals(), 1, '1: talep açma admin konusuna tek sinyal yazar');
select is((select array_agg(k order by k) from realtime.messages m, jsonb_object_keys(m.payload - 'id') k
           where m.topic = 'admin'), array['kind'], '2: yükte yalnız kind (firma, konu, kimlik yok)');
select is((select payload ->> 'kind' || '/' || event || '/' || private::text from realtime.messages where topic = 'admin'),
  'support/changed/true', '3: kind support, olay changed, özel kanal');

delete from realtime.messages;
select t.as('y');
select public.admin_support_reply((select v from ids where k = 'r'), 'Bakıyoruz.');
reset role;
select is(t.admin_signals(), 1, '4: yönetici yanıtı sinyal yazar (durum değişir)');

delete from realtime.messages;
select t.as('a');
select public.support_reply((select v from ids where k = 'r'), 'Teşekkürler.');
reset role;
select is(t.admin_signals(), 1, '5: firma yanıtı sinyal yazar');

delete from realtime.messages;
select t.as('a');
select public.support_mark_seen((select v from ids where k = 'r'));
reset role;
update public.support_requests set subject = 'Rozet denemesi 2' where id = (select v from ids where k = 'r');
select is(t.admin_signals(), 0, '6: görüldü işareti ve durum/saat dışı güncelleme sinyal yazmaz');

select t.as('y');
select public.admin_support_close((select v from ids where k = 'r'));
reset role;
select is(t.admin_signals(), 1, '7: kapatma sinyal yazar');

-- ---------------------------------------------------------------------------
-- Okuma politikasi
-- ---------------------------------------------------------------------------
select t.as('y');
select is(t.seen('admin'), 1, '8: sistem yöneticisi admin konusunu okur');
select is(t.seen('company:' || t.id('ca')::text), 0, '9: yönetici olmak firmanın konusunu açmaz');
reset role;
select t.as('a');
select is(t.seen('admin'), 0, '10: firma sahibi admin konusunu okuyamaz');
select throws_ok($$insert into realtime.messages (topic, extension, payload, event, private)
  values ('admin', 'broadcast', '{}'::jsonb, 'changed', true)$$,
  '42501', null, '11: authenticated admin konusuna yazamaz');
select throws_ok($$select app.signal_admin_change('support')$$, '42501', null, '12: sinyal yardımcısı çağrılamaz');
reset role;
select t.as('staff');
select is(t.seen('admin'), 0, '13: çalışan okuyamaz');
reset role;
select t.as('off');
select is(t.seen('admin'), 0, '14: pasif üye okuyamaz');
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(t.seen('admin'), 0, '15: anon okuyamaz');
reset role;
-- Firmasi olan yonetici: kendi firmasi + admin; baska firma kapali.
insert into public.system_admins (user_id) values (t.id('b'));
select t.as('b');
select is(t.seen('admin'), 1, '16: firması olan yönetici admin konusunu okur');
select is(t.seen('company:' || t.id('ca')::text), 0, '17: başka firmanın konusu kapalı');
reset role;

-- ---------------------------------------------------------------------------
-- Hata yutma ve silme
-- ---------------------------------------------------------------------------
create function t.fail() returns trigger language plpgsql as $$ begin raise exception 'send_down'; end $$;
grant execute on function t.fail() to public;
create trigger dr_send_fails before insert on realtime.messages for each row execute function t.fail();
delete from realtime.messages;
select t.as('a');
select lives_ok($$insert into ids values ('r2', public.support_create('panel', 'Kanal kapalı', 'Sinyal gidemese de talep açılır.'))$$,
  '18: realtime.send hatası talep açmayı bozmaz');
reset role;
select is((select count(*)::int || '/' || t.admin_signals() from public.support_requests
           where id = (select v from ids where k = 'r2')), '1/0', '19: talep yazıldı, sinyal yazılamadı');
drop trigger dr_send_fails on realtime.messages;

delete from public.support_requests where id = (select v from ids where k = 'r2');
select is(t.admin_signals(), 1, '20: silme de sinyal yazar (hesap silmede rozet düşer)');

select * from finish();
rollback;
