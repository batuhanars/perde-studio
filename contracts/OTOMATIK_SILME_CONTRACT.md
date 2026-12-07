# Otomatik hesap silme — Contract

**Tarih:** 2026-12-07 · **PM** · Karar: vault `perde-app-faz2-tasarim.md` §9.9 (sahibi onayı). Değiştirdiği: §9.8 "süre dolunca sistem yöneticisi onaylar". Önceki tur: `PANEL_W5A_CONTRACT.md` (migration `20261208000000_account_deletion.sql`).

## 1. Ne değişiyor

Bugün: firma sahibi talep açar → 30 gün bekleme (Vazgeç açık) → yönetici panelden **Sil**.
Yeni: 30 gün dolunca **saatlik bildirim işi** (`supabase/notify/notify.mjs`, GitHub Actions) silmeyi kendisi yapar. İki güvence:

1. **Uyarı e-postası:** silinme tarihinden 7 gün önce firma sahibine (talepteki `owner_email`).
2. **Bilgi e-postası:** silindikten sonra yöneticiye (mevcut silme özeti e-postasında yeni satır türü).

Yöneticinin elle **Sil** düğmesi kalır (ör. erken değil, gecikmiş bir talep için). Silinen/saklanan kapsam **aynen** W5a: `admin_complete_deletion` gövdesi değişmeden kullanılır.

## 2. Veritabanı (yeni migration `20261209000000_auto_deletion.sql`, yalnız ekleme)

