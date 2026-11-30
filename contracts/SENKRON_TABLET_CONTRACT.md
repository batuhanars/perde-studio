# Senkron — Tablet Altyapısı (Faz 2, K4b) — Contract

**Tarih:** 2026-11-30 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (sahibi onayı 2026-11-30). K4a uzakta (2814870). Sapma notu: `sync_pull` satırlarında `sync_txid` yok; `company_settings` güncellemesinde eksik alan mevcut değeri korur.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §2 (1–7), §2.1 (8–14), §8 madde 6 (**DEĞİŞTİ 2026-11-30:** tablet bugünkü yapısında kalır, çeviri senkron modülünde), §8.1, §8.2. Sunucu sözleşmesi: `contracts/SENKRON_SUNUCU_CONTRACT.md` (K4a §3 yük biçimi, §4 çekme). Giriş: `contracts/TABLET_GIRIS_CONTRACT.md` (K2). Çelişkide vault kazanır.

K4 üç parça: K4a sunucu, **K4b (bu belge) tabletin senkron altyapısı**, K4c gösterge + ilk yükleme düğmesi + prova. K4b'de **ekran yok**: motor, eşleme, yerel işaretler ve testler. Yalnız `mobile/` altında; `supabase/` ve landing'e dokunulmaz. Hepsi K2'nin derleme anahtarının (`EXPO_PUBLIC_AUTH_ENABLED`) arkasında: **anahtar kapalıyken uygulama bugünküyle bire bir aynı** (v26 migration hariç: sütun ekler, davranış değiştirmez). Dev uzak projeye bağlanmaz, push etmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

---

## 1. Kapsam

**Var:** yerel v26 (senkron sütunları); her yazımda "bekliyor" işareti; yerel ↔ bulut satır eşlemesi (fiyat ayrımı dahil); gönderim; çekme ve yerele uygulama; ilk yükleme ve yeni cihaz indirmesi için motor fonksiyonları; senkron durumunun saklanması; tetikleyiciler (açılış, öne geliş, yazımdan sonra); testler.

