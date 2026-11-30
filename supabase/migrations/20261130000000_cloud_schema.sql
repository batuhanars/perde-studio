-- Bulut K3a: senkron tabloları, fiyat tabloları, company_settings alanları,
-- bileşik fk'ler, stamp_row ve purge_tombstone tetikleyicileri.
-- Contract: contracts/BULUT_SEMASI_CONTRACT.md (§2, §3, §5)
-- Yazma yolu yok (K4); RLS politikaları ve grant'lar K3b migration'ında.

-- ---------------------------------------------------------------------------
-- Sunucu alanları: row_version sırası ve tek tetikleyici fonksiyon
-- ---------------------------------------------------------------------------

create sequence app.row_version_seq;

-- Gelen updated_at / updated_by / row_version ne olursa olsun ezilir (cihaz saati yok).
-- security definer: sırayı yazan rolden bağımsız ilerletir; postgres ile yazılınca updated_by null.
create function app.stamp_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := app.current_member_id();
  new.row_version := nextval('app.row_version_seq');
  return new;
end;
$$;

-- Silinen satırda kişisel alanları temizler (contract §5; yereldeki TOMBSTONE_PURGE ile bire bir).
-- stamp_row'dan bağımsız. Canlı satıra (deleted = false) dokunmaz.
create function app.purge_tombstone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.deleted then
    case tg_table_name
      when 'order_contracts' then
        new.snapshot := '{}'::jsonb;
        new.customer_signature := null;
        new.customer_signed_at := null;
        new.seller_signature := null;
        new.seller_signed_at := null;
        new.customer_national_id := null;
        new.reopened_at := null;
      when 'customers' then
        new.name := '';
        new.phone := null;
        new.address := null;
      when 'orders' then
        new.note := null;
        new.payment_terms := null;
        new.model_no := null;
      when 'rooms' then
        new.name := '';
      when 'windows', 'width_segments', 'product_layers' then
        new.note := null;
      when 'order_items' then
        new.name := '';
      else
        null;
    end case;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- company_settings: firma ayarı alanları (§3.1); K1 tetikleyicisi yerine stamp_row
-- ---------------------------------------------------------------------------

drop trigger company_settings_touch_updated_at on public.company_settings;

alter table public.company_settings
  add column address text,
  add column tax_office text,
  add column tax_number text,
  -- data URI metni; sınır contract §8.2.4
  add column logo text check (logo is null or length(logo) <= 262144),
  add column fabric_allowance_cm numeric check (fabric_allowance_cm >= 0),
  add column min_plise_m2 numeric check (min_plise_m2 > 0),
  add column min_mechanical_m2 numeric check (min_mechanical_m2 > 0),
  add column quantity_round_step numeric check (quantity_round_step > 0),
  add column ribbon_spacing_cm numeric check (ribbon_spacing_cm > 0),
  add column delivery_reminder_days int check (delivery_reminder_days >= 0),
  add column row_version bigint;

-- Mevcut satırlar (tetikleyici henüz yokken) sıradan numara alır.
update public.company_settings set row_version = nextval('app.row_version_seq');
alter table public.company_settings alter column row_version set not null;

-- ---------------------------------------------------------------------------
-- 3.1 Katalog (firma geneli)
-- ---------------------------------------------------------------------------

create table public.fabrics (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  brand text not null,
  model text not null,
  color text,
  unit text not null check (unit in ('mt', 'm2', 'adet')),
  category text not null default 'fabric'
    check (category in ('fabric', 'mechanical', 'side_product', 'accessory', 'wallpaper')),
  created_at timestamptz not null,
  archived_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (company_id, id)
);

create table public.pleat_types (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  sort_index int not null,
  name text not null,
  ratio numeric not null check (ratio > 0),
  archived_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (company_id, id)
);

create table public.product_variants (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  product_type text not null check (product_type in (
    'tul', 'fon', 'guneslik', 'rustik', 'stor', 'dikey_stor', 'zebra', 'tul_stor',
    'jaluzi', 'plise', 'duvar_kagidi')),
  sort_index int not null,
  name text not null,
  unit text not null default 'm2' check (unit in ('mt', 'm2', 'adet')),
  option_key text,
  archived_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (company_id, id)
);

