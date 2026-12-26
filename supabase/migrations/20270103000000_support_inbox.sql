-- Destek gelen kutusu (DG): listede son iletinin basi, ileti sayisi; yoneticide sekme sayilari ve arama.
-- Yalniz okuma. support_list ayni imzayla genisler; admin_support_list'e varsayilanli p_search eklenir
-- (eski panel iki argumanla cagirmayi surdurur). Tablo ve surum kapisi degismez.

-- Arama icin: Turkce kucuk harf + aksan dusurme (paneldeki foldTurkish ile ayni).
create function app.fold_tr(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(lower(translate(coalesce(p_text, ''), 'IİŞÇĞÖÜÂÎÛ', 'iiscgouaiu')), 'ışçğöüâîû', 'iscgouaiu');
$$;

-- Talebin son iletisi ve ileti sayisi. Liste satiri tek satir gosterir: bosluklar birlesir, 200 karakter.
create function app.support_preview(p_request uuid)
returns table (message_count int, last_author text, last_body text)
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*)::int from public.support_messages c where c.request_id = p_request),
         m.author, left(btrim(regexp_replace(m.body, '\s+', ' ', 'g')), 200)
  from public.support_messages m
  where m.request_id = p_request
  order by m.created_at desc, m.id desc
  limit 1;
$$;

create or replace function public.support_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := app.support_company();
begin
  return coalesce((
    select jsonb_agg(to_jsonb(t) order by t.last_message_at desc, t.no desc)
    from (
      select r.id, r.no, r.category, r.subject, r.status, r.created_at, r.last_message_at, r.closed_at,
             p.message_count, p.last_author, p.last_body
      from (
        select * from public.support_requests x
        where x.company_id = v_company
        order by x.last_message_at desc, x.no desc
        limit 200
      ) r
      left join lateral app.support_preview(r.id) p on true
    ) t), '[]'::jsonb);
end;
$$;

drop function public.admin_support_list(text, int);

-- Arama talep no, konu, firma adi ve butun iletilerde. Sekme sayilari aramaya uyar.
create function public.admin_support_list(p_status text default 'open', p_page int default 1, p_search text default '')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_page int := greatest(coalesce(p_page, 1), 1);
  v_search text := app.fold_tr(btrim(left(p_search, 100)));
begin
  perform app.require_system_admin();
  if p_status is null or p_status not in ('open', 'answered', 'closed', 'all') then
    raise exception 'invalid_input' using errcode = 'PY422';
  end if;
  v_status := case p_status when 'open' then 'waiting' when 'all' then null else p_status end;

  return (
    with matched as materialized (
      select r.id, r.no, r.company_id, s.name as company_name, r.category, r.subject, r.status,
             r.created_at, r.last_message_at
      from public.support_requests r
      left join public.company_settings s on s.company_id = r.company_id
      where v_search = ''
         or strpos('#' || r.no, v_search) > 0
         or strpos(app.fold_tr(r.subject), v_search) > 0
         or strpos(app.fold_tr(s.name), v_search) > 0
         or exists (select 1 from public.support_messages m
                    where m.request_id = r.id and strpos(app.fold_tr(m.body), v_search) > 0)
    ), paged as (
      select x.*,
             -- Bekleyenler en eski ustte, digerleri en yeni ustte.
             row_number() over (order by
               (x.status = 'waiting') desc,
               case when x.status = 'waiting' then x.last_message_at end,
               x.last_message_at desc, x.no) as ord
      from matched x
      where v_status is null or x.status = v_status
      order by ord
      limit 50 offset (v_page - 1) * 50::bigint
    )
    select jsonb_build_object(
      'total', (select count(*) from matched x where v_status is null or x.status = v_status),
      'page', v_page,
      'page_size', 50,
      'counts', (select jsonb_build_object(
        'open', count(*) filter (where x.status = 'waiting'),
        'answered', count(*) filter (where x.status = 'answered'),
        'closed', count(*) filter (where x.status = 'closed'),
        'all', count(*)) from matched x),
      'items', coalesce((
        select jsonb_agg((to_jsonb(g) - 'ord') || jsonb_build_object(
          'message_count', p.message_count, 'last_author', p.last_author, 'last_body', p.last_body) order by g.ord)
        from paged g
        left join lateral app.support_preview(g.id) p on true), '[]'::jsonb)));
end;
$$;

revoke execute on function app.fold_tr(text), app.support_preview(uuid) from public, anon, authenticated;
revoke execute on function public.admin_support_list(text, int, text) from public, anon, authenticated;
grant execute on function public.admin_support_list(text, int, text) to authenticated;