**Yok (bilinçli):**
- Ekranlar: gösterge, ilk yükleme düğmesi, "gönderilemedi" listesi, 3 gün bandı → **K4c**. K4b bunlar için store alanlarını hazırlar.
- Numara blokları (`reserve_order_numbers`): tablet bugünkü "en büyük + 1" kuralıyla devam eder. Gerekçe: blok yalnız aynı firmada iki cihaz aynı anda çalışınca gerekir; pilot tek tablet. Çakışırsa sunucu satırı `invalid` reddeder, sessiz kayıp yok. **Tetik: ilk çalışan.** (PM kararı, sahibine bildirildi 2026-11-30.)
- Görünürlükten çıkan siparişin silinmesi (§2.1 madde 13).
- Çıkış ve kullanıcı değişimi (K2'de de yok).

## 2. Yerel v26 — yalnız sütun ekler

16 yerel tablonun hepsine (`TableName` listesi, `shop_settings` dahil):
- `sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1))` — gönderilmeyi bekliyor.
- `sync_rev INTEGER NOT NULL DEFAULT 0` — satır her yazıldığında artan sayaç (§2 madde 4).
- `sync_changed_at TEXT` — ilk bekleyen değişikliğin zamanı (3 gün bandı için, K4c); işaret kalkınca `NULL`.

Mevcut satırlar `sync_pending = 0` kalır: ilk yükleme (§6) canlı satırları kendisi işaretler. Migration veri dönüştürmez; `migrationV26.test.ts` mevcut desende (v25 veritabanı → v26, veri bire bir korunur, sütunlar varsayılanla).

## 3. Yazım kapısı — `applyRowOps` (§2 madde 1)

- Her **upsert** ve **tombstone** aynı SQL'de: `sync_pending = 1`, `sync_rev = sync_rev + 1` (yeni satırda 1), `sync_changed_at = COALESCE(sync_changed_at, now)`.
- Bu **anahtardan bağımsız** her zaman yapılır (işaret zararsız; anahtar kapalıyken kimse okumaz). Gerekçe: tek kod yolu, test edilebilir.
- **Çekilen satırlar bu kapıdan geçmez** (§5): ayrı fonksiyon `applyPulledRows` (aynı dosyada, "tek yazım kapısı" ilkesinin ikinci ve son istisnası; başka dosya yerel tabloya yazmaz).
- Yedekten geri yükleme dokunulmadan kalır (pilot boyunca Yedek Al var, §2.1 madde 11). **Geri Yükle:** anahtar açık ve oturum varken menüde gizlenir (K4b'de yalnız `canRestoreBackup()` saf fonksiyonu + ekranda koşul; metin değişmez).

## 4. Eşleme — `src/remote/sync/mapping.ts` (saf fonksiyonlar)

Kural 5: Supabase yalnız `src/remote/`; eşleme de orada durur ama Supabase import etmez (saf, test edilebilir).

```ts
toCloud(table: TableName, row: LocalRow): CloudRows   // { [cloudTable]: row[] } — ana satır + varsa fiyat satırı
fromCloud(pulled: PulledPayload): LocalRowsByTable    // fiyat satırlarını ana satıra geri birleştirir
```

Eşleme tablosu (K3 §3 bulut sütunları):

| Yerel | Bulut ana satır | Bulut fiyat satırı (aynı `id`) |
|---|---|---|
| `orders` (`discount`, `discount_percent`, `discount_divisor`, `discount_includes_items`, `deposit`, `deposit_method`) | `orders` (fiyatsız) | `order_prices` (+ `order_id = id`) |
| `product_layers.unit_price` | `product_layers` (+ `order_id`) | `layer_prices` (+ `order_id`) |
| `layer_addons.unit_price` | `layer_addons` (+ `order_id`) | `addon_prices` (+ `order_id`) |
| `order_items.unit_price` | `order_items` | `order_item_prices` (+ `order_id`) |
| `fabrics.unit_price`, `price_updated_at` | `fabrics` (**`last_used_at` gönderilmez**, §8.1.7) | `fabric_prices` |
| `product_variants.unit_price` | `product_variants` | `variant_prices` |
| `shop_settings` (`id = 'shop'`) | `company_settings` (yükte ayrı anahtar, `id` yok): `shop_name→name`, `shop_address→address`, `shop_phone→phone`, `shop_logo→logo`, `shop_tax_office→tax_office`, `shop_tax_number→tax_number`, diğerleri aynı ad | — |
| diğerleri | aynı ad, aynı sütun | — |

- **`order_id` türetme:** yerelde `windows`, `width_segments`, `product_layers`, `layer_addons`, `rustik_attachments`'ta `order_id` yok. Eşleme, yerel veritabanından zinciri yürüyerek (`window → room → order`) doldurur. Bunun için `toCloud` saf kalır, `order_id` haritası (`Map<windowId, orderId>` vb.) parametre olarak verilir; haritayı `src/persistence/` içinde tek sorgu kurar (`loadOrderIdIndex(db)`).
- **Tip dönüşümü:** `0/1` ↔ `boolean`; JSON metin sütunları (`options`, `snapshot`, `customer_signature`, `seller_signature`) ↔ nesne (çözülemeyen metin → satır `invalid` sayılır, tablet gönderimden önce `rejected` listesine ekler, sunucuya gitmez); tarih/zaman metinleri olduğu gibi. Boş metin ↔ boş metin (null'a çevrilmez).
- **Çekmede `fabrics.last_used_at` korunur:** yerel değer silinmez.
- **`firm_id`** gönderilmez; çekmede yazılmaz (yerel `NULL` kalır, kullanılmıyor).
- **Gidiş-dönüş testi zorunlu:** her tablo için `fromCloud(toCloud(x)) == x` (fixture: pilot yedeğinin şemasıyla, uydurma değerler — gerçek veri kullanılmaz).

## 5. Motor — `src/remote/sync/engine.ts`

Tek senkron turu: **önce gönder, sonra çek** (§2 madde 5). Aynı anda tek tur (tekilleştirme K2 `inFlight` deseni); tur sürerken gelen tetik bir sonraki tura katlanır.

### 5.1 Gönderim
1. Bekleyen satırları oku (`sync_pending = 1`, silinmişler dahil) + her birinin `sync_rev`'i (anlık görüntü).
2. `toCloud` → K4a §3.1 yükü. Boyut sınırı: yük ~2 MB'ı geçerse ebeveyn sırası korunarak sipariş sipariş parçalara bölünür (katalog + ayarlar ilk parçada). Sunucu parçalardan bağımsız (K4a §3.6).
3. `sync_push` çağrısı (`src/remote/` içinden, 8 sn değil **30 sn** zaman sınırı; ağ hatası → tur biter, işaretler kalır).
4. `accepted`: yerel satırın işareti **yalnız `sync_rev` anlık görüntüyle aynıysa** kalkar (§2 madde 4: gönderim sürerken yapılan düzeltme kaybolmaz). Yerel ana satır, eşlendiği **bütün** bulut satırları (ana + fiyat) kabul edildiyse temiz sayılır.
5. `rejected`: satır bekler durumda kalır ve `sync_rejections` (kv) listesine `{table, id, reason, detail, at}` olarak yazılır (§2 madde 7). Aynı satır sonraki turlarda **yeniden gönderilmez** (döngü olmasın) — kullanıcı K4c'de "Tamam" deyince (`acknowledgeRejection(id)`) satırın işareti kaldırılır ve satır bir sonraki çekmede sunucu hâliyle ezilmeye açık olur.

### 5.2 Çekme
1. `sync_pull(cursor)`; ilk kez ise `cursor = null` (tam indirme).
2. `fromCloud` → yerel satırlar.
3. `applyPulledRows(db, rows)` tek işlemde: yerel satır **bekliyorsa (`sync_pending = 1`) dokunulmaz** (§2 madde 5); değilse içerik yerelle **aynıysa atlanır**, farklıysa upsert (`sync_pending = 0`); `deleted = true` gelen satır yerelde tombstone (mevcut `TOMBSTONE_PURGE` ile).
4. En az bir satır değiştiyse `reloadFromDb()` (store'lar yenilenir). Hiçbiri değişmediyse yenileme **yok** (kendi gönderdiğimiz satır geri geldiğinde ekran titremesin).
5. Yeni `cursor` saklanır (yalnız uygulama başarılıysa).

### 5.3 Saklanan durum — `src/store/syncCache.ts` (kv-store, K2 `authCache` deseni)
`cursor` · `lastSuccessAt` · `initialSyncDone` (bu cihaz bu firmayla ilk eşitlemeyi yaptı mı) · `rejections`. Çıkış olmadığı için silinmez.

### 5.4 Store — `src/store/syncStore.ts` (K4c'nin okuyacağı alanlar)
`status: 'idle' | 'syncing' | 'offline' | 'error'` · `lastSuccessAt` · `pendingOrderCount` (bekleyen satırların ait olduğu **sipariş** sayısı; katalog/ayar değişikliği varsa +1 "ayarlar" sayılmaz, ayrı `pendingSettings: boolean`) · `oldestPendingAt` (`sync_changed_at`'ın en küçüğü) · `rejections` · eylemler `syncNow()`, `acknowledgeRejection(id)`, `startInitialUpload()`.

### 5.5 Tetikleyiciler (§2.1 madde 10)
Yalnız: anahtar açık **ve** `authStore.phase === 'ready'` **ve** erişim kilitli değil **ve** `initialSyncDone`.
- Açılışta (auth hazır olunca), öne gelişte (K2'nin AppState deseni), yazımdan **5 sn** sonra (son yazımdan itibaren; ağ işi olduğu için gecikme burada doğru — sorgu kuralı: "debounce yalnız ağda"), `syncNow()`.
- Zamanlayıcı yok (arka plan işi yok).

## 6. İlk eşitleme — iki durum

`initialSyncDone = false` iken motor normal tur çalıştırmaz. Durum:
- **(a) Yerelde canlı veri yok** (yeni cihaz / temiz kurulum): otomatik tam indirme (`sync_pull(null)` → `applyPulledRows`) → `initialSyncDone = true`. İlerleme `syncStore.status = 'syncing'`.
- **(b) Yerelde canlı veri var** (pilot tablet): **kendiliğinden başlamaz** (§8.2: sahibi/perdeci düğmeyle başlatır, K4c). `startInitialUpload()`:
  1. Canlı (`deleted = 0`) bütün satırlar `sync_pending = 1` işaretlenir (tek işlem; silinmişler gitmez, §8.2).
  2. Gönderim turu (§5.1, parçalı).
  3. Hiç `rejected` yoksa tam indirme (`cursor = null`) → `initialSyncDone = true`.
  4. `rejected` varsa `initialSyncDone` **false kalır**, liste K4c'de gösterilir; düğme tekrar basılabilir (idempotent, K4a §3.6).
- Firma adı: tablette `shop_name` boşsa `name` null gönderilir, sunucu bulutakini korur (K4a §3.4, §2.1 madde 14).

## 7. Testler (jest) — hepsi zorunlu
1. v26 migration: v25 → v26, veri korunur, sütunlar varsayılanla; v25 testleri geçmeye devam eder.
2. `applyRowOps`: upsert ve tombstone `sync_pending = 1`, `sync_rev` artar, `sync_changed_at` ilk değişiklikte yazılır ve sonra değişmez.
3. Eşleme gidiş-dönüş: 16 tablonun her biri; `orders` → `orders` + `order_prices`; `shop_settings` ↔ `company_settings` alan adları; `fabrics.last_used_at` gitmez ve çekmede korunur; `0/1` ↔ boolean; JSON sütunları; bozuk JSON → gönderilmez, `rejected`.
4. `order_id` türetme: pencere/parça/katman/aksesuar/rustik doğru siparişe bağlanır.
5. Gönderim: `accepted` ama gönderim sırasında `sync_rev` artmış satır **bekler kalır**; fiyat satırı reddedilen ana satır bekler kalır; `rejected` satır `rejections`'a girer ve sonraki turda yükte yok; `acknowledgeRejection` işareti kaldırır.
6. Çekme: bekleyen yerel satır ezilmez; aynı içerikli satır yazılmaz ve `reloadFromDb` çağrılmaz; farklı satır yazılır ve `reloadFromDb` bir kez çağrılır; silinmiş gelen satır yerelde tombstone + kişisel alanlar temiz.
7. İlk eşitleme: (a) boş yerel → tam indirme, `initialSyncDone`; (b) dolu yerel → kendiliğinden başlamaz; `startInitialUpload` canlıları işaretler, silinmişleri işaretlemez; ret varsa `initialSyncDone` false.
8. Tetikleyiciler: anahtar kapalıyken hiçbir ağ çağrısı yok; kilitliyken yok; `initialSyncDone` false iken normal tur yok; yazımdan 5 sn sonra tek tur (sahte zamanlayıcı); tur sürerken gelen tetik tek ek tura katlanır.
9. Kural 5 koruması (K2'deki `supabaseImportGuard` testi) yeni dosyalarla geçer.
10. `canRestoreBackup()`: anahtar açık + oturum varken false; anahtar kapalıyken true.

## 8. PM doğrulaması (K4c ile birlikte, release APK, emülatörde)
K4b tek başına ekran getirmediği için cihaz doğrulaması K4c'de yapılır. K4b bitince PM: kod denetimi + `tsc` + `jest` + **anahtar kapalı release'in 1.0.17 verisi üstüne kurulumu** (v26 migration'ı gerçek veride; davranış bugünküyle aynı, veri yerinde). Push bundan sonra.

## 9. Alt görevler ve commit
- **K4b-1** v26 + `applyRowOps` işaretleri + `applyPulledRows` + `loadOrderIdIndex` + testler 1, 2, 6 (yerel kısımlar).
- **K4b-2** `src/remote/sync/mapping.ts` + testler 3, 4.
- **K4b-3** `engine.ts` + `syncCache` + `syncStore` + tetikleyiciler + ilk eşitleme + `canRestoreBackup` + testler 5–10.
Önek `Senkron K4b-1: …`, sonunda `Co-Authored-By` satırı. TASK.md'de yalnız kutu işaretlenir.

## 10. Rapor
Commit hash'leri; dosyalar; test sayısı (önce/sonra); eşlemede yorum gerektiren sütunlar; contract'tan sapma ve gerekçesi; PM'in K4c'de emülatörde özellikle bakması gereken noktalar.