create table public.contract_clauses (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  sort_index int not null,
  text text not null,
  archived_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null
);

-- ---------------------------------------------------------------------------
-- 3.2 Müşteri ve sipariş
-- ---------------------------------------------------------------------------

create table public.customers (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null,
  archived_at timestamptz,
  created_by uuid not null references public.members (id),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (company_id, id)
);

create table public.orders (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  customer_id uuid not null,
  number int not null check (number > 0),
  status text not null check (status in ('draft', 'measuring')),
  order_date timestamptz not null,
  delivery_date date,
  model_no text,
  note text,
  payment_terms text,
  archived_at timestamptz,
  locked_at timestamptz,
  created_by uuid not null references public.members (id),
  assignee_id uuid not null references public.members (id),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (company_id, id),
  unique (company_id, number),
  foreign key (company_id, customer_id) references public.customers (company_id, id)
);
create index orders_company_assignee_idx on public.orders (company_id, assignee_id);

create table public.rooms (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  sort_index int not null,
  name text not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (order_id, id),
  foreign key (company_id, order_id) references public.orders (company_id, id)
);

create table public.windows (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  room_id uuid not null,
  sort_index int not null,
  left_height numeric,
  right_height numeric,
  canvas_x numeric not null,
  canvas_y numeric not null,
  note text,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (order_id, id),
  foreign key (company_id, order_id) references public.orders (company_id, id),
  foreign key (order_id, room_id) references public.rooms (order_id, id)
);

create table public.width_segments (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  window_id uuid not null,
  sort_index int not null,
  kind text not null check (kind in ('wall', 'glass')),
  width numeric,
  note text,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (order_id, id),
  foreign key (company_id, order_id) references public.orders (company_id, id),
  foreign key (order_id, window_id) references public.windows (order_id, id)
);

create table public.product_layers (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  window_id uuid not null,
  sort_index int not null,
  type text not null check (type in (
    'tul', 'fon', 'guneslik', 'rustik', 'stor', 'dikey_stor', 'zebra', 'tul_stor',
    'jaluzi', 'plise', 'duvar_kagidi')),
  side text check (side in ('left', 'right')),
  segment_id uuid,
  width numeric,
  height numeric,
  note text,
  fabric_id uuid,
  pleat_type_id uuid,
  variant_id uuid,
  quantity numeric,
  quantity_manual boolean not null default false,
  quantity_unit text check (quantity_unit in ('mt', 'm2', 'adet')),
  chain_side text check (chain_side in ('left', 'right')),
  included boolean not null default true,
  options jsonb,
  pair_id uuid,
  pair_part text check (pair_part in ('upper', 'lower', 'tul', 'stor')),
  supply_status text not null default 'not_ordered'
    check (supply_status in ('not_ordered', 'ordered', 'in_production', 'in_shop')),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (order_id, id),
  foreign key (company_id, order_id) references public.orders (company_id, id),
  foreign key (order_id, window_id) references public.windows (order_id, id),
  foreign key (order_id, segment_id) references public.width_segments (order_id, id),
  -- Katalog bağları: contract "fk -> fabrics(id)" der; firma ayrımı için (company_id, id) bileşik (sıkılaştırma).
  foreign key (company_id, fabric_id) references public.fabrics (company_id, id),
  foreign key (company_id, pleat_type_id) references public.pleat_types (company_id, id),
  foreign key (company_id, variant_id) references public.product_variants (company_id, id),
  check ((type = 'fon') = (side is not null)),
  check (type in ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'fon') or segment_id is null),
  check (type in ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise') or chain_side is null)
);

create table public.layer_addons (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  layer_id uuid not null,
  sort_index int not null,
  name text not null,
  unit text not null check (unit in ('mt', 'm2', 'adet')),
  quantity numeric,
  source text not null check (source in ('manual', 'drive', 'option', 'variant')),
  supply_status text not null default 'not_ordered'
    check (supply_status in ('not_ordered', 'ordered', 'in_production', 'in_shop')),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (order_id, id),
  foreign key (company_id, order_id) references public.orders (company_id, id),
  foreign key (order_id, layer_id) references public.product_layers (order_id, id)
);

