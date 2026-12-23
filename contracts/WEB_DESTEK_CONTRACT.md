# Web Destek Talepleri + Duyuru

**Durum:** DEVREDİLDİ 2026-12-23 (sahibi onayı).
**Amaç:** firma panelden destek talebi açar, yönetici panelden cevaplar; iki taraf da panelde ve e-postada haberdar olur. Yönetici bütün firmalara duyuru yayınlar.
**Sınır:** sunucuda yalnız ekleme (tek istisna §1.4). `sync_push`, `sync_pull`, sürüm kapısı değişmez. Yayındaki tablet ve panel sürümleri çalışmaya devam eder. Dev canlıya bağlanmaz.

## 1. Sunucu (migration `20261228000000_support.sql`, pgTAP)

### 1.1 Tablolar (RLS açık, politika ve grant yok; erişim yalnız RPC)
- `support_requests`: `id`, `no` (identity, "#12"), `company_id`, `member_id` (→ `members` **on delete cascade**: hesap silinince talepler de gider, silme fonksiyonu değişmez), `category` (`tablet`, `panel`, `billing`, `suggestion`, `other`), `subject`, `status` (`waiting`, `answered`, `closed`), `created_at`, `last_message_at`, `closed_at`.
- `support_messages`: `id`, `request_id` (cascade), `author` (`customer`, `admin`), `author_id` (null olabilir, `auth.users` on delete set null), `body`, `created_at`. Değiştirilmez, silinmez.
- `email_outbox`: `id`, `message_id` (cascade), `kind` (`support_admin`, `support_reply`), `attempts`, `net_request_id`, `next_attempt_at`, `sent_at`, `failed_at`, `last_error` (yalnız durum kodu/kısa kod; adres ve metin yazılmaz).
- `announcements`: `id`, `title`, `body`, `created_by`, `created_at`, `recipient_count`.

### 1.2 Firma RPC'leri (aktif üye; abonelik durumu önemsiz, süresi dolan da açar)
- `support_create(p_category, p_subject, p_body)`, `support_reply(p_request, p_body)`, `support_close(p_request)`, `support_list()`, `support_get(p_request)`. Yalnız kendi firması; başkasınınki `PY404`.
- Metinler kırpılır; konu 3–120, yeni talebin içeriği 5–5000, **cevaplar (iki taraf) 1–5000** karakter; değilse `PY422`.
- Sınır: firma başına 24 saatte 10 yeni talep, saatte 30 mesaj; aşınca `PY429 too_many`.
- Firma yazınca durum `waiting` (kapalı talep yeniden açılır). Firma çözüldüyse kapatabilir.
- `support_get` çağıran üyenin o talebe ait bildirimlerini okundu yapmaz; bunu ayrı `support_mark_seen(p_request)` yapar.

### 1.3 Yönetici RPC'leri (ilk satır `app.is_system_admin()`, değilse `PY403`)
- `admin_support_list(p_status)` (`open` = waiting, `answered`, `closed`, `all`; bekleyenler en eski üstte, diğerleri en yeni üstte; sayfalı, 50), `admin_support_waiting_count()`, `admin_support_get(p_request)`, `admin_support_reply(p_request, p_body)`, `admin_support_close(p_request)`.
- `admin_support_get` yanında: firma adı, sahibinin adı/e-postası/telefonu, paket ve bitiş, hesap durumu, son görülen tablet sürümü + model (`client_devices`), e-posta durumu (gitti / bekliyor / gönderilemedi). Var olan yardımcılar kullanılır.
- Cevap: durum `answered`, talebi açan üyeye bildirim, e-posta kuyruğu, firma kanalına `notice` sinyali.
- `admin_announce(p_title, p_body)` (başlık 3–100, metin 5–1000): silinmemiş firmaların aktif sahiplerine bildirim, alıcı sayısını döner, firma başına sinyal. `admin_announcements()` liste. `admin_announcement_delete(p_id)` duyuruyu ve bildirimlerini siler.

