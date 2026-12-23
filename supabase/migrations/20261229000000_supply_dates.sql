-- Urun Takibi UT1: siparis tarihi (supply_ordered_at). Contract: contracts/URUN_TAKIBI_CONTRACT.md §1.
-- Yalniz ekleme: uc tabloya null olabilen sutun + tek tetik fonksiyonu. Surum kapisi (30), sync_push ve sync_pull
-- DEGISMEZ; yayindaki tablet sutunu gondermez ve okurken yok sayar. Hicbir mevcut satir guncellenmez: eski
-- kayitlarda tarih null kalir.

alter table public.product_layers add column supply_ordered_at timestamptz;
alter table public.layer_addons add column supply_ordered_at timestamptz;
alter table public.order_items add column supply_ordered_at timestamptz;

-- Degeri yalniz bu fonksiyon yazar; istemcinin gonderdigi her deger yok sayilir.
--  not_ordered                                   -> null
--  not_ordered'dan baska duruma gecis / oyle dogus -> now()
--  diger gecisler ve durum degismeyen yazim        -> eski deger
-- Ayni tablolardaki stamp_row (updated_*, row_version, sync_txid) ve purge_tombstone (kisisel alanlar) ile ortak
-- yazdigi ya da okudugu sutun yoktur: tetiklerin ada gore calisma sirasi sonucu degistirmez.
create function app.stamp_supply_date()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.supply_status = 'not_ordered' then
    new.supply_ordered_at := null;
  elsif tg_op = 'INSERT' then
    new.supply_ordered_at := now();
  elsif old.supply_status = 'not_ordered' then
    new.supply_ordered_at := now();
  else
    new.supply_ordered_at := old.supply_ordered_at;
  end if;
  return new;
end;
$$;

revoke execute on function app.stamp_supply_date() from public, anon, authenticated;

create trigger product_layers_supply_date before insert or update on public.product_layers
  for each row execute function app.stamp_supply_date();
create trigger layer_addons_supply_date before insert or update on public.layer_addons
  for each row execute function app.stamp_supply_date();
create trigger order_items_supply_date before insert or update on public.order_items
  for each row execute function app.stamp_supply_date();
