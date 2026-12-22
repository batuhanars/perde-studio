-- Teslim Revize BB (Marka 1): marka tablosu, veri katmani. Contract: contracts/TESLIM_REVIZE_BB_CONTRACT.md.
-- Yalniz ekleme: yeni tablo (brands), null olabilen yeni sutun (fabrics.brand_id), yeni yardimcilar ve tetik.
-- fabrics.brand metni KALIR ve bagli markanin adina esit tutulur (eski istemci okur). Surum kapisi
-- (app.min_client_schema) YUKSELMEZ. Kural: metin ile bag celisirse metin kazanir (eski istemci yalniz metin yazar).
-- sync_pull / sync_push / app.complete_account_deletion create or replace (govde onceki surumle ayni, 'brands' eklendi).

-- ---------------------------------------------------------------------------
-- 1. Ortak anahtar: tabletteki shared/domain/brand.ts brandKey ile BIREBIR ayni sonuc
-- ---------------------------------------------------------------------------

-- trim -> Turkce harf katlama (i I I-noktali i-noktasiz -> i, c g o s u) -> kucuk harf -> [a-z0-9] disini sil.
create function app.brand_key(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    lower(translate(btrim(coalesce(p_name, '')), 'İIıÇçĞğÖöŞşÜü', 'iiiccggoossuu')),
    '[^a-z0-9]', '', 'g')
$$;

