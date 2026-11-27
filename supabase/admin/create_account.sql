-- Yeni müşteri hesabı açar (firma + ayarlar + yönetici üye, tek işlemde).
-- ÖNCE panelde: Authentication → Add user → e-posta + geçici parola, "Auto Confirm User" işaretli.
-- Sonra aşağıdaki değerleri değiştirip SQL Editor'da çalıştır. Dönen değer firma id'sidir.
-- Tarih: son kullanım günü (dahil). Deneme = ileri tarihli normal hesap.

select public.create_company(
  'patron@ornek.com',      -- p_email: panelde açılan kullanıcının e-postası
  'Ayşe Örnek',            -- p_full_name: yönetici adı soyadı
  '0555 000 00 00',        -- p_phone: yöneticinin cep telefonu
  'Örnek Perde',           -- p_company_name: firma adı
  '',                      -- p_company_phone: boşsa cep telefonu yazılır
  'Kayseri',               -- p_city
  '2027-01-31'::date       -- p_subscription_ends_on
);
