# Senkron — Gösterge, İlk Yükleme, Prova (Faz 2, K4c) — Contract

**Tarih:** 2026-11-30 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (sahibi onayı 2026-11-30). Sahibi ayrıca onayladı: prova verisi geçici olarak sahibinin deneme firmasında durur, prova sonunda silinir; §8 adım 7 (ret provası) ilk çalışan turuna bırakıldı.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §2 madde 7, §2.1 madde 8–14, §8.2 (ilk yükleme = senkronun ilk turu, sahibi düğmeyle başlatır). Motor ve store: `contracts/SENKRON_TABLET_CONTRACT.md` (K4b) + `contracts/SENKRON_TABLET_YAPI_CONTRACT.md` (K4b2); kod `src/store/syncStore.ts`, `src/remote/sync/engine.ts`. Çelişkide vault kazanır.

K4'ün son parçası: senkronun ekranları ve ilk yüklemenin uçtan uca provası. Yalnız `mobile/` (bir istisna: §6'daki tek admin SQL dosyası `supabase/admin/` altında, migration değil). Hepsi giriş anahtarının arkasında: **anahtar kapalıyken uygulama bugünküyle bire bir aynı** (rail'de Yedekleme satırı, yedek bandı). Kural 7 (piksel sabit yok) ve 8 (yeni tasarım turu yok): mevcut rail satırı, şerit ve panel desenleri kullanılır, yeni görsel dil uydurulmaz. Dev push etmez, uzak projeye bağlanmaz, emülatöre release kurmaz. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

---

## 1. Ne zaman "senkron modu"
`syncMode = AUTH_ENABLED && authStore.phase === 'ready'`. Senkron modunda aşağıdaki ekranlar yedek ekranlarının yerini alır; değilse bugünkü yedek ekranları aynen.

## 2. Sol menü satırı (§2.1 madde 8)
`AppRail`'deki "Yedekleme" satırının yerinde, aynı yerde ve aynı ölçüde **"Senkron"** satırı. Başlık "Senkron", alt satır durumu söyler (öncelik sırası, ilk tutan yazılır):

| Durum | Alt satır | Renk |
|---|---|---|
| `rejections.length > 0` | "N değişiklik gönderilemedi" | kırmızı (mevcut hata tonu) |
| `awaitingInitialUpload` | "Veriler henüz gönderilmedi" | kehribar (mevcut `eksik-*`) |
| `status === 'syncing'` | "Gönderiliyor…" | nötr |
| `status === 'offline'` ve bekleyen var | "İnternet yok · N sipariş bekliyor" | kehribar |
| bekleyen var | "N siparişte değişiklik bekliyor" | nötr |
| `status === 'error'` | "Gönderilemedi, tekrar denenecek" | kehribar |
| hiçbiri | "Gönderildi · SS:DD" (`lastSuccessAt`, İstanbul saati; bugün değilse "GG.AA SS:DD") | nötr |

- **N sipariş** = `pendingOrderCount`. Müşteri ya da ayar/katalog değişikliği varsa ve sipariş bekleyeni yoksa: "Değişiklik bekliyor" (sayı yok; sayım satır değil sipariş, §2.1 madde 8).
- Satıra dokununca **Senkron paneli** açılır (§4). Ekran görünür olunca ve panel açılınca `refreshPending()` çağrılır (K4b notu: sayaç tur başı/sonu hesaplanır).
- Saat biçimi mevcut tarih yardımcılarından; yoksa saf fonksiyon + test.

## 3. Şeritler (Müşteriler ekranı, `BackupReminderBar` yerinde)
Senkron modunda `BackupReminderBar` yerine **`SyncReminderBar`** (aynı yer, aynı şerit deseni: kehribar zemin, sağda tek düğme). Aynı anda yalnız biri, öncelik:
1. **İlk yükleme bekliyor** (`awaitingInitialUpload`): "Bu tabletteki kayıtlar henüz buluta gönderilmedi." · düğme **"Buluta Gönder"** → onay penceresi (§5) → `startInitialUpload()`.
2. **3 günden eski bekleyen** (`oldestPendingAt` 3 günden eski, §2.1 madde 9): "3 gündür gönderilmemiş değişiklik var. Bu bilgiler yalnız bu tablette." · düğme **"Şimdi Gönder"** → `syncNow()`. Gün sayısı gerçek değerle ("5 gündür …"); eşik sabiti `SYNC_REMINDER_DAYS = 3` tek yerde.
3. Hiçbiri: şerit yok. (Yedek hatırlatma şeridi senkron modunda gösterilmez; Yedek Al panelde durur.)

Şerit, `syncing` sürerken düğmeyi pasif yapar ve "Gönderiliyor…" yazar.

## 4. Senkron paneli (mevcut `BackupPanel` deseninde açılır panel)
Yukarıdan aşağı:
1. **Durum** satırı (§2'deki metin) + **"Şimdi Gönder"** (`syncNow()`; `syncing` iken pasif). İlk yükleme bekliyorsa bu düğme yerine **"Buluta Gönder"** (§5).
2. **Gönderilemeyen değişiklikler** listesi (`rejections` boş değilse): her satırda neyin reddedildiği + sebep (§4.1) + **"Tamam"**.
3. **Yedek Al** (pilot boyunca kalır, §2.1 madde 11): bugünkü yedek alma düğmesi ve "Son yedek: …" satırı aynen. **Geri Yükle gizli** (K4b `canRestoreBackup`).

### 4.1 Ret metinleri (saf fonksiyon `rejectionText(rej, lookup)` + test)
Satırın ne olduğu yerel veriden okunur (`lookup`: sipariş numarası, müşteri adı, katalog kaydı adı). Silinmiş/bulunamayan kayıt: "Bir kayıt".

| `reason` | Metin |
|---|---|
| `not_assignee` | "Sipariş #N başka birine devredildiği için gönderilemedi." |
| `not_visible` | "{Müşteri adı} artık listenizde olmadığı için gönderilemedi." |
| `permission` | "Bu değişikliği yalnız yönetici yapabilir." |
| `invalid` | "Sipariş #N'deki bir kayıt sunucuda kabul edilmedi." (katalogsa "{kayıt} kabul edilmedi.") + altında küçük gri `detail` (teknik metin, destek için) |

### 4.2 "Tamam" — sunucu hâline dönüş (K4b'nin açık bıraktığı nokta)
`acknowledgeRejection` bugün işareti kaldırır ama satır sunucu hâline dönmez (imleç aynı satırı tekrar getirmez). **Karar (PM):** "Tamam" → işaret kalkar **ve** sonraki turda **tam çekme** yapılır (`syncCache.cursor = null` → `sync_pull(null)` → `applyPulledRows`; yerelle aynı olan satırlar atlanır, farklı olan sunucu hâliyle yazılır). Veri küçük (§2.1 madde 12), bedeli yok. Tam çekme yerel kopyayı silmez (görünürlükten çıkan sipariş ertelendi, madde 13). `engine.ts`'e küçük değişiklik + test.

## 5. İlk yükleme onayı ve ilerleme
- **Kim görür:** yalnız yönetici (`authStore.status.role === 'owner'`). Çalışan rolünde şerit/düğme yerine "Yöneticiniz verileri buluta gönderene kadar bekleyin." (bugün çalışan yok; tek satır, test).
- **Onay penceresi** (mevcut onay deseni): başlık "Buluta Gönder" · metin "Bu tabletteki {M} müşteri ve {S} sipariş firmanızın bulut hesabına gönderilecek. Silinmiş kayıtlar gönderilmez. İnternet bağlantısı gerekir." · düğmeler "Vazgeç" / "Gönder". M ve S yerel canlı sayılardan.
- **Sürerken:** şerit ve panelde "Gönderiliyor…", uygulama kullanılmaya devam eder (yazılanlar bekler, K4b §5.1 madde 4).
- **Bitince:** başarı → şerit kalkar, rail "Gönderildi · SS:DD". Ret varsa → rail kırmızı, şerit "Bazı kayıtlar gönderilemedi" + "Ayrıntı" (paneli açar); düğme tekrar basılabilir (K4a §3.6 idempotent). İnternet yok → "İnternet bağlantısı yok. Bağlanınca tekrar deneyin."

## 6. Admin: firma verisini silme (prova ve deneme firmaları için)
`supabase/admin/delete_company_data.sql` — SQL Editor'a yapıştırılır, başında 2–3 satır Türkçe yorum (ne yapar, neyi değiştirmeli, **geri alınamaz**). Bir firmanın **iş verisini** (22 senkron tablosu + `order_number_counters`, çocuktan ebeveyne) siler; `companies`, `company_settings`, `members` dokunulmaz (hesap kalır, yeniden ilk yükleme yapılabilir). Firma e-postadan bulunur (`create_account.sql` deseni). Tek işlem; sonunda tablo tablo kalan satır sayısı döner (hepsi 0 olmalı). Migration **değil**, test zorunlu değil; PM provada çalıştırır. (Firmayı tamamen silmek ayrı iş, deneme firmaları testler bitince.)

## 7. Testler (jest) — hepsi zorunlu
1. `syncMode` false iken rail "Yedekleme" + `BackupReminderBar` (bugünkü davranış); true iken "Senkron" + `SyncReminderBar`.
2. Rail alt satırı: §2 tablosunun her satırı ve öncelik sırası (saf fonksiyon `syncRailLine(state, now)`).
3. Şerit önceliği ve eşik: ilk yükleme > 3 gün; 2 gün 23 saatte şerit yok, 3 günde var; gün sayısı metne yansır.
4. `rejectionText`: dört sebep, silinmiş kayıt, katalog kaydı.
5. "Tamam": işaret kalkar, imleç `null` olur, sonraki tur tam çekme yapar ve farklı satırı sunucu hâliyle yazar (motor testi).
6. Onay metni sayıları canlı kayıtlardan (silinmişler sayılmaz).
7. Çalışan rolünde "Buluta Gönder" yok, bekleme metni var.
8. K4b + K4b2 testlerinin tamamı geçer; kural 5 koruma testi geçer.

## 8. PM doğrulaması — uçtan uca prova (release APK, emülatörde)
**Hazırlık:** pilot yedeği (`C:\Users\batuh\dev\perde-veri\…`) emülatöre **anahtar kapalı** derlemeyle Geri Yükle ile yüklenir (yedek v25 → v27'ye migration). Sonra **anahtar açık** derleme üstüne kurulur; tablet sahibinin firmasına bağlı oturumla açılır (bağlı firma zaten o).
1. Rail "Senkron · Veriler henüz gönderilmedi", şerit "Buluta Gönder"; Yedek Al panelde, Geri Yükle yok.
2. "Buluta Gönder" → onay metninde 17 müşteri / 18 sipariş → Gönder → süre ölçülür → "Gönderildi · SS:DD".
3. **SQL Editor sayımı** (PM sorguyu verir, sahibi çalıştırır): firmanın tablolarında canlı satır sayıları yedekteki canlı sayılarla bire bir (müşteri 17, sipariş 18, oda 60, pencere 82, katman 215, segment 167, sözleşme 5, ödeme 3, kumaş 111, pile 16, tür 2 …); silinmiş satır yok; `company_settings.name` tablettekiyle aynı; `reserve_order_numbers` → 42.
4. Fiyatlı bir siparişin Sipariş Özeti tutarları gönderimden önce/sonra aynı (gerçek veride fiyatlı siparişler var).
5. Bir ölçü düzeltilir → 5 sn sonra "Gönderildi"; SQL'de satırın `updated_at`'i değişmiş; ekran titremez (kendi satırı geri gelince reload yok — gerçek Postgres zaman damgası biçimiyle).
6. Uçak modunda düzeltme → rail "İnternet yok · 1 sipariş bekliyor" → uçak modu kapalı + öne getir → gönderildi.
7. Ret: SQL ile bir sipariş başka üyeye devredilir (deneme firmasında `a_staff` yok; bu adım için sahibi ikinci deneme hesabını aynı firmaya ekler **ya da** adım K4c'de atlanıp ilk çalışan turuna bırakılır — PM provada karar verir, rapora yazar) → tablette düzeltme → kırmızı ret, metin doğru → "Tamam" → sipariş sunucu hâline döner.
8. Açık ölçü ekranında düzenleme sürerken arka planda çekme gelirse (SQL'den bir başka siparişte değişiklik) giriş, seçim ve geri-al bozulmuyor mu — gözlenir, sorun varsa ayrı bulgu.
9. **Temizlik:** `delete_company_data.sql` ile prova verisi buluttan silinir (sahibi çalıştırır), kalan sayılar 0. Emülatör verisi prova sonrası bırakılabilir.

Push, 1–6 ve 9 geçince; 7 ve 8'in sonucu rapora yazılır. **Perdecinin gerçek ilk yüklemesi bu provadan sonra**, perdecinin hesabı açılıp K4'lü APK gönderilince (vault §8.2 sırası).

## 9. Alt görevler ve commit
- **K4c-1** `syncMode`, rail satırı + `syncRailLine`, `SyncReminderBar`, testler 1–3.
- **K4c-2** Senkron paneli + `rejectionText` + "Tamam"ın tam çekmesi + ilk yükleme onayı/ilerleme + çalışan metni, testler 4–8.
- **K4c-3** `supabase/admin/delete_company_data.sql`.
Önek `Senkron K4c-1: …`, sonunda `Co-Authored-By` satırı. TASK.md'de yalnız kutu işaretlenir.

## 10. Rapor
Commit hash'leri; dosyalar; test sayısı (önce/sonra); hangi mevcut bileşen/desenleri kullandığın; contract'tan sapma ve gerekçesi; PM'in provada özellikle bakması gerekenler.