### 1.4 Bildirimler
- `notifications.kind`a `support_reply`, `announcement`; yeni null olabilir sütun `ref_id uuid`. Tekillik `(member_id, kind, order_id, ref_date, ref_id)` olur; bu yüzden `app.generate_notifications` `create or replace` edilir, **son hâliyle birebir aynı, yalnız `on conflict` hedefi değişir**.
- Aynı talebin okunmamış cevap bildirimi varken yeni cevap ikinci satır açmaz; var olan satır yenilenir ve üste çıkar.
- `support_reply`: başlık "Destek talebiniz cevaplandı", metin talep konusu. `announcement`: başlık ve metin duyurunun.
- `notifications_list` öğelere `ref_id` ekler (eski istemci yok sayar). 30 gün temizliği aynen.

### 1.5 E-posta (anında)
- `pg_net` + Vault. Vault adları: `resend_api_key`, `admin_notify_email`; isteğe bağlı `resend_api_url` (yalnız yerel deneme). Anahtar **yalnız gönderim yetkili ayrı bir Resend anahtarıdır** (Supabase `net` kuyruğunu veritabanı rollerine açık tutar; API'den ulaşılmaz, yine de zararı sınırlansın). Değerleri sahibi panelden girer; **repoya, log'a, hata metnine hiçbir sır ve adres yazılmaz.**
- Mesaj yazılınca kuyruğa satır + aynı işlemde `net.http_post` (commit'ten sonra gider). `Idempotency-Key` = outbox kimliği: yeniden deneme çift posta üretmez. Gönderim hatası mesaj yazımını **asla** geri almaz.
- `pg_cron` 2 dakikada bir: `net._http_response`a bakar; 2xx → `sent_at`; hata ya da 5 dakikada yanıt yok → artan aralıkla yeniden; 23 saatte gitmediyse `failed_at`. Bekleyen yoksa hemen çıkar. Vault'ta anahtar yoksa deneme sayılmaz, satır bekler.
- `support_admin` (yöneticiye, her yeni talep ve her firma mesajı): konu "Destek talebi #12: <konu>"; firma, kategori, metin; düğme "Talebi Aç" → `/admin/support/<id>`.
- `support_reply` (talebi açana): konu "Destek talebiniz cevaplandı (#12)"; cevap metni; düğme "Panelde Cevapla" → `/support/<id>`; altında "Bu e-postaya yazılan cevaplar bize ulaşmaz, lütfen panelden cevaplayın."
- Gönderen ve görünüm `notify.mjs` ile aynı; HTML kaçışı tek yardımcıda, satır sonları korunur, düz metin karşılığı da var. Saatlik `notify.yml` değişmez.
- Yeni fonksiyonlarda `security definer`, `search_path = ''`, `anon`/`public` yetkisi yok; `net` ve `vault` istemciye açılmaz.

### 1.6 Testler (pgTAP)
Yetki (anon, başka firma, pasif üye, yönetici olmayan), süresi dolmuş firma açabilir, durum geçişleri, yeniden açılma, sınırlar, bildirim tekilliği, duyuru alıcıları ve geri alma, hesap silinince talep/mesaj/kuyruk temizliği, kaçış (`<script>`, `&`, tırnak), kuyruk durumları (sahte `net._http_response` satırlarıyla), anahtarsız çalışma. Mevcut bütün pgTAP aynen geçer. Yerelde sahte uç noktayla gerçek bir gönderim denenir.

## 2. Panel, firma tarafı
- Menü: Hesap grubunda "Destek" (`/support`), avatar menüsünde Ayarlar'ın altında da.
- Liste: durum rozeti (**Cevap bekliyor**, **Cevaplandı**, **Kapandı**), konu, kategori, son mesaj zamanı; "Yeni Talep". Boş durum metni.
- Yeni talep: Kategori (Tablet uygulaması, Web panel, Ödeme ve abonelik, Öneri, Diğer), Konu, İçerik. Gönderilince talep sayfası.
- Talep sayfası (`/support/:id`): yazışma eskiden yeniye, karşı taraf "Perde Studio"; altta cevap kutusu; "Talebi Kapat" onaylı. Kapalıda "Yazarsanız talep yeniden açılır." Gönderilmemiş metin hata ve yenilemede kaybolmaz.
- Zil: `support_reply` talebe götürür, `announcement` tam metni pencerede açar. Bilinmeyen tür paketlere götürmez. Açık talep `notice` sinyalinde kendini yeniler, görülünce bildirimi okundu olur.
- Salt okunur ve deneme hesabı kullanır; pasif üye göremez.

## 3. Panel, yönetici tarafı
- Yönetici menüsünde "Destek Talepleri" (`/admin/support`), rozet = cevap bekleyen sayısı; "Duyurular" (`/admin/announcements`).
- Liste çipleri: Cevap Bekleyen · Cevaplanan · Kapanan · Hepsi. Firma, konu, kategori, zaman.
- Talep: yazışma + cevap kutusu (yalnız içerik) + yanda firma bilgisi (§1.3), firma sayfasına bağlantı. E-posta gönderilemediyse mesajın altında uyarı. Açıkken 30 saniyede bir ve pencereye dönünce yenilenir.
- Duyuru: başlık, metin, "N firmaya gider" onayı; altında geçmiş ve "Geri Al" (onaylı). Formda not: "Duyuru tablette de görünür, ödeme ve paket bilgisi yazmayın."

## 4. Tablet
`shared/domain/notifications.ts` yeni türler + `refId`. Bildirim panelinde ikisi de görünür, metin tam okunur; dokununca yalnız okundu olur, hiçbir yere götürmez, adres/yönlendirme yok (kural 6). Ayrı AAB yok (Ürün Takibi ile çıkar). Destek ekranı tablette yok.

## 5. Kapsam dışı
Dosya/ekran görüntüsü eki (ikinci adım), e-postadan cevap alma, telefona bildirim, tabletten talep açma, SSS, firmaya özel duyuru.

## 6. Adımlar (ayrı commit)
- **DT1** §1 + testler, `supabase/README.md` + `RESTORE.md` (Vault sırları yeni projede yeniden girilir). **Bitince dur, rapor ver.**
- **DT2** §2 + §3 talepler, mock dahil. vue-tsc + lint + build; 360/768/1280 açık + koyu.
- **DT3** duyuru + zil + §4 tablet. mobile tsc + jest tamamı.

## 7. PM kabul
Kod ve yetki denetimi; canlı şemada geri alınan işlemle pgTAP; **sahibinin onayıyla** canlı kurulum, sahibi Vault'a iki değeri girer; gerçek talep → yönetici maili → cevap → zil + mail; anon ve başka firma erişemez; push. Gizlilik metninde destek yazışmaları geçiyor mu bakılır.

## 8. Görünüm revizesi (DT4, sahibi 2026-12-23)
Yalnız panel; sunucu, RPC ve tablet değişmez.
- **Yeni Talep modal:** `/support/new` sayfası kalkar, form Destek listesinde pencerede açılır. Eski adres listeye gidip pencereyi açar. Gönderilince talep sayfasına geçilir. Taslak yenilemede korunur; dolu formda dışarı tıklamak pencereyi kapatmaz.
- **Yeni Duyuru modal:** Duyurular sayfasında yalnız geçmiş + "Yeni Duyuru" düğmesi; form pencerede. "N firmaya gider" onayı aynı pencerenin ikinci adımıdır, pencere üstüne pencere açılmaz.
- **Yazışma e-posta gibi (iki taraf):** sohbet baloncuğu yok, sağ/sol hizalama yok. Üstte konu + durum + #no + kategori. Altında her mesaj tam genişlikte bir ileti: gönderen adı, altında küçük "Alıcı: …", sağda tarih-saat, altında metin; iletiler ince çizgiyle ayrılır, tek kart içinde. 3'ten fazla iletide eskiler tek satıra katlanır (gönderen, metnin başı, tarih), tıklayınca açılır; ilk ve son ileti açık gelir.
- Cevap kutusu hep açık durmaz: en altta **Cevapla** düğmesi; basınca "Alıcı" ve "Konu: Re: …" satırlı (değiştirilemez) yazı alanı, Gönder + Vazgeç. Gönderilmemiş taslak varsa kutu açık gelir.
- **Liste gelen kutusu gibi (iki taraf):** ayrı kartlar yerine tek kart içinde satırlar: konu, #no · kategori, (yöneticide firma), durum, sağda tarih. 360'ta iki satıra iner, taşma yok.
- **Anlık yenileme yok:** açık talep ne sinyalle ne 30 saniyelik yoklamayla kendini yeniler. Sayfa açılınca, pencereye dönünce ve kendi mesajından sonra yenilenir. Zil ve yönetici menü rozeti aynen kalır.
