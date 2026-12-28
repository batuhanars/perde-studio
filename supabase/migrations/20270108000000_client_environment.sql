-- Panel sürüm bilgisi: tanımlı adreslerin dışında açılan sürüm Kayıtlar > Hatalar'a düşer.
-- `functions/client-info` çağırır; ret sessizdir. Kişisel veri alınmaz: yalnız alan adı ve sürüm.

create function public.report_client_environment(p_host text, p_version text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_host text := lower(btrim(coalesce(p_host, '')));
  v_message text;
  v_day date := app.istanbul_today();
begin
  if not app.logging_enabled()
     or length(v_host) > 253
     or v_host !~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z][a-z0-9-]*$'
     or v_host ~ '(^|\.)(perdestudio\.com\.tr|perde-studio-panel\.pages\.dev|localhost|local|test|translate\.goog)$' then
    return;
  end if;
  v_message := 'Tanımsız ortam: ' || v_host;

  -- Günde en çok 5 ayrı adres: gerçek hataların e-posta payı dolmasın.
  perform pg_advisory_xact_lock(hashtextextended('client_environment', 0));
  if not exists (
       select 1 from public.client_errors e
       where e.day = v_day and e.kind = 'Environment' and e.message = v_message)
     and (select count(*) from public.client_errors e where e.day = v_day and e.kind = 'Environment') >= 5 then
    return;
  end if;

  perform app.record_error(
    null, null, 'panel', nullif(left(app.scrub_version(p_version), 32), ''), 'Environment', v_message, null, null);
exception when others then
  raise warning 'report_client_environment: %', sqlstate;
end;
$$;

revoke all on function public.report_client_environment(text, text) from public, anon, authenticated;
grant execute on function public.report_client_environment(text, text) to service_role;
