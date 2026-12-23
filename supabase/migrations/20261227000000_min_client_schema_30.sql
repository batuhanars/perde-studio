-- BM2 (contracts/BM2_KATLAMA_ACILIS_CONTRACT.md): sürüm kapısı 30. Panel artık 'katlama' katmanı ekleyebilir;
-- şema 30'dan eski tabletin yerel CHECK'i o satırı kabul etmediği için eşitlemesi reddedilir (update_required).
-- Yalnız sayı değişir: imza, dil, volatility ve search_path aynı; create or replace yetkileri korur.

create or replace function app.min_client_schema()
returns int
language sql
immutable
set search_path = ''
as $$ select 30 $$;
