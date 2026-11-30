# Senkron — Sunucu Fonksiyonları (Faz 2, K4a) — Contract

**Tarih:** 2026-11-30 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (sahibi onayı 2026-11-30; kilitli sipariş korumasının sunucuda ertelenmesi de onaylandı).
**Kaynak:** vault `perde-app-faz2-tasarim.md` §2 (senkron kararları 1–7), §2.1 (gösterge, indirme kapsamı 8–14), §8 / §8.1 / §8.2 (bulut şeması, ilk yükleme), §1.3–§1.5 (yetki, görünürlük, fiyat), §6.8 (taşınabilirlik). Önceki turlar: `contracts/KIMLIK_SEMASI_CONTRACT.md` (K1), `contracts/BULUT_SEMASI_CONTRACT.md` (K3). Çelişkide vault kazanır.

K4 üçe bölündü: **K4a** (bu belge) sunucuda gönderim + çekme fonksiyonları; **K4b** tabletin yerel v26 geçişi + senkron modülü; **K4c** gösterge, ilk yükleme düğmesi, prova. K4a yalnız **`supabase/`** altında çalışır; `mobile/` ve landing'e dokunulmaz. Dev uzak projeye bağlanmaz, push etmez; yerel Supabase + `npx supabase@3.4.0` (yerelde `supabase start` postgrest imajını bulamazsa `-x` ile yalnız DB, K3 notu). Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

---

## 1. Kapsam

**Var:** satırların hangi işlemde yazıldığını tutan senkron imleci (`sync_txid`); tek gönderim fonksiyonu `sync_push`; çekme fonksiyonu `sync_pull` (ilk tam indirme + sonraki farklar); testler.

**Yok (bilinçli):**
- Tablet tarafı (K4b, K4c).
- Görünürlükten çıkan siparişin tabletten silinmesi (§2.1 madde 13, ertelendi).
- Çalışan izinleri (`permissions`), "Fiyatları görür" ayrımı → ilk çalışanla.
- **Kilitli sipariş korumasının sunucuda uygulanması** → ilk çalışanla. Gerekçe: kilidi açma yetkisi yöneticide; pilot tek kişi ve yönetici. Bugün tablet kilidi yerelde uyguluyor; sunucu yöneticinin değişikliğini kabul eder. (Sahibi onayladı, 2026-11-30.)
- Sayfalama: tam indirme tek cevapta. Tetik: firmada 2000 sipariş (§2.1 madde 12).

## 2. Senkron imleci — `sync_txid` (K3'teki K4 notunun çözümü)

**Sorun (K3 §2 notu):** `row_version` işlem başında alınır, işlem sonra commit olur; daha küçük numaralı bir satır daha geç görünebilir ve "son gördüğümden büyük" diye çeken onu kaçırır.

