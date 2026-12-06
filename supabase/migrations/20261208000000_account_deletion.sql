-- Panel W5a: hesap silme talebi (30 gün bekleme, yönetici onaylı silme).
-- Contract: contracts/PANEL_W5A_CONTRACT.md §2
-- Yalnız ekleme: yeni tablo, yeni sütun, yeni fonksiyon. Tek gevşetme: payment_notices.created_by
-- artık null olabilir (üye silindikten sonra ödeme kaydı kalmalı, contract §2.3).

-- ---------------------------------------------------------------------------
-- companies: silme izi (satır silinmez, ödeme kayıtları ona bağlı)
-- ---------------------------------------------------------------------------

alter table public.companies add column deleted_at timestamptz;
alter table public.companies add column deleted_name text;

-- Ödeme bildirimini açan üye silinince kayıt kalır, kimlik boşalır.
alter table public.payment_notices alter column created_by drop not null;

-- ---------------------------------------------------------------------------
-- account_deletion_requests
-- ---------------------------------------------------------------------------

create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id),
  -- Silme tamamlanınca üye gittiği için boşalır.
  requested_by uuid references public.members (id),
  requested_at timestamptz not null default now(),
  delete_after date not null,
  status text not null default 'pending' check (status in ('pending', 'cancelled', 'completed')),
  cancelled_at timestamptz,
  completed_at timestamptz,
  completed_by uuid references auth.users (id),
  -- Yönetici listesi için talep anındaki sahip; silme tamamlanınca temizlenir.
  owner_name text,
  owner_email text,
  -- E-posta işi: "yeni talep" ve "silinebilir oldu" bildirimleri bir kez gider.
  admin_notified_at timestamptz,
  ripe_notified_at timestamptz
);

create index account_deletion_requests_company_idx
  on public.account_deletion_requests (company_id, requested_at desc);
create unique index account_deletion_requests_one_pending
  on public.account_deletion_requests (company_id) where status = 'pending';

alter table public.account_deletion_requests enable row level security;

create policy account_deletion_requests_select on public.account_deletion_requests
  for select to authenticated
  using (company_id = app.current_company_id());

revoke all on public.account_deletion_requests from anon, authenticated;
grant select (id, company_id, requested_at, delete_after, status, cancelled_at, completed_at)
  on public.account_deletion_requests to authenticated;

-- ---------------------------------------------------------------------------
-- Firma RPC'leri (yalnız aktif owner)
-- ---------------------------------------------------------------------------

create function public.request_account_deletion()
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := app.current_member_id();
  v_company_id uuid := app.current_company_id();
  v_after date := app.istanbul_today() + 30;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  if v_company_id is null or not app.is_owner() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;
  if exists (
    select 1 from public.account_deletion_requests r
    where r.company_id = v_company_id and r.status = 'pending'
  ) then
    raise exception 'pending_exists' using errcode = 'PY409';
  end if;

  insert into public.account_deletion_requests
    (company_id, requested_by, delete_after, owner_name, owner_email)
  select v_company_id, v_uid, v_after, m.full_name, u.email::text
  from public.members m
  join auth.users u on u.id = m.id
  where m.id = v_uid;

  return v_after;
end;
$$;

create function public.cancel_account_deletion()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := app.current_member_id();
  v_company_id uuid := app.current_company_id();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'PY401';
  end if;
  if v_company_id is null or not app.is_owner() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  update public.account_deletion_requests
  set status = 'cancelled', cancelled_at = now()
  where company_id = v_company_id and status = 'pending';

  if not found then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Yönetici RPC'leri
-- ---------------------------------------------------------------------------

