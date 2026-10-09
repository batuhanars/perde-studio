# Kalıcılık Contract — SQLite (F1-5'in kalan yarısı)

> **Açıldı:** 2026-10-08 · **Statü:** aktif
> **Kaynak sırası (çelişkide üstteki kazanır):**
> 1. Bu contract
> 2. `contracts/archive/OLCU_MODELI_V2_CONTRACT.md` — iş bitti, arşivde; ama
>    **kararları yürürlükte** (veri tipleri §2, invariant'lar §2a, ekran
>    davranışı §3). Bu contract ölçü ekranının davranışına dokunmaz.
> 3. `contracts/SIPARIS_AKISI_CONTRACT.md` (§10 hariç) ve
>    `contracts/FAZ0_CONTRACT.md`
>
> Dev session bu belgeyi tek doğruluk kaynağı kabul eder. Burada yazmayan bir
> karar gerekiyorsa **durur, PM'e döner**, kendisi seçmez.

---

## 1. Bu iş ne, ne değil

Bugün her şey RAM'de, uygulama kapanınca müşteri, sipariş ve ölçü gidiyor.
Bu tur verinin cihazda kalmasını sağlar. Yanına, kalıcılık gelince **gerçek
ister hâline gelen** üç borç iliştirilir:

| İçerik | Dayanak |
|---|---|
| Müşteri → sipariş → oda → pencere → parça → ürün katmanı SQLite'ta | isterler F1-5, §5 · Ölçü Modeli v2 §8/2 |
| `/measurement` route'u parametreli olur | SIPARIS_AKISI §8c (borcun ödeme tetiği bu tur) |
| Müşteri ve sipariş **arşivleme** | SIPARIS_AKISI §13 (karar verildi, "kod SQLite turunda yazılır") |
| Ad + telefon + adres zorunlu | SIPARIS_AKISI §14 ("SQLite turu ya da öncesi") |

**Bu turda OLMAYACAK:**

- **F1-11 Yedek Al / Geri Yükle.** Sıradaki iş. Ama bkz. §9: bu tur bitince
  uygulama **gerçek müşteri kaydına açılmaz**, F1-11 gelene kadar.
- Senkron, `firm` tablosu, giriş, `_dirty` bayrağı (Faz 2).
- Fiyat kolonları (`kumas_ref`, `birim`, `miktar`, `birim_fiyat`), `fabrics`,
  `order_items` (siparis_kalemi). Fiyat turunda migration ile gelir. Kural
  bilinmeden kolon açmak, şekli tahmin etmek demek.
- F1-4 sipariş başlığı düzenleme ekranı (alanlar şemada var, ekran yok).
- "Arşivden çıkar" ekranı. Veri modeli buna hazır (§2/K5), arayüz yok.
- Geri al / ileri al geçmişinin kalıcılığı (§2/K6).
- Açılışta "son açık siparişe dön". İsterlerde yok; açılış müşteri listesi.
- Tembel yükleme (§2/K4).

---

## 2. Mimari kararlar: KİLİTLİ

**K1. Normalize tablolar, JSON blob değil.** Her domain düğümü kendi
tablosunda bir satır. Gerekçe: isterler §5 hiyerarşiyi tablo tablo tanımlıyor ·
Faz 2 senkronu satır başına `updated_at`/`deleted` ile çalışıyor (offline-senkron
belgesi, isterler §6) · F1-10 arşiv aramada oda/ürün üzerinden sorgu var. Sipariş
başına JSON sütunu üçünü de bozar.

**K2. Tek yazım yolu: durum farkı. Eylem başına SQL yazılmaz.** Store'lar saf
kalır, SQLite'tan habersizdir. Kalıcılık katmanı store'lara `subscribe` olur,
son başarıyla yazılmış durumla yeni durumu karşılaştırır, farkı satır
işlemlerine çevirir ve yazar.

Gerekçe:
- `measurementStore` 30'dan fazla eylem taşıyor. Eylem başına SQL yazmak 30
  ayrı yazım yolu demek ve bir tanesinin unutulması **sessiz veri kaybıdır**.
  Bu, SIPARIS_AKISI §6b'deki ayna borcunun aynı dersi: ikinci yazım yolu
  açılırsa er geç kayar.
- Geri al / ileri al bir odanın anlık görüntüsünü bütünüyle geri koyuyor
  (`RoomHistorySnapshot`). Eylem başına SQL'de geri almanın tersini ayrıca
  yazmak gerekirdi. Fark yaklaşımında geri alma da sıradan bir durum
  değişikliğidir.
- Yeni bir store eylemi eklendiğinde kalıcılık **kendiliğinden** gelir.

Doğruluk referans eşitliğine **dayanmaz**: fark alanları karşılaştırır.
Referans eşitliği yalnızca hız içindir. Değişmeyen düğümün referansı korunmuşsa
(`preserveIdentity` deseni) alt ağaca hiç inilmez.

