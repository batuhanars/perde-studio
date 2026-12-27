-- Firmayı test olarak işaretler: listede kalır, Genel Bakış sayılarına girmez. Geri almak için false yaz.
-- E-postayı değiştir, SQL Editor'da çalıştır.
update public.companies set is_test = true
where id = (select m.company_id from public.members m join auth.users u on u.id = m.id
            where lower(u.email) = lower('ornek@ornek.com'))
returning id, is_test;
