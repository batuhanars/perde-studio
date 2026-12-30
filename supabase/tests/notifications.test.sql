-- Web Bildirim N1 pgTAP. Contract: contracts/WEB_BILDIRIM_N1_CONTRACT.md §2.5.
-- Uzak veritabaninda kosmak PM'in isi. Gun sabit: D = 2027-03-10 (uretici gunu ve saati p_now'dan alir).
-- Uretici butun firmalari tarar: dogrulamalar yalniz bu dosyanin firmalarina bakar.
begin;

create extension if not exists pgtap with schema extensions;

select plan(39);

-- Firmalar (k = tek harf): uye id = md5('u'||k), firma id = md5('c'||k).
--  a: N=3 (+ calisan)   b: N=1   c: N bos   d: N=0
--  e: deneme, bitis D+7   f: ucretli, bitis D-1   g: salt okunur (bitis D-8)   h: tolerans (bitis D-3)
create schema t;
grant usage on schema t to authenticated, anon;
create function t.id(p text) returns uuid language sql immutable as $$ select md5(p)::uuid $$;
grant execute on function t.id(text) to authenticated;

create function t.firm(k text, p_ends date, p_days int) returns void language sql as $$
  insert into auth.users (id, email, aud, role)
    values (t.id('u' || k), 'n1.' || k || '@ornek.com', 'authenticated', 'authenticated');
  insert into public.companies (id, subscription_ends_on) values (t.id('c' || k), p_ends);
  insert into public.members (id, company_id, full_name, role, active)
    values (t.id('u' || k), t.id('c' || k), 'Yönetici ' || k, 'owner', true);
  insert into public.company_settings (company_id, name, delivery_reminder_days)
    values (t.id('c' || k), 'Firma ' || k, p_days);
$$;

select t.firm('a', '2027-12-31', 3), t.firm('b', '2027-12-31', 1), t.firm('c', '2027-12-31', null),
       t.firm('d', '2027-12-31', 0), t.firm('e', '2027-03-17', 3), t.firm('f', '2027-03-09', 3),
       t.firm('g', '2027-03-02', 3), t.firm('h', '2027-03-07', 3);

insert into auth.users (id, email, aud, role) values
  (t.id('staff'), 'n1.staff@ornek.com', 'authenticated', 'authenticated'),
  (t.id('passive'), 'n1.passive@ornek.com', 'authenticated', 'authenticated');
insert into public.members (id, company_id, full_name, role, active) values
  (t.id('staff'), t.id('ca'), 'Çalışan', 'staff', true),
  (t.id('passive'), t.id('cb'), 'Pasif', 'staff', false);

insert into public.subscription_changes (company_id, kind, days, old_ends_on, new_ends_on, note, created_by) values
  (t.id('ce'), 'trial', 30, '2027-02-15', '2027-03-17', 'test', t.id('ue')),
  (t.id('cf'), 'trial', 30, '2027-02-07', '2027-03-09', 'test', t.id('uf')),
  (t.id('ch'), 'trial', 30, '2027-02-05', '2027-03-07', 'test', t.id('uh'));
-- f ve h: son degisiklik ucretli olsun (f) / deneme kalsin (h).
update public.subscription_changes set kind = 'payment', plan_code = 'monthly' where company_id = t.id('cf');

-- Siparis: anahtar = 'o'||ad; musteri = 'm'||ad; adi 'Müşteri '||ad.
create function t.ord(p text, k text, p_number int, p_delivery date) returns void language sql as $$
  insert into public.customers (id, company_id, name, created_at, created_by)
    values (t.id('m' || p), t.id('c' || k), 'Müşteri ' || p, now(), t.id('u' || k));
  insert into public.orders (id, company_id, customer_id, number, status, order_date, delivery_date, created_by, assignee_id)
    values (t.id('o' || p), t.id('c' || k), t.id('m' || p), p_number, 'draft', now(), p_delivery, t.id('u' || k), t.id('u' || k));
$$;
create function t.item(p text, k text, p_key text, p_status text, p_deleted boolean default false)
returns void language sql as $$
  insert into public.order_items (id, company_id, order_id, sort_index, name, unit, supply_status, deleted)
    values (t.id(p_key), t.id('c' || k), t.id('o' || p), 0, 'Kalem', 'adet', p_status, p_deleted);
$$;

-- A1: N gun kala (D+3), onaylanmis (kilitli, tamamlanmamis). Sayim: 1 edilmedi + 1 magazada + 1 verildi + 1 atolyede = 4.
select t.ord('A1', 'a', 1, '2027-03-13');
update public.orders set locked_at = now() where id = t.id('oA1');
insert into public.rooms (id, company_id, order_id, sort_index, name, deleted) values
  (t.id('room'), t.id('ca'), t.id('oA1'), 0, 'Salon', false),
  (t.id('room-del'), t.id('ca'), t.id('oA1'), 1, 'Silinen', true);
