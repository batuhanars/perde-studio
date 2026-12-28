-- Yönetici ikinci adımı: doğrulanmış cihaz varken yalnız aal2 oturum yöneticidir.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);
create schema t;
grant usage on schema t to authenticated;
create function t.id(p text) returns uuid language sql immutable as $$ select md5('ikinci.' || p)::uuid $$;
grant execute on function t.id(text) to authenticated;
create function t.as(p text, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('sub', t.id(p), 'role', 'authenticated', 'aal', p_aal))::text, true),
         set_config('role', 'authenticated', true);
$$;
create function t.server() returns void language sql as $$
  select set_config('request.jwt.claims', '', true), set_config('role', 'postgres', true);
$$;
grant execute on function t.server(), t.as(text, text) to authenticated;
insert into auth.users (id, email, aud, role)
select t.id(k), k || '@ikinci.ornek.com', 'authenticated', 'authenticated' from unnest(array['y', 'n']) k;
insert into public.system_admins (user_id) values (t.id('y'));

select t.as('y', 'aal1');
select ok(public.is_system_admin(), '1: cihazsız yönetici eskisi gibi girer');
select t.server();
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values (t.id('f'), t.id('y'), 'Telefon', 'totp', 'unverified', now(), now(), 'x'),
       (t.id('g'), t.id('n'), 'Telefon', 'totp', 'verified', now(), now(), 'x');
select t.as('y', 'aal1');
select ok(public.is_system_admin(), '2: yarım kalan eşleştirme kilitlemez');
select t.server();
update auth.mfa_factors set status = 'verified' where id = t.id('f');
select t.as('y', 'aal1');
select ok(not public.is_system_admin(), '3: kod girilmemiş oturum yönetici değildir');
select throws_ok($$select * from public.admin_companies(null)$$, 'PY403', 'forbidden', '4: firmalar açılmaz');
select throws_ok($$select public.admin_support_waiting_count()$$, 'PY403', 'forbidden', '5: require_system_admin da reddeder');
select throws_ok($$select public.admin_approve_payment(md5('x')::uuid)$$, 'PY403', 'forbidden', '6: ödeme onaylanmaz');
select t.as('y', null);
select ok(not public.is_system_admin(), '7: seviyesi yazmayan oturum yönetici değildir');
select t.as('y', 'aal2');
select ok(public.is_system_admin(), '8: kod girilmiş oturum yöneticidir');
select lives_ok($$select * from public.admin_companies(null)$$, '9: firmalar açılır');
select t.as('n', 'aal2');
select ok(not public.is_system_admin(), '10: cihazı olan sıradan kullanıcı yönetici olmaz');
select t.server();
select * from finish();
rollback;
