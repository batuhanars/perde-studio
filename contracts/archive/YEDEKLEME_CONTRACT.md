# Yedekleme Contract — F1-11 (Yedek Al / Geri Yükle)

> **Açıldı:** 2026-10-09 · **Statü:** BİTTİ 2026-10-10 (B1 `e2ade77`, B2 `13e4961`; tablette 6/6 + eşik birim testiyle, sonuç §8)
> **Kaynak sırası (çelişkide üstteki kazanır):**
> 1. Bu contract
> 2. `contracts/archive/KALICILIK_SQLITE_CONTRACT.md`: iş bitti, **kararları
>    yürürlükte** (K1–K10, şema §3). Bu contract o kararları bozmaz, yanına
>    ekler. WAL bulgusu oranın §9'unda.
> 3. `contracts/archive/STORE_REFACTOR_CONTRACT.md`,
>    `contracts/archive/OLCU_MODELI_V2_CONTRACT.md`,
>    `contracts/SIPARIS_AKISI_CONTRACT.md` (§10 hariç), `contracts/FAZ0_CONTRACT.md`
>
> Dev session bu belgeyi tek doğruluk kaynağı kabul eder. Burada yazmayan bir
> karar gerekiyorsa **durur, PM'e döner**, kendisi seçmez.

---

## 1. Bu iş ne, ne değil

Veri bugün tek tablette, tek SQLite dosyasında. Tablet kırılır ya da uygulama
silinirse dükkânın bütün arşivi gider. isterler F1-11 bunu "ZORUNLU,
atlanamaz" sayıyor ve Kalıcılık §9 bunu bir **kapı** yaptı: bu iş bitmeden
perdeciye gerçek müşteri girdirilmez.

| İçerik | Dayanak |
|---|---|
| **Yedek Al:** bütün veri tek dosya, paylaşım sayfasıyla tabletin dışına | isterler F1-11 madde 2 |
| **Geri Yükle:** aynı dosyadan, boş tablete de dolu tablete de | isterler F1-11 madde 2 |
| **Son yedek tarihi** görünür | isterler F1-11 madde 4 |
| **Hatırlatma:** uzun süre yedek alınmadıysa | isterler F1-11 madde 4 ("disipline güvenme") |
| Dosya Documents'ta, yedekten hariç bayrağı yok | isterler F1-11 madde 1. **S0'da zaten sağlandı** (`expoDb.ts` varsayılan dizin), bu turda dokunulmaz |

Ustaya anlatılış biçimi isterlerde yazılı: *"muhasebe programın gibi
çalışacak, yedeğini alırsın, gerekirse geri yüklersin."* Yedek **tek dosya,
saklanabilir, geri yüklenebilir**. Arayüz bu zihinsel modeli bozmaz:
"senkron", "bulut", "hesap" kelimeleri geçmez.

**Bu turda OLMAYACAK:**

- Otomatik / zamanlanmış yedek, arka plan görevi. Hatırlatma var, otomatik
  yedek yok (isterler: "açık Yedek Al").
- Bulut, sunucu, Batuhan'a giden herhangi bir kopya (isterler F1-11 madde 3:
  yedek ustanın kendi bulutuna gider).
- Yedek dosyasının şifrelenmesi. Dosya müşteri adı, telefon ve adres taşıyor;
  ustanın kendi Drive'ına/iCloud'una gidiyor. Şifre, unutulduğunda yedeği
  açılmaz kılar, ki bu tam olarak önlemeye çalıştığımız kayıp. Bilerek
  ertelendi (§9 soru 5).
- Birden çok yedek arasında seçim listesi, uygulama içinde yedek arşivi.
  Hangi dosyanın seçileceğine sistemin dosya seçicisi karar verir.
- "Geri yükleme öncesi otomatik kopya". Arayüzü olmayan bir kopyaya usta
  ulaşamaz, yani koruma sağlamaz. Yanlış dosyaya karşı koruma onay
  penceresindeki **sayılar ve tarih** (§5c).
- Ayarlar ekranı. Tasarımdaki Ayarlar (firma, logo, personel, sözleşme metni)
  ayrı bir tur. Bu tur yalnız yedekleme panelini açar (§2/Y7).
- Faz 2 senkronuyla etkileşim. Faz 1'de senkron yok; geri yükleme satırları
  gerçekten siler (§2/Y4). Faz 2 geldiğinde geri yükleme yeniden ele alınır.

---

## 2. Kararlar: KİLİTLİ

**Y1. Yedek dosyası `VACUUM INTO` ile üretilir. Dosya kopyalanmaz.**
Kalıcılık §9 bulgusu: WAL açık olduğu için veri önce `perde.db-wal`a gider.
Emülatörde `perde.db` 4 KB, verinin tamamı 177 KB'lık `-wal`daydı. `.db`
dosyasını kopyalayan bir yedek **boş çıkar ve bunu kimse fark etmez**.
`VACUUM INTO '<yol>'` aynı bağlantıdan okur, WAL'daki veriyi görür, tek ve
tutarlı bir dosya yazar, WAL'ı kendisi taşımaz. Checkpoint'e, bağlantıyı
kapatmaya, dosya sistemine dokunmaya gerek kalmaz.
- **Yasak:** `perde.db` (ya da `-wal`, `-shm`) dosyasını `expo-file-system`
  ile kopyalamak, taşımak, okumak. Canlı veritabanı dosyasına yalnız SQLite
  bağlantısı üzerinden dokunulur.
