-- Önümüzdeki 14 gün içinde biten ve süresi geçmiş firmalar (arama listesi).
-- Değiştirilecek bir şey yok; bitişe göre sıralı (en eski üstte). Negatif kalan gün = süresi geçmiş.

select
  s.name                                                    as firma,
  m.full_name                                               as yonetici,
  u.email                                                   as eposta,
  coalesce(m.phone, s.phone)                                as telefon,
  c.subscription_ends_on                                    as bitis_gunu,
  c.subscription_ends_on - (now() at time zone 'Europe/Istanbul')::date as kalan_gun
from public.companies c
join public.company_settings s on s.company_id = c.id
join public.members m on m.company_id = c.id and m.role = 'owner'
join auth.users u on u.id = m.id
where c.subscription_ends_on <= (now() at time zone 'Europe/Istanbul')::date + 14
order by c.subscription_ends_on;