**Çözüm:** her senkron tablosuna `sync_txid xid8 not null` eklenir; `app.stamp_row()` her insert/update'te `new.sync_txid := pg_current_xact_id()` yazar (mevcut satırlar migration'da doldurulur). Çekme imleci bir **xid8**'dir:
- Çekme anında `v_upper := pg_snapshot_xmin(pg_current_snapshot())` — bundan küçük her işlem bitmiştir (commit ya da iptal), bundan sonra o aralığa yeni satır girmez.
- Fark çekme: `sync_txid >= p_after and sync_txid < v_upper`. Yeni imleç `v_upper`.
- Böylece commit sırası ne olursa olsun satır kaçmaz; aynı satır en fazla iki kez gelebilir (tablet satırı `id` ile üstüne yazar, zararsız).
- `row_version` kalır (K3'te var; tabletin "sayacı gönderilenle aynı mı" kontrolüne değil, teşhise yarar). İndeks: her tabloda `(company_id, sync_txid)`.

## 3. `public.sync_push(p_payload jsonb) returns jsonb` — KİLİTLİ

`security definer`, `set search_path = ''`, yalnız `authenticated` çağırır. Tek işlem (fonksiyon çağrısı zaten tek işlem); §2.3.

### 3.1 Yük biçimi
```json
{
  "company_settings": { "name": "...", "address": "...", "logo": "...", ... },
  "tables": {
    "customers": [ { "id": "...", ...bütün sütunlar... } ],
    "orders": [ ... ], "rooms": [ ... ], ...
  }
}
```
- Satırlar tablonun bulut sütun adlarıyla (K3 §3). `company_id`, `updated_at`, `updated_by`, `row_version`, `sync_txid`, `created_by`, `assignee_id` **gelse de yok sayılır**, sunucu yazar.
- Tablo adları K3'teki 21 senkron tablosu (company_settings ayrı anahtar). Bilinmeyen tablo adı → bütün çağrı hata (`'Bilinmeyen tablo: …'`), hiçbir şey yazılmaz.
- Boş yük geçerli: hiçbir şey yazılmaz, `accepted`/`rejected` boş döner.

### 3.2 Çağrı düzeyi kontroller (biri tutmazsa hiçbir satır yazılmaz, istisna fırlatılır)
1. `app.current_company_id()` null → `'Hesap aktif değil'`.
2. `app.company_writable(firma)` false → `'Abonelik süresi dolmuş'` (bitişten sonraki 7 gün yazılabilir, K1).

### 3.3 Yazma sırası (ebeveyn önce, §2.3)
`company_settings` → `fabrics`, `pleat_types`, `product_variants`, `contract_clauses` → `fabric_prices`, `variant_prices` → `customers` → `orders` → `order_prices` → `rooms` → `windows` → `width_segments` → `product_layers` → `layer_prices` → `layer_addons` → `addon_prices` → `rustik_attachments` → `order_items` → `order_item_prices` → `order_payments` → `order_contracts`.

### 3.4 Satır düzeyi kurallar
Her satır kendi alt işleminde (`begin … exception … end` bloğu) yazılır: bir satır reddedilirse ya da kısıt hatası verirse yalnız o satır geri alınır, `rejected` listesine sebebiyle girer, kalan satırlar yazılmaya devam eder (§2.7: reddedilen sessizce silinmez, tablet gösterir). Reddedilen ebeveynin çocukları fk hatasıyla zaten reddedilir (`invalid`).

Yazma biçimi: `insert … on conflict (id) do update set <bütün iletilen sütunlar>`; **`id`, `company_id`, `order_id` mevcut satırda değişmez** (farklı gelirse `invalid`).

| Tablo grubu | Kural | Red sebebi |
|---|---|---|
| `company_settings` | yalnız `app.is_owner()`. Satır firma başına tek; `company_id` sunucudan. `name` boş/null gelirse **mevcut ad korunur** (§2.1 madde 14: tablette boşsa buluttaki kalır). | `permission` |
| Katalog: `fabrics`, `pleat_types`, `product_variants`, `contract_clauses`, `fabric_prices`, `variant_prices` | yalnız `app.is_owner()` (izin "Katalog ve ayarları düzenler"; çalışan yokken yönetici). Mevcut satır başka firmadaysa reddet. | `permission`, `invalid` |
| `customers` | yeni satır: `created_by := çağıran`. Mevcut satır: `app.my_customer(id)` değilse reddet. | `not_visible` |
| `orders` | yeni satır: `created_by := çağıran`, `assignee_id := çağıran`. Mevcut satır: `assignee_id` çağıran değilse reddet (devredilmiş sipariş, §2.7). `customer_id`'nin müşterisi çağıranın firmasında olmalı (bileşik fk zaten zorlar). | `not_assignee`, `invalid` |
| Sipariş altındakiler + sipariş fiyatları + `order_payments` + `order_contracts` | `app.my_order(order_id)` (aynı yükte az önce yazılmış sipariş de sayılır). | `not_assignee`, `invalid` |
| Her tablo | kısıt/fk/check hatası (ör. bilinmeyen ödeme türü, boş ad, logo > 256 KB) | `invalid` (+ `detail`: Postgres hata mesajı) |

Silme: `deleted = true` gelen satır yukarıdaki kurallarla yazılır; `purge_tombstone` (K3) kişisel alanları temizler. Sunucuda hiç olmayan bir satırın silinmiş hâli de yazılabilir (zararsız).

### 3.5 Dönüş
```json
{
  "accepted": [ { "table": "orders", "id": "…", "row_version": 123 } ],
  "rejected": [ { "table": "orders", "id": "…", "reason": "not_assignee", "detail": "…" } ],
  "server_now": "2026-11-30T14:32:00Z"
}
```
`company_settings` için `id` alanı `null`. `reason` değerleri yalnız: `permission`, `not_visible`, `not_assignee`, `invalid`.

### 3.6 Yeniden gönderim (idempotans)
Aynı yük iki kez gönderilirse ikinci çağrı aynı sonucu verir, kopya satır oluşmaz (`on conflict (id)`). Tablet büyük ilk yüklemeyi parçalara bölebilir (K4b kararı); sunucu parça sırasından bağımsızdır, yeter ki ebeveyn çocuktan önceki ya da aynı parçada olsun.

## 4. `public.sync_pull(p_after text default null) returns jsonb` — KİLİTLİ

`security invoker` (RLS zaten kimin neyi göreceğini belirler, K3 §4), `set search_path = ''`, yalnız `authenticated`. `p_after` xid8'in metin hâli (JSON'da büyük sayı güvenli taşınsın).

