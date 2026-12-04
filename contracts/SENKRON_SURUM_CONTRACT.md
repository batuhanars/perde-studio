# Senkron K5: Sürüm Kapısı, Güncelleme Bandı, K4 Açıkları — Contract

**Tarih:** 2026-12-04 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK (sahibi "devret" demeden dev'e gitmez).
**Kaynak:** sahibi kararları 2026-12-04 (aşağıda §0). Önceki turlar: `SENKRON_SUNUCU_CONTRACT.md` (K4a), `SENKRON_TABLET_CONTRACT.md` (K4b), `SENKRON_TABLET_YAPI_CONTRACT.md` (K4b2), `SENKRON_EKRAN_CONTRACT.md` (K4c). Kod: `src/store/syncStore.ts`, `src/store/syncTriggers.ts`, `src/remote/sync/*`, `src/screens/sync/*`.

Perdeci buluta çıkmadan önceki son tur. Dev push etmez, uzak projeye bağlanmaz (`db push` PM'in işi), emülatöre release kurmaz. Kural 7 (piksel sabit yok) ve 8 (yeni tasarım turu yok): mevcut şerit/rail desenleri. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

---

## 0. Neden (sahibi kararları 2026-12-04)
- **Revizeler bitmeyecek.** Perdeci kullandıkça yeni ister çıkar; "son revizeyi bekleyip buluta çıkmak" diye bir an yok. Perdeci revize görüşmesi beklenmeden buluta çıkar; revizeler bulutta yaşayan uygulamaya eklenir.
- **Dağıtım Play'den** (kapalı test, erken erişim; WhatsApp APK yok). Güncelleme anında gelmez: inceleme + cihazın indirmesi. Üretimde birden çok firma, farklı sürümler aynı bulutla konuşur. Bu yüzden: (a) revizeler buluta **ekleyerek** girer, (b) çok eski istemciyi durduran bir **sürüm kapısı**, (c) güncellemeyi kullanıcıya getiren **güncelleme bandı** (Kankaverse'teki: "Yeni sürüm yayınlandı · Güncelle" → indirilince "Yeniden Başlat").
- **Bugünkü durum (PM incelemesi):** `sync_push` yalnız yükte gelen sütunları yazar (`where v_r2 ? c`), `fromCloud` yalnız tanıdığı sütunları okur. Yani **yeni boş bırakılabilir sütun ve yeni tablo eski istemciyle bugün de güvenli.** Kapı yalnız anlam değiştiren nadir revizeler için emniyet.

## 1. Revize kuralı (belge; kod değil — CLAUDE.md'ye PM yazar)
Bulut şemasına giren her revize: yeni sütun **null olabilir** (ya da sunucu varsayılanlı), yeni tablo eklenir; mevcut sütun **silinmez, adı ve anlamı değişmez**. Bu yapılamıyorsa o revize sürüm kapısını yükseltir (§2) ve contract'ında yazar.

## 2. Sürüm kapısı
### 2a. Sunucu (yeni migration `supabase/migrations/20261204000000_sync_client_gate.sql`)
- `app.min_client_schema()` → `int`, `immutable`, bugün **27** döndürür. Kapıyı yükseltmek = sonraki migration'da `create or replace` ile yeni sayı.
- `sync_push`: yükte `client_schema` (int) okunur. Yoksa ya da `< app.min_client_schema()` ise **hiçbir satır yazılmadan** `raise exception 'update_required' using errcode = 'SY426'`. `client_schema` yükün geri kalanından ayrılır (tablo anahtarı sanılmasın).
- `sync_pull(p_after text default null, p_client int default null)`: aynı denetim, aynı hata. İmza değiştiği için eski fonksiyon `drop` edilir, yetkiler (`grant execute … to authenticated`) yeniden verilir; K4a'daki diğer davranış **bire bir aynı**.
- Testler (mevcut SQL test düzeni, K4a gibi): (1) `client_schema` yok → SY426, hiçbir tabloda satır değişmez; (2) 26 → SY426; (3) 27 → bugünkü davranış (K4a testlerinin tamamı yeni imzayla geçer); (4) pull aynı üçü.
- **Gerekçe "yok = reddet":** bugün Play'deki 1.0.17'de senkron yok; senkronlu ilk sürüm bu kapıyla çıkar, kapısız istemci hiç olmaz.

### 2b. Tablet
- `transport.ts`: push yüküne `client_schema: CURRENT_SCHEMA_VERSION`, pull'a `p_client: CURRENT_SCHEMA_VERSION`. Sabit `persistence/migrations.ts`'ten (yerel yapı bulutla bire bir olduğundan yerel şema sürümü istemci sürümüdür).
- `errors.ts`: `RemoteError`'a `'update_required'`; `classifyRemoteError` `code === 'SY426'` ya da mesaj `update_required` → bu tür. Test.
- Motor/store: `update_required` gelince tur biter, **hiçbir işaret silinmez** (veri yerelde bekler), `SyncStatus`'a `'update_required'`. Sonraki tetikler (yazım, öne geliş) yine dener (güncelleme gelmiş olabilir); ek zamanlayıcı yok.
- Rail satırı (`syncRailLine`), en yüksek öncelik: **"Güncelleme gerekli"**, kırmızı (`error`).
- Senkron paneli durum satırı: "Uygulamanın yeni sürümü gerekiyor. Değişiklikleriniz bu tablette duruyor, güncelleyince gönderilecek." "Şimdi Gönder" pasif.
- Güncelleme bandı (§3) bu durumda zorunlu metinle görünür.

## 3. Güncelleme bandı (Play uygulama içi güncelleme, esnek akış)
**Kaynak kod:** Kankaverse'te çalışan modül, olduğu gibi taşınır: `C:\Users\batuh\dev\projects\kankaverse\mobile\modules\in-app-update\` (Kotlin `InAppUpdateModule.kt`, `build.gradle`, `expo-module.config.json`, `index.ts`) ve durum makinesi `…\kankaverse\mobile\src\stores\appUpdate.ts`. Perde'ye `mobile/modules/in-app-update/` olarak; yorumlardaki Kankaverse'e özgü göndermeler temizlenir, davranış aynı. Yalnız Android; modül yoksa (jest, Play dışı kurulum) her çağrı "güncelleme yok".
- Store `src/store/appUpdateStore.ts`: `idle | available | downloading | ready`, ilerleme yüzdesi; kontrol açılışta ve öne gelişte, en sık 30 dk'da bir (Kankaverse'teki gibi). `update_required` gelince aralık beklenmeden bir kez kontrol.
- **Giriş anahtarından bağımsız**: anahtar kapalı sürümde de çalışır (bugünkü kapalı test kullanıcıları da güncellemeyi buradan alır).
- Bant `AppUpdateBanner`: mevcut şerit deseni (`SyncReminderBar` / `BackupReminderBar` ile aynı görünüm), **ana kabuğun üstünde, her ekranda** (ölçü ekranında da: perdeci gün boyu orada). Kapatılamaz.

