-- Senkron 2. adim: silme kalici ve alta yayilir; silinen musteriye / odaya baska cihazdan yeni kayit eklenmisse
-- kayit korunur ve kullaniciya sorulur ("Kalsin / Yine de Sil"). Karar: sahibi, 2027-01-02.
--   * Silinmis siparis eski kopyadan dirilmez; altina gelen satir silinmis yazilir. Istisna: yukte `restore: true`.
--   * Silinen siparis / oda / pencere / katman / kalemin altinda kalan canli satirlar da silinir.
--   * Silinmis musteride canli siparis ya da silinmis odada canli pencere kalirsa ust kayit geri gelir ve
--     sync_conflicts'e yazilir. Cevap: sync_conflict_resolve.
-- Katalog (kumas, marka, tur) kapsam disi. Yukteki yeni alanlar (`restore`, `parents`) istege bagli.

-- ---------------------------------------------------------------------------
-- 1. Sorulacak cakismalar. Erisim yalniz asagidaki RPC'lerle.
-- ---------------------------------------------------------------------------
create table public.sync_conflicts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete cascade,
  room_id uuid references public.rooms (id) on delete cascade,
  -- Kaydi geri getiren siparis (odada: odanin siparisi)
  order_id uuid not null references public.orders (id) on delete cascade,
  created_at timestamptz not null default now(),
  kept_at timestamptz,
  kept_by uuid references public.members (id) on delete set null,
  check (num_nonnulls(customer_id, room_id) = 1)
);
-- Ayni kayit icin tek acik soru
create unique index sync_conflicts_open_customer on public.sync_conflicts (customer_id) where kept_at is null and customer_id is not null;
create unique index sync_conflicts_open_room on public.sync_conflicts (room_id) where kept_at is null and room_id is not null;
create index sync_conflicts_company_idx on public.sync_conflicts (company_id) where kept_at is null;
create index sync_conflicts_order_idx on public.sync_conflicts (order_id);