- `v_upper := pg_snapshot_xmin(pg_current_snapshot())`.
- **Tam indirme** (`p_after is null`): görünen bütün satırlar, **`deleted = false` olanlar** (§2.1 madde 12: silinmişler ilk indirmede gelmez) ve `sync_txid < v_upper`.
- **Fark** (`p_after` dolu): görünen satırlardan `sync_txid >= p_after::xid8 and sync_txid < v_upper`, **silinmişler dahil** (tablet yerel kopyayı siler).
- `company_settings`: tek satır, her çekmede değişmişse (`sync_txid` aralıkta) gelir; tam indirmede her zaman.
- `order_number_counters` gelmez.
- Dönüş:
```json
{
  "cursor": "<v_upper metin>",
  "server_now": "…",
  "company_settings": { … } | null,
  "tables": { "customers": [ … ], "orders": [ … ], … }
}
```
Satırlar bütün sütunlarıyla (`company_id`, `updated_by`, `row_version`, `created_by`, `assignee_id` dahil; tablet ihtiyacına göre kullanır). Boş tablo `[]` döner, anahtar eksik olmaz.

## 5. İzinler
- `sync_push`: `revoke … from public, anon, authenticated` → `grant execute … to authenticated`.
- `sync_pull`: aynı. Invoker olduğu için tablolardaki mevcut `select` grant'leri + RLS yeter; yeni grant yok.
- Yeni tablo yok; K1'in iki koruma testi (her tabloda RLS açık, `anon` execute yok) geçmeye devam eder.

## 6. Klasör
```
supabase/
  migrations/<timestamp>_sync_functions.sql
  tests/sync.test.sql
  README.md   (iki fonksiyon bir paragraf)
```
K1 ve K3 migration'ları değiştirilmez.

## 7. Testler (pgTAP) — hepsi zorunlu

Test verisi K3 fixture'ı deseninde: firma A (`a_owner`, aktif `a_staff`), firma B (`b_owner`). Çağrılar taklitle (`set local role authenticated` + `request.jwt.claims`).

