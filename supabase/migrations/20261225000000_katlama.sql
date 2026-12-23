-- Teslim Revize BM: katlama perde. Contract: contracts/TESLIM_REVIZE_BM_CONTRACT.md §5.
-- Yalniz genisletme: public.product_layers'in uc CHECK'ine (tur, segment_id, chain_side) 'katlama' eklenir.
-- Mevcut satirlar etkilenmez. product_variants.product_type DEGISMEZ (katlamada tur yok), surum kapisi
-- (app.min_client_schema) YUKSELMEZ.
--
-- Kisitlar 20261130000000_cloud_schema.sql'de ADSIZ yazildi: adlar tahmin edilmez, tanimlarindan bulunur.
-- Mekanik listesi tasiyan ('plise' gecen) CHECK'ler tam olarak uc degilse ya da beklenen uclu degilse
-- migration hata verir ve hicbir sey degismez.

do $$
declare
  v_names text[];
  v_type int;
  v_segment int;
  v_chain int;
  v_name text;
begin
  select coalesce(array_agg(c.conname::text), '{}'),
         count(*) filter (where pg_get_constraintdef(c.oid) like '%''duvar_kagidi''%'),
         count(*) filter (where pg_get_constraintdef(c.oid) like '%segment_id IS NULL%'),
         count(*) filter (where pg_get_constraintdef(c.oid) like '%chain_side IS NULL%')
    into v_names, v_type, v_segment, v_chain
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.product_layers'::regclass
     and c.contype = 'c'
     and pg_get_constraintdef(c.oid) like '%''plise''%';

  if cardinality(v_names) <> 3 or v_type <> 1 or v_segment <> 1 or v_chain <> 1 then
    raise exception 'product_layers: beklenen uc CHECK bulunamadi (bulunan: %, tur: %, segment: %, zincir: %)',
      v_names, v_type, v_segment, v_chain;
  end if;

  foreach v_name in array v_names loop
    execute format('alter table public.product_layers drop constraint %I', v_name);
  end loop;
end;
$$;

alter table public.product_layers
  add constraint product_layers_type_check check (type in (
    'tul', 'fon', 'guneslik', 'rustik', 'stor', 'dikey_stor', 'zebra', 'tul_stor',
    'jaluzi', 'plise', 'katlama', 'duvar_kagidi')),
  add constraint product_layers_segment_check check (
    type in ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama', 'fon') or segment_id is null),
  add constraint product_layers_chain_check check (
    type in ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama') or chain_side is null);