| Durum | Metin | Düğme |
|---|---|---|
| `available` | "Yeni sürüm yayınlandı." | **Güncelle** → Play onay penceresi |
| `downloading` | "Yeni sürüm indiriliyor… %N" (boyut yoksa yüzde yok) | yok |
| `ready` | "Yeni sürüm hazır. Uygulama yeniden başlayınca kurulacak." | **Yeniden Başlat** |
| `update_required` ve `available` | "Verilerin gönderilebilmesi için uygulamayı güncelleyin." | **Güncelle** |
| `update_required` ve Play güncelleme sunmuyor | "Verilerin gönderilebilmesi için uygulamanın güncellenmesi gerekiyor. Güncelleme hazırlanıyor." | yok |

- **Yeniden Başlat'tan önce** bekleyen yazımlar diske inmiş olmalı (kalıcılık katmanının flush yolu varsa çağrılır; yoksa dev durur, PM'e döner). Açık tuş takımındaki yarım giriş kaybı kabul (kullanıcı düğmeye kendi basıyor).
- Bant ile `SyncReminderBar`/`BackupReminderBar` aynı anda görünebilir (farklı yerler); bant üstte.
- Metinler ve durum seçimi saf fonksiyon `appUpdateBannerText(phase, progress, updateRequired)` + test.

## 4. K4c açıkları
1. **5 sn eski yazı:** yazımdan sonraki 5 sn'de rail "Gönderildi" gösteriyor. `syncTriggers.ts`: `onPersisted` olayında (senkron uygunsa) **hemen** `refreshPending()` (yerel okuma, debounce yok; ağ turu 5 sn'de kalır). Test: yazımdan sonra tur başlamadan rail "N siparişte değişiklik bekliyor".
2. **Rail iki satıra kırılıyor:** rail alt satırı `numberOfLines={1}` ve **kısa metin**; uzun metin panelde kalır. `syncRailLine` kısa biçimleri:

| Durum | Rail (kısa) |
|---|---|
| güncelleme gerekli | "Güncelleme gerekli" |
| ret | "N gönderilemedi" |
| ilk yükleme | "Henüz gönderilmedi" |
| gönderiliyor | "Gönderiliyor…" |
| internet yok + bekleyen | "İnternet yok · N bekliyor" (sipariş yoksa "İnternet yok") |
| bekleyen | "N sipariş bekliyor" / "Değişiklik bekliyor" |
| hata | "Tekrar denenecek" |
| başarı | "Gönderildi · SS:DD" |

   Panel durum satırı bugünkü uzun metinleri (K4c §2) korur; bunun için `syncPanelLine` ayrılır ya da `syncRailLine` iki alan döner — dev seçer, testle. Rail ölçüsü değişmez.