**Ön koşul (bugün sağlanıyor, bozulmaz):** store'a yazan her eylem bir
kullanıcı onayıyla tetikleniyor. Pencere sürükleme yalnız bırakınca
`moveWindow` çağırıyor (`useWindowDrag.finish`), not yalnız kaydedince
`setNote`. Kare başına ya da tuş vuruşu başına `orders`a yazan bir yol
**eklenmez**. Eklenirse kalıcılık da kare başına yazar.

**K3. Eşzamanlı (sync) API, tek işlem.** `openDatabaseSync`; her yazım
`withTransactionSync` içinde. Gerekçe: veri küçük (eylem başına bir avuç satır),
sıralama derdi yok, yarım yazım olmaz. Asenkron kuyruk, çözülecek bir sorun
olmadan karmaşıklık getirir.

**K4. Açılışta hepsi yüklenir, arşivliler dahil.** Ekranlar bugünkü gibi
store'dan okur. Arşivliler store'da durur, ekranlar süzer. Sipariş numarası
arşivliler dahil en büyük + 1 olmaya devam eder, numara asla tekrar kullanılmaz
(`nextOrderNumber`).
**Bilinen sınır:** beş yıllık dükkân kabaca 1.500 sipariş × ~95 satır, yani
yaklaşık 140 bin satır eder. Açılış o noktada hissedilir hâle gelebilir. Bugün
çözülmez. §8'deki soğuk açılış ölçümü taban çizgisi olarak kaydedilir. Gerçek
veride belirgin yavaşlama görülürse tembel yükleme ayrı tur olarak açılır.

**K5. Silme ve arşivleme ayrı kavramlardır.**

| | Ne | Nerede | Geri döner mi |
|---|---|---|---|
| **Silme** | Oda, pencere, parça, ürün katmanı kaldırıldı | `deleted = 1` (tombstone). Satır gerçekten silinmez | Yalnız geri al ile |
| **Arşivleme** | Müşteri ya da sipariş listeden kalktı, kaydı duruyor | `archived_at` (ISO tarih, `NULL` = aktif) | Evet, model hazır, arayüz sonra |

**Bu bir PM kararıdır, SIPARIS_AKISI §13/5'in ifadesini netleştirir.** §13/5
arşivlemenin "`deleted` kolonu zaten o turda şemaya giriyor" diyerek o kolona
oturacağını ima ediyordu. Kullanmıyoruz, çünkü:
- §13/4 açıkça "arşivleme **geri alınabilir**" diyor. `deleted` ise senkronda
  "bu satır yok oldu" anlamına geliyor (veri-modeli-rls). Arşivden çıkarmak,
  mezar taşını (tombstone) geri kaldırmaya dönüşürdü.
- §13a'daki açık soru da (müşteri arşivlenince siparişleri cascade mi
  arşivlenir, yoksa ebeveynden mi süzülür) burada kapanır: müşteri
  arşivlenince siparişlerine **aynı `archived_at`** yazılır (§6). Sipariş
  listesi müşteriye join yapmadan süzülür, ve §13/4'ün onay metni ("<ad> ve 2
  siparişi arşivlenir") veride de doğru olur.
- `deleted` müşteri/sipariş tablolarında da var (her tabloda var, isterler §5)
  ama bu turda hiçbir yol onu `1` yapmaz.

Silmede **çocuklar da işaretlenir** (isterler §6: "cascade'i sunucuya bırakma").
Pencere silinince onun parçaları ve ürün katmanları da `deleted = 1` olur.
Geri alınınca hepsi `deleted = 0` ile yeniden yazılır.

**K6. Geri al geçmişi kalıcı değil.** Uygulama yeniden açılınca her odanın
geçmişi boştur. Gerekçe: geçmiş bir oturum aracı, kayıt değil. Saklamak,
anlık görüntüleri serileştirmek demek.

**K7. Kimlik uuid, `TEXT PRIMARY KEY`.** Mevcut `newId()` (expo-crypto) aynen
kalır. Auto-increment `INTEGER` yok (iki cihazda çakışır, SIPARIS_AKISI §6b).