insert into public.windows (id, company_id, order_id, room_id, sort_index, canvas_x, canvas_y, deleted) values
  (t.id('win'), t.id('ca'), t.id('oA1'), t.id('room'), 0, 0, 0, false),
  (t.id('win-del'), t.id('ca'), t.id('oA1'), t.id('room'), 1, 0, 0, true),
  (t.id('win-in-del-room'), t.id('ca'), t.id('oA1'), t.id('room-del'), 0, 0, 0, false);
insert into public.product_layers (id, company_id, order_id, window_id, sort_index, type, included, deleted, supply_status)
values
  (t.id('l-open'), t.id('ca'), t.id('oA1'), t.id('win'), 0, 'tul', true, false, 'not_ordered'),
  (t.id('l-shop'), t.id('ca'), t.id('oA1'), t.id('win'), 1, 'stor', true, false, 'in_shop'),
  (t.id('l-excluded'), t.id('ca'), t.id('oA1'), t.id('win'), 2, 'zebra', false, false, 'not_ordered'),
  (t.id('l-deleted'), t.id('ca'), t.id('oA1'), t.id('win'), 3, 'plise', true, true, 'not_ordered'),
  (t.id('l-del-win'), t.id('ca'), t.id('oA1'), t.id('win-del'), 0, 'tul', true, false, 'not_ordered'),
  (t.id('l-del-room'), t.id('ca'), t.id('oA1'), t.id('win-in-del-room'), 0, 'tul', true, false, 'not_ordered');
insert into public.layer_addons (id, company_id, order_id, layer_id, sort_index, name, unit, source, supply_status, deleted)
values
  (t.id('a-ok'), t.id('ca'), t.id('oA1'), t.id('l-shop'), 0, 'Ek', 'adet', 'manual', 'ordered', false),
  (t.id('a-deleted'), t.id('ca'), t.id('oA1'), t.id('l-shop'), 1, 'Ek', 'adet', 'manual', 'not_ordered', true),
  (t.id('a-excluded'), t.id('ca'), t.id('oA1'), t.id('l-excluded'), 0, 'Ek', 'adet', 'manual', 'not_ordered', false);
select t.item('A1', 'a', 'i-A1', 'in_production'), t.item('A1', 'a', 'i-A1-del', 'not_ordered', true);

-- A2: yarin, eksik var. A3: yarin, hepsi magazada. A4-A7: elenenler. A8: satirsiz. A9: baska gun.
select t.ord('A2', 'a', 2, '2027-03-11'), t.ord('A3', 'a', 3, '2027-03-11'), t.ord('A4', 'a', 4, '2027-03-13'),
       t.ord('A5', 'a', 5, '2027-03-13'), t.ord('A6', 'a', 6, '2027-03-13'), t.ord('A7', 'a', 7, '2027-03-13'),
       t.ord('A8', 'a', 8, '2027-03-13'), t.ord('A9', 'a', 9, '2027-03-14');
select t.item('A2', 'a', 'i-A2', 'not_ordered'), t.item('A3', 'a', 'i-A3', 'in_shop'),
       t.item('A4', 'a', 'i-A4', 'not_ordered'), t.item('A5', 'a', 'i-A5', 'not_ordered'),
       t.item('A6', 'a', 'i-A6', 'not_ordered'), t.item('A7', 'a', 'i-A7', 'not_ordered'),
       t.item('A9', 'a', 'i-A9', 'not_ordered');
update public.orders set cancelled_at = now() where id = t.id('oA4');
update public.orders set archived_at = now() where id = t.id('oA5');
update public.orders set deleted = true where id = t.id('oA6');
update public.customers set archived_at = now() where id = t.id('mA7');

select t.ord('B1', 'b', 1, '2027-03-11');
select t.item('B1', 'b', 'i-B1', 'ordered');
select t.ord('C1', 'c', 1, '2027-03-11'), t.ord('C2', 'c', 2, '2027-03-10');
select t.item('C1', 'c', 'i-C1', 'not_ordered'), t.item('C2', 'c', 'i-C2', 'not_ordered');
select t.ord('D1', 'd', 1, '2027-03-10'), t.ord('D2', 'd', 2, '2027-03-11');
select t.item('D1', 'd', 'i-D1', 'in_shop'), t.item('D2', 'd', 'i-D2', 'not_ordered');
select t.ord('G1', 'g', 1, '2027-03-13'), t.ord('H1', 'h', 1, '2027-03-13');
select t.item('G1', 'g', 'i-G1', 'not_ordered'), t.item('H1', 'h', 'i-H1', 'not_ordered');

