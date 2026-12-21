-- Web canli B1-1: "degisti" sinyali. Contract: contracts/WEB_CANLI_B1_CONTRACT.md §2.
-- Yalniz ekleme: yeni yardimci (app.signal_company_change), realtime.messages okuma politikasi;
-- sync_push (20261221000000 ile birebir + sinyal), order_edit_claim ve order_edit_release create or replace
-- (imza ve davranis ayni, sonuna sinyal eklendi). Surum kapisi yukselmez. Tablet kodu degismez.

-- ---------------------------------------------------------------------------
-- 2.1 Sinyal yardimcisi (API'ye acilmaz). Payload'da kisisel veri yok: yalniz kind, order_ids, client_id (+ all).
-- Hata yazimi asla geri almaz: gövde exception blogunda.
-- ---------------------------------------------------------------------------
create function app.signal_company_change(p_company uuid, p_kind text, p_order_ids uuid[], p_client_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_payload jsonb;
begin
  begin
    if p_company is null then
      return;
    end if;
    v_ids := array(select distinct x from unnest(coalesce(p_order_ids, '{}'::uuid[])) as x where x is not null);
    if cardinality(v_ids) > 50 then
      v_payload := jsonb_build_object('kind', p_kind, 'order_ids', '[]'::jsonb, 'all', true, 'client_id', p_client_id);
    else
      v_payload := jsonb_build_object('kind', p_kind, 'order_ids', to_jsonb(v_ids), 'client_id', p_client_id);
    end if;
    perform realtime.send(v_payload, 'changed', 'company:' || p_company::text, true);
  exception when others then
    raise warning 'signal_company_change: % (%)', sqlerrm, sqlstate;
  end;
end;
$$;

revoke execute on function app.signal_company_change(uuid, text, uuid[], uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2.4 Kanal okuma politikasi: yalniz select, yalniz kendi firmasinin konusu. Insert politikasi yok.
-- Pasif uyede app.current_company_id() null: konu eslesmez (RLS ile ayni kural).
-- ---------------------------------------------------------------------------
create policy company_signal_select on realtime.messages
  for select to authenticated
  using (
    extension = 'broadcast'
    and realtime.topic() = 'company:' || app.current_company_id()::text
  );

-- ---------------------------------------------------------------------------
-- 2.3 Tutus RPC'leri (order_edit_holds'a yazanlar: claim, release). Gövdeler 20261217000000 ile ayni + sinyal.
-- Claim: yalniz tutus sahibi degistiyse (yeni, suresi gecmis, devralma); ayni istemcinin sure tazelemesi sinyal atmaz
-- (60 sn kalp atisi tum panelleri bosuna cektirirdi). Release: yalniz satir silindiyse.
-- ---------------------------------------------------------------------------
create or replace function public.order_edit_claim(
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
  v_changed boolean := false;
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
    v_changed := true; -- bu istemci aldı
  elsif v_cur.expires_at is not null and v_cur.expires_at <= now() then
    -- süresi geçmiş: boş sayılır, yeni sahip yazılır
    update public.order_edit_holds
       set member_id = v_member, client_kind = p_client_kind, client_id = p_client_id,
           claimed_at = now(), expires_at = v_expires
     where order_id = p_order;
    v_changed := true;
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
    v_changed := true;
  end if;

  if v_changed then
    perform app.signal_company_change(v_company, 'hold', array[p_order], p_client_id);
  end if;

  v_holder := app.edit_hold_json(p_order);
  return jsonb_build_object('held_by_me', (v_holder ->> 'client_id')::uuid = p_client_id, 'holder', v_holder);
end;
$$;

create or replace function public.order_edit_release(p_order uuid, p_client_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted int;
begin
  perform app.edit_hold_guard(p_order);
  delete from public.order_edit_holds where order_id = p_order and client_id = p_client_id;
  get diagnostics v_deleted = row_count;
  if v_deleted > 0 then
    perform app.signal_company_change(app.current_company_id(), 'hold', array[p_order], p_client_id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2.2 sync_push: 20261221000000_web_d10a_settings_gate.sql ile birebir; eklenen: kabul edilen satirlardan
-- etkilenen siparisler toplanir, donmeden once tek sinyal atilir.
-- ---------------------------------------------------------------------------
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
  v_upd text;
  v_name text;
  v_client uuid;
  v_holder text;
  v_ex_number int;
  v_new_number int;
  v_next int;
  v_sig_orders uuid[] := '{}';
  v_sig_any boolean := false;
  c_exempt_tables constant text[] :=
    array['pleat_types', 'product_variants', 'variant_prices', 'contract_clauses'];
  c_server_keys constant text[] :=
    array['company_id', 'created_by', 'assignee_id', 'row_version', 'updated_at', 'updated_by', 'sync_txid'];
begin
  -- K5 sürüm kapısı: yükte client_schema yok ya da eski ise hiçbir satır yazılmadan reddedilir.
  if jsonb_typeof(v_payload -> 'client_schema') is distinct from 'number'
     or (v_payload ->> 'client_schema')::numeric < app.min_client_schema() then
    raise exception 'update_required' using errcode = 'SY426';
  end if;

  -- D2 §2a: client_id zorunlu; yoksa (1.0.19 ve eskisi) hiçbir satır yazılmadan SY426.
  if jsonb_typeof(v_payload -> 'client_id') is distinct from 'string' then
    raise exception 'update_required' using errcode = 'SY426';
  end if;
  begin
    v_client := (v_payload ->> 'client_id')::uuid;
  exception when invalid_text_representation then
    raise exception 'Geçersiz client_id';
  end;

  -- §3.2 çağrı düzeyi kontroller: hiçbir satır yazılmadan istisna
  if v_company is null then
    raise exception 'Hesap aktif değil';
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

  -- D10a §2: abonelik kapısı. Salt okunur firmada yalnız ayar tabloları (muaf küme) yazılabilir;
  -- muaf olmayan boş olmayan bir tablo varsa hiçbir satır yazılmadan reddedilir.
  if not app.company_writable(v_company) then
    for v_key in select jsonb_object_keys(coalesce(v_payload -> 'tables', '{}'::jsonb)) loop
      if not (v_key = any (c_exempt_tables)) and jsonb_array_length(v_payload -> 'tables' -> v_key) > 0 then
        raise exception 'Abonelik süresi dolmuş';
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
      v_sig_any := true;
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
        v_new_number := null;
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
          v_holder := app.edit_hold_conflict(v_id, v_client);
          if v_holder is not null then
            v_reason := 'edit_held'; v_detail := v_holder || ' düzenliyor';
            raise exception 'reject' using errcode = 'SY000';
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
          v_holder := app.edit_hold_conflict(v_ord, v_client);
          if v_holder is not null then
            v_reason := 'edit_held'; v_detail := v_holder || ' düzenliyor';
            raise exception 'reject' using errcode = 'SY000';
          end if;
        end if;

        -- Sunucu alanları yok sayılır; yenilerini sunucu koyar.
        v_r2 := (v_row - c_server_keys) || jsonb_build_object('company_id', v_company);
        if v_table = 'customers' then
          v_r2 := v_r2 || jsonb_build_object('created_by', v_member);
        elsif v_table = 'orders' then
          v_r2 := v_r2 || jsonb_build_object('created_by', v_member, 'assignee_id', v_member);
          if v_ex_company is not null then
            -- D2 §2b: var olan siparişin numarası değişmez; bulutta duran korunur.
            select o.number into v_ex_number from public.orders o where o.id = v_id;
            v_r2 := v_r2 || jsonb_build_object('number', v_ex_number);
          else
            -- D2 §2b: yeni sipariş. Sayaç satırı kilitlenir: eşzamanlı iki yeni sipariş sıraya girer,
            -- ikincisi birincinin işlenmiş numarasını görür.
            insert into public.order_number_counters (company_id) values (v_company)
            on conflict (company_id) do nothing;
            perform 1 from public.order_number_counters c where c.company_id = v_company for update;
          end if;
          if v_ex_company is null and exists (
            select 1 from public.orders o
            where o.company_id = v_company and o.number = nullif(v_r2 ->> 'number', '')::int) then
            -- numara başka siparişte: sayaçtan sıradaki (reserve_order_numbers deseni).
            loop
              update public.order_number_counters c
                 set next_number = c.next_number + 1
               where c.company_id = v_company
              returning c.next_number - 1 into v_next;
              exit when not exists (
                select 1 from public.orders o where o.company_id = v_company and o.number = v_next);
            end loop;
            v_new_number := v_next;
            v_r2 := v_r2 || jsonb_build_object('number', v_new_number);
          end if;
        end if;

        select string_agg(format('%I', c), ', ' order by c),
               -- güncellemede değişmeyenler: kimlik, firma, sipariş bağı, oluşturan, sorumlu
               string_agg(format('%1$I = excluded.%1$I', c), ', ' order by c)
                 filter (where c not in ('id', 'company_id', 'order_id', 'created_by', 'assignee_id'))
          into v_ins, v_set
        from unnest(v_cols) as c
        where v_r2 ? c;

        if v_ex_company is not null then
          -- D2e: bulutta o id'li satır VAR: yalnız yükte gelen sütunlar güncellenir (kısmi satır olur; insert
          -- yolundaki NOT NULL denetimi eksik sütunda satırı düşürürdü). Değişmeyenler: kimlik, firma, sipariş
          -- bağı, oluşturan, sorumlu. Damgalar (row_version, sync_txid, updated_*) UPDATE tetikleyicisinden gelir.
          select string_agg(format('%I', c), ', ' order by c)
            into v_upd
          from unnest(v_cols) as c
          where v_r2 ? c and c not in ('id', 'company_id', 'order_id', 'created_by', 'assignee_id');
          execute format(
            'update public.%1$I as tgt set %2$s where tgt.id = $2 and tgt.company_id = $3 returning tgt.row_version',
            v_table,
            case when v_upd is null then 'deleted = tgt.deleted'
                 else format('(%1$s) = (select %1$s from jsonb_populate_record(null::public.%2$I, $1))', v_upd, v_table) end)
          into v_rv using v_r2, v_id, v_company;
          -- İkinci kat savunma: satır bu firmada değilse sessizce kabul edilmez.
          if v_rv is null then
            v_reason := 'invalid'; v_detail := 'id başka bir firmaya ait';
            raise exception 'reject' using errcode = 'SY000';
          end if;
        else
          execute format(
            'insert into public.%1$I as tgt (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1) where true '
            'on conflict (id) do update set %3$s returning tgt.row_version',
            v_table, v_ins, coalesce(v_set, 'id = excluded.id'))
          into v_rv using v_r2;
        end if;

        -- D1 §1c: tamamlanan ya da silinen siparişin tutuşu düşer.
        if v_table = 'orders'
           and (nullif(v_r2 ->> 'locked_at', '') is not null or coalesce((v_r2 ->> 'deleted')::boolean, false)) then
          delete from public.order_edit_holds where order_id = v_id;
        end if;

        -- B1: sinyal için etkilenen sipariş (yalnız kabul edilen satırlar).
        v_sig_any := true;
        if v_table = 'orders' then
          v_sig_orders := v_sig_orders || v_id;
        elsif v_table not in ('fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
                              'fabric_prices', 'variant_prices', 'customers') then
          v_sig_orders := v_sig_orders || v_ord;
        end if;

        v_acc := v_acc || jsonb_build_array(
          jsonb_build_object('table', v_table, 'id', v_id, 'row_version', v_rv)
          || case when v_new_number is not null then jsonb_build_object('number', v_new_number) else '{}'::jsonb end);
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

  -- B1: yazım bittikten sonra tek "değişti" sinyali; hiçbir şey kabul edilmediyse atılmaz.
  -- Sinyal hatası yazımı geri almaz (yardımcı kendi içinde yakalar).
  if v_sig_any then
    perform app.signal_company_change(v_company, 'data', v_sig_orders, v_client);
  end if;

  return jsonb_build_object('accepted', v_acc, 'rejected', v_rej, 'server_now', to_jsonb(now()));
end;
$$;

revoke execute on function public.sync_push(jsonb) from public, anon, authenticated;
grant execute on function public.sync_push(jsonb) to authenticated;
