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
- Senkron sunucu fonksiyonları (K4a, contract `contracts/SENKRON_SUNUCU_CONTRACT.md`): her senkron tablosunda `sync_txid` (xid8, `stamp_row` yazar). `public.sync_push(jsonb)` (security definer) tabletin gönderdiği satırları ebeveyn önce, satır başına alt işlemle yazar; kabul ve reddedilenleri (`permission`, `not_visible`, `not_assignee`, `invalid`) döner, `company_id`/`created_by`/`assignee_id`/`row_version` gibi sunucu alanlarını yok sayar. `public.sync_pull(text)` (security invoker, RLS) ilk tam indirmeyi (silinmişsiz) ve imleçten sonraki farkları (silinmiş dahil) verir; imleç xid8 metni olup anlık `xmin`'dir, böylece commit sırası ne olursa olsun satır kaçmaz.
- Sürüm kapısı (K5, contract `contracts/SENKRON_SURUM_CONTRACT.md`): `app.min_client_schema()` (bugün 27). `sync_push` yükte `client_schema`, `sync_pull(p_after, p_client)` ikinci argümanda istemci şema sürümünü ister; yok ya da eskiyse hiçbir şey yazılmadan/okunmadan `SY426 update_required`. Kapıyı yükseltmek = sonraki migration'da `create or replace`.
- Gece yedeği (contract `contracts/GECE_YEDEGI_CONTRACT.md`): `.github/workflows/nightly-backup.yml` her gece 03:00 (TR) `supabase/backup/backup.sh` ile dökümü alır (roles + schema + data, `auth.users` dahil), age ile şifreler, R2 `perde-yedek/daily/` altına yükler (ayın 1'i ayrıca `monthly/`). Saklama R2 yaşam döngüsü kuralında.
- Geri yükleme: `supabase/backup/RESTORE.md`. Geri yüklenmemiş yedek yedek sayılmaz; çeyrekte bir prova yapılır. Sırlar GitHub repo secrets'ta (`SUPABASE_DB_URL`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `AGE_RECIPIENT`).
- Ödeme bildirimi ve sistem yöneticisi (W4, contract `contracts/PANEL_W4_CONTRACT.md`): `system_admins` (yalnız `postgres` yazar), `billing_settings`, `payment_notices`, `subscription_changes`, `email_log`, `companies.payment_reference`. Firma RPC'leri `billing_info`, `report_payment`, `cancel_payment`; yönetici RPC'leri `admin_*` (ilk satırda `app.is_system_admin()`, değilse `PY403`). Hata kodları `PY401/403/404/409/412/422`. E-posta işinin SQL'i `app.pending_admin_notices`, `app.mark_admin_notified`, `app.due_reminders`, `app.log_email` (yalnız `postgres`). Yönetici eklemek: `insert into public.system_admins (user_id) select id from auth.users where email = '...'`.
- Deneme (W4c, `contracts/PANEL_W4C_CONTRACT.md`, migration `20261207000000_trial_plan.sql`): kayıtla firma 30 günlük deneme ile açılır (`plans.trial`, süre 1–90 yöneticide), `free` pasif. Durum `app.account_state()`: active, grace (+7 gün), read_only. `account_usage()` `status` ve `read_only_from` verir, sipariş sınırı yoktur.
- Hesap silme (W5a, `contracts/PANEL_W5A_CONTRACT.md`, migration `20261208000000_account_deletion.sql`): `account_deletion_requests`, `companies.deleted_at/deleted_name`. Owner `request_account_deletion` / `cancel_account_deletion`; yönetici `admin_deletion_requests`, `admin_deleted_companies`, `admin_complete_deletion` (yalnız `delete_after` geçmişse, `PY412 too_early`). Silme firma verisini, üyeleri ve `auth.users` satırlarını kaldırır; `companies`, `payment_notices`, `subscription_changes` kalır (`payment_notices.created_by` artık null olabilir).
- E-posta işi (W4-2): `.github/workflows/notify.yml` saatte bir (`17 * * * *`) `supabase/notify/notify.mjs` çalıştırır (bağımlılıksız Node + `psql` + Resend API). Yöneticiye bekleyen ödeme bildirimi özeti, firmalara `expiry_7d` / `expired` hatırlatması. Sırlar: `SUPABASE_DB_URL`, `RESEND_API_KEY`, `ADMIN_NOTIFY_EMAIL`. `RESEND_API_KEY` yoksa kuru çalışma (stdout, işaretleme yok). Yerelde deneme: `NOTIFY_PSQL="docker exec -i supabase_db_<ad> psql -U postgres -d postgres"`, `RESEND_API_URL` sahte uç nokta.
