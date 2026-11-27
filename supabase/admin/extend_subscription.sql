-- Aboneliği uzatır: e-postadan firmayı bulup son kullanım gününü günceller.
-- Değiştir: e-posta ve yeni tarih (son kullanım günü, dahil).

update public.companies
set subscription_ends_on = '2027-12-31'::date                -- yeni bitiş günü
where id = (
  select m.company_id
  from public.members m
  join auth.users u on u.id = m.id
  where lower(u.email) = lower('patron@ornek.com')           -- yöneticinin e-postası
    and m.role = 'owner'
)
returning id, subscription_ends_on;
