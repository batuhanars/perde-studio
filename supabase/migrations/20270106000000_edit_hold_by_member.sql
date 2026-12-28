-- Duzenleme tutusu kisiye bakar (contracts/TUTUS_KISI_CONTRACT.md): ayni uyenin istemcileri birbirini engellemez.

-- sync_push icin: siparis BASKA BIR UYEDEYSE tutanin adi, degilse null.
create or replace function app.edit_hold_conflict(p_order uuid, p_client uuid)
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
    and h.client_id <> p_client
    and h.member_id is distinct from app.current_member_id();
$$;

-- Durum: kendi istemcisinin ya da baska uyenin tutusu doner; ayni uyenin baska istemcisi null.
-- p_client_id'siz cagri (eski istemciler) kendi uyesinin tutusunu hep null gorur.
drop function public.order_edit_status(uuid);
create function public.order_edit_status(p_order uuid, p_client_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_holder jsonb;
begin
  perform app.edit_hold_guard(p_order);
  v_holder := app.edit_hold_json(p_order);
  if (v_holder ->> 'member_id')::uuid = app.current_member_id()
     and (v_holder ->> 'client_id')::uuid is distinct from p_client_id then
    return null;
  end if;
  return v_holder;
end;
$$;
revoke execute on function public.order_edit_status(uuid, uuid) from public, anon, authenticated;
grant execute on function public.order_edit_status(uuid, uuid) to authenticated;

-- Claim: govde 20261222000000 ile ayni + ayni uye dali.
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
  v_shared boolean := false;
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
  elsif v_cur.member_id = v_member then
    -- aynı üyenin başka istemcisi: engel yok. Web tutuşu yeni istemciye geçer; tablet tutuşu (süresiz) yerinde kalır.
    if v_cur.client_kind = 'web' then
      update public.order_edit_holds
         set client_kind = p_client_kind, client_id = p_client_id, claimed_at = now(), expires_at = v_expires
       where order_id = p_order;
      v_changed := true;
    else
      v_shared := true;
    end if;
  end if;

  if v_changed then
    perform app.signal_company_change(v_company, 'hold', array[p_order], p_client_id);
  end if;

  v_holder := app.edit_hold_json(p_order);
  if v_shared then
    v_holder := v_holder || jsonb_build_object(
      'client_kind', p_client_kind, 'client_id', p_client_id, 'expires_at', v_expires);
  end if;
  return jsonb_build_object('held_by_me', (v_holder ->> 'client_id')::uuid = p_client_id, 'holder', v_holder);
end;
$$;