alter table public.sync_conflicts enable row level security;
revoke all on public.sync_conflicts from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Yazimdan sonra: once geri gelenler, sonra yayilan silmeler.
-- p_saved: bu yukte silinenlerin onceki hali; p_parents: cihazin gonderdigi ust kayitlar
-- ({"customers": [{id, name, phone, address}], "rooms": [{id, name}]}), yalniz bos kalan adi doldurur.
-- ---------------------------------------------------------------------------
create function app.settle_deletions(p_company uuid, p_orders uuid[], p_customers uuid[], p_saved jsonb, p_parents jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
  v_src jsonb;
begin
  for v in
    select c.id, (array_agg(o.id order by o.row_version desc))[1] as order_id
    from public.customers c
    join public.orders o on o.customer_id = c.id and o.company_id = c.company_id and not o.deleted
    where c.company_id = p_company and c.deleted and (c.id = any (p_customers) or o.id = any (p_orders))
    group by c.id
  loop
    v_src := coalesce(
      p_saved -> ('customers:' || v.id),
      (select p.value from jsonb_array_elements(
         case when jsonb_typeof(p_parents -> 'customers') = 'array' then p_parents -> 'customers' else '[]'::jsonb end) p
       where p.value ->> 'id' = v.id::text limit 1),
      '{}'::jsonb);
    update public.customers c
       set deleted = false,
           name = coalesce(nullif(btrim(v_src ->> 'name'), ''), 'İsimsiz Müşteri'),
           phone = v_src ->> 'phone',
           address = v_src ->> 'address'
     where c.id = v.id;
    insert into public.sync_conflicts (company_id, customer_id, order_id) values (p_company, v.id, v.order_id)
    on conflict (customer_id) where kept_at is null and customer_id is not null
      do update set order_id = excluded.order_id, created_at = now();
  end loop;

  for v in
    select r.id, r.order_id
    from public.rooms r
    join public.orders o on o.id = r.order_id and not o.deleted
    where r.order_id = any (p_orders) and r.company_id = p_company and r.deleted
      and exists (select 1 from public.windows w where w.order_id = r.order_id and w.room_id = r.id and not w.deleted)
  loop
    v_src := coalesce(
      p_saved -> ('rooms:' || v.id),
      (select p.value from jsonb_array_elements(
         case when jsonb_typeof(p_parents -> 'rooms') = 'array' then p_parents -> 'rooms' else '[]'::jsonb end) p
       where p.value ->> 'id' = v.id::text limit 1),
      '{}'::jsonb);
    update public.rooms r
       set deleted = false, name = coalesce(nullif(btrim(v_src ->> 'name'), ''), 'Oda')
     where r.id = v.id;
    insert into public.sync_conflicts (company_id, room_id, order_id) values (p_company, v.id, v.order_id)
    on conflict (room_id) where kept_at is null and room_id is not null
      do update set created_at = now();
  end loop;

  -- Silme alta yayilir; ust once. Ayni kurallar: 20270118000000_pull_orphan_guard.
  update public.rooms t set deleted = true
   where t.order_id = any (p_orders) and t.company_id = p_company and not t.deleted
     and (exists (select 1 from public.orders o where o.id = t.order_id and o.deleted));
  update public.windows t set deleted = true
   where t.order_id = any (p_orders) and t.company_id = p_company and not t.deleted
     and (exists (select 1 from public.orders o where o.id = t.order_id and o.deleted)
          or exists (select 1 from public.rooms r where r.id = t.room_id and r.deleted));
  update public.width_segments t set deleted = true
   where t.order_id = any (p_orders) and t.company_id = p_company and not t.deleted
     and (exists (select 1 from public.orders o where o.id = t.order_id and o.deleted)
          or exists (select 1 from public.windows w where w.id = t.window_id and w.deleted));
  update public.product_layers t set deleted = true
   where t.order_id = any (p_orders) and t.company_id = p_company and not t.deleted
     and (exists (select 1 from public.orders o where o.id = t.order_id and o.deleted)
          or exists (select 1 from public.windows w where w.id = t.window_id and w.deleted));
  update public.layer_addons t set deleted = true
   where t.order_id = any (p_orders) and t.company_id = p_company and not t.deleted
     and exists (select 1 from public.product_layers l where l.id = t.layer_id and l.deleted);
  update public.order_items t set deleted = true
   where t.order_id = any (p_orders) and t.company_id = p_company and not t.deleted
     and exists (select 1 from public.orders o where o.id = t.order_id and o.deleted);
  -- Buradan sonrasi ust kaydin kimliginden bulunur: bu tablolarda order_id dizini yok.
  update public.layer_prices t set deleted = true
   where t.id in (select l.id from public.product_layers l where l.order_id = any (p_orders) and l.deleted)
     and t.company_id = p_company and not t.deleted;
  update public.rustik_attachments t set deleted = true
   where (t.id in (select l.id from public.product_layers l where l.order_id = any (p_orders) and l.deleted)
          or t.rustik_layer_id in (select l.id from public.product_layers l where l.order_id = any (p_orders) and l.deleted))
     and t.company_id = p_company and not t.deleted;
  update public.addon_prices t set deleted = true
   where t.id in (select a.id from public.layer_addons a where a.order_id = any (p_orders) and a.deleted)
     and t.company_id = p_company and not t.deleted;
  update public.order_item_prices t set deleted = true
   where t.id in (select i.id from public.order_items i where i.order_id = any (p_orders) and i.deleted)
     and t.company_id = p_company and not t.deleted;
  update public.order_prices t set deleted = true
   where t.id in (select o.id from public.orders o where o.id = any (p_orders) and o.deleted)
     and t.company_id = p_company and not t.deleted;
  update public.order_contracts t set deleted = true
   where t.order_id in (select o.id from public.orders o where o.id = any (p_orders) and o.deleted)
     and t.company_id = p_company and not t.deleted;
  update public.order_payments t set deleted = true
   where t.order_id in (select o.id from public.orders o where o.id = any (p_orders) and o.deleted)
     and t.company_id = p_company and not t.deleted;
end;
$$;

revoke execute on function app.settle_deletions(uuid, uuid[], uuid[], jsonb, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Acik sorular sync_pull cevabinda gider (`conflicts`): istemci ayri sorgu yapmaz. Yalniz isin sorumlusu gorur.
-- Kayit o arada silindiyse soru kendiliginden duser.
-- ---------------------------------------------------------------------------
create function app.open_sync_conflicts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', s.id,
           'kind', case when s.customer_id is not null then 'customer' else 'room' end,
           'customer_id', o.customer_id, 'room_id', s.room_id,
           'name', coalesce(c.name, r.name),
           'order_id', s.order_id, 'order_number', o.number, 'created_at', s.created_at)
         order by s.created_at desc, s.id), '[]'::jsonb)
  from public.sync_conflicts s
  join public.orders o on o.id = s.order_id and not o.deleted and o.assignee_id = app.current_member_id()
  left join public.customers c on c.id = s.customer_id and not c.deleted
  left join public.rooms r on r.id = s.room_id and not r.deleted
  where s.company_id = app.current_company_id() and s.kept_at is null and (c.id is not null or r.id is not null);
