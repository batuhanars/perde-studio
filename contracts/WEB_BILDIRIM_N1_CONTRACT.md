# Web Bildirim Merkezi N1: sunucu üretir, panelde zil

**Durum:** BİTTİ 2026-12-23. N1-1 `023825d`, N1-2 `d40ac6f`; migration canlıda (sahibi onayı). pgTAP canlıda geri alınan provada ve kurulu hâlde 39/39. Zamanlayıcı 16:30 turunda gerçek bildirim üretti (30 ms), zil yenilemesiz güncellendi, okundu kalıcı. Firmasız yönetici görünümü yalnız koddan doğrulandı.

**Bayat testler (bu turdan değil, migration'sız da aynı):** `sync` 37 ve 84, `brands` 28 ve 30, `order_cancel` 7, `auto_deletion` 7 ve 11, `cloud_rls` 208 (Supabase'in `rls_auto_enable` fonksiyonu), `trial` (birden çok satır hatası). Ayrı bir küçük turda güncellenmeli.
**Karar kaynağı:** vault `perde-app-faz2-tasarim.md` §9.10 "Bildirim merkezi + telefon" ve "N1 kuralları" (2026-12-23).
**Sonraki turlar (bu turda YAZILMAZ):** N2 telefon (PWA + web push), N3 tablette zil. E-posta işi (`supabase/notify`) ve tabletin yerel hatırlatması DEĞİŞMEZ. `mobile/` altında değişiklik yok.

## 1. Bildirimler (yalnız bu üç konu)

Alıcı: firmanın aktif `owner` üyesi. Gün hesabı `app.istanbul_today()`, saat Europe/Istanbul.

| kind | Koşul (o gün, saat 09:00 ve sonrası) | ref_date |
|---|---|---|
| `delivery_due` | `company_settings.delivery_reminder_days = N` dolu ve `delivery_date - N = bugün` | `delivery_date` |
| `items_missing` | `delivery_date - 1 = bugün`, mağazada olmayan satır > 0, ve `N` 1 DEĞİL (N=1 ise `delivery_due` zaten aynı şeyi söyler) | `delivery_date` |
| `subscription_expiring` | `app.due_reminders()`'taki `expiry_7d` koşulu | `subscription_ends_on` |
| `subscription_expired` | aynı fonksiyondaki `expired` koşulu | `subscription_ends_on` |

Sipariş bildirimlerinin ortak koşulları (`shared/domain/deliveryReminders.ts` ile aynı anlam): sipariş `deleted=false`, `archived_at` ve `cancelled_at` boş; müşterisi silinmemiş ve arşivli değil (tablet kuralı farklıysa DUR, bildir); toplam satır > 0; firma silinmemiş ve `app.account_state` `active` ya da `grace`. Kilitli (tamamlanmış) sipariş DAHİLDİR. "Teslim tarihi geçti" bildirimi YOK.

Satır sayımı `orderSupplyCounts` ile birebir: dahil (`included`) katmanlar + onların ek kalemleri + aksesuar satırları; bütün üst satırlarda `deleted=false` (oda, pencere, katman, ek kalem, aksesuar).

Metinler (tam Türkçe, uzun tire yok):
- `delivery_due`: başlık `{müşteri}, teslime {N} gün kaldı` (N=0: `{müşteri}, teslim bugün`; N=1: `{müşteri}, teslim yarın`); gövde `notInShopDetail` ile aynı metin.
- `items_missing`: başlık `{müşteri}, teslim yarın`; gövde `{x} ürün hâlâ mağazada değil`.
- `subscription_expiring`: `Aboneliğiniz yakında bitiyor` / `Bitiş tarihi: 30.12.2026` (deneme: `Deneme süreniz yakında bitiyor`).
- `subscription_expired`: `Aboneliğiniz sona erdi` / `Bitiş tarihi: …` (deneme: `Deneme süreniz sona erdi`).

## 2. Sunucu (N1-1)

Yeni migration `supabase/migrations/20261226000000_notifications.sql`. Yalnız ekleme; `sync_push`, `sync_pull`, sürüm kapısı ve mevcut imzalar değişmez.

### 2.1 Tablo `public.notifications`
`id uuid pk default gen_random_uuid()`, `company_id` (fk companies), `member_id` (fk members **on delete cascade**), `kind` (check, dört değer), `order_id uuid null` (fk orders **on delete cascade**), `ref_date date not null`, `title`, `body`, `created_at default now()`, `read_at null`. Tekillik: `unique nulls not distinct (member_id, kind, order_id, ref_date)`. İndeks: `(member_id, created_at desc)`.
RLS açık, politika yok, `anon`/`authenticated` tablo hakkı yok; erişim yalnız RPC ile. Cascade'ler `app.complete_account_deletion`'ı değiştirmeden hesap silmenin çalışmasını sağlar; bunu testle kanıtla.

### 2.2 Üretici `app.generate_notifications(p_now timestamptz default now()) returns int`
`security definer`, `search_path=''`, `public/anon/authenticated`'a kapalı. `p_now` yalnız test içindir: gün ve saat BUNDAN türetilir (`app.istanbul_today()` çağırma). `app.due_reminders()` ve `app.account_state()` bugüne bağlı olduğu için abonelik ve hesap durumu koşullarını burada `p_now` günüyle aynen yaz. Sıra:
1. Temizlik (her çalışmada, saatten bağımsız): 30 günden eski satırlar; siparişi silinmiş/arşivlenmiş/iptal ya da `delivery_date <> ref_date` olanlar; aboneliği `subscription_ends_on <> ref_date` olanlar.
2. İstanbul saati < 09:00 ise üretme, çık.
3. Ekle (`on conflict do nothing`). Okunmuş bildirim yeniden okunmamışa dönmez.
4. Yeni satır eklenen her firma için bir kez `app.signal_company_change(firma, 'notice', '{}', null)`.
5. `cron.job_run_details` içinde 7 günden eski kayıtları sil; hata üretimi bozmaz.
Gün geçtikten sonra geriye dönük üretim yok. Sipariş taraması tarihle daraltılır; gerekiyorsa `orders (delivery_date)` kısmi indeksi ekle.

