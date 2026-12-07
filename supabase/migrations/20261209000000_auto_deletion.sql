-- Otomatik hesap silme: 30 gün dolunca bildirim işi siler; 7 gün önce sahibine uyarı gider.
-- Contract: contracts/OTOMATIK_SILME_CONTRACT.md §2
-- Yalnız ekleme: yeni sütun, yeni fonksiyon. admin_complete_deletion davranışı ve hata kodları aynı.

-- ---------------------------------------------------------------------------
-- Sütunlar
-- ---------------------------------------------------------------------------

alter table public.account_deletion_requests add column warning_sent_at timestamptz;
alter table public.account_deletion_requests add column completed_notified_at timestamptz;

-- W5a öncesi (elle) tamamlanmış silmeler için "silindi" e-postası gitmesin.
update public.account_deletion_requests
set completed_notified_at = completed_at
where status = 'completed';

-- ---------------------------------------------------------------------------
-- Ortak silme gövdesi (yetki denetimi çağırana ait)
-- ---------------------------------------------------------------------------

create function app.complete_account_deletion(p_id uuid, p_actor uuid)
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

create or replace function public.admin_complete_deletion(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app.is_system_admin() then
    raise exception 'forbidden' using errcode = 'PY403';
  end if;

  perform app.complete_account_deletion(p_id, app.current_member_id());
end;
$$;

-- ---------------------------------------------------------------------------
-- Bildirim işi: uyarı ve otomatik silme listeleri
-- ---------------------------------------------------------------------------

create function app.pending_deletion_warnings()
returns table (
  id uuid,
  owner_email text,
  company_name text,
  delete_after date
)
language sql
stable
set search_path = ''
as $$
  select r.id, r.owner_email, coalesce(s.name, ''), r.delete_after
  from public.account_deletion_requests r
  left join public.company_settings s on s.company_id = r.company_id
  where r.status = 'pending'
    and r.warning_sent_at is null
    and r.owner_email is not null
    and r.delete_after - 7 <= app.istanbul_today()
  order by r.delete_after, r.id;
$$;

create function app.mark_deletion_warning_sent(p_ids uuid[])
returns int
language plpgsql
set search_path = ''
as $$
declare
  v_count int;
begin
  update public.account_deletion_requests set warning_sent_at = now()
  where id = any (p_ids) and warning_sent_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Sahibi en az 7 gün önceden uyarılmış ve süresi dolmuş talepler.
create function app.due_account_deletions()
returns table (id uuid)
language sql
stable
set search_path = ''
as $$
  select r.id
  from public.account_deletion_requests r
  where r.status = 'pending'
    and r.delete_after <= app.istanbul_today()
    and r.warning_sent_at is not null
    and r.warning_sent_at <= now() - interval '7 days'
  order by r.delete_after, r.id;
$$;

-- Yönetici özeti: 'completed' türü eklenir; 'ripe' yalnız otomatik silinemeyenlerde kalır.
create or replace function app.pending_deletion_notices()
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
  union all
  select r.id, 'completed', coalesce(c.deleted_name, ''), r.delete_after
  from public.account_deletion_requests r
  join public.companies c on c.id = r.company_id
  where r.status = 'completed' and r.completed_notified_at is null
  order by 4, 3;
$$;

create or replace function app.mark_deletion_notified(p_ids uuid[], p_kind text)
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
  elsif p_kind = 'completed' then
    update public.account_deletion_requests set completed_notified_at = now()
    where id = any (p_ids) and completed_notified_at is null;
  else
    raise exception 'invalid_kind';
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Fonksiyon izinleri (istemci rollerine kapalı)
-- ---------------------------------------------------------------------------

revoke execute on function
  app.complete_account_deletion(uuid, uuid),
  app.pending_deletion_warnings(),
  app.mark_deletion_warning_sent(uuid[]),
  app.due_account_deletions()
from public, anon, authenticated;