1. **Ortak gövde:** `admin_complete_deletion(p_id)` içindeki silme gövdesi `app.complete_account_deletion(p_id uuid, p_actor uuid)` iç fonksiyonuna taşınır (yetki denetimi yok, `security definer`, `search_path = ''`, `public`/`anon`/`authenticated`'a execute yok). `admin_complete_deletion` yalnız `is_system_admin` denetimini yapıp onu `p_actor = app.current_member_id()` ile çağırır. Hata kodları (`not_found`, `not_pending`, `too_early`, `protected_admin`) ve davranış **birebir** aynı kalır; W5a testleri değişmeden geçmeli. Otomatik silmede `completed_by = null` (sistem).
2. **Sütunlar** (`account_deletion_requests`, ikisi de null olabilir):
   - `warning_sent_at timestamptz`: sahibine uyarı e-postasının gittiği an.
   - `completed_notified_at timestamptz`: yöneticiye "silindi" bilgisinin gittiği an.
3. `app.pending_deletion_warnings()` → `(id, owner_email, company_name, delete_after)`: `status = 'pending'`, `warning_sent_at is null`, `delete_after - 7 <= app.istanbul_today()`, `owner_email is not null`.
   `app.mark_deletion_warning_sent(p_ids uuid[]) returns int`.
4. `app.due_account_deletions()` → `(id)`: `status = 'pending'`, `delete_after <= app.istanbul_today()`, **`warning_sent_at is not null and warning_sent_at <= now() - interval '7 days'`**. Uyarı geç gittiyse (iş aksadıysa) silme, uyarıdan 7 gün sonraya kayar; sahibi her durumda 7 gün önceden haber alır. `owner_email` boş olan talep hiç otomatik silinmez (yönetici elle siler).
5. `app.pending_deletion_notices()` `create or replace` ile genişler (dönüş tipi aynı). Yeni tür `'completed'`: `status = 'completed' and completed_notified_at is null`, şirket adı `companies.deleted_name`'den (ayar satırı silinmiş olur). `app.mark_deletion_notified` `'completed'` türünü de kabul eder. Mevcut `'new'` ve `'ripe'` aynen kalır. `'ripe'` artık yalnız otomatik silinemeyenlerde görünür (ör. `protected_admin`, e-postasız talep), yani "elle bakmanız gerek" sinyali olur. **Not:** W5a öncesinden kalan tamamlanmış talepler için migration `completed_notified_at = completed_at` doldurur (eski silmeler için e-posta gitmesin).
6. Bütün yeni `app.*` fonksiyonları W5a'daki gibi istemci rollerine kapalı (`revoke execute ... from public, anon, authenticated`).

## 3. Bildirim işi (`supabase/notify/notify.mjs`)

Sıra (her adım ötekinden bağımsız; biri düşse diğerleri sürer, hata sayılır, çıkış kodu 1):

1. **Uyarılar:** `pending_deletion_warnings()` → her satıra ayrı e-posta → başarıda `mark_deletion_warning_sent`. Metin (PM):
   - Konu: `Perde Studio hesabınız {gg.aa.yyyy} tarihinde silinecek`
   - Başlık: `Hesabınız silinecek`
   - Gövde: `{Firma adı} için hesap silme talebiniz var. {gg.aa.yyyy} tarihinde firmanıza ait bütün müşteri, sipariş, ölçü ve ayarlar kalıcı olarak silinecek; tablet ve web panel girişleri kapanacak. Vazgeçmek istiyorsanız bu tarihten önce panele girip Hesabım sayfasından Vazgeç'e basın.`
   - Düğme: `Hesabım'ı Aç` → `https://panel.perdestudio.com.tr/account` (gerçek rota adını panelden doğrula).
2. **Silmeler:** `due_account_deletions()` → her kimlik için **ayrı** `psql` çağrısında `select app.complete_account_deletion('<id>', null);`. Hata (ör. `protected_admin`) loglanır, iş sürer. Log'a firma adı/e-posta yazılmaz, yalnız kimlik ve hata kodu.
3. **Yönetici özeti** (mevcut a2 adımı, silmelerden **sonra** çalışır): `'completed'` satırları `Silindi: {firma}` olarak listeye eklenir. `'ripe'` satırının metni `Süresi doldu, otomatik silinemedi: {firma}` olur. Başlık/konu aynı kalabilir.
4. **Kuru çalışma** (`RESEND_API_KEY` yok): e-postalar yalnız basılır, hiçbir şey işaretlenmez **ve hiçbir firma silinmez**; silinecek kimlikler `KURU: silinecekti <id>` diye basılır.
5. Son satırdaki özet sayaçlarına `uyari: n, silinen: n` eklenir.

Workflow dosyası (`notify.yml`) değişmez; yalnız baştaki yorum satırına "otomatik hesap silme" eklenir.

## 4. Metin değişiklikleri

- **Panel `tr.json`:** yönetici tarafı `"deletable": "Silinebileceği tarih"` → `"Silineceği tarih"`; `"ripe": "Silinebilir"` → `"Silinemedi"`; `admin ... "deletionPending"` → `"Hesap silme talebi var ({requested}). {date} tarihinde kendiliğinden silinecek."`. Firma tarafındaki metinler zaten doğru, dokunulmaz.
- **Site `landing/app/pages/account-deletion.vue`** paragrafı şu metinle değişir (bağlantı ve e-posta aynı):
  > Perde Studio hesabınızı web panelde Hesabım → Hesabımı Sil bölümünden silebilirsiniz. Talepten 30 gün sonra hesabınız ve firmanıza ait bütün veriler kendiliğinden silinir; silinmeden 7 gün önce size e-posta gönderilir ve bu süre içinde Vazgeç diyebilirsiniz. Giriş yapamıyorsanız hesabınıza kayıtlı e-posta adresinden iletisim@perdestudio.com.tr adresine "Hesap silme talebi" konulu bir e-posta gönderin; talebiniz aynı sürelerle işlenir. Silinen veriler: müşteriler, siparişler, ölçüler, katalog, ayarlar ve giriş hesapları. Saklanan veriler: ödeme ve abonelik kayıtları, vergi mevzuatındaki saklama süresi boyunca. Silinen veriler şifreli yedeklerimizden en geç 12 ay içinde kalkar.

Kapsam dışı: hukuki metinler (`contracts/landing/*.md`, PM yazıyor), `mobile/`, tasarım.

## 5. Kabul (dev ölçer, PM tekrarlar)

1. `npx supabase db reset` sıfırdan temiz; `npx supabase test db` hepsi geçer. `deletion.test.sql`'in mevcut 42 testi **değişmeden** geçer; yeni testler (ayrı dosya `auto_deletion.test.sql` ya da aynı dosyaya ek, plan sayısı güncellenir):
   - uyarı listesi: 8. günde yok, 7. günde var, gönderildikten sonra yok, vazgeçilen/e-postasız talep yok;
   - silme listesi: süre dolmuş ama uyarısız → yok; uyarı 6 gün önce → yok; uyarı 7+ gün önce ve süre dolmuş → var;
   - `complete_account_deletion` W5a ile aynı sonucu verir (veri silinir, ödeme kayıtları kalır, `completed_by` null);
   - `'completed'` bildirim türü bir kez görünür, işaretlenince kaybolur; migration öncesi tamamlanmışlar görünmez;
   - yeni `app.*` fonksiyonları `authenticated` rolüyle çağrılamaz.
2. Yerel uçtan uca: yerel veritabanında (`NOTIFY_PSQL` ile Docker) bir test firması, talep `delete_after` geçmişe + `warning_sent_at` 8 gün öncesine çekilir; `RESEND_API_URL` yerel sahte uç noktaya verilerek `notify.mjs` çalıştırılır → firma silinir, yönetici özetinde `Silindi:` satırı, ikinci çalıştırmada aynı e-posta tekrar gitmez. Kuru çalışmada firma silinmez. Komutlar ve çıktı raporda.
3. `panel`: `npm run build` ve `npm run lint` temiz. `landing`: `npm run generate` temiz.
4. Uzağa `db push` **yapılmaz** (PM, sahibinin onayıyla).

## 6. Commit'ler

- `Bulut: otomatik hesap silme (uyari, silme, tamamlandi bildirimi) + testler`
- `Bildirim isi: silmeden 7 gun once uyari, otomatik silme, yoneticiye bilgi`
- `Panel + site: otomatik silme metinleri`

## 7. Yayın (PM + sahibi)

1. PM denetler; sahibinin onayıyla `db push`; push.
2. Canlı prova: test firması (Arslan Perde değil, ayrı geçici kayıt) talep açar → PM `delete_after` ve `warning_sent_at`'i geriye çeker (yalnız o satır) → elle `workflow_dispatch` → firma silinir, sahibine uyarı ve yöneticiye bilgi e-postası görülür.
3. Hukuki metinler aynı push'ta yayına çıkar.

## 8. Sonuç

2026-12-07: 0222f17 + 252e9da + 6db0bf8. `test db` 715/715 (deletion 42 degismeden, auto_deletion 23). Yerel uctan uca: kuru calismada silme yok; gercek calismada firma silindi, yoneticiye "Silindi:" satiri, ikinci calismada tekrar yok; uyari e-postasi 7 gun kala. Dev karari (PM onayi): elle silmede `completed_notified_at` hemen dolar, yoneticiye kendi silmesi icin e-posta gitmez. Uzak db push + canli prova: sahibinin onayiyla.