### 2.3 Zamanlayıcı
`pg_cron` eklentisi + `cron.schedule('generate-notifications', '*/15 * * * *', …)`. Yeniden çalıştırılabilir olsun (aynı adlı iş varsa çoğalmaz).

### 2.4 RPC'ler (`authenticated`, `security definer`, üye `app.current_member_id()`)
- `notifications_list()` → `{ unread_count, items: [{id, kind, order_id, title, body, created_at, read_at}] }`, en yeni 50. `unread_count` bütün okunmamışlar.
- `notifications_mark_read(p_ids uuid[] default null)` → `null` = hepsi; yalnız çağıranın satırları; salt okunur (süresi dolmuş) hesapta da çalışır. Yeni `unread_count` döner.
Pasif ya da üyeliği olmayan kullanıcı: mevcut RPC'lerin kuralı neyse o.

### 2.5 pgTAP `supabase/tests/notifications.test.sql`
En az: dört kind; 08:59 / 09:00 sınırı; N boş, 0, 1; dahil olmayan katman ve onun ek kalemi sayılmaz; silinmiş alt satır sayılmaz; tüm ürün mağazada iken `items_missing` yok; iptal/arşiv/silinmiş sipariş yok; tarih değişince eski silinir, yenisi üretilir; ikinci çalıştırma çoğaltmaz; 30 gün temizliği; başka üyenin satırı görünmez ve okundu yapılamaz; doğrudan tablo erişimi reddedilir; `complete_account_deletion` geçer. Mevcut test dosyalarının düzenini izle.

## 3. Panel (N1-2)

- `api` katmanı + ayrıştırıcı + mock (mevcut desen). Sorgu anahtarı ayrı; firma verisi sorgusuna karışmaz.
- Yenileme: `notice` sinyali gelince, pencereye odaklanınca, ayrıca 5 dakikada bir. `shared/sync/liveSignal.ts` bilinmeyen `kind`'ı nasıl işliyor bak; `notice` firma verisini yeniden ÇEKTİRMEZ, yalnız bildirimleri.
- `components/layout/AppNotifications.vue`: üst çubukta tema düğmesinin solunda `Bell` düğmesi (aynı ölçü), okunmamış varsa sayı rozeti (9'dan çoksa `9+`), `aria-label` sayıyı söyler. Basınca mevcut dropdown bileşeniyle liste: başlık "Bildirimler", okunmamış varsa "Tümünü okundu yap"; satırda başlık, gövde, zaman (`lib/dates.ts`); okunmamış satır ayırt edilir (yalnız renkle değil, nokta da). Liste uzunsa kendi içinde kayar; dar ekranda taşmaz. Yeni paket yok.
- Satıra basınca okundu olur ve gidilir: sipariş → sipariş sayfası, abonelik → paketler sayfası. Sipariş artık yoksa mevcut "bulunamadı" davranışı yeterli.
- Boş: "Henüz bildirim yok." Yükleniyor ve hata durumu da var (hata: kısa metin + tekrar dene).
- Firması olmayan sistem yöneticisinde zil görünmez ve sorgu atılmaz.
- Ayarlar > Bildirimler metni güncellenir: bildirim tablette ve panelde görünür. Boş bırakılınca teslimden önceki hatırlatma gelmez; teslimden bir gün önce eksik ürün varsa yine uyarılır.
- Metinler `tr.json`'da, açık ve koyu tema.

## 4. Kurallar
- Uzak veritabanına HİÇBİR ŞEY uygulanmaz (`db push`, `db query` yazma yok); migration'ı PM, sahibinin onayıyla uygular. Yerelde Postgres/Docker yoksa pgTAP'i koşamadığını açıkça yaz.
- Push yok, dev sunucusu yok. `panel/src/auto-imports.d.ts` ve `.impeccable/` commit'lenmez, geri alınmaz.
- Contract dışı ihtiyaçta dur, PM'e yaz.
- Commit: N1-1 ve N1-2 ayrı. `Co-Authored-By` yok. TASK.md kutuları işaretlenir, madde eklenmez.
- Doğrulama: mobile `npx tsc --noEmit` ve `npx jest` (shared değişirse), panel `npx vue-tsc -b`, `npm run lint`, `npx vite build`.

## 5. PM kabul
1. Migration ve pgTAP uzakta önce geri alınan provada, sonra kurulu hâlde temiz; `sync` testleri bozulmamış.
2. Arslan Perde'de gerçek bir teslim tarihiyle bildirim zamanlayıcıdan gelir; zil yenilemesiz güncellenir.
3. Satır işe götürür; okundu ve tümü okundu kalıcı.
4. Tarih değişince eski bildirim kalkar.
5. Diğer firmanın bildirimi görünmez.
6. Açık/koyu tema, dar ekran, yönetici hesabı.
7. `cron.job_run_details` hatasız, üretim süresi makul.
