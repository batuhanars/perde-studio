-- sync_pull: ust kaydi silinmis canli alt satir istemciye canli gonderilmez.
-- Yerel veritabani yabanci anahtari zorunlu tutar: usttaki kayit cihazda yoksa boyle tek satir butun cekmeyi geri
-- sardirir, imlec ilerlemez ve cihaz bir daha guncellenemez. Yalniz okuma degisir; tablolara dokunulmaz.
--   * Sahiplik ustu (siparis, oda, pencere, katman, kalem, kumas, tur) silinmisse: farkta `deleted = true`, tam
--     indirmede satir hic gelmez.
--   * Istege bagli bag (kumas -> marka, katman -> parca) silinmis kayda bakiyorsa: bag null, satir canli kalir.
-- Silinmis musteriye bagli canli siparis KAPSAM DISI: ne yapilacagi yazma tarafinda cozulecek.

-- Govde 20270115000000 ile ayni; fark: v_del_* listeleri, v_dead ve v_row. Silinmisler bastan bir kez toplanir:
-- satir basina ust sorgusu (RLS ile) tam indirmeyi yarim kat yavaslatiyordu.
create or replace function public.sync_pull(p_after text default null, p_client int default null)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  -- Bundan küçük her işlem bitmiştir (commit ya da iptal); imleç bu.
  v_upper xid8 := pg_snapshot_xmin(pg_current_snapshot());
  v_after xid8 := p_after::xid8;
  v_tables text[] := array[
    'suppliers', 'brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
    'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
    'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
    'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
  ];
  v_table text;
  v_cond text;
  v_dead text;
  v_row text;
  v_del_orders uuid[];
  v_del_rooms uuid[];
  v_del_windows uuid[];
  v_del_segments uuid[];
  v_del_layers uuid[];
  v_del_addons uuid[];
  v_del_items uuid[];
  v_del_brands uuid[];
  v_del_fabrics uuid[];
  v_del_variants uuid[];
  v_rows jsonb;
  v_out jsonb := '{}'::jsonb;
  v_settings jsonb;
begin
  -- K5 sürüm kapısı: istemci sürümü yok ya da eski ise hiçbir şey okunmadan reddedilir.
  if p_client is null or p_client < app.min_client_schema() then
    raise exception 'update_required' using errcode = 'SY426';
  end if;

  -- Silinmiş üst kayıtlar. Oda -> pencere -> katman -> ek zinciri aşağı taşınır; sipariş her altta ayrıca denetlenir.
  select coalesce(array_agg(o.id), '{}') into v_del_orders from public.orders o where o.deleted;
  select coalesce(array_agg(r.id), '{}') into v_del_rooms from public.rooms r where r.deleted;
  select coalesce(array_agg(x.id), '{}') into v_del_windows from (
    select w.id from public.windows w where w.deleted
    union
    select w.id from public.rooms r join public.windows w on w.order_id = r.order_id and w.room_id = r.id where r.deleted
  ) x;
  select coalesce(array_agg(s.id), '{}') into v_del_segments from public.width_segments s where s.deleted;
  select coalesce(array_agg(x.id), '{}') into v_del_layers from (
    select l.id from public.product_layers l where l.deleted
    union
    select l.id from public.product_layers l where l.window_id = any (v_del_windows)
  ) x;
  select coalesce(array_agg(x.id), '{}') into v_del_addons from (
    select a.id from public.layer_addons a where a.deleted
    union
    select a.id from public.layer_addons a where a.layer_id = any (v_del_layers)
  ) x;
  select coalesce(array_agg(i.id), '{}') into v_del_items from public.order_items i where i.deleted;
  select coalesce(array_agg(b.id), '{}') into v_del_brands from public.brands b where b.deleted;
  select coalesce(array_agg(f.id), '{}') into v_del_fabrics from public.fabrics f where f.deleted;
  select coalesce(array_agg(v.id), '{}') into v_del_variants from public.product_variants v where v.deleted;

  foreach v_table in array v_tables loop
    v_dead := case
      when v_table = 'fabric_prices' then 't.id = any ($11)'
      when v_table = 'variant_prices' then 't.id = any ($12)'
      when v_table in ('suppliers', 'brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
                       'customers', 'orders') then 'false'
      else 't.order_id = any ($3)' || case v_table
        when 'windows' then ' or t.room_id = any ($4)'
        when 'width_segments' then ' or t.window_id = any ($5)'
        when 'product_layers' then ' or t.window_id = any ($5)'
        when 'layer_prices' then ' or t.id = any ($7)'
        when 'layer_addons' then ' or t.layer_id = any ($7)'
        when 'rustik_attachments' then ' or t.id = any ($7) or t.rustik_layer_id = any ($7)'
        when 'addon_prices' then ' or t.id = any ($8)'
        when 'order_item_prices' then ' or t.id = any ($9)'
        else ''
      end
    end;
    v_row := 'to_jsonb(t) - ''sync_txid''';

    -- İsteğe bağlı bağ silinmiş kayda bakıyorsa boş gönderilir.
    if v_table = 'fabrics' then
      v_row := v_row || ' || case when t.brand_id = any ($10) then ''{"brand_id": null}''::jsonb else ''{}''::jsonb end';
    elsif v_table = 'product_layers' then
      v_row := v_row || ' || case when t.segment_id = any ($6) then ''{"segment_id": null}''::jsonb else ''{}''::jsonb end';
    end if;

    if v_after is null then
      -- tam indirme: silinmişler ve üst kaydı silinmiş olanlar gelmez
      v_cond := format('t.sync_txid < $1 and not t.deleted and not (%s)', v_dead);
    else
      v_cond := 't.sync_txid >= $2 and t.sync_txid < $1';
      if v_dead <> 'false' then
        v_row := v_row || format(' || case when not t.deleted and (%s) then ''{"deleted": true}''::jsonb else ''{}''::jsonb end', v_dead);
      end if;
    end if;

    execute format(
      'select coalesce(jsonb_agg(%s order by t.row_version), ''[]''::jsonb) from public.%I t where %s',
      v_row, v_table, v_cond)
    into v_rows using v_upper, v_after, v_del_orders, v_del_rooms, v_del_windows, v_del_segments, v_del_layers,
      v_del_addons, v_del_items, v_del_brands, v_del_fabrics, v_del_variants;
    v_out := v_out || jsonb_build_object(v_table, v_rows);
  end loop;

  if v_after is null then
    select to_jsonb(s) - 'sync_txid' into v_settings from public.company_settings s;
  else
    select to_jsonb(s) - 'sync_txid' into v_settings
    from public.company_settings s
    where s.sync_txid >= v_after and s.sync_txid < v_upper;
  end if;

  return jsonb_build_object(
    'cursor', v_upper::text,
    'server_now', to_jsonb(now()),
    'company_settings', v_settings,
    'tables', v_out
  );
end;
$$;