-- Bir firmanin bildirimleri "kind:siparis" listesi.
create function t.kinds(k text) returns text language sql as $$
  select coalesce(string_agg(x.entry, ',' order by x.entry), '')
  from (
    select n.kind || coalesce(':' || (select c.name from public.orders o join public.customers c on c.id = o.customer_id
                                       where o.id = n.order_id), '') as entry
    from public.notifications n where n.company_id = t.id('c' || k)
  ) x
$$;
create function t.signals(k text) returns int language sql as $$
  select count(*)::int from realtime.messages
  where topic = 'company:' || t.id('c' || k)::text and payload ->> 'kind' = 'notice'
$$;

-- ---------------------------------------------------------------------------
-- Saat siniri
-- ---------------------------------------------------------------------------
delete from realtime.messages;
select app.generate_notifications('2027-03-10 08:59:00+03');
select is((select count(*)::int from public.notifications where company_id in
  (select t.id('c' || k) from unnest(array['a','b','c','d','e','f','g','h']) k)), 0, '1: 08:59 üretim yok');
select app.generate_notifications('2027-03-10 09:00:00+03');

-- ---------------------------------------------------------------------------
-- Kosullar ve metinler
-- ---------------------------------------------------------------------------
select is(t.kinds('a'), 'delivery_due:Müşteri A1,items_missing:Müşteri A2',
  '2: N=3: teslim hatırlatması (onayli dahil) ve yarın eksik; iptal/arşiv/silinmiş/satırsız/başka gün yok');
select is((select title from public.notifications where order_id = t.id('oA1')),
  'Müşteri A1, teslime 3 gün kaldı', '3: N gün başlığı');
select is((select body from public.notifications where order_id = t.id('oA1')),
  '3 ürün henüz mağazada değil: 1 sipariş edilmedi, 1 sipariş verildi, 1 atölyede',
  '4: dahil olmayan katman, onun ek kalemi ve silinmiş satırlar sayılmaz');
select is((select title || ' | ' || body from public.notifications where order_id = t.id('oA2')),
  'Müşteri A2, teslim yarın | 1 ürün hâlâ mağazada değil', '5: items_missing metni');
select is(t.kinds('b'), 'delivery_due:Müşteri B1', '6: N=1: yalnız delivery_due');
select is((select title from public.notifications where order_id = t.id('oB1')), 'Müşteri B1, teslim yarın',
  '7: N=1 başlığı');
select is(t.kinds('c'), 'items_missing:Müşteri C1', '8: N boş: yalnız yarın eksik uyarısı');
select is(t.kinds('d'), 'delivery_due:Müşteri D1,items_missing:Müşteri D2', '9: N=0');
select is((select title || ' | ' || body from public.notifications where order_id = t.id('oD1')),
  'Müşteri D1, teslim bugün | Tüm ürünler mağazada', '10: N=0 başlığı, hepsi mağazada gövdesi');
select is((select title || ' | ' || body from public.notifications where company_id = t.id('ce')),
  'Deneme süreniz yakında bitiyor | Bitiş tarihi: 17.03.2027', '11: subscription_expiring (deneme)');
select is((select title || ' | ' || body from public.notifications where company_id = t.id('cf')),
  'Aboneliğiniz sona erdi | Bitiş tarihi: 09.03.2027', '12: subscription_expired (ücretli)');
select is(t.kinds('g'), '', '13: salt okunur firmaya sipariş bildirimi yok, 3 günden eski bitiş bildirimi yok');
select is(t.kinds('h'), 'delivery_due:Müşteri H1,subscription_expired', '14: tolerans süresinde sipariş bildirimi var');
select is((select count(*)::int from public.notifications where member_id = t.id('staff')), 0,
  '15: çalışana bildirim yok');
select is(t.signals('a'), 1, '16: firma başına tek notice sinyali');
select is(t.signals('g'), 0, '17: satır eklenmeyen firmaya sinyal yok');

-- ---------------------------------------------------------------------------
-- Ikinci calistirma
-- ---------------------------------------------------------------------------
update public.notifications set read_at = now() where order_id = t.id('oA2');
delete from realtime.messages;
select app.generate_notifications('2027-03-10 09:15:00+03');
select is((select count(*)::int from public.notifications where company_id = t.id('ca')), 2,
  '18: ikinci çalıştırma çoğaltmaz');
select ok((select read_at is not null from public.notifications where order_id = t.id('oA2')),
  '19: okunmuş bildirim okunmamışa dönmez');