-- Bugunku katalog gruplamasi (trim + Turkce buyuk/kucuk harf duyarsiz; brand_key DEGIL: Tac / Taç ayri kalir).
-- tablet shared/domain/catalog.ts foldTr = toLocaleLowerCase('tr'): I -> i-noktasiz, I-noktali -> i.
create function app.brand_fold(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(translate(btrim(coalesce(p_name, '')), 'IİÇĞÖŞÜ', 'ıiçğöşü'))
$$;

revoke execute on function app.brand_key(text), app.brand_fold(text) from public, anon;
grant execute on function app.brand_key(text), app.brand_fold(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. brands (firma geneli katalog tablosu; fabrics ile ayni desen)
-- ---------------------------------------------------------------------------

create table public.brands (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  name text not null,
  supplier_name text,
  phone text,
  email text,
  address text,
  note text,
  created_at timestamptz not null,
  archived_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  sync_txid xid8 not null default pg_current_xact_id(),
  unique (company_id, id)
);
alter table public.brands alter column sync_txid drop default;

create index brands_company_row_version_idx on public.brands (company_id, row_version);
create index brands_company_sync_txid_idx on public.brands (company_id, sync_txid);
create index brands_company_fold_idx on public.brands (company_id, app.brand_fold(name));

alter table public.brands enable row level security;
create trigger brands_stamp_row before insert or update on public.brands
  for each row execute function app.stamp_row();
revoke all on public.brands from anon, authenticated;
create policy brands_select on public.brands
  for select to authenticated using (company_id = app.current_company_id());
grant select on public.brands to authenticated;

-- ---------------------------------------------------------------------------
-- 3. fabrics.brand_id + tetik (metin kazanir)
-- ---------------------------------------------------------------------------

alter table public.fabrics add column brand_id uuid;
alter table public.fabrics add foreign key (company_id, brand_id) references public.brands (company_id, id);
create index fabrics_brand_id_idx on public.fabrics (company_id, brand_id);

create function app.fabric_link_brand()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_brand public.brands%rowtype;
  v_found boolean := false;
begin
  -- Silinmis satir ve bos marka metni baglanmaz.
  if new.deleted or btrim(coalesce(new.brand, '')) = '' then
    return new;
  end if;

  if new.brand_id is not null then
    select * into v_brand from public.brands b
    where b.id = new.brand_id and b.company_id = new.company_id and not b.deleted;
    if found then
      if app.brand_key(new.brand) = app.brand_key(v_brand.name) then
        -- Uyumlu: dokunma, yalniz yazilis birligi (metin = bagli markanin adi).
        new.brand := v_brand.name;
        return new;
      end if;
      -- Metin baglantiyla celisiyor: metin kazanir, asagida yeniden cozulur.
    end if;
  end if;

  -- Metinden coz: once buyuk/kucuk harf duyarsiz tam eslesme, yoksa brand_key eslesmesi (en eski), yoksa yeni marka.
  -- Arsivlenmis marka eslesir; silinmis (deleted) eslesmez.
  select * into v_brand from public.brands b
  where b.company_id = new.company_id and not b.deleted and app.brand_fold(b.name) = app.brand_fold(new.brand)
  order by b.created_at, b.id limit 1;
  v_found := found;
  if not v_found then
    select * into v_brand from public.brands b
    where b.company_id = new.company_id and not b.deleted and app.brand_key(b.name) = app.brand_key(new.brand)
      and app.brand_key(new.brand) <> ''
    order by b.created_at, b.id limit 1;
    v_found := found;
  end if;
  if not v_found then
    insert into public.brands (id, company_id, name, created_at)
    values (gen_random_uuid(), new.company_id, btrim(new.brand), now())
    returning * into v_brand;
  end if;

  new.brand_id := v_brand.id;
  new.brand := v_brand.name;
  return new;
end;
$$;

revoke execute on function app.fabric_link_brand() from public, anon, authenticated;

create trigger fabrics_brand_link before insert or update on public.fabrics
  for each row execute function app.fabric_link_brand();

-- ---------------------------------------------------------------------------
-- 4. Mevcut veri: bugunku katalog gruplamasiyla (silinmemis, arsivli dahil)
-- ---------------------------------------------------------------------------

-- Grup basina bir marka; ad = gruptaki en eski kaydin yazilisi, created_at = o kaydin created_at'i.
insert into public.brands (id, company_id, name, created_at)
select gen_random_uuid(), g.company_id, g.name, g.created_at
from (
  select distinct on (f.company_id, app.brand_fold(f.brand))
         f.company_id, btrim(f.brand) as name, f.created_at
  from public.fabrics f
  where not f.deleted and btrim(f.brand) <> ''
  order by f.company_id, app.brand_fold(f.brand), f.created_at, f.id
) g;

-- Bagla ve metni marka adina esitle (UPDATE tetikleyicisi row_version / sync_txid yazar: tabletler artimli ceker).
-- Tetik: brand_id dolu + uyumlu metin = yalniz yazilis birligi.
update public.fabrics f
set brand_id = b.id, brand = b.name
from public.brands b
where not f.deleted and btrim(f.brand) <> ''
  and b.company_id = f.company_id and not b.deleted
  and app.brand_fold(b.name) = app.brand_fold(f.brand);


-- ---------------------------------------------------------------------------
-- 5. sync_pull: brands fabrics'ten ONCE. Govde 20261204000000 ile ayni.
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
    'brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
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
  -- K5 sürüm kapısı: istemci sürümü yok ya da eski ise hiçbir şey okunmadan reddedilir.
  if p_client is null or p_client < app.min_client_schema() then
    raise exception 'update_required' using errcode = 'SY426';
  end if;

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

-- ---------------------------------------------------------------------------
-- 6. sync_push: 20261222000000 ile birebir; eklenen: 'brands' (fabrics'ten once, katalogla ayni yetki dali,
--    sinyalde siparis degil).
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
    'brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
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
        if v_table in ('brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses', 'fabric_prices', 'variant_prices') then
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
        elsif v_table not in ('brands', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses',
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

-- ---------------------------------------------------------------------------
-- 7. Hesap silme: brands, fabrics'ten SONRA (FK sirasi). Gövde 20261209000000 ile ayni.
-- ---------------------------------------------------------------------------
create or replace function app.complete_account_deletion(p_id uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.account_deletion_requests%rowtype;
  v_company_id uuid;
  v_name text;
  v_member_ids uuid[];
begin
  select * into v_req from public.account_deletion_requests where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'PY409';
  end if;
  if v_req.delete_after > app.istanbul_today() then
    raise exception 'too_early' using errcode = 'PY412';
  end if;

  v_company_id := v_req.company_id;
  select s.name into v_name from public.company_settings s where s.company_id = v_company_id;
  select coalesce(array_agg(m.id), '{}') into v_member_ids
  from public.members m where m.company_id = v_company_id;

  -- Sistem yöneticisi hesabı bu yolla silinmez (girişini kaybeder).
  if exists (select 1 from public.system_admins a where a.user_id = any (v_member_ids)) then
    raise exception 'protected_admin' using errcode = 'PY422';
  end if;

  -- Firma verisi: yapraktan köke (FK sırası).
  delete from public.order_item_prices where company_id = v_company_id;
  delete from public.order_prices where company_id = v_company_id;
  delete from public.layer_prices where company_id = v_company_id;
  delete from public.addon_prices where company_id = v_company_id;
  delete from public.variant_prices where company_id = v_company_id;
  delete from public.fabric_prices where company_id = v_company_id;
  delete from public.order_payments where company_id = v_company_id;
  delete from public.order_contracts where company_id = v_company_id;
  delete from public.order_items where company_id = v_company_id;
  delete from public.rustik_attachments where company_id = v_company_id;
  delete from public.layer_addons where company_id = v_company_id;
  delete from public.product_layers where company_id = v_company_id;
  delete from public.width_segments where company_id = v_company_id;
  delete from public.windows where company_id = v_company_id;
  delete from public.rooms where company_id = v_company_id;
  delete from public.orders where company_id = v_company_id;
  delete from public.customers where company_id = v_company_id;
  delete from public.contract_clauses where company_id = v_company_id;
  delete from public.order_number_counters where company_id = v_company_id;
  delete from public.product_variants where company_id = v_company_id;
  delete from public.pleat_types where company_id = v_company_id;
  delete from public.fabrics where company_id = v_company_id;
  delete from public.brands where company_id = v_company_id;

  -- Kalan kayıtlar üye kimliğinden arındırılır (ödeme ve abonelik kayıtları saklanır).
  update public.payment_notices set created_by = null where company_id = v_company_id;
  update public.subscription_changes set created_by = null
    where company_id = v_company_id and created_by = any (v_member_ids);
  update public.account_deletion_requests set requested_by = null where company_id = v_company_id;

  delete from public.consents where member_id = any (v_member_ids);
  delete from public.company_settings where company_id = v_company_id;
  delete from public.members where company_id = v_company_id;
  delete from auth.users where id = any (v_member_ids);

  -- Bekleyen ödeme bildirimi yönetici listesinde asılı kalmasın.
  update public.payment_notices
  set status = 'cancelled', decided_at = now()
  where company_id = v_company_id and status = 'pending';

  update public.companies set deleted_at = now(), deleted_name = v_name where id = v_company_id;

  -- Eski (vazgeçilmiş) talepler de sahibin kişisel bilgisini taşımaz.
  update public.account_deletion_requests
  set owner_name = null, owner_email = null
  where company_id = v_company_id;

  update public.account_deletion_requests
  set status = 'completed', completed_at = now(), completed_by = p_actor,
      -- Yöneticinin kendi elle silmesi için "silindi" bilgisi gitmez; yalnız otomatik (p_actor null) silme bildirilir.
      completed_notified_at = case when p_actor is null then null else now() end
  where id = p_id;
end;
$$;
