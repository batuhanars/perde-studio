# Yönetici kayıtları (YK)

**Karar:** 2026-12-23, sahibi onayladı ve yönetimi PM'e devretti. Kayıtları **yalnız sistem yöneticisi** görür; firma ekranında izi, bağlantısı, metni yoktur. Migration yalnız ekler. Tablet kodu değişmez (tablet hata bildirimi sonraki sürümde).

## 0. Anahtar: kayıt toplama kapalı başlar
Gizlilik ve KVKK metni sahibince onaylanıp yayınlanana kadar **hiç kayıt toplanmaz**. `app.log_settings` tek satır, `enabled boolean default false`; tetikler ve RPC'ler kapalıyken hiçbir şey yazmaz. Açma yalnız SQL ile, panelde düğme yok. Yönetici sayfası kapalıyken "Kayıt toplama henüz açık değil" yazar.

## 1. İşlem kaydı
- `public.activity_log`: `id` (bigint identity), `at` (`clock_timestamp()`), `company_id`, `member_id` null, `actor` ('member' | 'admin' | 'system'), `source` ('tablet' | 'panel' | null), `kind`, `entity_id` uuid null, `order_number` int null, `detail` jsonb (yalnız izinli anahtarlar; ≤ 1 KB). RLS açık, politika yok, anon/authenticated'a hiç yetki yok.
- **Olaylar:** `sign_in` (§1a); `customer_deleted | archived | unarchived`; `order_created | completed | reopened | cancelled | uncancelled | archived | unarchived | deleted`; `room_deleted`, `window_deleted` (iş numarasıyla); `fabric_deleted`, `brand_deleted`; `subscription_extended` (`subscription_changes` insert: tür, gün, eski/yeni bitiş); `payment_reported | approved | rejected | cancelled`; `deletion_requested | cancelled`.
- Tetik `AFTER INSERT/UPDATE`, yalnız ilgili sütun değişince (`WHEN`); silme bu şemada `deleted` sütunu false → true. İş silinince altındaki oda/pencere için ayrıca satır yazılmaz. İlk yüklemede (zaten silinmiş/arşivli gelen satır INSERT'i) olay üretilmez; `order_created` yalnız canlı INSERT'te.
- **Yazma asla bozulmaz:** tetik gövdesi `exception when others` ile kendi hatasını yutar; eşitleme sonucu ve hızı değişmez. Müşteri adı, telefon, adres, not, tutar, marka/ürün adı **yazılmaz** (test).
- `source`: `sync_push` içindeki `client_id` işlem yerel ayarına (`set_config('app.client_id', …, true)`) konur; `client_devices`te kayıtlıysa 'tablet', değilse 'panel'. `sync_push` gövdesine yalnız bu satır eklenir (son gövdeden kopyala: `20261224000000`; daha yenisi varsa o). RPC ile gelen işlerde 'panel'.

### 1a. Giriş
- RPC `log_sign_in()`: panel, parolayla başarılı girişten sonra bir kez çağırır (oturum tazelemede değil); hata girişi engellemez, beklenmez. Tablet girişi: `client_devices`e yeni satır eklenmesi (`sign_in`, tablet, sürüm). IP ve konum yazılmaz.

## 2. Hata kaydı
- `public.client_errors`: firma, üye, kaynak, sürüm, `fingerprint`, `kind`, `message`, `stack`, `route`, `count`, `first_at`, `last_at`; aynı firma + parmak izi + İstanbul günü tek satırda sayılır.
- RPC `report_client_error(p_source, p_version, p_kind, p_message, p_stack, p_route)`: girişli ve aktif üye; mesaj ≤ 300, yığın ≤ 2.000, rota ≤ 120; üye başına saatte en çok 30, fazlası sessizce düşer; reddi istemciye hata olarak dönmez.
- **Kişisel veri süzgeci** istemcide **ve** sunucuda: tırnak içi metin, e-posta, 3+ haneli sayı, uuid, URL sorgusu ve jeton `…` olur; rota kalıp olarak gider (`/orders/:id`). Yığından yalnız dosya + satır kalır.
- **Panel:** Vue `errorHandler`, `window.onerror`, `unhandledrejection`, router hatası, sorgu/yazım hatası (yalnız beklenmeyen; ağ kopması, 401/403, doğrulama ve tutuş hatası **değil**). Sayfa başına aynı parmak izi bir kez. Bildirim hatası yeni hata üretmez.
- **Sunucu:** `cron.job_run_details`te başarısız iş ve `email_outbox`ta vazgeçilen satır, 15 dakikalık işte `source = 'server'` olarak kaydedilir (firma boş).
- **E-posta:** aynı parmak izi (firma fark etmez) için İstanbul gününde en fazla 1, toplamda günde en fazla 10 e-posta; alıcı `admin_notify_email`. Mevcut kuyruk ve yeniden deneme mantığı kullanılır; `email_outbox.message_id` null olabilir hâle gelir, `kind` genişler, destek e-postaları **aynen** çalışır (`support.test.sql` geçer). İçerik: hata türü, kısa mesaj, kaynak, sürüm, bağlantı; firma adı yazılır, müşteri verisi yazılmaz.

## 3. Yönetici sayfası `/admin/logs` ("Kayıtlar", `adminOnly`)
- Sekmeler **İşlemler** · **Hatalar** (`?tab=errors`). Süzgeç: firma, tür, kaynak, tarih; sayfa başı 50, sunucuda sayfalama. Süzgeçler adres çubuğunda.
- İşlem satırı: tarih saat · firma · kişi · kaynak · düz Türkçe cümle ("#12 numaralı işi sildi"). Yönetici firma sayfasına "Kayıtları gör" bağlantısı.
- Hata satırı: son görülme · sayı · tür + mesaj · kaynak + sürüm · firma; açılınca yığın ve rota. "Çözüldü" (`resolved_at`): listeden gizlenir, aynı hata yeniden gelirse kendiliğinden geri döner.
- RPC'ler `app.require_system_admin()` ile; adlar `admin_activity_list`, `admin_errors_list`, `admin_error_resolve`.

## 4. Saklama ve silme
- Günlük cron 90 günden eskisini siler. `complete_account_deletion` firmanın iki tablodaki satırlarını da siler (son gövde üzerine ekle).
- Gizlilik + KVKK ekleri `contracts/YONETICI_KAYITLARI_METIN.md`de **taslak** durur; landing dosyalarına ve onay sürümüne dokunma.

## 5. Test ve kabul
- pgTAP `activity_log.test.sql`, `client_errors.test.sql`: anahtar kapalıyken sıfır satır; her olay; kaynak ayrımı; tetik hatasında `sync_push` başarılı; kişisel veri sızmaz; firma üyesi okuyamaz, RPC reddedilir; sınırlar; e-posta tekilliği; 90 gün; hesap silme. Mevcut bütün pgTAP dosyaları değişmeden geçer.
- Parmak izi ve süzgeç birim testleri. vue-tsc, lint, build, mobile jest.
- Mock görüntüler (`rapor/kayitlar/`): iki sekme, süzgeç, boş, kapalı durumu; 360 / 768 / 1280, açık + koyu.
- PM: canlıda geri alınan deneme → `db push` → kapalı hâlde yayın → metin onayından sonra açma.
- **Sıra:** YK1 sunucu + testler → YK2 panel. Ayrı commit, push yok, canlıya bağlanma.
