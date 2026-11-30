-- Senkron K4a: senkron imleci (sync_txid), sync_pull ve sync_push.
-- Contract: contracts/SENKRON_SUNUCU_CONTRACT.md

-- ---------------------------------------------------------------------------
-- 2. Senkron imleci: sync_txid (xid8)
-- ---------------------------------------------------------------------------

-- K3'teki stamp_row'a sync_txid eklenir (K3 migration'ı değişmez; create or replace).
create or replace function app.stamp_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := app.current_member_id();
  new.row_version := nextval('app.row_version_seq');
  new.sync_txid := pg_current_xact_id();
  return new;
end;
$$;

-- Mevcut satırlar migration işleminin xid'ini alır (volatile default tabloyu yeniden yazar;
-- tetikleyici çalışmaz, row_version/updated_at dokunulmaz). Default sonra kalkar.
do $$
declare
  t text;
begin
  foreach t in array array[
    'company_settings',
    'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
    'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
    'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
    'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
  ] loop
    execute format('alter table public.%I add column sync_txid xid8 not null default pg_current_xact_id()', t);
    execute format('alter table public.%I alter column sync_txid drop default', t);
    execute format('create index %I on public.%I (company_id, sync_txid)', t || '_company_sync_txid_idx', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. sync_pull: ilk tam indirme + fark çekme (security invoker: RLS görünürlüğü belirler)
-- ---------------------------------------------------------------------------

create function public.sync_pull(p_after text default null)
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
    'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
    'customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers',
    'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts',
    'fabric_prices', 'variant_prices', 'layer_prices', 'addon_prices', 'order_item_prices', 'order_prices'
  ];
  v_table text;
  v_cond text;
  v_rows jsonb;
  v_out jsonb := '{}'::jsonb;
  v_settings jsonb;
begin
  if v_after is null then
    -- tam indirme: silinmişler gelmez
    v_cond := 't.sync_txid < $1 and not t.deleted';
  else
    v_cond := 't.sync_txid >= $2 and t.sync_txid < $1';
  end if;

  foreach v_table in array v_tables loop
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) - ''sync_txid'' order by t.row_version), ''[]''::jsonb) '
      'from public.%I t where %s', v_table, v_cond)
    into v_rows using v_upper, v_after;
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

revoke execute on function public.sync_pull(text) from public, anon, authenticated;
grant execute on function public.sync_pull(text) to authenticated;