create function public.admin_deletion_requests(p_status text default 'pending')
returns table (
  id uuid,
  company_id uuid,
  company_name text,
  owner_name text,
  owner_email text,
  requested_at timestamptz,
  delete_after date,
  status text,
  completed_at timestamptz,
  can_delete boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  return query
  select r.id, r.company_id, coalesce(s.name, c.deleted_name, ''), r.owner_name, r.owner_email,
         r.requested_at, r.delete_after, r.status, r.completed_at,
         (r.status = 'pending' and r.delete_after <= app.istanbul_today())
  from public.account_deletion_requests r
  join public.companies c on c.id = r.company_id
  left join public.company_settings s on s.company_id = r.company_id
  where p_status is null or p_status = 'all' or r.status = p_status
  order by r.requested_at desc
  limit 500;
end;
$$;

-- Silinen firmalar (admin_companies yalnız canlı firmaları verir).
create function public.admin_deleted_companies()
returns table (
  id uuid,
  name text,
  payment_reference text,
  deleted_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  return query
  select c.id, coalesce(c.deleted_name, ''), c.payment_reference, c.deleted_at
  from public.companies c
  where c.deleted_at is not null
  order by c.deleted_at desc
  limit 500;
end;
$$;

create function public.admin_complete_deletion(p_id uuid)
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
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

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
  set status = 'completed', completed_at = now(), completed_by = app.current_member_id()
  where id = p_id;
end;
$$;

-- Firma detayı: bekleyen silme talebi eklenir (yalnız yeni anahtar).
create or replace function public.admin_company(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  select jsonb_build_object(
    'id', c.id,
    'name', s.name,
    'city', s.city,
    'phone', s.phone,
    'payment_reference', c.payment_reference,
    'plan_code', app.effective_plan(c.id),
    'subscription_ends_on', c.subscription_ends_on,
    'deletion', (select jsonb_build_object(
        'id', r.id, 'status', r.status, 'requested_at', r.requested_at,
        'delete_after', r.delete_after)
      from public.account_deletion_requests r
      where r.company_id = c.id and r.status = 'pending'),
    'status', app.account_state(c.subscription_ends_on),
    'created_at', c.created_at,
    'owner', jsonb_build_object(
      'name', m.full_name, 'email', u.email, 'phone', m.phone, 'active', m.active),
    'counts', jsonb_build_object(
      'customers', (select count(*) from public.customers x
                    where x.company_id = c.id and not x.deleted),
      'orders', (select count(*) from public.orders x
                 where x.company_id = c.id and not x.deleted),
      'orders_created', c.orders_created),
    'notices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'plan_code', n.plan_code, 'amount_try', n.amount_try,
        'plan_price_try', n.plan_price_try, 'note', n.note, 'status', n.status,
        'created_at', n.created_at, 'decided_at', n.decided_at,
        'decision_note', n.decision_note) order by n.created_at desc)
      from public.payment_notices n where n.company_id = c.id), '[]'::jsonb),
    'changes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sc.id, 'kind', sc.kind, 'plan_code', sc.plan_code, 'days', sc.days,
        'old_ends_on', sc.old_ends_on, 'new_ends_on', sc.new_ends_on, 'note', sc.note,
        'created_at', sc.created_at) order by sc.created_at desc)
      from public.subscription_changes sc where sc.company_id = c.id), '[]'::jsonb)
  ) into v_result
  from public.companies c
  join public.company_settings s on s.company_id = c.id
  left join public.members m on m.company_id = c.id and m.role = 'owner'
  left join auth.users u on u.id = m.id
  where c.id = p_id;

  if v_result is null then
    raise exception 'not_found' using errcode = 'PY404';
  end if;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- E-posta işi: yeni talep ve silinebilir hale gelen talepler (yönetici özeti)
-- ---------------------------------------------------------------------------

create function app.pending_deletion_notices()
returns table (
  id uuid,
  kind text,
  company_name text,
  delete_after date
)
language sql
stable
set search_path = ''
as $$
  select r.id, 'new', s.name, r.delete_after
  from public.account_deletion_requests r
  join public.company_settings s on s.company_id = r.company_id
  where r.status = 'pending' and r.admin_notified_at is null
  union all
  select r.id, 'ripe', s.name, r.delete_after
  from public.account_deletion_requests r
  join public.company_settings s on s.company_id = r.company_id
  where r.status = 'pending' and r.ripe_notified_at is null
    and r.delete_after <= app.istanbul_today()
  order by 4, 3;
$$;

create function app.mark_deletion_notified(p_ids uuid[], p_kind text)
returns int
language plpgsql
set search_path = ''
as $$
declare
  v_count int;
begin
  if p_kind = 'new' then
    update public.account_deletion_requests set admin_notified_at = now()
    where id = any (p_ids) and admin_notified_at is null;
  elsif p_kind = 'ripe' then
    update public.account_deletion_requests set ripe_notified_at = now()
    where id = any (p_ids) and ripe_notified_at is null;
  else
    raise exception 'invalid_kind';
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Fonksiyon izinleri
-- ---------------------------------------------------------------------------

revoke execute on function
  app.pending_deletion_notices(),
  app.mark_deletion_notified(uuid[], text),
  public.request_account_deletion(),
  public.cancel_account_deletion(),
  public.admin_deletion_requests(text),
  public.admin_deleted_companies(),
  public.admin_complete_deletion(uuid)
from public, anon, authenticated;

grant execute on function
  public.request_account_deletion(),
  public.cancel_account_deletion(),
  public.admin_deletion_requests(text),
  public.admin_deleted_companies(),
  public.admin_complete_deletion(uuid)
to authenticated;
