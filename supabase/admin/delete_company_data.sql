-- Bir firmanın İŞ VERİSİNİ siler (prova ve deneme firmaları için): müşteri, sipariş, oda ... katalog, sayaç.
-- Firma, ayarlar ve üyeler kalır (hesap durur, tablet yeniden ilk yükleme yapabilir). GERİ ALINAMAZ.
-- Değiştir: e-posta (İKİ yerde: aşağıdaki işlem ve en alttaki sayım), yalnız yönetici (owner) e-postası kabul edilir.

do $$
declare
  v_company_id uuid;
  v_table text;
begin
  select m.company_id into v_company_id
  from public.members m
  join auth.users u on u.id = m.id
  where lower(u.email) = lower('patron@ornek.com')           -- yöneticinin e-postası (1/2)
    and m.role = 'owner';
  if v_company_id is null then
    raise exception 'Bu e-postayla yönetici bulunamadı, hiçbir şey silinmedi';
  end if;

  -- Çocuktan ebeveyne (bileşik fk'ler): fiyatlar, ekler, katmanlar, parçalar, pencere, oda, sipariş altı, sipariş,
  -- müşteri, katalog fiyatları, katalog, sayaç. Hepsi tek işlemde; biri başarısız olursa hiçbiri silinmez.
  foreach v_table in array array[
    'order_prices', 'addon_prices', 'layer_prices', 'order_item_prices',
    'rustik_attachments', 'layer_addons', 'product_layers', 'width_segments', 'windows', 'rooms',
    'order_payments', 'order_contracts', 'order_items',
    'orders', 'customers',
    'fabric_prices', 'variant_prices', 'product_variants', 'fabrics', 'brands', 'pleat_types', 'contract_clauses',
    'order_number_counters'
  ] loop
    execute format('delete from public.%I where company_id = $1', v_table) using v_company_id;
  end loop;
end;
$$;

-- Kalan satır sayıları: hepsi 0 olmalı.
with c as (
  select m.company_id
  from public.members m
  join auth.users u on u.id = m.id
  where lower(u.email) = lower('patron@ornek.com')           -- yöneticinin e-postası (2/2)
    and m.role = 'owner'
)
select 'order_prices' as tablo, count(*) as kalan from public.order_prices where company_id in (select company_id from c)
union all select 'addon_prices', count(*) from public.addon_prices where company_id in (select company_id from c)
union all select 'layer_prices', count(*) from public.layer_prices where company_id in (select company_id from c)
union all select 'order_item_prices', count(*) from public.order_item_prices where company_id in (select company_id from c)
union all select 'rustik_attachments', count(*) from public.rustik_attachments where company_id in (select company_id from c)
union all select 'layer_addons', count(*) from public.layer_addons where company_id in (select company_id from c)
union all select 'product_layers', count(*) from public.product_layers where company_id in (select company_id from c)
union all select 'width_segments', count(*) from public.width_segments where company_id in (select company_id from c)
union all select 'windows', count(*) from public.windows where company_id in (select company_id from c)
union all select 'rooms', count(*) from public.rooms where company_id in (select company_id from c)
union all select 'order_payments', count(*) from public.order_payments where company_id in (select company_id from c)
union all select 'order_contracts', count(*) from public.order_contracts where company_id in (select company_id from c)
union all select 'order_items', count(*) from public.order_items where company_id in (select company_id from c)
union all select 'orders', count(*) from public.orders where company_id in (select company_id from c)
union all select 'customers', count(*) from public.customers where company_id in (select company_id from c)
union all select 'fabric_prices', count(*) from public.fabric_prices where company_id in (select company_id from c)
union all select 'variant_prices', count(*) from public.variant_prices where company_id in (select company_id from c)
union all select 'product_variants', count(*) from public.product_variants where company_id in (select company_id from c)
union all select 'fabrics', count(*) from public.fabrics where company_id in (select company_id from c)
union all select 'brands', count(*) from public.brands where company_id in (select company_id from c)
union all select 'pleat_types', count(*) from public.pleat_types where company_id in (select company_id from c)
union all select 'contract_clauses', count(*) from public.contract_clauses where company_id in (select company_id from c)
union all select 'order_number_counters', count(*) from public.order_number_counters where company_id in (select company_id from c);
