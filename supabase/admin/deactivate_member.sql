-- Üyeyi pasif yapar (silmez): artık hiçbir veri göremez, tablette "Hesabınız aktif değil" görür.
-- Değiştir: e-posta. Geri açmak için active = true yaz.

update public.members
set active = false
where id = (select id from auth.users where lower(email) = lower('patron@ornek.com'))
returning id, full_name, active;