**K8. `expo-sqlite` tek dosyada.** Kalıcılık katmanı küçük bir `Db` arayüzüyle
konuşur (§4). `expo-sqlite`'ı **yalnız** `src/persistence/expoDb.ts` import
eder (CLAUDE.md kural 5'in aynı mantığı).

Testler gerçek SQL çalıştırır: Node'un yerleşik `node:sqlite` modülü
(`DatabaseSync`). **PM 2026-10-08'de doğruladı:** jest-expo altında yükleniyor
(Node 24.14, "ExperimentalWarning" basıyor, zararsız). Yeni bağımlılık **yok**.
Mock'lanmış SQL yok. Şema `CHECK`'leri ve FK'ler testte gerçekten çalışır.

`node:sqlite` tipleri için `@types/node` **eklenmez** (React Native'in global
tiplerini kirletir). Test adaptörü kendi küçük tip bildirimini yazar.

**K9. Migration: `PRAGMA user_version` + sıralı liste.** `MIGRATIONS` dizisinin
`i`. elemanı `user_version = i` iken uygulanır, sonra `user_version = i + 1`
olur. Her migration kendi işleminde çalışır. **Yayınlanmış bir migration bir
daha düzenlenmez**, değişiklik yeni eleman olarak eklenir. Bu turda tek
migration var: v1 şema.

**K10. Hata davranışı: veri kaybı sessiz olmaz.**
- **Yazım başarısızsa** son yazılmış durum **ilerlemez**. Bir sonraki
  değişiklikte fark yine eski durumdan hesaplanır, yani bekleyen her şey
  yeniden denenir. Kullanıcıya **bir kez** `Alert`: başlık "Kaydedilemedi",
  metin "Son değişiklik tablete yazılamadı. Bir sonraki değişiklikte yeniden
  denenecek." Başarılı bir yazım uyarı durumunu sıfırlar. Arka arkaya gelen
  hatalarda uyarı tekrarlanmaz.
- **Açılışta veritabanı açılamaz ya da migration çökerse** store'lar boş
  başlatılmaz. Boş liste gören usta "her şey silindi" sanar ve yeniden girer.
  Düz bir hata ekranı çıkar: "Kayıtlar açılamadı." ve altında küçük puntoyla
  hata metni. Yeni tasarım yok: `bg-page` zemin, `AppText`.

---

## 3. Şema: MİMARİ, KİLİTLİ

Tablo ve kolon adları İngilizce `snake_case` (CLAUDE.md isimlendirme).
Tablolar çoğul. `order` SQL'de ayrılmış kelime, `orders` olur. Kolon ↔ domain
alanı eşlemesi §3a'da. FAZ0 §2b'ye bu tabloya işaret eden bir satır eklendi.

```sql
PRAGMA foreign_keys = ON;   -- her bağlantıda, migration'da değil (expoDb.ts / nodeDb)

CREATE TABLE customers (
  id          TEXT PRIMARY KEY NOT NULL,
  firm_id     TEXT,                       -- Faz 2; Faz 1'de NULL
  name        TEXT NOT NULL,
  phone       TEXT,                       -- zorunluluk uygulamada (§14), DB nullable
  address     TEXT,
  created_at  TEXT NOT NULL,
  archived_at TEXT,
  updated_at  TEXT NOT NULL,
  deleted     INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE TABLE orders (
  id            TEXT PRIMARY KEY NOT NULL,
  firm_id       TEXT,
  customer_id   TEXT NOT NULL REFERENCES customers(id),
  number        INTEGER NOT NULL,         -- görüntü, kimlik değil (UNIQUE YOK: Faz 2'de iki cihaz)
  status        TEXT NOT NULL CHECK (status IN ('draft', 'measuring')),
  order_date    TEXT NOT NULL,
  delivery_date TEXT,
  model_no      TEXT,
  note          TEXT,
  archived_at   TEXT,
  updated_at    TEXT NOT NULL,
  deleted       INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE TABLE rooms (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  order_id   TEXT NOT NULL REFERENCES orders(id),
  sort_index INTEGER NOT NULL,
  name       TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE TABLE windows (
  id           TEXT PRIMARY KEY NOT NULL,
  firm_id      TEXT,
  room_id      TEXT NOT NULL REFERENCES rooms(id),
  sort_index   INTEGER NOT NULL,
  left_height  REAL,                      -- NULL = "?"
  right_height REAL,
  canvas_x     REAL NOT NULL,             -- pencere kutusu birimi, dp DEĞİL (FAZ0 G10f)
  canvas_y     REAL NOT NULL,
  note         TEXT,
  updated_at   TEXT NOT NULL,
  deleted      INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE TABLE width_segments (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  sort_index INTEGER NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('wall', 'glass')),
  width      REAL,                        -- NULL = "?"
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE TABLE product_layers (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  sort_index INTEGER NOT NULL,            -- productLayers dizisindeki sıra
  type       TEXT NOT NULL CHECK (type IN ('tul', 'fon', 'stor', 'jaluzi', 'plise')),
  side       TEXT CHECK (side IN ('left', 'right')),
  has_rustik INTEGER CHECK (has_rustik IN (0, 1)),
  segment_id TEXT REFERENCES width_segments(id),
  width      REAL,
  height     REAL,
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  CHECK ((type = 'fon') = (side IS NOT NULL)),
  CHECK ((type = 'fon') = (has_rustik IS NOT NULL)),
  CHECK (type IN ('stor', 'jaluzi', 'plise') OR segment_id IS NULL)
);

CREATE INDEX idx_orders_customer       ON orders(customer_id);
CREATE INDEX idx_rooms_order           ON rooms(order_id);
CREATE INDEX idx_windows_room          ON windows(room_id);
CREATE INDEX idx_width_segments_window ON width_segments(window_id);
CREATE INDEX idx_product_layers_window ON product_layers(window_id);
```

Kurallar:

- **Ölçü kolonlarında `NOT NULL` ve `DEFAULT 0` YOK** (CLAUDE.md kural 1).
  Ölçüye `> 0` gibi bir `CHECK` de konmaz. Hangi değerin geçerli olduğuna
  `parseNum` ve domain karar verir. Şemada ikinci bir kural tutulmaz.
- **Toplam genişlik saklanmaz** (isterler §5). Türetilir.
- **`ON DELETE CASCADE` yok.** Hiçbir satır gerçekten silinmez (K5).
- Mekaniğin "aynı penceredeki bir cam" kısıtı (Ölçü Modeli v2 §2a) şemada
  değil, domain'de. FK yalnız "var olan bir parça" garantisi verir.
- Tarihler ISO 8601 metin (`new Date().toISOString()`). Domain zaten öyle
  tutuyor.
- Boolean = `INTEGER` 0/1. `fromRow` `!== 0` ile çevirir.

### 3a. Kolon ↔ domain eşlemesi

| Tablo.kolon | Domain | Not |
|---|---|---|
| `customers.*` | `Customer` | + `archivedAt` (yeni, §5) |
| `orders.customer_id` · `order_date` · `delivery_date` · `model_no` | `Order.customerId` · `orderDate` · `deliveryDate` · `modelNo` | + `archivedAt` (yeni). `rooms` alt tablodan |
| `rooms.order_id` | (ebeveyn) | domain'de alan yok, ağaçtaki konumu |
| `windows.left_height` / `right_height` | `Window.leftHeight` / `rightHeight` | |
| `windows.canvas_x` / `canvas_y` | `Window.canvasPosition.x` / `.y` | |
| `width_segments.kind` | `WidthSegment.kind` | |
| `product_layers.side` · `has_rustik` | `FonLayer.side` · `hasRustik` | tül/mekanikte `NULL` |
| `product_layers.segment_id` | `MechanicalLayer.segmentId` | tül/fonda `NULL`. Mekanikte `NULL` ⇔ pencerede cam yok |
| `product_layers.sort_index` | dizideki indeks | domain'de alan yok |
| `*.firm_id` · `updated_at` · `deleted` | (yok) | yalnız kalıcılık katmanı bilir |

---

## 4. Dosyalar ve imzalar

```
src/persistence/
  db.ts                Db arayüzü + SqlValue (expo-sqlite'ı import ETMEZ)
  expoDb.ts            openAppDb(): Db. expo-sqlite'ı import eden TEK dosya
  migrations.ts        MIGRATIONS + migrate(db)
  rows.ts              satır tipleri + domain ↔ satır eşlemesi
  loadAll.ts           loadAll(db): PersistedState
  diff.ts              diffCustomers / diffOrders → RowOp[]
  applyRowOps.ts       applyRowOps(db, ops, now)
  persister.ts         createPersister(db): flush'ın hata/ilerleme mantığı
  startPersistence.ts  aç → migrate → yükle → hydrate → subscribe (idempotent)
  usePersistenceGate.ts  _layout için: 'loading' | 'ready' | { error }
  testing/nodeDb.ts    node:sqlite adaptörü (YALNIZ testler import eder)
```

```ts
// db.ts
export type SqlValue = string | number | null;
export interface Db {
  exec(sql: string): void;                                   // parametresiz, çok ifadeli (migration)
  run(sql: string, params: readonly SqlValue[]): void;
  all<T>(sql: string, params?: readonly SqlValue[]): T[];
  transaction(work: () => void): void;                       // hata atarsa geri sarar ve hatayı yeniden atar
}

// loadAll.ts / persister.ts
export interface PersistedState {
  customers: Customer[];
  orders: Order[];                                           // arşivliler dahil
}

// diff.ts
export type TableName = 'customers' | 'orders' | 'rooms' | 'windows' | 'width_segments' | 'product_layers';
export type RowOp =
  | { kind: 'upsert'; table: TableName; row: /* o tablonun satır tipi */ }
  | { kind: 'tombstone'; table: TableName; id: string };
export function diffCustomers(prev: readonly Customer[], next: readonly Customer[]): RowOp[];
export function diffOrders(prev: readonly Order[], next: readonly Order[]): RowOp[];
```

Davranış sözleşmeleri:

- **`diffOrders`**: `prev === next` → `[]`. Id ile eşleştirir. Yeni ya da
  değişmiş düğüm → `upsert`. `prev`te olup `next`te olmayan düğüm →
  kendisi **ve bütün torunları** için `tombstone` (K5). Upsert'ler **ebeveyn
  önce** sıralanır (FK). Ürün katmanında `segment_id` aynı penceredeki
  parçaya işaret ettiği için parçalar katmanlardan önce gelir.
- **`applyRowOps`**: upsert = `INSERT … ON CONFLICT(id) DO UPDATE`, her zaman
  `deleted = 0` ve `updated_at = now` yazar. Böylece geri alınan pencere
  dirilir. Tombstone = `UPDATE … SET deleted = 1, updated_at = now`. `now`
  parametre, test edilebilirlik için.
- **`loadAll`**: yalnız `deleted = 0` satırları okur, `sort_index` ile
  sıralar, ağacı **yukarıdan aşağı** kurar. Ebeveyni yüklenmemiş satır
  (olmamalı ama) ağaca girmez, sessizce düşmez de: sayısı `console.warn`
  ile basılır.
- **Persister**: `flush(state)` müşteri ve sipariş farklarını **tek
  işlemde** yazar (sipariş satırı müşteriye FK ile bağlı; müşteri yazımı
  başarısız olup sipariş ayrı denense FK hatası alırdı). Başarılıysa son
  yazılmış durum `state` olur. Başarısızsa değişmez (K10).
- **Abonelik**: her iki store'un `subscribe`ı aynı `flush`'ı çağırır. Önce
  `state.orders === lastPersisted.orders && state.customers === lastPersisted.customers`
  kontrol edilir. Seçim, satır içi düzenleme taslağı gibi yalnız UI durumu
  değişikliklerinde (tuş vuruşu dahil) **SQL'e hiç dokunulmaz.**
- **`startPersistence` idempotent**: ikinci çağrı (fast refresh, StrictMode)
  ikinci bir abonelik açmaz.
- **Hydrate**: yükleme store'lara `hydrate…` eylemleriyle girer. Bu eylemler
  geçmiş yığınına girmez, seçimleri sıfırlar (`selectedOrderId`,
  `selectedRoomId`, `selectedWindowId` = `null`, geçmişler boş). Son yazılmış
  durum hydrate'ten **önce** yüklenen veriye kurulur. Hydrate'in kendisi
  yazım üretmez.

Store dosyaları `src/persistence/`'ı import **etmez**. Mevcut store testleri
değişmeden geçer.

---

## 5. Domain değişiklikleri

- `Customer.archivedAt: string | null`, `Order.archivedAt: string | null`.
  `addCustomer` ve `createOrder` `null` ile doğurur.
- Saf yardımcılar `domain/customer.ts` / `domain/order.ts`te, testli:
  `isArchived` (ya da eşdeğeri), aktif müşteri/sipariş süzmesi.
- **Süzme selector içinde YAPILMAZ** (SIPARIS_AKISI §7c-4 dersi: selector her
  çağrıda yeni dizi dönerse Zustand sonsuz render'a girer). Stabil alanı oku,
  render gövdesinde ya da `useMemo`da süz.
- Arşivli kayıt şu yerlerin **hiçbirinde** görünmez: müşteri listesi ve
  araması, "Bu ay" çipi, müşteri kartındaki sipariş sayısı ve "Son sipariş"
  tarihi, müşteri detayındaki sipariş tablosu. `nextOrderNumber` ise
  arşivlileri **sayar** (K4).

---

## 6. Ekran değişiklikleri

### 6a. Açılış kapısı (`app/_layout.tsx`)

Fontlar gibi: `usePersistenceGate()` `'ready'` olana kadar `<Stack>` mount
edilmez, boş `bg-page` zemin görünür. `{ error }` gelirse K10'daki hata
ekranı çizilir. İlk açılışta veritabanı boş, müşteri listesi boş açılır.
**Tohum (seed) veri yok.**

### 6b. Ölçü ekranı route'u: SIPARIS_AKISI §8c borcu ödenir

- `app/measurement.tsx` **silinir**. Yerine `app/orders/[id]/measurement.tsx`.
  `orders/[id]/` ileride sipariş özeti (F1-7) için de yer açar.
- Route `id`'yi kendisi okur. Sipariş yoksa ya da arşivliyse
  `<Redirect href="/customers" />`. `selectedOrderId !== id` ise
  `useEffect` içinde `selectOrder(id)` çağırır ve eşitlenene kadar `null`
  render eder (bir kare; render sırasında store'a yazılmaz).
- `CustomerDetailScreen`: `router.push(\`/orders/${id}/measurement\`)`.
  Yeni siparişte `createOrder`'ın döndürdüğü `id` kullanılır.
- Derin bağlantı `perdeapp://orders/<id>/measurement` doğru siparişi açar.
  PM doğrulaması bunu kullanır.
- `selectedOrderId` store'da kalır. Ölçü eylemleri onunla çalışıyor ve
  bunu kaldırmak bu turun işi değil. Ama artık **kaynağı route**, store
  değil.

### 6c. Arşivleme: SIPARIS_AKISI §13 kararlarının uygulanması

Yeni tasarım yok. Mevcut iki desen kullanılır: `ActionMenu` (⋮) ve odayı
silmedeki iki adımlı onay. Yeni onay bileşeni tasarlanmaz.

**Müşteri.** `CustomerInfoCard` ⋮ menüsüne "Bilgileri Düzenle"nin altına
**"Arşivle"** satırı. Onay metni:
- Siparişi varsa: *"<ad> ve N siparişi arşivlenir. Listeden kalkar, kaydı durur."*
- Yoksa: *"<ad> arşivlenir. Listeden kalkar, kaydı durur."*
- N = aktif sipariş sayısı. **"Geri alınamaz" YAZILMAZ** (§13/4).
- Onay düğmesi "Arşivle". Onaydan sonra müşteri listesine dönülür.
- Müşteri ve aktif siparişlerinin hepsine **aynı** `archived_at` yazılır
  (K5). İki store'a dokunan bu eylem tek yerde durur
  (`src/store/archiveCustomer.ts` ya da eşdeğeri), ekran iki store'u ayrı
  ayrı çağırmaz.

**Sipariş.** Müşteri detayındaki sipariş tablosunda her satırın sonuna ⋮
(44pt dokunma hedefi, FAZ0 kuralı). Tek satır: **"Arşivle"**. Onay: *"Sipariş
#N arşivlenir. Listeden kalkar, kaydı durur."* Sütun genişlikleri
`orderTableLayout` üzerinden. ⋮ sütunu orada tanımlanır, elle piksel verilmez
(CLAUDE.md kural 7). ⋮'ye dokunmak satırın kendi `onPress`ini (ölçüye git)
**tetiklemez**.

**Kilitli sipariş arşivlenemez** (§13/3). Kilit (F1-8) henüz yok, bu turda
kod yazılmaz. F1-8 turunda bu madde oraya taşınır.

### 6d. Ad + telefon + adres zorunlu: SIPARIS_AKISI §14

- "Yeni Müşteri" ve düzenleme kutusunda üçünden biri (kırpma sonrası) boşken
  **Kaydet pasif**. Mevcut `canSave` deseni genişler, kural saf ve testli.
- Store da savunur: `addCustomer`/`updateCustomer` boş telefon ya da adresle
  reddeder (adın bugünkü kuralıyla aynı).
- DB nullable kalır (§14/2). Yüklenen eski kayıtta boş alan reddedilmez,
  bugün olduğu gibi Ara/Konum pasif görünür.
- Telefon biçimi doğrulanmaz (§14/4).
- Domain JSDoc'undaki eski "Tur 1a'da adres app seviyesinde zorunlu tutulmaz"
  notu güncellenir.

---

## 7. Turlar

Her tur kendi commit'i. Bitiş şartı her turda üçü birden: `npx tsc --noEmit`
temiz · `npx jest` tamamı geçiyor · değişen davranış emülatörde denendi.

**Tur S0: Altyapı**
- Metro **kapalıyken** `npx expo install expo-sqlite`. SDK 54'e uyan sürümü
  o seçer, elle sürüm yazılmaz. Native modül olduğu için geliştirme derlemesi
  yeniden kurulur (`npx expo run:android`).
- `db.ts`, `expoDb.ts` (`foreign_keys = ON`, `journal_mode = WAL`),
  `testing/nodeDb.ts`, `migrations.ts` (v1 = §3).
- Veritabanı dosyası expo-sqlite'ın **varsayılan dizininde** açılır (uygulama
  Documents altı; F1-11'in iOS yedeğine girme şartı). Dizin değiştirilmez.
  Yedekten hariç tutma bayrağı konmaz (isterler F1-11).
- Testler: boş veritabanında migrate → `user_version = 1`, tablolar var ·
  ikinci migrate no-op · `CHECK`'ler: tülde `side` dolu reddedilir, fonda
  `side` boş reddedilir, tülde `segment_id` dolu reddedilir, `kind = 'door'`
  reddedilir · FK açık: olmayan `room_id` ile pencere reddedilir · ölçü
  kolonuna `NULL` yazılır, `NULL` okunur (`0` değil).

**Tur S1: Satır eşlemesi, yükleme, fark (arayüz yok)**
- §5'in domain kısmı (`archivedAt`, saf süzme yardımcıları).
- `rows.ts`, `loadAll.ts`, `diff.ts`, `applyRowOps.ts`, `persister.ts`.
- Testler (gerçek `node:sqlite` üstünde):
  - Her ürün tipinin satır ↔ domain gidiş-dönüşü: tül (ölçüsüz), fon
    (rüstikli ve rüstiksiz), mekanik (camlı ve `segmentId = null`).
  - `diffOrders`: aynı referans → `[]` · tek ölçü değişimi → tek upsert ·
    pencere silme → pencere + parçaları + katmanları tombstone · silinip geri
    gelen pencere → upsert'lerle dirilir · upsert sırası ebeveyn önce.
  - **Ana invariant testi:** gerçek store eylemleriyle bir senaryo yürütülür
    (müşteri → sipariş → iki oda → pencere → parça ekle/sil → ölçü → not →
    fon/tül/stor → cam sil, mekanik taşınsın → pencere sil → geri al →
    pencere taşı → oda sil). **Her adımdan sonra** flush edilir ve `loadAll`
    sonucu store'daki `orders`/`customers` ile **derin eşit** çıkmalı.
  - Persister: `applyRowOps` hata atarsa son yazılmış durum ilerlemez, bir
    sonraki flush bekleyen farkı da yazar.

**Tur S2: Bağlama**
- `hydrate` eylemleri (iki store), `startPersistence`, `usePersistenceGate`,
  `_layout` kapısı, K10'un uyarı ve hata ekranı.
- Emülatörde: veri gir → `adb shell am force-stop` → aç → veri yerinde.

**Tur S3: Route** (§6b)

**Tur S4: Arşivleme + zorunlu alanlar** (§6c, §6d)

S3 ve S4 birbirinden bağımsız. S2'den sonra herhangi bir sırayla yapılabilir.

---

## 8. PM cihaz doğrulaması (S4 sonrası, SM-X210, release APK)

**Ölçüm (taban çizgisi):** `adb shell am start -W` ile soğuk açılış
`TotalTime`. Bu turdan önceki APK'da ve sonrakinde (boş veritabanı ve §8/3'teki
veriyle) ölçülür, sayılar §8'e yazılır.

1. Temiz kurulum: müşteri listesi boş, hata yok.
2. Yeni müşteri: telefon ya da adres boşken Kaydet pasif. Üçü dolu → kaydedilir.
3. Yeni sipariş → ölçü ekranı. İki oda (biri "S.O" adlı). D·C·C·D pencere,
   genişliklerden biri `92,5` (virgüllü), sol yükseklik dolu, sağ `?`. Tül
   (ölçüsüz), sol fon + rüstik, 2. cama stor, boş camların hepsine jaluzi.
   Pencere, parça ve üründe birer not. Pencere sürüklenip taşınır.
4. `am force-stop` → aç → aynı sipariş: bütün değerler, `?`'ler, notlar,
   pencere konumu, "N ölçü eksik" sayısı, müşteri detayındaki sipariş özeti
   ve numarası **aynı**.
5. Yeniden açılıştan sonra Geri Al pasif (K6).
6. Pencere sil → force-stop → aç: yok. Pencere sil → Geri Al → force-stop →
   aç: **var**.
7. Oda sil → force-stop → aç: yok.
8. İkinci sipariş #2 → arşivle → tablodan kalkar → force-stop → aç: yine
   yok. Yeni sipariş **#3** olur, #2 değil.
9. Müşteriyi arşivle (onay metninde sipariş sayısı doğru) → listeden kalkar
   → force-stop → aç: yine yok.
10. `perdeapp://orders/<id>/measurement` doğru siparişi açar. Uydurma id
    müşteri listesine düşer.
11. Ölçü ekranındayken uygulamayı son uygulamalardan kaydırıp kapat → aç:
    son onaylanan değişiklik yerinde.
12. `adb install -r` ile aynı APK'nın üstüne kurulum → veri yerinde.

**Sonuç (PM, 2026-10-09, SM-X210, release APK `946fc11`, 579 test): 12/12 geçti.**
`uiautomator` + `adb` ile sürüldü, değerler ekran ağacından okundu.

| Ölçüm (`am start -W`, TotalTime, 6 tekrar) | ms |
|---|---|
| Önceki APK (`4642bc3`, kalıcılık yok) | 228–272, ortanca ~235 |
| Yeni APK, boş veritabanı | 227–265, ortanca ~236 |
| Yeni APK, §8/3 verisiyle | 225–246, ortanca ~231 |

Fark ölçülemeyecek kadar küçük. Not: TotalTime ilk kareye kadar ölçer; kapı
(`'loading'`) o karede boş zemin çizer, yükleme süresi bu sayıya girmez. Gözle
bekleme fark edilmedi.

Adım notları:
- 2: Kaydet ad tek başına ve ad+telefonla pasif, üçü dolunca etkin. Klavye
  açıkken üç alan da görünüyor (S1'deki emülatör gözlemi tablette yok).
- 3–4: D·C·C·D, 92,5 / 120 / 80 / `?`, sol 210, sağ `?`; tül, sol fon +
  rüstik, Cam 2'de stor, "Boş camların hepsine" jaluzi → Cam 1 ve Cam 2 (Cam
  2'de stor var ama jaluzi yok; v2 §3 kuralı "o türden mekaniği olmayan").
  Pencere/cam/stor notları. Yeniden açılışta hepsi, "10 ölçü eksik", sipariş
  özeti "Tül, Fon, Stor, Jaluzi · 1 pencere", pencerenin ızgaraya göre konumu
  aynı.
- 6: S.O'da sil → Geri Al → force-stop → var. Oda 1'de pencere sil →
  force-stop → yok.
- 8: #2 onay metni "Sipariş #2 arşivlenir. Listeden kalkar, kaydı durur.";
  yeniden açılışta yok; yeni sipariş #3.
- 9: "Selin ve 2 siparişi arşivlenir. Listeden kalkar, kaydı durur." (aktif
  #1, #3); yeniden açılışta yok.
- 10: release APK debuggable değil, gerçek sipariş id'si okunamadı. Uydurma
  id ile sıcak ve soğuk açılış → müşteri listesi. Gerçek id dalı S3'te
  emülatörde PM tarafından görüldü.
- 11: sağ yükseklik 175 girildi, kart son uygulamalardan kaydırıldı (süreç
  öldü) → açılış: "9 ölçü eksik".
- 12: `adb install -r` → sipariş #1, #3 ve "9 ölçü eksik" yerinde.

Gözlemler (kapsam dışı, kalıcılık hatası değil; F1-11'den sonraki **tasarım uyumu turuna** girer, sahibi onayı 2026-10-09; aynı tura oda listesinin `design/dc` kart görünümüne uyumu da girer):
- Yeniden açılışta tuval kamerası sıfırdan başlıyor, pencere kısmen ekran
  dışında kalabiliyor (konum doğru; "Sığdır" gerekiyor).
- Aramada eşleşme yokken "Eşleşen müşteri bulunamadı." çiziliyor ama dikey
  ortada, klavye açıkken klavyenin altında kalıyor.
- Tek müşteri arşivlenince liste "Henüz müşteri eklenmedi." diyor; arşivde
  kayıt varken yanıltıcı. F1-10 arşiv aramasıyla birlikte ele alınmalı (§10).

---

## 9. Bu turdan sonra: F1-11 bir KAPIDIR

Bu tur bitince veri tek bir dosyada, tek tablette durur. **Uygulamayı silmek
ya da tableti kaybetmek bütün kaydı götürür.** isterler F1-11 yedeklemeyi
"ZORUNLU, atlanamaz" sayıyor.

Bu yüzden: **F1-11 (Yedek Al / Geri Yükle + son yedek tarihi + hatırlatma)
bitmeden perdeciye "gerçek müşterini gir" denmez.** Demo ve test serbest.
Sıradaki contract F1-11'dir. Fiyat turu ondan sonra gelir (Ölçü Modeli v2
§8'in sırası buna göre güncellendi: SQLite → F1-11 → fiyat → …).

**2026-10-09 eklendi (sahibi onayı): SQLite ile F1-11 arasına bir store
refactor turu girer.** Sıra: SQLite → **store refactor** → F1-11 → **tasarım uyumu** → fiyat → …

Gerekçe: `src/store/measurementStore.ts` 1119 satır, ~40 eylem (sipariş, oda,
pencere, parça, ürün, not, geçmiş). Fonksiyonlar tek tek kısa, ama her tur bu
dosyayı büyütüyor; vault kod standardının 300 satır eşiğinin neredeyse dört
katı. Tur **davranış değiştirmez**: eylem adları, imzaları ve store'un dış
yüzü aynı kalır, yalnız iç düzen konulara bölünür. Güvencesi S1'in ana
invariant testi ve mevcut store testleri; ikisi de değişmeden geçmeli.
Ayrıntı (bölme biçimi, kapsama `useCanvasViewport.ts` 419 ve
`productLayerGeometry.ts` 418 satır girer mi) ayrı contract'ta, PM yazar.
S2–S4 bitmeden başlanmaz: S2 bu dosyaya hydrate ekliyor, eşzamanlı bölme
çakışır.

**F1-11 contract'ına taşınacak bulgu (2026-10-09, S2 PM doğrulaması):** WAL
açık olduğu için veri önce `perde.db-wal`a yazılır. Emülatörde `perde.db` 4 KB,
verinin tamamı 177 KB'lık `-wal` dosyasındaydı. Yedek yalnız `.db` dosyasını
kopyalarsa **boş yedek** çıkar ve bu sessizdir. Yedek almadan önce
`PRAGMA wal_checkpoint(TRUNCATE)` çalıştırılmalı ya da `VACUUM INTO` / backup
API ile tek dosya üretilmeli; geri yüklemenin testi dolu bir veritabanıyla
yapılmalı.

---

## 10. Açık sorular: dev karar VERMEZ

**Bu turdan çıkan:**

1. **"Arşivle" ile F1-10 "Arşiv arama" aynı kelime.** F1-10 tüm geçmiş
   siparişlerde arama ekranı, "Arşivle" ise listeden kaldırma. Perdeci için
   karışabilir. İkisi de sahibi onaylı adlar. F1-10 turunda tekrar bakılır:
   arşivlenmiş kayıt F1-10 aramasında çıkacak mı? (Muhtemelen evet: "kaydı
   durur" sözü bunu vaat ediyor.)

**Ölçü Modeli v2 §9'dan devralınan (ustaya, bu turu bloklamaz):**

2. Tül ölçüsü toplamdan farklı mı, yüksekliği pencereyle aynı mı?
3. Kenarda duvar yokken fon asılıyor mu, storun önüne mi sarkıyor?
4. Aynı camda stor + jaluzi birlikte oluyor mu?
5. Tül ile mekanik aynı pencerede oluyor mu?
6. Duvarı da örten tek büyük (tavandan) stor oluyor mu?
7. Kilitli siparişten vazgeçilirse ne olur (SIPARIS_AKISI §13b)?
8. Sipariş düzeyinde korniş/aksesuar kalemi kalıyor mu (fiyat turu)?