select is(t.signals('a'), 0, '20: yeni satır yoksa sinyal yok');

-- ---------------------------------------------------------------------------
-- RPC ve yetki
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', t.id('ub'), 'role', 'authenticated')::text, true);
select is((public.notifications_list() ->> 'unread_count') || '/' || jsonb_array_length(public.notifications_list() -> 'items'),
  '1/1', '21: B yalnız kendi satırını görür');
reset role;
select set_config('t.other', (select id::text from public.notifications where order_id = t.id('oA1')), true);
set local role authenticated;
select public.notifications_mark_read(array[current_setting('t.other')::uuid]);
reset role;
select ok((select read_at is null from public.notifications where order_id = t.id('oA1')),
  '22: başka üyenin satırı okundu yapılamaz');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', t.id('ua'), 'role', 'authenticated')::text, true);
select is(public.notifications_list() ->> 'unread_count', '1', '23: okunmuş satır sayılmaz');
select is(public.notifications_mark_read(array[current_setting('t.other')::uuid]), 0, '24: tek satır okundu, yeni sayı döner');
select is(public.notifications_mark_read(), 0, '25: tümünü okundu (null)');
select set_config('request.jwt.claims', json_build_object('sub', t.id('staff'), 'role', 'authenticated')::text, true);
select is(jsonb_array_length(public.notifications_list() -> 'items'), 0, '26: çalışanın listesi boş');
select set_config('request.jwt.claims', json_build_object('sub', t.id('passive'), 'role', 'authenticated')::text, true);
select throws_ok($$select public.notifications_list()$$, 'PY403', null, '27: pasif üye reddedilir');
select set_config('request.jwt.claims', json_build_object('sub', t.id('ug'), 'role', 'authenticated')::text, true);
select lives_ok($$select public.notifications_mark_read()$$, '28: salt okunur hesap okundu yapabilir');
select throws_ok($$select count(*) from public.notifications$$, '42501', null, '29: tablo doğrudan okunamaz');
select throws_ok($$update public.notifications set read_at = now()$$, '42501', null, '30: tablo doğrudan yazılamaz');
select throws_ok($$select app.generate_notifications()$$, '42501', null, '31: üretici çağrılamaz');
reset role;

-- ---------------------------------------------------------------------------
-- Degisen kayit: eski bildirim kalkar, yenisi uretilir
-- ---------------------------------------------------------------------------
update public.orders set delivery_date = '2027-03-15' where id = t.id('oA1');
update public.orders set cancelled_at = now() where id = t.id('oA2');
update public.companies set subscription_ends_on = '2027-12-31' where id = t.id('ce');
-- 09:00 oncesi de temizlik yapilir.
select app.generate_notifications('2027-03-11 08:00:00+03');
select is(t.kinds('a'), '', '32: tarihi değişen ve iptal edilen siparişin bildirimi kalkar (09:00 öncesi de)');
select is(t.kinds('e'), '', '33: uzatılan aboneliğin bildirimi kalkar');
select app.generate_notifications('2027-03-12 09:00:00+03');
select is((select ref_date from public.notifications where order_id = t.id('oA1')), '2027-03-15'::date,
  '34: yeni teslim tarihi için yeniden üretilir');

-- 30 gun temizligi
update public.notifications set created_at = '2027-02-09 09:00:00+03' where order_id = t.id('oB1');
select app.generate_notifications('2027-03-12 09:15:00+03');
select is((select count(*)::int from public.notifications where order_id = t.id('oB1')), 0,
  '35: 30 günden eski satır silinir');

select is((select count(*)::int from cron.job where jobname = 'generate-notifications'), 1, '36: zamanlanmış iş var');
select cron.schedule('generate-notifications', '*/15 * * * *', 'select app.generate_notifications()');
select is((select count(*)::int from cron.job where jobname = 'generate-notifications'), 1, '37: iş çoğalmaz');

-- ---------------------------------------------------------------------------
-- Hesap silme: uye ve siparis cascade'i, fonksiyon degismeden
-- ---------------------------------------------------------------------------
insert into public.account_deletion_requests (company_id, requested_by, delete_after, owner_name, owner_email)
  values (t.id('ca'), t.id('ua'), current_date - 1, 'A', 'n1.a@ornek.com');
select lives_ok($$select app.complete_account_deletion(
    (select id from public.account_deletion_requests where company_id = t.id('ca')), null)$$,
  '38: firma silme tamamlanır');
select is((select count(*)::int from public.notifications where company_id = t.id('ca')), 0,
  '39: silinen firmanın bildirimi kalmaz');

select * from finish();
rollback;