1. **İlk yükleme benzetimi:** `a_owner` tek çağrıda 1 firma ayarı + katalog + 2 müşteri + 2 sipariş (no 1 ve 41) + altlarının hepsi + fiyatları gönderir → hepsi `accepted`, tablo tablo sayım doğru; siparişlerde `created_by = assignee_id = a_owner`; `reserve_order_numbers()` → 42–51.
2. **İdempotans:** aynı yük ikinci kez → kopya yok, sayılar aynı, `rejected` boş.
3. **Sunucu alanları yok sayılır:** yükte sahte `company_id` (B'nin), `created_by`, `assignee_id`, `row_version` → sunucu değerleri yazılır.
4. **Firma adı:** `name` null/boş gelirse mevcut ad korunur; dolu gelirse güncellenir.
5. **Çalışan katalog yazamaz:** `a_staff`'ın katalog ve `company_settings` satırları `permission` ile reddedilir; aynı çağrıdaki kendi siparişi kabul edilir.
6. **Devredilmiş sipariş:** `a_owner`'ın siparişi (postgres ile) `a_staff`'a devredilir; `a_owner`'ın o siparişe ve odasına gönderdiği güncelleme `not_assignee`; başka siparişi kabul edilir (kısmi kabul, hepsi-ya-hiçbiri değil).
7. **Başka firma:** `b_owner`, A'nın mevcut sipariş/müşteri `id`'sine yazmaya çalışır → `not_assignee`/`not_visible` (ya da `invalid`); A'nın satırı değişmez.
8. **Kısıt hatası tek satırı düşürür:** bilinmeyen ödeme türü (`method = 'cek'`) olan ödeme `invalid` + detail; aynı yükteki diğer satırlar yazılır. Reddedilen ebeveynin çocuğu da `invalid`.
9. **`order_id` değiştirilemez:** mevcut odanın `order_id`'si başka siparişle gelirse `invalid`.
10. **Silme:** `deleted = true` gelen müşteri yazılır ve `name = ''`, `phone = null` (K3 purge).
11. **Çağrı düzeyi:** pasif üye → `'Hesap aktif değil'`, süresi 8+ gün geçmiş firma → `'Abonelik süresi dolmuş'`, ikisinde de hiçbir satır yazılmaz; bilinmeyen tablo adı → hata, hiçbir şey yazılmaz.
12. **Çekme — tam:** `a_owner` `sync_pull(null)` → yalnız kendi siparişleri ve altları, katalog, firma ayarı; silinmiş satır yok; B'nin hiçbir şeyi yok; `a_staff`'ın siparişi yok.
13. **Çekme — fark:** tam çekmeden dönen `cursor` ile hemen tekrar çekme → bütün tablolar boş; bir satır güncellenip silinince → ikisi de gelir (silinmiş dahil); yeni `cursor` öncekinden büyük ya da eşit.
14. **İmleç güvenliği:** aynı test işleminde ekleme yapılıp henüz bitmemiş bir işlemin satırı imleçten önce sayılmaz: `sync_pull` dönüşündeki `cursor`, test işleminin kendi `pg_current_xact_id()`'sinden büyük olmamalı (açık işlem xmin'i tutar). *(pgTAP tek işlemde koştuğu için eşzamanlılık burada tam benzetilemez; bu sınır testi yeterli — dev yorumunu rapora yazar.)*
15. **İzin:** `anon` iki fonksiyonu çağıramaz; K1 + K3 testlerinin tamamı hâlâ geçer.

## 8. Doğrulama ve uzağa uygulama
**Dev (yerelde):** `supabase db reset` hatasız → `supabase test db` tamamı (K1 + K3 + K4a) geçer. Commit, push yok.
**PM + sahibi:** migration'ı okur → `db push --remote --agent no --yes` → SQL Editor'da fonksiyonların ve `sync_txid` sütunlarının varlığı → push. Gerçek uçtan uca deneme K4c provasında (yedekle emülatör → deneme firması).

## 9. Taşınabilirlik (§6.8)
İki fonksiyon saf Postgres (plpgsql, jsonb, xid8, `pg_current_snapshot`). Supabase'e özgü yeni bağımlılık yok; `auth.uid()` yalnız `app.current_member_id()` içinde kalır. Kendi backend'e geçişte aynı fonksiyonlar HTTP uçlarının arkasında çağrılır.

## 10. Alt görevler ve commit
- **K4a-1** `sync_txid` sütunları + `stamp_row` güncellemesi + indeksler + `sync_pull` + testler 12–15.
- **K4a-2** `sync_push` + testler 1–11.
Önek `Senkron K4a-1: …`, sonunda `Co-Authored-By` satırı.

## 11. Rapor
Commit hash'leri; dosyalar; `supabase test db` özeti (K1 + K3 + K4a); test 14'ün nasıl kurulduğu; satır alt işlemlerinin (`exception` blokları) maliyeti hakkında gözlem (pilot ilk yükleme ~1100 satır); contract'tan sapma ve gerekçesi.
