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
- Bulut veri şeması (K3, contract `contracts/BULUT_SEMASI_CONTRACT.md`): `fabrics`, `pleat_types`, `product_variants`, `contract_clauses`, `customers`, `orders`, `rooms`, `windows`, `width_segments`, `product_layers`, `layer_addons`, `rustik_attachments`, `order_items`, `order_payments`, `order_contracts`, fiyat tabloları (`fabric_prices`, `variant_prices`, `layer_prices`, `addon_prices`, `order_item_prices`, `order_prices`), `company_settings` firma ayarı alanları ve `order_number_counters`. Her senkron tablosunda sunucunun yazdığı `updated_at`, `updated_by`, `row_version`. Yalnız select RLS'i vardır (yazma yolu K4); `reserve_order_numbers()` sipariş numarası bloğu ayırır.
