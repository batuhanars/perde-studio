-- Bulut K3b: okuma RLS'i, yardımcılar, sipariş numarası sayacı ve blok RPC'si.
-- Contract: contracts/BULUT_SEMASI_CONTRACT.md (§4, §6)
-- Yalnız select politikası; insert/update/delete grant'i yok (yazma yolu K4).

-- ---------------------------------------------------------------------------
-- Yardımcılar (app, API'ye açılmaz; politikalar çağıranın yetkisiyle çalışır)
-- ---------------------------------------------------------------------------

-- Sipariş çağıranın firmasında ve sorumlusu çağıran.
create function app.my_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    where o.id = p_order_id
      and o.company_id = app.current_company_id()
      and o.assignee_id = app.current_member_id()
  );
$$;

-- Müşteri çağıranın firmasında ve (çağıran açtı ya da sorumlusu çağıran olan siparişi var).
create function app.my_customer(p_customer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.customers c
    where c.id = p_customer_id
      and c.company_id = app.current_company_id()
      and (
        c.created_by = app.current_member_id()
        or exists (
          select 1
          from public.orders o
          where o.customer_id = c.id
            and o.company_id = c.company_id
            and o.assignee_id = app.current_member_id()
        )
      )
  );
$$;

revoke execute on function app.my_order(uuid), app.my_customer(uuid) from public, anon, authenticated;
grant execute on function app.my_order(uuid), app.my_customer(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Politikalar (§4). Pasif üyede app.current_company_id() null: hiçbir satır görünmez.
-- ---------------------------------------------------------------------------

-- Katalog ve katalog fiyatları: firmanın her aktif üyesi
create policy fabrics_select on public.fabrics
  for select to authenticated using (company_id = app.current_company_id());
create policy pleat_types_select on public.pleat_types
  for select to authenticated using (company_id = app.current_company_id());
create policy product_variants_select on public.product_variants
  for select to authenticated using (company_id = app.current_company_id());
create policy contract_clauses_select on public.contract_clauses
  for select to authenticated using (company_id = app.current_company_id());
create policy fabric_prices_select on public.fabric_prices
  for select to authenticated using (company_id = app.current_company_id());
create policy variant_prices_select on public.variant_prices
  for select to authenticated using (company_id = app.current_company_id());

-- Müşteri
create policy customers_select on public.customers
  for select to authenticated using (app.my_customer(id));

-- Sipariş: yalnız sorumlusu
create policy orders_select on public.orders
  for select to authenticated
  using (company_id = app.current_company_id() and assignee_id = app.current_member_id());

-- Siparişin altındakiler ve sipariş fiyatları
create policy rooms_select on public.rooms
  for select to authenticated using (app.my_order(order_id));
create policy windows_select on public.windows
  for select to authenticated using (app.my_order(order_id));
create policy width_segments_select on public.width_segments
  for select to authenticated using (app.my_order(order_id));
create policy product_layers_select on public.product_layers
  for select to authenticated using (app.my_order(order_id));
create policy layer_addons_select on public.layer_addons
  for select to authenticated using (app.my_order(order_id));
create policy rustik_attachments_select on public.rustik_attachments
  for select to authenticated using (app.my_order(order_id));
create policy order_items_select on public.order_items
  for select to authenticated using (app.my_order(order_id));
create policy order_payments_select on public.order_payments
  for select to authenticated using (app.my_order(order_id));
create policy order_contracts_select on public.order_contracts
  for select to authenticated using (app.my_order(order_id));

-- Fiyat tabloları bugün siparişle aynı kuralla görünür; "Fiyatları görür" izni gelince
-- yalnız bu altı politika değişir (§4).
create policy layer_prices_select on public.layer_prices
  for select to authenticated using (app.my_order(order_id));
create policy addon_prices_select on public.addon_prices
  for select to authenticated using (app.my_order(order_id));
create policy order_item_prices_select on public.order_item_prices
  for select to authenticated using (app.my_order(order_id));
create policy order_prices_select on public.order_prices
  for select to authenticated using (app.my_order(order_id));

-- company_settings: K1 politikası aynen (company_settings_select).

-- ---------------------------------------------------------------------------
-- Tablo izinleri: yalnız select, yalnız authenticated (K3a'da hepsi revoke edildi)
-- ---------------------------------------------------------------------------

grant select on
  public.fabrics, public.pleat_types, public.product_variants, public.contract_clauses,
  public.customers, public.orders, public.rooms, public.windows, public.width_segments,
  public.product_layers, public.layer_addons, public.rustik_attachments, public.order_items,
  public.order_payments, public.order_contracts,
  public.fabric_prices, public.variant_prices, public.layer_prices, public.addon_prices,
  public.order_item_prices, public.order_prices
to authenticated;

-- ---------------------------------------------------------------------------
-- Sipariş numarası sayacı (§6)
-- ---------------------------------------------------------------------------

-- RLS açık, politika ve grant yok: yalnız security definer fonksiyonlar dokunur.
create table public.order_number_counters (
  company_id uuid primary key references public.companies (id),
  next_number int not null default 1 check (next_number > 0)
);
alter table public.order_number_counters enable row level security;
revoke all on public.order_number_counters from anon, authenticated;

-- Sayaç hiçbir zaman geri gitmez: yazılan en büyük numaradan sonrası.
-- İlk yükleme 1–41'i yazınca sayaç kendiliğinden 42 olur.
create function app.bump_order_counter()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.order_number_counters as c (company_id, next_number)
  values (new.company_id, new.number + 1)
  on conflict (company_id) do update
    set next_number = greatest(c.next_number, excluded.next_number);
  return null;
end;
$$;

create trigger orders_bump_order_counter
  after insert or update of number on public.orders
  for each row execute function app.bump_order_counter();

revoke execute on function app.bump_order_counter() from public, anon, authenticated;

-- Tablet çevrimdışıyken kullanacağı numara bloğunu ayırır. Kullanılmayan numara geri verilmez.
-- Tek update sayaç satırını kilitler: eşzamanlı iki çağrı çakışan blok alamaz.
create function public.reserve_order_numbers(p_count int default 10)
returns table (first_number int, last_number int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_first int;
begin
  v_company_id := app.current_company_id();
  if v_company_id is null then
    raise exception 'Hesap aktif değil';
  end if;
  if not app.company_writable(v_company_id) then
    raise exception 'Abonelik süresi dolmuş';
  end if;
  if p_count is null or p_count < 1 or p_count > 50 then
    raise exception 'p_count 1 ile 50 arasında olmalı';
  end if;

  insert into public.order_number_counters (company_id) values (v_company_id)
  on conflict (company_id) do nothing;

  update public.order_number_counters c
  set next_number = c.next_number + p_count
  where c.company_id = v_company_id
  returning c.next_number - p_count into v_first;

  return query select v_first, v_first + p_count - 1;
end;
$$;

revoke execute on function public.reserve_order_numbers(int) from public, anon, authenticated;
grant execute on function public.reserve_order_numbers(int) to authenticated;