3. **Açık ölçü ekranında arka plan çekme (K4c §8/8):** test: bir sipariş ölçü ekranında açıkken **başka** bir siparişin satırı çekilip uygulanır → açık siparişin seçimi, tuş takımı girişi ve geri-al yığını bozulmaz. **Aynı** siparişin satırı uzaktan değişirse ne olduğu gözlenir ve rapora yazılır (bugün tek kullanıcı; tasarım kararı gerekirse dev durur, PM'e döner).

## 5. Play kod 19 (`uses-feature`)
`mobile/plugins/withOptionalFeatures.js` (config plugin, `withReleaseSigning` deseni + testi): manifest'e `android.hardware.screen.landscape`, `android.hardware.screen.portrait`, `android.hardware.wifi` için `<uses-feature android:required="false">`. `app.json`: `version` 1.0.18, `versionCode` 19. Test: plugin üç özelliği ekler, var olanı çoğaltmaz.

## 6. Testler (jest + SQL) — hepsi zorunlu
1. §2a SQL testleri 1–4.
2. `classifyRemoteError` SY426 → `update_required`.
3. Motor: `update_required` → işaretler yerinde, `status = 'update_required'`, cache'te ret yok.
4. `syncRailLine`: §4.2 tablosunun her satırı ve öncelik (güncelleme gerekli en üstte); hiçbir rail metni 24 karakteri geçmez (N=999 ile).
5. Transport: push yükünde `client_schema`, pull'da `p_client` = `CURRENT_SCHEMA_VERSION`.
6. `appUpdateStore`: durum geçişleri (available → downloading → ready; failed/canceled → available), 30 dk aralığı, `update_required` aralığı atlar; modül yokken `idle`.
7. `appUpdateBannerText`: §3 tablosunun beş satırı.
8. §4.1 ve §4.3 testleri.
9. §5 plugin testi.
10. K4a–K4c testlerinin tamamı geçer; kural 5 koruma testi geçer (`in-app-update` supabase import etmez).

## 7. Alt görevler ve commit
- **K5-1** Sunucu: §2a migration + SQL testleri.
- **K5-2** Tablet sürüm kapısı: §2b + testler 2–5.
- **K5-3** Güncelleme modülü, store, bant: §3 + testler 6–7.
- **K5-4** K4c açıkları: §4 + test 8.
- **K5-5** Kod 19: §5 + test 9.
Önek `Senkron K5-N: …`, sonunda `Co-Authored-By` satırı. TASK.md'de yalnız kutu işaretlenir.

## 8. PM doğrulaması
- `tsc` temiz, `jest` tamamı, SQL testleri yerelde.
- Migration uzağa (`db push --remote --agent no --yes`), SQL Editor'da `client_schema` yok/26/27 denemesi.
- Emülatör (Perde_Tablet, anahtar açık release): (a) yazımdan hemen sonra rail "1 sipariş bekliyor", 5 sn sonra "Gönderildi"; (b) rail tek satır, uçak modunda "İnternet yok · 1 bekliyor"; (c) sunucuda kapı geçici 28'e alınır → rail kırmızı "Güncelleme gerekli", panel metni, veri yerelde; kapı 27'ye döner → öne getir → gönderildi; (d) ölçü ekranı açıkken SQL'den başka siparişte değişiklik → ekran bozulmuyor; (e) anahtar kapalı derlemede bugünkü davranış aynı.
- **Güncelleme bandı yalnız Play'den kurulmuş kopyada denenebilir.** Play Console → Dahili uygulama paylaşımı: 1.0.18 kurulur, sonra daha yüksek `versionCode`'lu bir derleme paylaşıma yüklenir → uygulama açılınca bant "Yeni sürüm yayınlandı" → Güncelle → yüzde → Yeniden Başlat → yeni sürüm açıldı, veri yerinde. Sahibi Play Console adımlarını yapar, PM cihazda ölçer.
- Merged manifest'te üç `uses-feature required="false"`.
- Geçince push. Sonra sıradaki: perdeci hesabı (`create_account.sql`) + giriş açık sürüm kapalı teste + perdeci düğmeyle ilk yükleme.

## 9. Bu turda yok
Ret provası (ilk çalışan turuna), K2 §12/9 (kv-store şifreli mi — PM, debug düzeniyle ayrı), Play Console formları (Uygulama erişimi deneme hesabı, Veri güvenliği, gizlilik metni — sahibi + PM, üretimden önce), web panel.

## 10. Rapor
Commit hash'leri; dosyalar; test sayısı (önce/sonra); Kankaverse modülünden farklar; §4.3'te aynı sipariş gözlemi; contract'tan sapma ve gerekçesi; PM'in özellikle bakması gerekenler.