- `VACUUM INTO` hedef dosya varsa hata verir. Hedef önce silinir.
- `VACUUM` işlem içinde çalışmaz: `db.transaction` içine konmaz.

**Y2. Geri yükleme tek işlemde, `ATTACH` + tablo kopyası ile yapılır. Dosya
değiştirilmez.** Canlı bağlantı kapanmaz, `perde.db` yerinde kalır.
1. Aday dosya ayrı bir bağlantıyla açılır, doğrulanır, gerekiyorsa migrate
   edilir, kapatılır (§5b).
2. Canlı bağlantıda `ATTACH DATABASE '<aday yol>' AS backup`.
3. **Tek işlem içinde:** domain tablolarının hepsi `DELETE` edilir (çocuktan
   ebeveyne), sonra `INSERT INTO main.<t> (<kolonlar>) SELECT <kolonlar> FROM
   backup.<t>` (ebeveynden çocuğa). Kolon listesi `TABLE_COLUMNS`tan gelir,
   `SELECT *` yazılmaz. Aynı işlemde `app_meta.last_backup_at` yazılır (§3).
4. `DETACH DATABASE backup` (işlem bittikten sonra; hata yolunda da).

Gerekçe: işlem ya tamamen olur ya hiç olmaz. Yarıda kesilen bir geri yükleme
tabletteki veriyi **değiştirmemiş** olur. Dosya değiştirme yolunda (bağlantıyı
kapat → sil → kopyala → aç) her adım arasında yarım kalma ihtimali var ve WAL
dosyası ayrıca yönetilmek zorunda.

Tablo sırası: `customers → orders → rooms → windows → width_segments →
product_layers` (ekleme), tersi (silme). `product_layers.segment_id`
`width_segments`e FK olduğu için katmanlar parçalardan **sonra** eklenir.
`foreign_keys = ON` kalır, kapatılmaz: yedekteki bozuk bir FK işlemi
düşürmeli, sessizce geçmemeli.

**Silinmiş (`deleted = 1`) satırlar da kopyalanır.** Yedek, veritabanının
birebir kopyasıdır. Süzme `loadAll`ın işi, kopyalamanın değil.

**Y3. Geri yükleme sonrası bellek, veritabanından yeniden kurulur.** Sıra
`startPersistence` ile aynı mantıkta: `loadAll` → persister'ın tabanı yüklenen
duruma çekilir → **sonra** store'lar hydrate edilir. Taban hydrate'ten önce
çekilmezse abone olan flush, eski durumla yeni durum arasındaki farkı
"değişiklik" sanıp yazmaya kalkar (eski satırlara tombstone, yeniler zaten
var, FK hataları). `hydrateOrders` zaten seçimi, geçmişi ve düzenleme
durumlarını sıfırlıyor. Bekleyen başarısız yazım (`failedAttempt`) ve uyarı
durumu da sıfırlanır. Geri yüklemeden sonra ekran **müşteri listesine**
döner (`router.replace('/customers')`, yığın temizlenir). Açık kalan bir müşteri
detayı, artık var olmayan bir kaydı göstermemeli.

**Y4. Geri yükleme gerçek `DELETE` kullanır; bu, K5'e istisna değildir.** K5
"satır gerçekten silinmez" kuralı **kullanıcının domain silmesi** içindir
(oda, pencere, parça, ürün). Geri yükleme veritabanının tamamını başka bir
kopyayla değiştirmektir; yedekteki tombstone'lar zaten geri gelir. Faz 1'de
senkron olmadığı için tombstone'u bekleyen bir karşı taraf yok.

**Y5. "Son yedek" tarihi, kullanıcının teyidiyle yazılır.** Paylaşım sayfası
(`expo-sharing`) kapandığında dosyanın gerçekten bir yere kaydedilip
kaydedilmediğini bildirmez: usta sayfayı açıp vazgeçebilir. Sayfa kapanınca
sorulur: **"Yedek dosyası kaydedildi mi?"** → "Hayır" / "Evet". Yalnız
"Evet", `last_backup_at`i yazar.

Gerekçe: teyitsiz yazılan tarih, hatırlatmayı susturur ama yedek yoktur. Bu
tam olarak isterlerin "disipline güvenme" uyarısının ters yüzü olur: uygulama
yalan söyler ve usta ona güvenir. Bedeli haftada bir dokunuş.

**Y6. Hatırlatma eşiği 7 takvim günü.** Hesap **yerel takvim günüyle**
yapılır, 24 saatlik dilimlerle değil ("dün" saat farkından bağımsız olarak
dünkü tarihtir).
- Hiç yedek yok **ve** en az bir müşteri kaydı var (arşivliler dahil) →
  hatırlatma.
