-- Sistem yöneticisi girişinde ikinci adım: doğrulanmış cihazı (TOTP) olan yönetici, kodu girmediği oturumda
-- (aal1) yönetici sayılmaz. Bütün admin_* işlemleri ve yönetici yayını bu fonksiyondan geçer.
-- Cihaz eşleştirmemiş yönetici etkilenmez; doğrulanmış cihaz varken yenisini eklemek ya da silmek aal2 ister (Auth).
create or replace function app.is_system_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1 from public.system_admins a where a.user_id = app.current_member_id()
    )
    and (
      coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = app.current_member_id() and f.status = 'verified'
      )
    );
$$;