$$;

revoke execute on function app.open_sync_conflicts() from public, anon;
grant execute on function app.open_sync_conflicts() to authenticated;

-- Cevap: p_delete = false "Kalsin" (kayda dokunmaz), true "Yine de Sil" (musteri + canli isleri / oda + alti, tek islemde).
-- Hata kodlari: PY401 not_authenticated, PY403 forbidden (abonelik salt okunur dahil), PY409 is baska cihazda acik,
-- baskasinin ya da (odada) tamamlanmis. Soru zaten kapanmissa sessizce doner.
create function public.sync_conflict_resolve(p_id uuid, p_delete boolean, p_client_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.current_member_id();
  v_company uuid := app.current_company_id();
  v_conflict public.sync_conflicts%rowtype;
  v_orders uuid[];
begin
  if v_member is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  if v_company is null or not app.company_writable(v_company) then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  perform set_config('app.client_id', p_client_id::text, true);

  select s.* into v_conflict
  from public.sync_conflicts s
  join public.orders o on o.id = s.order_id and o.assignee_id = v_member
  where s.id = p_id and s.company_id = v_company and s.kept_at is null;
  if not found then
    return;
  end if;

  if not coalesce(p_delete, false) then
    update public.sync_conflicts s set kept_at = now(), kept_by = v_member where s.id = p_id;
    perform app.signal_company_change(v_company, 'data', array[v_conflict.order_id], p_client_id);
    return;
  end if;

  select coalesce(array_agg(o.id order by o.id), '{}') into v_orders
  from public.orders o
  where not o.deleted and o.company_id = v_company
    and (o.customer_id = v_conflict.customer_id or (v_conflict.room_id is not null and o.id = v_conflict.order_id));
  perform 1 from public.orders o where o.id = any (v_orders) order by o.id for no key update;
  if exists (select 1 from public.orders o
             where o.id = any (v_orders)
               and (o.assignee_id is distinct from v_member
                    or app.edit_hold_conflict(o.id, p_client_id) is not null
                    or (v_conflict.room_id is not null and o.locked_at is not null))) then
    raise exception 'conflict_busy' using errcode = 'PY409';
  end if;

  if v_conflict.customer_id is not null then
    update public.orders o set deleted = true where o.id = any (v_orders);
    update public.customers c set deleted = true where c.id = v_conflict.customer_id;
    delete from public.order_edit_holds h where h.order_id = any (v_orders);
  else
    update public.windows w set deleted = true
     where w.order_id = v_conflict.order_id and w.room_id = v_conflict.room_id and not w.deleted;
    update public.rooms r set deleted = true where r.id = v_conflict.room_id;
  end if;
  perform app.settle_deletions(v_company, v_orders, '{}', '{}', '{}');
  perform app.signal_company_change(v_company, 'data', v_orders, p_client_id);
end;
$$;

revoke execute on function public.sync_conflict_resolve(uuid, boolean, uuid) from public, anon;
grant execute on function public.sync_conflict_resolve(uuid, boolean, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. sync_push. Govde 20270115000000 ile ayni; fark: siparis kilidi, kalici silme, v_saved ve settle_deletions.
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
    'suppliers', 'brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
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
  v_ex_deleted boolean;
  v_parent_deleted boolean;
  v_restore boolean := false;
  v_lock_orders uuid[];
  v_before jsonb;
  v_touch_customers uuid[] := '{}';
  -- Bu yükte silinen müşteri ve odaların silinmeden önceki alanları ("tablo:id" -> satır)
  v_saved jsonb := '{}'::jsonb;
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
  -- YK: islem kaydinin kaynagi (tablet / panel) bundan okunur.
  perform set_config('app.client_id', v_client::text, true);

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

  -- Kullanıcı yedekten geri yüklediyse silinmiş sipariş dirilebilir (uygulama bu alanı açıkça gönderir).
  v_restore := coalesce(v_payload -> 'restore' = 'true'::jsonb, false);

  -- Yükteki siparişler baştan, hep aynı sırayla kilitlenir: biri siparişi silerken öteki altına canlı satır yazamaz,
  -- iki yük birbirini kilitleyemez. Biçimsiz kimlik burada atlanır, kendi satırında reddedilir.
  select array_agg(distinct x.oid::uuid) into v_lock_orders
  from (
    select case when t.key = 'orders' then r.value ->> 'id' else r.value ->> 'order_id' end as oid
    from jsonb_each(coalesce(v_payload -> 'tables', '{}'::jsonb)) as t, jsonb_array_elements(t.value) as r
    where jsonb_typeof(r.value) = 'object'
  ) x
  where x.oid ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  perform 1 from public.orders o
  where o.id = any (v_lock_orders) and o.company_id = v_company
  order by o.id for no key update;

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
        v_ex_deleted := null; v_parent_deleted := false;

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
        if v_table in ('suppliers', 'brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses', 'fabric_prices', 'variant_prices') then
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
          select o.company_id, o.assignee_id, o.deleted into v_ex_company, v_ex_assignee, v_ex_deleted
          from public.orders o where o.id = v_id;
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
          select o.company_id, o.assignee_id, o.deleted into v_oc, v_oa, v_parent_deleted from public.orders o where o.id = v_ord;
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

        -- Silme kalıcıdır: silinmiş sipariş ve altındakiler eski kopyadan dirilmez. Satır reddedilmez, silinmiş
        -- yazılır; cihaz sonraki çekmede silinmiş hâli alır.
        if v_table = 'orders' then
          if v_ex_deleted and not v_restore then
            v_r2 := v_r2 || '{"deleted": true}'::jsonb;
          end if;
        elsif v_parent_deleted then
          v_r2 := v_r2 || '{"deleted": true}'::jsonb;
        elsif v_table = 'windows' and v_ex_company is not null and not v_restore then
          -- Silinmiş odanın silinmiş penceresine eski düzeltme: dirilmez. (Geri almada oda aynı yükte önce dirilir;
          -- bulutta hiç olmayan yeni pencere ise odayı aşağıda geri getirir.)
          if exists (select 1 from public.windows w join public.rooms r on r.id = w.room_id
                     where w.id = v_id and w.deleted and r.deleted) then
            v_r2 := v_r2 || '{"deleted": true}'::jsonb;
          end if;
        end if;

        if v_table in ('customers', 'rooms') and v_ex_company is not null
           and coalesce((v_r2 ->> 'deleted')::boolean, false) then
          -- Silme tetikleyicisi adı temizler; kayıt geri gelirse buradan doldurulur.
          execute format('select to_jsonb(x) from public.%I x where x.id = $1 and not x.deleted', v_table)
            into v_before using v_id;
          if v_before is not null then
            v_saved := v_saved || jsonb_build_object(v_table || ':' || v_id, v_before);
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

        -- D1 §1c: tamamlanan, iptal edilen ya da silinen siparişin tutuşu düşer (BE: cancelled_at dolu).
        if v_table = 'orders'
           and (nullif(v_r2 ->> 'locked_at', '') is not null
                or nullif(v_r2 ->> 'cancelled_at', '') is not null
                or coalesce((v_r2 ->> 'deleted')::boolean, false)) then
          delete from public.order_edit_holds where order_id = v_id;
        end if;

        -- B1: sinyal için etkilenen sipariş (yalnız kabul edilen satırlar).
        v_sig_any := true;
        if v_table = 'customers' then
          v_touch_customers := v_touch_customers || v_id;
        end if;
        if v_table = 'orders' then
          v_sig_orders := v_sig_orders || v_id;
        elsif v_table not in ('suppliers', 'brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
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

  -- Çakışma ve silme yayılımı. Hata yazımı geri almaz: kalan yetim satırı sync_pull zaten canlı göndermez.
  if cardinality(v_sig_orders) > 0 or cardinality(v_touch_customers) > 0 then
    begin
      perform app.settle_deletions(v_company, v_sig_orders, v_touch_customers, v_saved,
                                   coalesce(v_payload -> 'parents', '{}'::jsonb));
    exception when others then
      raise warning 'settle_deletions: % %', sqlstate, sqlerrm;
    end;
  end if;

  -- B1: yazım bittikten sonra tek "değişti" sinyali; hiçbir şey kabul edilmediyse atılmaz.
  -- Sinyal hatası yazımı geri almaz (yardımcı kendi içinde yakalar).
  if v_sig_any then
    perform app.signal_company_change(v_company, 'data', v_sig_orders, v_client);
  end if;

  return jsonb_build_object('accepted', v_acc, 'rejected', v_rej, 'server_now', to_jsonb(now()));
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. sync_pull. Govde 20270118000000 ile ayni; fark: `conflicts`.
-- ---------------------------------------------------------------------------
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
    'tables', v_out,
    'conflicts', app.open_sync_conflicts()
  );
end;
$$;
