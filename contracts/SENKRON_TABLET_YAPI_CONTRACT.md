# Senkron — Tablet Yapısı Bulutla Bire Bir (Faz 2, K4b2) — Contract

**Tarih:** 2026-11-30 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK — sahibi "devret" demeden dev başlamaz.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §8 madde 6 — **YİNE DEĞİŞTİ 2026-11-30 akşam (sahibi kararı): tablet bulutla bire bir yapıya geçer.** Gerekçe ve iş tanımı orada. Bulut sütunları: `supabase/migrations/20261130000000_cloud_schema.sql` (K3). K4b: `contracts/SENKRON_TABLET_CONTRACT.md` (bu tur onun eşleme kısmını sadeleştirir, motorunu değiştirmez). Çelişkide vault kazanır.

Yerel SQLite'ta fiyat sütunları ana tablolardan bulutla aynı adlı **fiyat tablolarına** taşınır ve sipariş altındaki tablolara **`order_id`** eklenir. **Ekranlar, domain tipleri, hesaplar, PDF değişmez** (fiyat sütunları yalnız `migrations.ts`, `rows.ts`, `remote/sync/mapping.ts`'te; domain `Pricing` vb. aynen kalır). Yalnız `mobile/` altında; `supabase/` ve landing'e dokunulmaz. Dev push etmez, emülatöre release kurmaz. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

---

## 1. Kapsam

**Var:** yerel v27 migration (6 fiyat tablosu + `order_id` sütunları + veri taşıma); `rows.ts` / `diff.ts` / `loadAll.ts` / `applyRowOps.ts` / `applyPulledRows` güncellemesi; `mapping.ts` sadeleşmesi; testler.

**Yok (bilinçli):**
- `shop_settings` sütun adları (`shop_name` → `name` …) değişmez; eşlemedeki ad çevirisi kalır (tek tablo, birkaç ad). Tablo adı da `shop_settings` kalır.
- `firm_id` yerelde kalır (kullanılmıyor, gönderilmiyor); `company_id`'ye çevrilmez.
- `fabrics.last_used_at` yerelde kalır, buluta gitmez (§8.1 madde 7).
- Perdecinin yeni revizeleri (görüşme sonrası ayrı tur).

## 2. Yerel v27

### 2.1 Yeni fiyat tabloları (bulut adları ve sütunlarıyla, K3 §3.3)

| Tablo | Sütunlar (ortak sütunlara ek) | Ana satır |
|---|---|---|
| `order_prices` | `order_id` (= `id`), `discount`, `discount_percent`, `discount_divisor` (CHECK > 1), `discount_includes_items` (0/1, NOT NULL DEFAULT 0), `deposit`, `deposit_method` | `orders` |
| `layer_prices` | `order_id`, `unit_price` | `product_layers` |
| `addon_prices` | `order_id`, `unit_price` | `layer_addons` |
| `order_item_prices` | `order_id`, `unit_price` | `order_items` |
| `fabric_prices` | `unit_price`, `price_updated_at` | `fabrics` |
| `variant_prices` | `unit_price` | `product_variants` |

Ortak sütunlar her yerel tablodaki gibi: `id TEXT PRIMARY KEY` (ana satırla aynı, `REFERENCES` ana tablo), `firm_id TEXT`, `updated_at TEXT NOT NULL`, `deleted` (0/1), `sync_pending`, `sync_rev`, `sync_changed_at` (K4b v26 ile aynı tanım). Fiyat sütunları `REAL`, boş = `NULL` (kural 1; `DEFAULT 0` yok).

