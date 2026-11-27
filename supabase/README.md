# supabase/

Perde Studio bulut şeması (Faz 2). Contract: `contracts/KIMLIK_SEMASI_CONTRACT.md`.

Yerel çalıştırma (Docker açık olmalı; komutlar repo kökünden, CLI sürümü sabit):

```
npx supabase@3.4.0 start
npx supabase@3.4.0 db reset      # migration'ları sıfırdan uygular
npx supabase@3.4.0 test db       # pgTAP testleri (supabase/tests)
npx supabase@3.4.0 stop
```

- `migrations/` şema. `tests/` pgTAP.
- `admin/` sistem sahibinin SQL Editor'a yapıştırıp değerini değiştirdiği sorgular: hesap açma, abonelik uzatma, yaklaşan bitişler, üye pasifleştirme.
- Uzak projeye bağlanma (`link`, `db push`) PM + sahibi işidir.
- Not: CLI 3.4.0 ayar dosyasını `config.toml` değil `config.jsonc` olarak üretir.
