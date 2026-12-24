-- Destek rozetleri anlik (DR). Contract: contracts/DESTEK_ROZET_CONTRACT.md §1.
-- Yalniz ekleme: app.signal_admin_change, support_requests tetigi, realtime.messages okuma politikasi.
-- Destek RPC'lerinin govdesi ve company_signal_select degismez.

-- Sinyal yardimcisi (API'ye acilmaz). Yukte yalniz kind: firma, konu, kimlik yok.
-- Hata yazimi asla geri almaz: govde exception blogunda.
create function app.signal_admin_change(p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform realtime.send(jsonb_build_object('kind', p_kind), 'changed', 'admin', true);
  exception when others then
    raise warning 'signal_admin_change: % (%)', sqlerrm, sqlstate;
  end;
end;
$$;

-- Yeni talep, durum ya da son mesaj saati degisimi ve silme (hesap silme: rozet duser).
create function app.support_requests_signal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and old.status is not distinct from new.status
     and old.last_message_at is not distinct from new.last_message_at then
    return null;
  end if;
  perform app.signal_admin_change('support');
  return null;
end;
$$;

revoke execute on function
  app.signal_admin_change(text),
  app.support_requests_signal()
from public, anon, authenticated;

create trigger support_requests_signal
  after insert or update or delete on public.support_requests
  for each row execute function app.support_requests_signal();

-- Yonetici kanali: yalniz okuma, yalniz sistem yoneticisi. Insert politikasi yok.
-- public.is_system_admin(): authenticated'a acik olan sarmalayici (app.is_system_admin kapali, politikada cagrilamaz).
create policy admin_signal_select on realtime.messages
  for select to authenticated
  using (extension = 'broadcast' and realtime.topic() = 'admin' and public.is_system_admin());
