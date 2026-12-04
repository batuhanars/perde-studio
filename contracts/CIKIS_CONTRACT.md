# Kimlik K6: Çıkış Yap — Contract

**Tarih:** 2026-12-04 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ, emülatörde doğrulandı (2026-12-04). DEVREDİLDİ (sahibi onayı 2026-12-04: "buluta çıkış bir iki gün gecikse ne olur", 1.0.18'e girer).
**Kaynak:** vault `perde-app-faz2-tasarim.md` §1.6 (ortak tablet: güvenli çıkış), §1 ("tablette yalnız giriş / çıkış"). K2 (`TABLET_GIRIS_CONTRACT.md` §1) çıkışı senkrona ertelemişti; senkron (K4, K5) bitti. Kod: `src/store/authStore.ts`, `src/store/authCache.ts`, `src/store/syncCache.ts`, `src/store/syncStore.ts`, `src/persistence/*`, `src/screens/settings/AccountCard.tsx`.

Dev push etmez, uzak projeye bağlanmaz, emülatöre release kurmaz. Sunucu değişikliği yok. Kural 7 ve 8: mevcut kart, düğme ve onay deseni (Ayarlar'daki mevcut onay kutusu/diyaloğu neyse o). Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

---

## 0. Neden
- Kullanıcı çıkış yapabilmeli (sahibi). Çalışanlı dükkânda tablet el değiştirir: çıkan çıkar, giren kendi hesabına girer (§1.6).
- K2'de çıkış yoktu çünkü senkronsuz çıkış yerel veriyi sahipsiz bırakırdı. Artık veri bulutta.
- **En kritik kural:** bulutta kopyası olmayan veri hiçbir yolla silinmez. Perdecinin tabletinde yıllık gerçek iş var.

## 1. Davranış
**Yer:** Ayarlar → Hesap kartı, "Parolayı Değiştir"in altında **"Çıkış Yap"** düğmesi (ikincil/tehlike görünümü, mevcut desenden). Yalnız anahtar açıkken (kart zaten öyle).

**Akış:**
1. Düğmeye basılınca önce bir senkron turu denenir (`syncNow`, en çok ~10 sn beklenir; ağ yoksa beklemeden geçer). Sonra koşullar **veritabanından taze** okunur (`refreshPending`):
2. **Engel A — ilk yükleme yapılmadı** (`initialSyncDone = false` VE yerelde canlı veri var): çıkış yapılmaz. Metin: **"Verileriniz henüz buluta gönderilmedi. Önce Ayarlar'dan Buluta Gönder'e basın."**
3. **Engel B — gönderilmemiş değişiklik var** (bekleyen sipariş/müşteri/ayar ya da reddedilmiş satır): çıkış yapılmaz. Metin: **"Gönderilmemiş değişiklikler var. İnternete bağlanıp gönderin, sonra çıkış yapın."**
4. Engel yoksa onay: başlık **"Çıkış yapılsın mı?"**, gövde **"Verileriniz bulutta duruyor. Tekrar giriş yaptığınızda bu tablete geri iner."**, düğmeler **"Vazgeç"** / **"Çıkış Yap"**.
5. Onayda, bu sırayla:
   a. Senkron tetikleri durur / devam eden tur bitmiş olmalı (yeni tur başlamasın).
   b. **Yerel veri silinir:** tüm senkron tabloları (`TABLES_PARENT_FIRST` / backup'taki `COPY_ORDER`, çocuk önce) tek işlemde `DELETE`. **Doğrudan SQL ile, store farkı ve persister üzerinden DEĞİL** — persister'dan geçerse silmeler tombstone olur ve buluta "sil" diye gider; bu felaket. Testle kanıtlanır (§3-4). Logo ve imzalar satır sütunu olduğundan onlarla gider. `app_meta`daki `last_backup_at` silinir (yedek hatırlatıcısı yeni kullanıcıya eskisini göstermesin); `snapshot_at` kalır.
   c. KV temizliği: senkron önbelleği (cursor, lastSuccessAt, initialSyncDone, rejections), hesap durumu önbelleği, **`perde.auth.boundCompanyId`** (veri silindiği için başka firma girebilir; §1.6).
   d. Store'lar boşa iner: `reloadFromDb()` (pull sonrası yolun aynısı; yazım üretmez), syncStore sayaçları sıfır, açık sipariş/ölçü ekranı kapanır (giriş ekranına dönünce kabuk zaten sökülür).
   e. `signOutLocal()` → `phase = 'signedOut'` → giriş ekranı.
6. Tekrar girişte: `initialSyncDone = false` ve yerel boş → mevcut motor otomatik tam çekme yapar (K4b §6a). Yeni kod gerekmez; doğrulanır.

**Hata:** 5b–5c arasında bir şey atarsa işlem geri sarılır, oturum kapanmaz, metin **"Çıkış yapılamadı. Tekrar deneyin."** Yarım silinmiş veri bırakılmaz (silme tek transaction).

**Çevrimdışı:** engel yoksa (her şey önceden gönderilmiş) internetsiz de çıkış yapılır; oturum yerel kapanır (`scope: 'local'`). Tekrar giriş internet ister (mevcut davranış).

**K2'deki yorumlar güncellenir:** `AccountCard.tsx` ("Çıkış Yap yok"), `syncCache.ts` ("Çıkış olmadığı için hiç silinmez"), `authCache.ts` / `authStore.ts` (`boundCompanyId` "hiç silinmez").

## 2. Kapsam dışı
- Çalışan hesapları, kullanıcı değiştirme ekranı, "beni hatırla" (web panelde).
- Uzaktan çıkış / tüm cihazlardan çıkış.
- Drive yedeğinden geri yüklemenin oturumla ilişkisi (bugünkü haliyle kalır).
- Hesap silme (Play şartı ayrıca incelenecek, ayrı tur).

## 3. Testler
1. Engel A: ilk yükleme yok + veri var → çıkış yok, metin A, veri ve oturum yerinde.
2. Engel B: bekleyen satır (ve ayrı vakada reddedilmiş satır) → çıkış yok, metin B.
3. Engel yok → onay → tablolar boş, KV anahtarları (senkron 4'ü, durum önbelleği, boundCompanyId) silinmiş, `last_backup_at` yok, `phase = 'signedOut'`.
4. **Tombstone yok:** çıkıştan sonra hiçbir tabloda `sync_pending = 1` ya da `deleted = 1` satır yok ve transport'a hiçbir push gitmemiş.
5. Silme sırasında hata → veri tam yerinde, oturum açık, hata metni.
6. Çıkış sonrası başka firma ile giriş → `other_company` hatası **vermez**.
7. Çıkış + aynı hesapla giriş → motor tam çekmeyi başlatır (mevcut testlerle bağla).
8. Metin testleri (`authTexts`/kart metinleri).

## 4. Alt görevler
- K6-1 Saf çıkış işlemi (persistence: tablo silme + meta; KV temizliği; authStore `signOut` eylemi, engel denetimi) + testler 1–7, commit.
- K6-2 Hesap kartında düğme, onay, engel ve hata metinleri + test 8, commit.

## 5. PM doğrulaması (emülatör, release, anahtar açık)
a. Bekleyen değişiklik varken (uçak modu + kayıt) Çıkış Yap → engel B; internet açık → gönderilir → çıkış olur.
b. Giriş ekranı görünür (sahibine ekran görüntüsü).
c. Aynı hesapla giriş → veriler buluttan iner, sayılar çıkıştan öncekiyle aynı; bulutta silme olmamış (salt okunur sayım).
d. Force-stop → aç: giriş ekranında kalır.