### 2.2 `order_id` eklenen tablolar
`windows`, `width_segments`, `product_layers`, `layer_addons`, `rustik_attachments` — `order_id TEXT NOT NULL REFERENCES orders(id)`. (`rooms`, `order_items`, `order_payments`, `order_contracts`'ta zaten var.) İndeks `(order_id)`.

### 2.3 Taşıma (tek migration işlemi)
1. Fiyat tablolarına **bütün** ana satırlar için satır yazılır (silinmişler dahil; `deleted`, `updated_at`, `sync_pending`, `sync_rev`, `sync_changed_at` ana satırdan kopyalanır). Böylece her ana satırın tam bir fiyat satırı olur.
2. `order_id` zincirden doldurulur: `windows` ← `rooms.order_id`; `width_segments`, `product_layers` ← `windows`; `layer_addons`, `rustik_attachments` ← `product_layers`. Silinmiş satırlar da (fiziksel silme yok, zincir hep çözülür). Çözülemeyen satır varsa migration **hata verip geri sarılır** (sessiz NULL yok).
3. Ana tablolardan fiyat sütunları kaldırılır: `orders` (6 sütun), `product_layers.unit_price`, `layer_addons.unit_price`, `order_items.unit_price`, `fabrics.unit_price` + `price_updated_at`, `product_variants.unit_price`. CHECK kısıtı olan sütunlar (`discount_divisor`) `DROP COLUMN` ile düşmez: **önceki migration'lardaki tablo yeniden kurma desenini** izle (yeni tablo → kopyala → eskiyi sil → yeniden adlandır → indeksler).
4. `PRAGMA foreign_key_check` boş dönmeli (migration testinde kontrol edilir).

### 2.4 `migrationV27.test.ts` — gerçekçi fixture
v26 veritabanı (mevcut fixture desenleri + `testing/syncFixture.ts` uydurma veri; silinmiş satırlar ve kilitli sipariş dahil) → v27: satır sayıları tablo tablo eşit; her fiyat değeri yeni tablosunda aynı (null'lar null); `order_id` doğru; silinmiş satırların fiyat satırı da silinmiş; FK kontrolü temiz; v26 öncesi migration testleri hâlâ geçer. **Gerçek kişi verisi fixture'a girmez.**

## 3. Kalıcılık katmanı

- **`TableName`, `TABLE_COLUMNS`, satır tipleri:** 6 yeni tablo; ana tabloların listelerinden fiyat sütunları çıkar; `order_id` eklenen tablolarda sütun listesine girer.
- **`rows.ts`:** domain → satır fonksiyonları ana satırla birlikte fiyat satırını da üretir (`flattenOrder` / `flattenRoom` / katalog düzleştirmesi iki giriş ekler). `order_id` parametreleri zincir boyunca iletilir (`windowToRow(win, roomId, orderId)` vb.). Satır → domain fonksiyonları fiyatı fiyat satırından alır (fiyat satırı yoksa fiyat alanları `null`).
- **`diff.ts` `TABLE_ORDER`:** her fiyat tablosu ana tablosundan hemen sonra (FK). Tombstone'da ana satır silinince fiyat satırı da silinir (diff zaten girişin kaybolmasından çıkarır; testle doğrula).
- **`loadAll.ts`:** fiyat tabloları okunur, `id` ile ana satıra birleştirilir; ekrana giden domain nesneleri **bugünküyle bire bir aynı** olmalı.
- **`applyRowOps.ts` / `applyPulledRows`:** yeni tablolar aynı kapıdan geçer (işaretler K4b ile aynı); `TOMBSTONE_PURGE` fiyat tablolarına uygulanmaz (kişisel veri yok).
- **`syncState.ts`:** bekleyen satır okuma, sayaçlar ve `markLiveRowsPending` yeni tabloları kapsar; `pendingOrderCount` fiyat tablolarında `order_id` üzerinden sayar, katalog fiyatları `pendingSettings`'e girer.
- **Yedek (Yedek Al / Geri Yükle):** dosya `VACUUM INTO` olduğu için yapı kendiliğinden gider. **v26 yedeğinin v27 uygulamaya geri yüklenmesi** mevcut "eski sürüm yedeği geri yükleme" yolunda migration'dan geçmeli — bu yol bugün nasıl çalışıyorsa (`backup.ts`) aynen; testle doğrula.

## 4. Eşleme sadeleşir — `remote/sync/mapping.ts`

- Fiyat bölme/birleştirme **kalkar**; her yerel tablo aynı adlı bulut tablosuna gider.
- `orderIdIndex` parametresi ve `loadOrderIdIndex` artık gerekmez (yerelde `order_id` var) — kaldır; kullanan yerleri sadeleştir.
- Kalanlar: `0/1` ↔ boolean, JSON metin ↔ nesne, zaman damgası biçim eşitlemesi, `shop_settings` ↔ `company_settings` ad çevirisi, `fabrics.last_used_at`'ın gönderilmemesi ve çekmede korunması, gönderilmeyen yerel sütunlar (`firm_id`, `sync_*`, `updated_at`, `deleted`→`deleted` boolean).
- Gidiş-dönüş testleri 22 tabloya genişler (16 + 6).

## 5. Testler — hepsi zorunlu
1. `migrationV27` (§2.4).
2. `loadAll` sonrası domain eşitliği: v26 fixture'ından yüklenen domain ile v27'ye taşındıktan sonra yüklenen domain **derin eşit** (fiyatlar, iskonto, kapora, katalog fiyatları dahil).
3. Kalıcılık gidiş-dönüşü: domain → satırlar → domain, 6 fiyatlı yapı için (mevcut persistence testleri yeni tablolarla geçer).
4. Diff: fiyat değişince yalnız fiyat satırı upsert olur, ana satır olmaz; ölçü değişince yalnız ana satır; ana satır silinince fiyat satırı da tombstone.
5. Eşleme gidiş-dönüşü 22 tablo; `fabrics.last_used_at` gitmez ve korunur.
6. Yedek: v26 yedeği v27 uygulamada geri yüklenir, veri tam.
7. K4b testlerinin hepsi (motor, store, tetikleyiciler) yeni yapıyla geçer.

## 6. PM doğrulaması
- `tsc` temiz, `jest` tamamı.
- **Pilot yedeğinin kopyası üzerinde migration provası (PM, depo dışında):** `C:\Users\batuh\dev\perde-veri\` altındaki yedeğin **geçici kopyasına** v26 + v27 SQL'i uygulanır; tablo tablo sayım, fiyat toplamları (TL) önce/sonra eşit, `foreign_key_check` temiz. Gerçek veri depoya, teste, dev'e gitmez.
- Emülatörde anahtar kapalı release mevcut verinin üstüne: müşteri/sipariş/özet/PDF tutarları önceki sürümle **aynı** (aynı siparişte Sipariş Özeti ekranı önce/sonra karşılaştırılır).

## 7. Alt görevler ve commit
- **K4b2-1** v27 migration + `migrationV27.test.ts`.
- **K4b2-2** `rows.ts` / `diff.ts` / `loadAll.ts` / `applyRowOps` / `syncState` + testler 2–4, 6.
- **K4b2-3** `mapping.ts` sadeleşmesi + `loadOrderIdIndex` kaldırma + testler 5, 7.
Önek `Senkron K4b2-1: …`, sonunda `Co-Authored-By` satırı. TASK.md'de yalnız kutu işaretlenir.

## 8. Rapor
Commit hash'leri; dosyalar; test sayısı (önce/sonra); migration'ın tablo yeniden kurduğu tablolar; eşlemeden kalkan ve kalan dönüşümler; contract'tan sapma ve gerekçesi; PM'in pilot yedeği provasında bakması gereken noktalar (hangi sorgu hangi tabloyu doğrular).
