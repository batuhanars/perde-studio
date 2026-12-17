-- Web D1a: düzenleme tutuşu. Contract: contracts/WEB_D1_DUZENLEME_TUTUSU_CONTRACT.md §1.
-- Yalnız ekleme: yeni tablo + yeni RPC'ler; sync_push create or replace ile genişler,
-- yükte client_id yoksa davranış 20261204000000 ile bire bir aynıdır. Sürüm kapısı yükselmez.
-- Hata kodları (RPC): ED403 not_writable, ED404 not_visible, ED422 invalid_client_kind.

create table public.order_edit_holds (
  order_id uuid primary key,
  company_id uuid not null references public.companies (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  client_kind text not null check (client_kind in ('tablet', 'web')),
  client_id uuid not null,
  claimed_at timestamptz not null default now(),
  expires_at timestamptz,
  foreign key (company_id, order_id) references public.orders (company_id, id) on delete cascade
);

create index order_edit_holds_company_id_idx on public.order_edit_holds (company_id);

-- Yazma yalnız RPC'lerle (security definer). Üyeler yalnız görebildikleri siparişin tutuşunu okur.
alter table public.order_edit_holds enable row level security;
revoke all on public.order_edit_holds from anon, authenticated;
grant select on public.order_edit_holds to authenticated;
create policy order_edit_holds_select on public.order_edit_holds
  for select to authenticated using (app.my_order(order_id));

-- Geçerli tutuş (süresi geçmiş boş sayılır) → RPC çıktı biçimi.
create function app.edit_hold_json(p_order uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'member_id', h.member_id,
    'full_name', m.full_name,
    'client_kind', h.client_kind,
    'client_id', h.client_id,
    'claimed_at', h.claimed_at,
    'expires_at', h.expires_at)
  from public.order_edit_holds h
  join public.members m on m.id = h.member_id
  where h.order_id = p_order and (h.expires_at is null or h.expires_at > now());
$$;

-- sync_push için: sipariş başka bir istemcideyse tutanın adı, değilse null.
create function app.edit_hold_conflict(p_order uuid, p_client uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.full_name
  from public.order_edit_holds h
  join public.members m on m.id = h.member_id
  where h.order_id = p_order
    and (h.expires_at is null or h.expires_at > now())
    and h.client_id <> p_client;
$$;

revoke execute on function app.edit_hold_json(uuid), app.edit_hold_conflict(uuid, uuid) from public, anon, authenticated;

-- Ortak giriş denetimi: firma yazılabilir, sipariş görünür. Sipariş satırını (kilit durumuyla) döner.
create function app.edit_hold_guard(p_order uuid)
returns timestamptz
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.current_company_id();
  v_locked timestamptz;
begin
  if v_company is null or not app.company_writable(v_company) then
    raise exception 'not_writable' using errcode = 'ED403';
  end if;
  if not app.my_order(p_order) then
    raise exception 'not_visible' using errcode = 'ED404';
  end if;
  select o.locked_at into v_locked from public.orders o where o.id = p_order;
  return coalesce(v_locked, '-infinity'::timestamptz);
end;
$$;

revoke execute on function app.edit_hold_guard(uuid) from public, anon, authenticated;

create function public.order_edit_claim(
  p_order uuid, p_client_kind text, p_client_id uuid, p_takeover boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_locked timestamptz;
  v_member uuid := app.current_member_id();
  v_company uuid := app.current_company_id();
  v_cur public.order_edit_holds;
  v_expires timestamptz;
  v_holder jsonb;
  v_inserted int;
begin
  if p_client_kind is null or p_client_kind not in ('tablet', 'web') or p_client_id is null then
    raise exception 'invalid_client_kind' using errcode = 'ED422';
  end if;
  v_locked := app.edit_hold_guard(p_order);
  -- Tamamlanmış sipariş tutuş almaz.
  if v_locked > '-infinity'::timestamptz then
    return jsonb_build_object('held_by_me', false, 'holder', null);
  end if;

  v_expires := case when p_client_kind = 'web' then now() + interval '30 minutes' else null end;

  -- İlk alma yarışı: satır yokken `for update` kilitlemez; eşzamanlı iki ilk claim PK'de çakışırdı.
  -- Önce `on conflict do nothing` ile eklenir; eklenemediyse satır başkasının, kilitli okunup aşağıdaki dallara düşülür.
  insert into public.order_edit_holds (order_id, company_id, member_id, client_kind, client_id, expires_at)
  values (p_order, v_company, v_member, p_client_kind, p_client_id, v_expires)
  on conflict (order_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select * into v_cur from public.order_edit_holds where order_id = p_order for update;
  end if;

  if v_inserted > 0 then
    null; -- bu istemci aldı
  elsif v_cur.expires_at is not null and v_cur.expires_at <= now() then
    -- süresi geçmiş: boş sayılır, yeni sahip yazılır
    update public.order_edit_holds
       set member_id = v_member, client_kind = p_client_kind, client_id = p_client_id,
           claimed_at = now(), expires_at = v_expires
     where order_id = p_order;
  elsif v_cur.client_id = p_client_id then
    -- aynı istemci: süre tazelenir, claimed_at korunur
    update public.order_edit_holds
       set member_id = v_member, client_kind = p_client_kind, expires_at = v_expires
     where order_id = p_order;
  elsif coalesce(p_takeover, false) and app.is_owner() then
    update public.order_edit_holds
       set member_id = v_member, client_kind = p_client_kind, client_id = p_client_id,
           claimed_at = now(), expires_at = v_expires
     where order_id = p_order;
  end if;

  v_holder := app.edit_hold_json(p_order);
  return jsonb_build_object('held_by_me', (v_holder ->> 'client_id')::uuid = p_client_id, 'holder', v_holder);
end;
$$;

create function public.order_edit_release(p_order uuid, p_client_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.edit_hold_guard(p_order);
  delete from public.order_edit_holds where order_id = p_order and client_id = p_client_id;
end;
$$;

create function public.order_edit_status(p_order uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.edit_hold_guard(p_order);
  return app.edit_hold_json(p_order);
end;
$$;

revoke execute on function
  public.order_edit_claim(uuid, text, uuid, boolean),
  public.order_edit_release(uuid, uuid),
  public.order_edit_status(uuid)
  from public, anon, authenticated;
grant execute on function
  public.order_edit_claim(uuid, text, uuid, boolean),
  public.order_edit_release(uuid, uuid),
  public.order_edit_status(uuid)
  to authenticated;

-- sync_push: aynı imza, create or replace; gövde 20261204000000 ile aynı, eklenen: isteğe bağlı client_id tutuş denetimi (§1c).
create or replace function public.sync_push(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
  v_company uuid := app.current_company_id();
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
  -- §3.3 yazma sırası (ebeveyn önce)
  v_tables text[] := array[
    'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
    'fabric_prices', 'variant_prices',
    'customers', 'orders', 'order_prices',
    'rooms', 'windows', 'width_segments', 'product_layers',
    'layer_prices', 'layer_addons', 'addon_prices', 'rustik_attachments',
    'order_items', 'order_item_prices', 'order_payments', 'order_contracts'
  ];
  v_table text;
  v_key text;
  v_row jsonb;
  v_rows jsonb;
  v_cols text[];
  v_acc jsonb := '[]'::jsonb;
  v_rej jsonb := '[]'::jsonb;
  v_id uuid;
  v_rv bigint;
  v_reason text;
  v_detail text;
  v_ex_company uuid;
  v_ex_order uuid;
  v_ex_assignee uuid;
  v_in_order uuid;
  v_ord uuid;
  v_oc uuid;
  v_oa uuid;
  v_r2 jsonb;
  v_ins text;
  v_set text;
  v_name text;
  v_client uuid;
  v_holder text;
  c_server_keys constant text[] :=
    array['company_id', 'created_by', 'assignee_id', 'row_version', 'updated_at', 'updated_by', 'sync_txid'];
begin
  -- K5 sürüm kapısı: yükte client_schema yok ya da eski ise hiçbir satır yazılmadan reddedilir.
  if jsonb_typeof(v_payload -> 'client_schema') is distinct from 'number'
     or (v_payload ->> 'client_schema')::numeric < app.min_client_schema() then
    raise exception 'update_required' using errcode = 'SY426';
  end if;

  -- D1 §1c: client_id isteğe bağlı; yoksa tutuş denetimi yapılmaz (eski tablet sürümü).
  if v_payload ? 'client_id' and jsonb_typeof(v_payload -> 'client_id') <> 'null' then
    begin
      v_client := (v_payload ->> 'client_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'Geçersiz client_id';
    end;
  end if;

  -- §3.2 çağrı düzeyi kontroller: hiçbir satır yazılmadan istisna
  if v_company is null then
    raise exception 'Hesap aktif değil';
  end if;
  if not app.company_writable(v_company) then
    raise exception 'Abonelik süresi dolmuş';
  end if;

  if jsonb_typeof(v_payload) <> 'object' then
    raise exception 'Geçersiz yük';
  end if;
  if v_payload ? 'tables' then
    if jsonb_typeof(v_payload -> 'tables') <> 'object' then
      raise exception 'Geçersiz yük: tables nesne olmalı';
    end if;
    for v_key in select jsonb_object_keys(v_payload -> 'tables') loop
      if not (v_key = any (v_tables)) then
        raise exception 'Bilinmeyen tablo: %', v_key;
      end if;
      if jsonb_typeof(v_payload -> 'tables' -> v_key) <> 'array' then
        raise exception 'Geçersiz yük: % dizi olmalı', v_key;
      end if;
    end loop;
  end if;

  -- company_settings (§3.4: yalnız yönetici; ad boşsa mevcut ad korunur)
  if jsonb_typeof(v_payload -> 'company_settings') = 'object' then
    begin
      v_id := null;
      if not app.is_owner() then
        v_reason := 'permission'; v_detail := 'Firma ayarını yalnız yönetici değiştirir';
        raise exception 'reject' using errcode = 'SY000';
      end if;

      v_r2 := ((v_payload -> 'company_settings') - c_server_keys) || jsonb_build_object('company_id', v_company);
      v_name := v_r2 ->> 'name';
      if v_name is null or length(btrim(v_name)) = 0 then
        v_r2 := v_r2 - 'name';
      end if;

      select string_agg(format('%I', a.attname), ', ' order by a.attname),
             string_agg(format('%1$I = r.%1$I', a.attname), ', ' order by a.attname)
               filter (where a.attname <> 'company_id')
        into v_ins, v_set
      from pg_catalog.pg_attribute a
      where a.attrelid = 'public.company_settings'::regclass and a.attnum > 0 and not a.attisdropped
        and a.attname <> 'sync_txid' and v_r2 ? (a.attname::text);

      -- Satır create_company ile vardır: önce güncelle (eksik alan, ör. boş ad, mevcut değeri korur;
      -- insert yolu eksik not null sütunda conflict'ten önce patlardı). Yoksa ekle.
      v_rv := null;
      execute format(
        'update public.company_settings tgt set %s from jsonb_populate_record(null::public.company_settings, $1) r '
        'where tgt.company_id = $2 returning tgt.row_version',
        coalesce(v_set, 'company_id = r.company_id'))
      into v_rv using v_r2, v_company;
      if v_rv is null then
        execute format(
          'insert into public.company_settings (%1$s) select %1$s from jsonb_populate_record(null::public.company_settings, $1) '
          'returning row_version', v_ins)
        into v_rv using v_r2;
      end if;

      v_acc := v_acc || jsonb_build_array(jsonb_build_object('table', 'company_settings', 'id', null, 'row_version', v_rv));
    exception
      when sqlstate 'SY000' then
        v_rej := v_rej || jsonb_build_array(jsonb_build_object(
          'table', 'company_settings', 'id', null, 'reason', v_reason, 'detail', v_detail));
      when others then
        v_rej := v_rej || jsonb_build_array(jsonb_build_object(
          'table', 'company_settings', 'id', null, 'reason', 'invalid', 'detail', sqlerrm));
    end;
  end if;

  foreach v_table in array v_tables loop
    v_rows := v_payload -> 'tables' -> v_table;
    if v_rows is null or jsonb_array_length(v_rows) = 0 then
      continue;
    end if;

    select array_agg(a.attname::text) into v_cols
    from pg_catalog.pg_attribute a
    where a.attrelid = format('public.%I', v_table)::regclass and a.attnum > 0 and not a.attisdropped
      and a.attname <> 'sync_txid';

    for v_row in select e.value from jsonb_array_elements(v_rows) as e loop
      -- Her satır kendi alt işleminde: kısıt hatası yalnız bu satırı geri alır.
      begin
        v_id := null; v_reason := null; v_detail := null;
        v_ex_company := null; v_ex_order := null; v_ex_assignee := null;

        if jsonb_typeof(v_row) <> 'object' then
          v_reason := 'invalid'; v_detail := 'Satır nesne değil';
          raise exception 'reject' using errcode = 'SY000';
        end if;
        v_id := nullif(v_row ->> 'id', '')::uuid;
        if v_id is null then
          v_reason := 'invalid'; v_detail := 'id eksik';
          raise exception 'reject' using errcode = 'SY000';
        end if;

        -- Yetki ve mevcut satır denetimi (§3.4)
        if v_table in ('fabrics', 'pleat_types', 'product_variants', 'contract_clauses', 'fabric_prices', 'variant_prices') then
          if not app.is_owner() then
            v_reason := 'permission'; v_detail := 'Katalogu yalnız yönetici değiştirir';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          execute format('select company_id from public.%I where id = $1', v_table) into v_ex_company using v_id;
          if v_ex_company is not null and v_ex_company <> v_company then
            v_reason := 'invalid'; v_detail := 'id başka bir firmaya ait';
            raise exception 'reject' using errcode = 'SY000';
          end if;

        elsif v_table = 'customers' then
          execute format('select company_id from public.%I where id = $1', v_table) into v_ex_company using v_id;
          if v_ex_company is not null and not app.my_customer(v_id) then
            v_reason := 'not_visible'; v_detail := 'Müşteri bu hesaba görünmüyor';
            raise exception 'reject' using errcode = 'SY000';
          end if;

        elsif v_table = 'orders' then
          select o.company_id, o.assignee_id into v_ex_company, v_ex_assignee from public.orders o where o.id = v_id;
          if v_ex_company is not null and (v_ex_company <> v_company or v_ex_assignee is distinct from v_member) then
            v_reason := 'not_assignee'; v_detail := 'Siparişin sorumlusu bu hesap değil';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          if v_client is not null then
            v_holder := app.edit_hold_conflict(v_id, v_client);
            if v_holder is not null then
              v_reason := 'edit_held'; v_detail := v_holder || ' düzenliyor';
              raise exception 'reject' using errcode = 'SY000';
            end if;
          end if;

        else
          -- sipariş altındakiler, sipariş fiyatları, ödemeler, sözleşme
          execute format('select company_id, order_id from public.%I where id = $1', v_table)
            into v_ex_company, v_ex_order using v_id;
          v_in_order := nullif(v_row ->> 'order_id', '')::uuid;
          v_ord := coalesce(v_ex_order, v_in_order);
          if v_ord is null then
            v_reason := 'invalid'; v_detail := 'order_id eksik';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          v_oc := null; v_oa := null;
          select o.company_id, o.assignee_id into v_oc, v_oa from public.orders o where o.id = v_ord;
          if v_oc is null then
            v_reason := 'invalid'; v_detail := 'Sipariş bulunamadı';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          if v_oc <> v_company or v_oa is distinct from v_member then
            v_reason := 'not_assignee'; v_detail := 'Siparişin sorumlusu bu hesap değil';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          if v_ex_order is not null and v_in_order is not null and v_in_order <> v_ex_order then
            v_reason := 'invalid'; v_detail := 'order_id değiştirilemez';
            raise exception 'reject' using errcode = 'SY000';
          end if;
          if v_client is not null then
            v_holder := app.edit_hold_conflict(v_ord, v_client);
            if v_holder is not null then
              v_reason := 'edit_held'; v_detail := v_holder || ' düzenliyor';
              raise exception 'reject' using errcode = 'SY000';
            end if;
          end if;
        end if;

        -- Sunucu alanları yok sayılır; yenilerini sunucu koyar.
        v_r2 := (v_row - c_server_keys) || jsonb_build_object('company_id', v_company);
        if v_table = 'customers' then
          v_r2 := v_r2 || jsonb_build_object('created_by', v_member);
        elsif v_table = 'orders' then
          v_r2 := v_r2 || jsonb_build_object('created_by', v_member, 'assignee_id', v_member);
        end if;

        select string_agg(format('%I', c), ', ' order by c),
               -- güncellemede değişmeyenler: kimlik, firma, sipariş bağı, oluşturan, sorumlu
               string_agg(format('%1$I = excluded.%1$I', c), ', ' order by c)
                 filter (where c not in ('id', 'company_id', 'order_id', 'created_by', 'assignee_id'))
          into v_ins, v_set
        from unnest(v_cols) as c
        where v_r2 ? c;

        execute format(
          'insert into public.%1$I as tgt (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1) where true '
          'on conflict (id) do update set %3$s returning tgt.row_version',
          v_table, v_ins, coalesce(v_set, 'id = excluded.id'))
        into v_rv using v_r2;

        -- D1 §1c: tamamlanan ya da silinen siparişin tutuşu düşer.
        if v_table = 'orders'
           and (nullif(v_r2 ->> 'locked_at', '') is not null or coalesce((v_r2 ->> 'deleted')::boolean, false)) then
          delete from public.order_edit_holds where order_id = v_id;
        end if;

        v_acc := v_acc || jsonb_build_array(jsonb_build_object('table', v_table, 'id', v_id, 'row_version', v_rv));
      exception
        when sqlstate 'SY000' then
          v_rej := v_rej || jsonb_build_array(jsonb_build_object(
            'table', v_table, 'id', v_id, 'reason', v_reason, 'detail', v_detail));
        when others then
          v_rej := v_rej || jsonb_build_array(jsonb_build_object(
            'table', v_table, 'id', v_id, 'reason', 'invalid', 'detail', sqlerrm));
      end;
    end loop;
  end loop;

  return jsonb_build_object('accepted', v_acc, 'rejected', v_rej, 'server_now', to_jsonb(now()));
end;
$$;

revoke execute on function public.sync_push(jsonb) from public, anon, authenticated;
grant execute on function public.sync_push(jsonb) to authenticated;