- Son yedekten bu yana 7 gün ya da fazla → hatırlatma.
- Hiç kayıt yoksa hatırlatma yok (boş tablete yedek dayatılmaz).

Hatırlatma **kapatılamaz**: yedek alınınca kendiliğinden kalkar. Açılışta
çıkan sistem penceresi (`Alert`) **değildir**: usta müşterinin evinde
uygulamayı açtığında önüne pencere çıkmaz. Müşteri listesinde bir şerit
olarak durur (§6c). Ölçü ekranında hatırlatma yok.

**Y7. Yer: sol menüde ikinci öğe "Yedekleme" + uygulama içi panel.**
Tasarımda yedekleme ekranı yok ve Ayarlar ekranı bu turun işi değil (§1).
SIPARIS_AKISI §2/4'ün "çalışmayan düğme çizilmez" kuralı korunur: eklenen öğe
çalışıyor. Panel `NewCustomerBox`un iskeletiyle (uygulama içi kutu, köşe 18,
başlık şeridi + 48x48 kapatma) açılır, yeni bir route açılmaz. İleride Ayarlar
ekranı gelince yedekleme oraya bir kart olarak taşınabilir; panel içeriği bu
yüzden ayrı bir component'te durur (§6b).

**Y8. Platform kodu tek dosyada.** `expo-file-system`, `expo-sharing`,
`expo-document-picker` **yalnız** `src/persistence/backupFiles.ts`
tarafından import edilir (K8 ve CLAUDE.md kural 5'in aynı mantığı). Yedek
mantığı (`backup.ts`) yalnız `Db` arayüzünü bilir ve Node testinde gerçek
SQLite'la çalışır.

**Y9. Dosya adı:** `Perde-Yedek-YYYY-AA-GG-SSDD.db`, yerel saat, sıfır
dolgulu (ör. `Perde-Yedek-2026-10-09-1430.db`). Türkçe karakter ve boşluk
yok (her dosya sisteminde ve e-posta ekinde sorunsuz). Uzantı `.db`.
Tarihe göre sıralanır; usta Drive'da en yenisini en altta/üstte görür.

---

## 3. Şema: migration v2

`MIGRATIONS` dizisine **yeni eleman** eklenir (K9: v1 düzenlenmez).

```sql
CREATE TABLE app_meta (
  key   TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
```

Anahtarlar (başka anahtar bu turda yazılmaz):

| Anahtar | Değer | Ne zaman yazılır |
|---|---|---|
| `last_backup_at` | ISO tarih | Y5 teyidinde "Evet" · geri yüklemede (yedeğin `snapshot_at`ı) |
| `snapshot_at` | ISO tarih | Her yedek dosyası üretilmeden hemen önce, canlı veritabanında; `VACUUM INTO` onu dosyaya taşır |

- `app_meta` **domain değildir**: store'da durmaz, fark (K2) üzerinden
  yazılmaz, `firm_id`/`updated_at`/`deleted` kolonu yoktur. Yalnız
  `backup.ts` okur ve yazar. K2'nin "tek yazım yolu" kuralı domain verisi
  içindir; bu tablo onun dışındadır.
- `snapshot_at`, yedek dosyasının **kendi** üretim anını taşır. Geri
  yüklemeden sonra "son yedek" = geri yüklenen yedeğin `snapshot_at`ı olur:
  tabletteki veri tam olarak o yedeğin içeriği, yani o andan beri yedeklenmemiş
  değişiklik yok. Sonraki değişiklikler eşiği yeniden saydırır.
- `snapshot_at`ı olmayan dosya Perde yedeği sayılmaz (§5b). Canlı
  veritabanındaki `snapshot_at` geri yüklemede kopyalanmaz: `app_meta` tablo
  kopyasına girmez (Y2'deki liste yalnız domain tabloları), yalnız
  `last_backup_at` yazılır.

---

## 4. Dosyalar ve imzalar

İmzalar yön göstericidir; adlar ve sorumluluk sınırları kilitli, tip
ayrıntısını dev netleştirebilir. Sınır değişecekse PM'e döner.

**`src/persistence/db.ts`** — `Db`'ye `close(): void` eklenir (aday
veritabanı açılıp kapatılıyor). `expoDb` ve `nodeDb` gerçekler.

**`src/persistence/expoDb.ts`** — mevcut `openAppDb` değişmez (WAL, FK, dizin
aynı). Yanına `openDbFile(directory: string, name: string): Db`: verilen
dizindeki dosyayı açar, `foreign_keys = ON`, **WAL açmaz**. Aday dosya için.

**`src/persistence/testing/nodeDb.ts`** — `openNodeDb(path?: string)`: yol
verilirse dosya veritabanı, verilmezse bugünkü gibi `:memory:`. `close` gerçeklenir.

**`src/persistence/migrations.ts`** — `MIGRATIONS = [SCHEMA_V1, SCHEMA_V2]`.
`CURRENT_SCHEMA_VERSION = MIGRATIONS.length` dışa açılır. `readUserVersion`
dışa açılır (doğrulama kullanıyor).

**`src/persistence/backup.ts`** (yeni, saf mantık, yalnız `Db` bilir)

```ts
/** Canlı veritabanına `snapshot_at` yazar, sonra `VACUUM INTO targetPath`. Hedef var olmamalı. */
export function writeBackupFile(db: Db, targetPath: string, now: string): void;

export type BackupInspection =
  | { ok: true; snapshotAt: string; customerCount: number; orderCount: number }
  | { ok: false; reason: 'not-backup' | 'newer-version' | 'corrupt' };

/** Aday dosyayı doğrular, eskiyse migrate eder (§5b). Adayı kapatmaz; çağıran kapatır. */
export function inspectBackup(candidate: Db): BackupInspection;

/** Y2: ATTACH → tek işlemde sil + kopyala + last_backup_at → DETACH. Hata atarsa canlı veri değişmemiştir. */
export function restoreFromFile(db: Db, candidatePath: string, snapshotAt: string): void;

export function readLastBackupAt(db: Db): string | null;
export function writeLastBackupAt(db: Db, at: string): void;
```

**`src/domain/backup.ts`** (yeni, saf, React/SQLite bilmez)

```ts
export const BACKUP_REMINDER_DAYS = 7;

/** Yerel takvim günü farkı (Y6). */
export function daysSince(isoDate: string, now: Date): number;

export type BackupStatus =
  | { kind: 'none'; due: boolean }              // hiç yedek yok; due = kayıt var
  | { kind: 'taken'; days: number; due: boolean };

export function backupStatus(lastBackupAt: string | null, hasRecords: boolean, now: Date): BackupStatus;

/** "bugün" · "dün" · "N gün önce" (§6 metinleri). */
export function formatBackupAge(days: number): string;

/** Y9: Perde-Yedek-2026-10-09-1430.db */
export function backupFileName(now: Date): string;
```

**`src/persistence/backupFiles.ts`** (yeni, Y8: üç Expo paketini import eden
TEK dosya) — dosya yolları, paylaşım sayfası, dosya seçici. `file://` URI'yi
SQLite'ın beklediği düz dosya yoluna çevirmek burada yapılır, tek yerde.
Geçici dosyalar önbellek dizininde (`Paths.cache`) durur ve iş bitince
silinir (paylaşım/onay sonrası, iptal ve hata yolunda da).

```ts
/** Yedek dosyasını önbellekte üretir, paylaşım sayfasını açar, kapanınca döner. */
export async function shareBackup(db: Db, now: Date): Promise<void>;

/** Dosya seçici. Vazgeçilirse null. Seçilen dosya önbellekte sabit bir ada kopyalanmış olarak döner. */
export async function pickBackupCandidate(): Promise<{ directory: string; name: string; path: string } | null>;

export function discardCandidate(): void;
```

**`src/persistence/startPersistence.ts`** — açık olan canlı `Db` ve
persister'ı modül içinde tutar (bugün `try` içinde yerel). Yeni dış yüz:

```ts
/** Kalıcılık başlamadıysa hata atar. Yedek modülü canlı bağlantıyı buradan alır. */
export function getAppDb(): Db;

/** Y3: loadAll → persister tabanı → hydrate → uyarı/failedAttempt sıfırla. */
export function reloadFromDb(): void;
```

`startPersistence` açılışta `readLastBackupAt` ile `backupStore`u da doldurur.

**`src/store/backupStore.ts`** (yeni, Zustand) — `lastBackupAt: string |
null` + `setLastBackupAt`. Domain değil, fark aboneliğine **bağlanmaz**
(`startPersistence` yalnız `customerStore` ve `measurementStore`a abone,
öyle kalır). Veritabanına `backup.ts` yazar, store'u eylem günceller.

**`src/screens/backup/useBackupActions.ts`** (yeni hook) — akışlar (§5):
`takeBackup()`, `restoreBackup()`. `Alert` metinleri ve sıra burada; ekran
component'leri yalnız çağırır.

**`src/screens/backup/BackupPanel.tsx`** + `components/` — panel (§6b).

**Paketler:** `expo-file-system ~19.0.24`, `expo-sharing ~14.0.8`,
`expo-document-picker ~14.0.8` (SDK 54'ün `bundledNativeModules.json`
sürümleri). `npx expo install` ERESOLVE veriyor;
**`npm install <paket>@<sürüm> --force`** kullanılır, `--legacy-peer-deps`
**kullanılmaz** (expo-linking'i siliyor). Metro kapalıyken kurulur, sonra
geliştirme derlemesi yeniden alınır (native modül). `app.json` plugin'i
gerekmiyorsa eklenmez.

---

## 5. Akışlar

### 5a. Yedek Al

1. `getAppDb()` → `backupFileName(now)` → önbellekteki hedef silinir →
   `writeBackupFile` (Y1).
2. `shareAsync(uri, { mimeType: 'application/octet-stream', dialogTitle:
   'Yedeği kaydet' })`. iOS'ta `UTI: 'public.database'`.
3. Sayfa kapanınca `Alert` (Y5): başlık **"Yedek dosyası kaydedildi mi?"**,
   metin **"Dosyayı Drive'a, iCloud'a ya da bilgisayara kaydettiysen Evet'e
   dokun."**, düğmeler **"Hayır"** · **"Evet"**.
4. "Evet" → `writeLastBackupAt(db, now)` + `backupStore` güncellenir.
   "Hayır" → hiçbir şey yazılmaz.
5. Önbellekteki dosya silinir.
6. Hata (VACUUM, paylaşım) → `Alert` **"Yedek alınamadı."**, metin hata
   mesajı. `last_backup_at` yazılmaz.

### 5b. Aday dosyanın doğrulanması (`inspectBackup`)

Sırayla; ilk başarısız adım sonucu belirler:

1. Dosya SQLite değilse ilk sorgu hata atar → `not-backup`.
2. `PRAGMA integrity_check` `ok` dönmüyorsa → `corrupt`.
3. `user_version > CURRENT_SCHEMA_VERSION` → `newer-version`.
4. `user_version < 2` ya da `customers`, `orders`, `app_meta` tablolarından
   biri yok ya da `app_meta`da `snapshot_at` yok → `not-backup`.
5. `user_version < CURRENT_SCHEMA_VERSION` → `migrate(candidate)` (aday
   kopyada, canlıda değil). Bu turda eski sürüm yok (ilk yedekler v2); yol
   yine de yazılır, testi ilk v3 migration'ıyla (fiyat turu) gelir.
6. Sayılar: `customers` ve `orders`ta `deleted = 0` satırlar (arşivliler
   dahil; usta "kaç müşterim vardı" diye düşünür).

### 5c. Geri Yükle

1. `pickBackupCandidate()` → vazgeçildiyse hiçbir şey olmaz.
2. Aday ayrı bağlantıyla açılır → `inspectBackup` → kapatılır.
3. `ok: false` → `Alert`, aday silinir:
   - `not-backup`: **"Bu dosya bir Perde yedeği değil."**
   - `corrupt`: **"Yedek dosyası bozuk, açılamadı."**
   - `newer-version`: **"Bu yedek uygulamanın daha yeni bir sürümüyle
     alınmış. Önce uygulama güncellenmeli."**
4. `ok: true` → onay `Alert`, başlık **"Yedekten geri yüklensin mi?"**, metin:

   ```
   Yedek tarihi: 09.10.2026 14:30
   Yedekte: 12 müşteri, 30 sipariş
   Tablette şu an: 14 müşteri, 33 sipariş

   Tabletteki bütün kayıtlar bu yedektekilerle değiştirilir. Yedekten sonra girilen kayıtlar silinir.
   ```

   "Tablette şu an" sayıları store'lardan (arşivliler dahil, 5b/6 ile aynı
   tanım). Tablet boşsa o satır **"Tablette şu an: kayıt yok"**. Tarih
   biçimi `GG.AA.YYYY SS:DD`, yerel saat.
   Düğmeler **"Vazgeç"** · **"Geri Yükle"** (`style: 'destructive'`).
5. "Geri Yükle" → `restoreFromFile` → `reloadFromDb()` → `backupStore`
   güncellenir → panel kapanır → `router.replace('/customers')` →
   `Alert` **"Yedek geri yüklendi."** (metinsiz).
6. `restoreFromFile` hata atarsa → `Alert` **"Geri yüklenemedi."**, metin
   **"Tabletteki kayıtlar değişmedi."** + alt satırda hata mesajı.
   `reloadFromDb` çağrılmaz.
7. Her yolda aday dosya sonunda silinir.

---

## 6. Ekran değişiklikleri

Yeni tasarım turu açılmaz (CLAUDE.md kural 8). Ölçüler mevcut rail/kutu
dilinden alınır; tasarımda karşılığı olmayan değerler aşağıda **PM kararı**
olarak yazılı, dev göz kararı değer eklemez.

### 6a. Sol menü (`CustomerRail`)

"Müşteriler"in altına (aynı `gap-1.5` listesi) ikinci öğe: **"Yedekleme"**.
- Seçili değil görünümü (PM kararı, tasarımda seçilmemiş öğe yok): zemin
  saydam, aynı min yükseklik (`TOUCH.buttonMin`), köşe 10, iç boşluk 0/14,
  ad 16.5/700 beyaz.
- Adın altında ikinci satır, 12.5/500, rail'in rol rengi
  (`RAIL_WHITE.role`): **"Son yedek: bugün"** · **"Son yedek: dün"** ·
  **"Son yedek: 5 gün önce"** · **"Henüz yedek alınmadı"**.
  Hatırlatma gerekiyorsa (`due`) bu satır `eksik-border` (#E79B23) renginde.
  Koyu zemin üstünde kehribar; inline `style` (rail'in mevcut opaklık dersi).
- Dokununca `BackupPanel` açılır. "Müşteriler" seçili kalır (panel route
  değil).
- Rail hem liste hem detayda görünüyor; öğe ikisinde de çalışır.

### 6b. `BackupPanel`

`NewCustomerBox` iskeleti: uygulama içi kutu, köşe 18, başlık şeridi
**"Yedekleme"** + sağda 48x48 kapatma. Genişlik `NewCustomerBox` ile aynı
oran/sınır (`LAYOUT`'taki mevcut değer yeniden kullanılır, yeni sabit
açılmaz). İçerik, yukarıdan aşağı:

1. Durum satırı 17/700: **"Son yedek: 09.10.2026 14:30"** ya da **"Henüz
   yedek alınmadı."** Altında 15/500 `text-muted`: yaş ("3 gün önce") ya da
   hatırlatma gerekiyorsa `eksik-text` renginde **"Yedek almanın zamanı
   geldi."**
2. Açıklama 15/500 `text-secondary`, iki cümle: **"Yedek, bütün müşteri ve
   siparişleri tek bir dosyaya kaydeder. Dosyayı tabletin dışında bir yere
   koy (Drive, iCloud ya da bilgisayar); tablet bozulursa buradan geri
   yüklenir."**
3. **"Yedek Al"**: tam genişlik, yükseklik 52, köşe 12, `primary` zemin,
   beyaz 17/700, altında 2px `primary-dark` gölge (rail §7a'daki düğme dili).
4. **"Yedekten Geri Yükle"**: tam genişlik, yükseklik 52, köşe 12, beyaz
   zemin, 1.5px `line-strong` kenar, `text` 17/700. Tehlike rengi **değil**:
   asıl uyarı onay penceresinde.
5. İş sürerken (yedek üretiliyor / geri yükleniyor) iki düğme de pasif,
   basılı düğmenin metni **"Hazırlanıyor…"** / **"Geri yükleniyor…"**. Çift
   dokunuşla iki işlem başlamaz.

### 6c. Hatırlatma şeridi (`CustomersScreen`)

`backupStatus(...).due` ise üst şerit (`CustomersTopBar`) ile arama satırı
arasında, boş durumda gösterilmez (boşsa zaten `due` yok; arşivli kayıt
varken liste boş görünse de şerit **görünür**, çünkü kayıt var).
- Zemin `eksik-bg`, altında 1px `eksik-border`, iç boşluk 0/24, yükseklik 56.
- Solda metin 15.5/600 `eksik-dark`: **"7 gündür yedek alınmadı."** (gün
  sayısı gerçek) ya da **"Henüz yedek alınmadı."**
- Sağda **"Yedek Al"** düğmesi: yükseklik 44, iç boşluk 0/18, köşe 10,
  `primary` zemin, beyaz 15.5/700. Doğrudan §5a'yı başlatır (panel açmadan).
- Kapatma düğmesi yok (Y6).
- Kehribar seti "eksik ölçü" için açılmıştı; burada "dikkat" anlamında
  ikinci kez kullanılıyor. Yeni renk açılmaz. Kırmızı (`danger`) kullanılmaz:
  bu bir hata değil, hatırlatma.

---

## 7. Turlar

Her tur kendi commit'i. Dev push etmez. Her turun sonunda: `npx tsc
--noEmit` temiz · `npx jest` tamamı geçer · emülatör (`emulator-5554`)
kontrolü raporda. Tablete dokunulmaz (cihaz PM'in işi).

### Tur B1 — Veritabanı katmanı (UI yok)

- `Db.close`, `openDbFile`, `openNodeDb(path?)`.
- Migration v2 (`app_meta`), `CURRENT_SCHEMA_VERSION`.
- `src/persistence/backup.ts` ve `src/domain/backup.ts`.
- `startPersistence`: canlı `Db`/persister modülde, `getAppDb`,
  `reloadFromDb`; `backupStore` + açılışta `last_backup_at` yüklenir.
- **Testler (Node, gerçek SQLite, dosya veritabanı `os.tmpdir()` altında,
  test sonunda silinir):**
  1. **WAL tuzağı:** dosya veritabanı, `journal_mode = WAL`, persister ile
     gerçek bir ağaç yazılır (müşteri → sipariş → oda → D·C·C·D pencere →
     tül, fon+rüstik, stor, jaluzi, en az bir `NULL` ölçü, bir silinmiş
     pencere). Bağlantı **açıkken** `writeBackupFile`. Üretilen dosya, yanında
     `-wal` olmadan, ayrı bağlantıyla açılır → `loadAll` canlı `loadAll` ile
     **derin eşit**; tombstone'lu satır da dosyada (`deleted = 1`).
  2. **Gidiş-dönüş:** A durumu → yedek → store'da B durumu (müşteri ekle,
     pencere sil, ölçü değiştir, sipariş arşivle) → `restoreFromFile` →
     `loadAll` = A. Ardından **yeni bir değişiklik** flush edilir ve doğru
     yazılır (persister tabanı çekilmiş, FK/PK hatası yok).
  3. **Atomiklik:** kopya ortasında hata veren bir aday (ör. `product_layers`
     satırı var olmayan `window_id`ye bağlı, FK ihlali) → `restoreFromFile`
     hata atar → canlı `loadAll` **değişmemiş**, `backup` ATTACH'ı kalmamış
     (`PRAGMA database_list`).
  4. **Doğrulama:** rastgele baytlar → `not-backup`; boş SQLite → `not-backup`;
     `snapshot_at`sız v2 → `not-backup`; `user_version = CURRENT + 1` →
     `newer-version`; geçerli yedek → doğru `snapshotAt` ve sayılar
     (arşivli dahil, silinmiş hariç).
  5. Geri yükleme sonrası `last_backup_at` = yedeğin `snapshot_at`ı; canlı
     `snapshot_at` kopyalanmamış.
  6. Migration: v1 veritabanı → v2, veri yerinde; ikinci migrate no-op.
  7. `src/domain/backup.ts`: `daysSince` (aynı gün 23:59 → 00:01 = 1 gün;
     DST'ye bağlı olmayan yerel gün), `backupStatus` (hiç yok + kayıt yok /
     var, 0, 6, 7, 30 gün), `formatBackupAge`, `backupFileName` (sıfır
     dolgu, yerel saat).
  8. `reloadFromDb`: geri yükleme sonrası store'lar yüklenen veriye eşit,
     `historyByRoom` boş, seçim `null`; ardından gelen ilk flush
     `unchanged`.
- Emülatör: uygulama mevcut veriyle açılır (v1 → v2 migration cihazda),
  müşteriler yerinde. Ekran değişikliği yok.

**B1 sonucu (2026-10-10, `e2ade77`, PM kabul etti):** 603 test. Dev
kararları, B2 bunlara göre yazılır:
- Kopya kolonları `TABLE_COLUMNS` + `firm_id`, `updated_at`, `deleted`
  (`SYNC_COLUMNS`). Y2'deki "yalnız `TABLE_COLUMNS`" eksikti: tombstone ve
  `updated_at NOT NULL` kaybolurdu.
- `backupStatus`: `due = hasRecords && days >= 7`. Kayıt yoksa hiçbir durumda
  şerit yok (Y6'nın son maddesi genel kural sayıldı).
- `daysSince` gelecekteki tarihe 0 döner (cihaz saati geri alınmışsa).
- `reloadFromDb` `backupStore`a dokunmaz (§5c/5: `useBackupActions` yapar).
  İki hydrate arasında abone flush'ı askıya alınır (`suspended`); yoksa
  müşteriler yeni, siparişler eskiyken eski siparişler geri yazılırdı.
- `Db.close` arayüze girince iki eski teste 4 satırlık zorunlu dokunuş.
- PM emülatörde gerçek v1 → v2: B1 öncesi kodla müşteri girildi, B1
  koduyla açıldı → `user_version` 2, `app_meta` boş, müşteri yerinde.

### Tur B2 — Platform + ekran

- Paketler (§4), `backupFiles.ts`, `useBackupActions`, `BackupPanel`, rail
  öğesi, hatırlatma şeridi.
- Testler: `useBackupActions`ın akış dalları platform modülleri mock'lanarak
  (`backupFiles` mock'lanır, `backup.ts` gerçek): "Hayır" tarih yazmaz,
  "Evet" yazar; vazgeçilen seçici hiçbir şey yapmaz; `not-backup` aday
  silinir, canlı veri aynı; geri yükleme hatası `reloadFromDb` çağırmaz.
- Emülatör: Yedek Al → paylaşım sayfası açılır → kapat → teyit sorusu →
  "Evet" → rail "Son yedek: bugün". Geri yükleme emülatörde en az
  `not-backup` yoluyla (rastgele bir dosya seçilerek) denenir; tam döngü
  PM'in tablet işi.

---

## 8. PM cihaz doğrulaması (B2 sonrası, SM-X210, release APK)

Test verisi silinebilir (sahibinin gerçek müşterisi henüz yok, kapı bu tur).

1. Mevcut APK'nın üstüne kurulum: v1 → v2, eski veri yerinde. Rail
   "Henüz yedek alınmadı" kehribar, listede şerit var.
2. Yedek Al → paylaşım sayfası. **Sayfada hangi hedefler var, not edilir**
   (Drive, Gmail, Quick Share, "Dosyalar"/"Dosyalarım"). Bir hedefe kaydedilir
   → "Hayır" → tarih yazılmamış. Tekrar → "Evet" → "Son yedek: bugün", şerit
   kalkar.
3. Kaydedilen dosya bilgisayara alınır (ya da cihazda bulunur), **boyutu
   4 KB'den büyük** ve `sqlite3` ile açılınca müşteri sayısı tutuyor (WAL
   tuzağının cihazda kapalı olduğunun kanıtı).
4. Veri değiştirilir (müşteri ekle, pencere sil) → Geri Yükle → aynı dosya →
   onay metnindeki iki sayı ve tarih doğru → Vazgeç → hiçbir şey değişmedi.
   Tekrar → Geri Yükle → yedekteki hâl geri geldi, liste ekranında,
   force-stop → aç → yine o hâl.
5. **Tablet kırıldı senaryosu:** uygulama kaldırılır → yeniden kurulur → boş
   liste, şerit yok → Yedekleme → Geri Yükle → aynı dosya → bütün kayıtlar,
   ölçüler, `?`'ler, notlar, arşivliler (yeni sipariş numarası arşivlileri
   sayıyor) geri geldi. Rail "Son yedek" = yedeğin tarihi.
6. Fotoğraf ya da metin dosyası seçilir → "Bu dosya bir Perde yedeği değil."
   → veri aynı.
7. Hatırlatma eşiği (7 gün) tablette denenmez: cihaz saatini ileri almak
   tabletin ayarını bozar. Eşik birim testiyle (B1/7) kapanır, raporda böyle
   yazılır.

**Sonuç (2026-10-10, SM-X210, release APK `13e4961`): 6/6 + adım 7 birim
testiyle.**
1. ✅ `946fc11` APK'sının üstüne kurulum: Deniz + siparişi yerinde; rail
   "Henüz yedek alınmadı" kehribar, dar rail'e sığıyor; şerit var.
2. ✅ Paylaşım sayfası hedefleri: Quick Share, Gmail, **Drive**, Outlook,
   Bluetooth, Windows Bağlantısı, Bilgisayara gönder, **OneDrive**, … Cihaza
   kaydeden ("Dosyalarım") hedef YOK (zaten çözüm sayılmıyordu). Drive'a
   yüklendi → "Hayır" → tarih yok; tekrar → "Evet" → "Son yedek: bugün",
   şerit kalktı. **Bilinen risk kapandı.**
3. ✅ (dolaylı) Release APK debuggable değil, Drive'daki dosya adb ile
   çekilemedi. Kanıt: geri yükleme onayında "Yedekte: 2 müşteri, 4 sipariş"
   sayıları `inspectBackup`ın Drive'dan gelen dosyayı ayrı bağlantıyla
   okumasından geliyor; `-wal`sız dosya veri taşıyor.
4. ✅ Müşteri eklendi + oda silindi → Geri Yükle → onay "Yedek tarihi:
   10.10.2026 14:45 / Yedekte: 2 müşteri, 4 sipariş / Tablette şu an: 3
   müşteri, 4 sipariş" (arşivliler dahil) → Vazgeç: değişmedi → Geri Yükle:
   eklenen müşteri gitti, oda geri geldi; force-stop → aç → aynı.
5. ✅ Kaldır → kur → boş liste, şerit yok (kayıt yok) → Geri Yükle (onayda
   "Tablette şu an: kayıt yok") → Deniz, #4, iki oda, "4 ölçü eksik"
   (`?`'ler) geri geldi; Yeni Sipariş → **#5** (arşivliler sayılıyor); rail
   "Son yedek: bugün" (yedek de bugün). force-stop sonrası yerinde.
6. ✅ `ui.xml` seçildi → "Bu dosya bir Perde yedeği değil.", veri aynı.
7. Tablette denenmedi, `src/domain/backup.test.ts` kapsıyor.

Notlar: Dosya seçici son klasörü (Drive'ım) hatırlıyor; ilk açılışta "Son"
dosyalardan başlıyor, Drive'a iki dokunuş. Tabletteki test verisi: Deniz'e
#5 siparişi eklendi. Drive'da iki test yedeği kaldı (14:44, 14:45).

**Bilinen risk:** Android paylaşım sayfasında tabletin dışına kaydeden bir
hedef çıkmazsa (Google hesabı yok, Drive kurulu değil) yedek pratikte
alınamaz. Adım 2'de görülür. Çıkarsa PM sahibine döner; tabletin kendi
diskine kaydetmek **çözüm sayılmaz** (tablet kaybında yedek de gider).

---

## 9. Sahibine sorular: ONAYLANDI 2026-10-10

Sahibi beş maddeyi de önerilen hâliyle onayladı. Aşağıdakiler artık kilitli
karar; dev değiştirmez.

1. **Y5 teyit sorusu** ("Yedek dosyası kaydedildi mi?"). Öneri: evet. Haftada
   bir dokunuş, karşılığında uygulama "yedek var" diye yalan söylemez.
2. **Y6 eşik 7 gün**, şerit kapatılamaz, açılışta pencere yok. Öneri: bu hâl.
3. **Y7 yer:** sol menüde "Yedekleme" + panel; Ayarlar ekranı bu turda
   açılmaz. Öneri: bu hâl.
4. **Y9 dosya adı** `Perde-Yedek-2026-10-09-1430.db`. Perdeciye "Perde
   Yedek" yeterince açık mı, dükkân adı da girsin mi? Öneri: bu hâl (dükkân
   adı henüz ayar değil, rail'de sabit).
5. **Şifre yok** (§1). Dosyada müşteri adı, telefonu, adresi açık duruyor;
   ustanın kendi Drive'ına gidiyor. Öneri: bu turda yok, KVKK tarafı çok
   dükkâna satışta yeniden bakılır.

---

## 10. Açık sorular: dev karar VERMEZ

Kalıcılık §10'daki sorular aynen açık; bu tur onlara dokunmaz.