create table public.rustik_attachments (
  -- bağlanan (ana) katmanın id'si
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  rustik_layer_id uuid not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  foreign key (company_id, order_id) references public.orders (company_id, id),
  foreign key (order_id, id) references public.product_layers (order_id, id),
  foreign key (order_id, rustik_layer_id) references public.product_layers (order_id, id)
);

create table public.order_items (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  sort_index int not null,
  name text not null,
  quantity numeric,
  unit text not null check (unit in ('mt', 'm2', 'adet')),
  supply_status text not null default 'not_ordered'
    check (supply_status in ('not_ordered', 'ordered', 'in_production', 'in_shop')),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  unique (order_id, id),
  foreign key (company_id, order_id) references public.orders (company_id, id)
);

-- Fiyat kuralı (§8.1.3): ödeme tablosu bütünüyle fiyat tarafında.
create table public.order_payments (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  paid_on date not null,
  amount numeric(12, 2) not null check (amount > 0),
  method text check (method in ('cash', 'transfer', 'card')),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  foreign key (company_id, order_id) references public.orders (company_id, id)
);

create table public.order_contracts (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null unique,
  snapshot jsonb not null,
  customer_signature jsonb,
  customer_signed_at timestamptz,
  seller_signature jsonb,
  seller_signed_at timestamptz,
  customer_national_id text,
  reopened_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  foreign key (company_id, order_id) references public.orders (company_id, id)
);

-- ---------------------------------------------------------------------------
-- 3.3 Fiyat tabloları: ana satırla aynı id
-- ---------------------------------------------------------------------------

create table public.fabric_prices (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  unit_price numeric(12, 2),
  price_updated_at timestamptz,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  foreign key (company_id, id) references public.fabrics (company_id, id)
);

create table public.variant_prices (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  unit_price numeric(12, 2),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  foreign key (company_id, id) references public.product_variants (company_id, id)
);

create table public.layer_prices (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  unit_price numeric(12, 2),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  foreign key (company_id, order_id) references public.orders (company_id, id),
  foreign key (order_id, id) references public.product_layers (order_id, id)
);

create table public.addon_prices (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  unit_price numeric(12, 2),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  foreign key (company_id, order_id) references public.orders (company_id, id),
  foreign key (order_id, id) references public.layer_addons (order_id, id)
);

create table public.order_item_prices (
  id uuid primary key,
  company_id uuid not null references public.companies (id),
  order_id uuid not null,
  unit_price numeric(12, 2),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  foreign key (company_id, order_id) references public.orders (company_id, id),
  foreign key (order_id, id) references public.order_items (order_id, id)
);

-- Ana satır orders: order_id = id (RLS yardımcısı order_id'ye bakar, §4).
create table public.order_prices (
  id uuid primary key references public.orders (id),
  company_id uuid not null references public.companies (id),
  order_id uuid not null check (order_id = id),
  discount numeric(12, 2),
  discount_percent numeric,
  discount_divisor numeric check (discount_divisor > 1),
  discount_includes_items boolean not null default false,
  deposit numeric(12, 2),
  deposit_method text check (deposit_method in ('cash', 'transfer', 'card')),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members (id),
  row_version bigint not null,
  foreign key (company_id, order_id) references public.orders (company_id, id)
);

-- ---------------------------------------------------------------------------
-- Her senkron tablosunda: (company_id, row_version) indeksi, RLS açık, stamp_row
-- ---------------------------------------------------------------------------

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
    execute format('create index %I on public.%I (company_id, row_version)', t || '_company_row_version_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function app.stamp_row()',
      t || '_stamp_row', t);
    -- company_settings'in K1 grant'ına (authenticated select) dokunulmaz.
    if t <> 'company_settings' then
      execute format('revoke all on public.%I from anon, authenticated', t);
    end if;
  end loop;

  foreach t in array array[
    'order_contracts', 'customers', 'orders', 'rooms', 'windows', 'width_segments',
    'product_layers', 'order_items'
  ] loop
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function app.purge_tombstone()',
      t || '_purge_tombstone', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Fonksiyon izinleri (K1 §5.3 deseni): tetikleyici fonksiyonlarını kimse çağırmaz
-- ---------------------------------------------------------------------------

revoke execute on function app.stamp_row(), app.purge_tombstone() from public, anon, authenticated;
