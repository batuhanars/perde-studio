# Bulut Veri Şeması (Faz 2, K3) — Contract

**Tarih:** 2026-11-30 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK — sahibi "devret" demeden dev başlamaz.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §8 (bulut şeması), §8.1 (v13–v25 farkı), §8.2 (K3 çerçevesi, 2026-11-30), §1.3–§1.5 (yetki, görünürlük, fiyat ayrımı), §2 (senkron), §6.8 (taşınabilirlik). K1: `contracts/KIMLIK_SEMASI_CONTRACT.md`, `supabase/migrations/20261127000000_identity.sql`. Yerel karşılık: SQLite v25 (`mobile/src/persistence/migrations.ts`). Çelişkide vault kazanır.

Tabletteki verinin bulutta duracağı tablolar. Yalnız **`supabase/`** altında çalışılır. **`mobile/` ve landing'e dokunulmaz** (K2 aynı anda `mobile/`de sürüyor). Dev uzak projeye bağlanmaz, push etmez; yerel Supabase (Docker) + `npx supabase@3.4.0`. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

---

## 1. Kapsam

**Var:** v25'in buluta giden 14 tablosu + 6 fiyat tablosu; `company_settings`'e firma ayarı alanları; her tabloda sunucunun yazdığı senkron alanları; okuma RLS'i; silinen satırda kişisel alan temizliği; sipariş numarası sayacı + blok RPC'si; pgTAP testleri.

**Yok (bilinçli):**
- **Yazma yolu.** `authenticated` hiçbir yeni tabloya insert/update/delete yapamaz (K1 deseni). Tabletten yazma, senkronun tek gönderim fonksiyonuyla K4'te gelir (§2.3). Testler satırları `postgres` rolüyle ekler.
- Çekme (pull) fonksiyonu, imleç mantığı → K4.
- `permissions` tablosu, "Fiyatları görür" izni → ilk çalışanla.
- `app_meta` (yalnız cihaz, §8.7) ve `fabrics.last_used_at` (cihazda kalır, §8.1.7).
- Tablet tarafı v26 geçişi → K4.

## 2. Ortak sütunlar — her senkron tablosunda

| sütun | tip | not |
|---|---|---|
| `id` | `uuid` pk | **varsayılan yok:** id cihazda üretilir. |
| `company_id` | `uuid not null` fk → `companies(id)` | |
| `deleted` | `boolean not null default false` | silme işareti; satır sunucuda kalır, silme öbür cihazlara bununla ulaşır (§8.2.3) |
| `updated_at` | `timestamptz not null default now()` | **sunucu yazar** |
| `updated_by` | `uuid` null, fk → `members(id)` | **sunucu yazar** (`app.current_member_id()`; `postgres` ile yazılınca `null`) |
| `row_version` | `bigint not null` | **sunucu yazar:** her insert/update'te `nextval('app.row_version_seq')`. Çekme imleci (K4). |

- Tek tetikleyici fonksiyon `app.stamp_row()` (`before insert or update`): `updated_at := now()`, `updated_by := app.current_member_id()`, `row_version := nextval(...)`. Gelen değerler ne olursa olsun ezilir (cihaz saati yok, §8.4).
- K1'in `company_settings_touch_updated_at` tetikleyicisi kaldırılır, yerine `app.stamp_row()` (yeni migration'da `drop trigger`; K1 migration'ı **değiştirilmez**).
- İndeks: her tabloda `(company_id, row_version)`.

**K4'e not (bu turda çözülmez, tasarımı bozmasın):** sıra numarası işlem başında alınır, işlem sonra commit olur. Daha küçük numaralı bir satır daha geç görünebilir; çekme "son gördüğüm numaradan büyük" derse onu kaçırır. K4 güvenli imleç kuracak (ör. açık işlemlerin altında kalan sınır). K3'te `row_version` yalnız tutarlı artan değer olarak yazılır.

## 3. Tablolar — KİLİTLİ

Tip kuralları (§8.5): para `numeric(12,2)`; ölçü, miktar, oran `numeric`; yerelde `INTEGER 0/1` olan alanlar `boolean`; JSON metinler `jsonb`; yerel ISO zaman → `timestamptz`; yerel `YYYY-MM-DD` → `date`. **Boş ölçü `NULL`** (kural 1); hiçbir ölçü/miktar sütununa `default 0` yazılmaz. Yereldeki `check` kısıtları aynen taşınır (liste değerleri, `> 0`, `>= 0`). Ortak sütunlar (§2) aşağıda tekrar yazılmadı.

**Sipariş zinciri bütünlüğü:** sipariş altındaki tablolar `order_id` taşır (§8.2). Tekrarlanan `order_id`'nin ebeveyninkiyle aynı olması **bileşik fk** ile zorlanır: ebeveynde `unique (order_id, id)`, çocukta `foreign key (order_id, <ebeveyn>_id) references <ebeveyn>(order_id, id)`. `orders`'ta `unique (company_id, id)`, `customers`'ta `unique (company_id, id)`; çocukların `company_id`'si `foreign key (company_id, order_id) references orders(company_id, id)` ile siparişe bağlanır. Böylece başka firmanın siparişine ya da başka siparişin penceresine bağlı satır yazılamaz.

### 3.1 Katalog ve ayarlar (firma geneli)

**`fabrics`:** `brand text not null`, `model text not null`, `color text`, `unit text not null` (`mt|m2|adet`), `category text not null default 'fabric'` (`fabric|mechanical|side_product|accessory|wallpaper`), `created_at timestamptz not null`, `archived_at timestamptz`. Fiyat → `fabric_prices`. `last_used_at` **yok**.

**`pleat_types`:** `sort_index int not null`, `name text not null`, `ratio numeric not null check (ratio > 0)`, `archived_at timestamptz`.

**`product_variants`:** `product_type text not null` (ProductType listesi, CLAUDE.md), `sort_index int not null`, `name text not null`, `unit text not null default 'm2'` (`mt|m2|adet`), `option_key text`, `archived_at timestamptz`. Fiyat → `variant_prices`.

**`contract_clauses`:** `sort_index int not null`, `text text not null`, `archived_at timestamptz`.

**`company_settings` (K1 tablosuna eklenir, §8.1.5):** `address text`, `tax_office text`, `tax_number text`, `logo text check (logo is null or length(logo) <= 262144)` (data URI metni; sınır §8.2.4), `fabric_allowance_cm numeric check (>= 0)`, `min_plise_m2 numeric check (> 0)`, `min_mechanical_m2 numeric check (> 0)`, `quantity_round_step numeric check (> 0)`, `ribbon_spacing_cm numeric check (> 0)`, `delivery_reminder_days int check (>= 0)`, `row_version bigint not null` (mevcut satırlar için migration doldurur). Hepsi null olabilir (eksik ayar işi engellemez, §1.9). `deleted` **yok** (firma başına tek satır). Yereldeki `shop_name`/`shop_phone` → mevcut `name`/`phone`.

### 3.2 Müşteri ve sipariş

**`customers`:** `name text not null`, `phone text`, `address text`, `created_at timestamptz not null`, `archived_at timestamptz`, `created_by uuid not null` fk → `members(id)`.

**`orders`:** `customer_id uuid not null`, fk `(company_id, customer_id)` → `customers(company_id, id)`; `number int not null check (number > 0)`, **`unique (company_id, number)`**; `status text not null` (`draft|measuring`); `order_date timestamptz not null` (yerelde tam zaman damgası); `delivery_date date`; `model_no text`; `note text`; `payment_terms text`; `archived_at timestamptz`; `locked_at timestamptz`; `created_by uuid not null` + `assignee_id uuid not null`, ikisi de fk → `members(id)`. Para alanları → `order_prices`. İndeks `(company_id, assignee_id)`.

**`rooms`:** `order_id`, `sort_index int not null`, `name text not null`.

**`windows`:** `order_id`, `room_id` (bileşik fk), `sort_index int not null`, `left_height numeric`, `right_height numeric`, `canvas_x numeric not null`, `canvas_y numeric not null`, `note text`.

**`width_segments`:** `order_id`, `window_id` (bileşik fk), `sort_index int not null`, `kind text not null` (`wall|glass`), `width numeric`, `note text`.

**`product_layers`:** `order_id`, `window_id` (bileşik fk), `sort_index int not null`, `type text not null` (ProductType), `side text` (`left|right`), `segment_id uuid` (bileşik fk `(order_id, segment_id)` → `width_segments(order_id, id)`), `width numeric`, `height numeric`, `note text`, `fabric_id uuid` fk → `fabrics(id)`, `pleat_type_id uuid` fk → `pleat_types(id)`, `variant_id uuid` fk → `product_variants(id)`, `quantity numeric`, `quantity_manual boolean not null default false`, `quantity_unit text` (`mt|m2|adet`), `chain_side text` (`left|right`), `included boolean not null default true`, `options jsonb`, `pair_id uuid`, `pair_part text` (`upper|lower|tul|stor`), `supply_status text not null default 'not_ordered'` (`not_ordered|ordered|in_production|in_shop`). Yereldeki üç tablo düzeyi `check` aynen (fon ↔ side; segment yalnız listelenen tiplerde; chain_side yalnız mekaniklerde). Fiyat → `layer_prices`.

**`layer_addons`:** `order_id`, `layer_id` (bileşik fk → `product_layers`), `sort_index int not null`, `name text not null`, `unit text not null`, `quantity numeric`, `source text not null` (`manual|drive|option|variant`), `supply_status` (yukarıdaki gibi). Fiyat → `addon_prices`.

**`rustik_attachments`:** `id` = bağlanan katmanın id'si, bileşik fk `(order_id, id)` → `product_layers`; `order_id`; `rustik_layer_id` bileşik fk → `product_layers`.

**`order_items`:** `order_id`, `sort_index int not null`, `name text not null`, `quantity numeric`, `unit text not null`, `supply_status`. Fiyat → `order_item_prices`.

**`order_payments`** (bütünüyle fiyat kuralı, §8.1.3): `order_id`, `paid_on date not null`, `amount numeric(12,2) not null check (amount > 0)`, `method text` (`cash|transfer|card`).

**`order_contracts`** (fiyat kuralı, §8.3): `order_id` **unique**, `snapshot jsonb not null`, `customer_signature jsonb`, `customer_signed_at timestamptz`, `seller_signature jsonb`, `seller_signed_at timestamptz`, `customer_national_id text`, `reopened_at timestamptz`.

### 3.3 Fiyat tabloları (§8.3, §8.1.1–2) — ana satırla aynı `id`

Her biri: `id` pk + fk → ana satır, `company_id`, ortak sütunlar; siparişe ait olanlarda ayrıca `order_id` (bileşik fk ile ana satıra).

| tablo | ana satır | alanlar |
|---|---|---|
| `fabric_prices` | `fabrics` | `unit_price numeric(12,2)`, `price_updated_at timestamptz` |
| `variant_prices` | `product_variants` | `unit_price numeric(12,2)` |
| `layer_prices` | `product_layers` | `unit_price numeric(12,2)` |
| `addon_prices` | `layer_addons` | `unit_price numeric(12,2)` |
| `order_item_prices` | `order_items` | `unit_price numeric(12,2)` |
| `order_prices` | `orders` | `discount numeric(12,2)`, `discount_percent numeric`, `discount_divisor numeric check (> 1)`, `discount_includes_items boolean not null default false`, `deposit numeric(12,2)`, `deposit_method text` (`cash|transfer|card`) |

Fiyat satırı yoksa ya da alan `null`sa "fiyat girilmemiş" demektir (yereldeki `null` ile aynı).

## 4. RLS — KİLİTLİ (§8.2.2)

Bütün tablolarda RLS açık, `force` yok (K1 gerekçesi). Yalnız `select` politikası; `anon` hiçbir şey.

Yardımcılar (`app`, `security definer`, `set search_path = ''`, `stable`):
- `app.my_order(p_order_id uuid) returns boolean` — sipariş çağıranın firmasında **ve** `assignee_id = app.current_member_id()`.
- `app.my_customer(p_customer_id uuid) returns boolean` — müşteri çağıranın firmasında **ve** (`created_by` = ben **ya da** sorumlusu ben olan en az bir siparişi var).

| tablo grubu | `authenticated` select |
|---|---|
| `fabrics`, `pleat_types`, `product_variants`, `contract_clauses`, `fabric_prices`, `variant_prices` | `company_id = app.current_company_id()` |
| `company_settings` | K1 politikası aynen |
| `customers` | `app.my_customer(id)` |
| `orders` | `company_id = app.current_company_id() and assignee_id = app.current_member_id()` |
| sipariş altındaki bütün tablolar + `layer_prices`, `addon_prices`, `order_item_prices`, `order_prices`, `order_payments`, `order_contracts` | `app.my_order(order_id)` |

Pasif üyede `app.current_company_id()` null döndüğü için hiçbir satır görünmez.

**Fiyat tabloları bugün siparişle aynı kuralla görünür;** "Fiyatları görür" izni gelince değişecek olan yalnız bu tabloların politikasıdır. Bu yüzden politika adları `<tablo>_select` ve fiyat tablolarında tek satırlık, yardımcıyla yazılır.

**Grant:** yeni tablolarda `revoke all … from anon, authenticated` → `grant select … to authenticated`. Insert/update/delete grant'i yok. Yeni fonksiyonlarda K1 §5.3 deseni (önce revoke, sonra yalnız gerekeni ver).

## 5. Silinen satırda temizlik (§8.1.4, §8.2.3)

`app.purge_tombstone()` tetikleyicisi (`before insert or update`, `stamp_row`'dan bağımsız): `new.deleted = true` ise aşağıdaki alanlar temizlenir. Yereldeki `TOMBSTONE_PURGE` (`mobile/src/persistence/applyRowOps.ts`) ile **bire bir**; `not null` metin → `''`, jsonb `not null` → `'{}'`, diğerleri → `null`.

| tablo | temizlenen |
|---|---|
| `order_contracts` | `snapshot` → `'{}'`, `customer_signature`, `customer_signed_at`, `seller_signature`, `seller_signed_at`, `customer_national_id`, `reopened_at` |
| `customers` | `name` → `''`, `phone`, `address` |
| `orders` | `note`, `payment_terms`, `model_no` |
| `rooms` | `name` → `''` |
| `windows`, `width_segments`, `product_layers` | `note` |
| `order_items` | `name` → `''` |

Silinen satır geri alınırsa (`deleted = false` ile yeniden yazılırsa) gönderim bütün sütunları yeniden yazar; tetikleyici canlı satıra dokunmaz.

## 6. Sipariş numarası (§8, §8.2.5)

- Tablo `order_number_counters`: `company_id uuid pk` fk → `companies`, `next_number int not null default 1 check (> 0)`. RLS açık, **hiçbir politika ve grant yok** (yalnız fonksiyonlar dokunur).
- Tetikleyici `orders` `after insert or update of number`: `next_number := greatest(next_number, new.number + 1)` (satır yoksa oluşturur). İlk yükleme 1–41'i yazınca sayaç kendiliğinden 42 olur; ayrı bir "sayacı ayarla" adımı yok.
- RPC **`public.reserve_order_numbers(p_count int default 10) returns table (first_number int, last_number int)`** — yalnız `authenticated`, `security definer`:
  - aktif üye değilse hata `'Hesap aktif değil'`; `app.company_writable(firma)` false ise hata `'Abonelik süresi dolmuş'`;
  - `p_count` 1–50 dışında hata;
  - sayaç satırını kilitleyerek (`for update` ya da tek `update … returning`) `[next_number, next_number + p_count - 1]` döner ve `next_number`'ı ilerletir. Eşzamanlı iki çağrı çakışan blok alamaz.
- Kullanılmayan numara geri verilmez (§8: boşluk kabul).

## 7. Klasör ve migration

```
supabase/
  migrations/<timestamp>_cloud_schema.sql     (gerekirse birkaç dosya: tables, rls, functions)
  tests/cloud_schema.test.sql                 (gerekirse bölünebilir)
  admin/                                      yeni dosya yok
  README.md                                   tablo listesi bir paragraf eklenir
```

K1 migration'ı değiştirilmez; her şey yeni migration'da. `supabase db reset` sıfırdan K1 + K3'ü hatasız kurmalı.

## 8. Testler (pgTAP) — hepsi zorunlu

Test verisi: firma A'da yönetici `a_owner` ve aktif `staff` `a_staff`; firma B'de yönetici `b_owner`. A'da iki müşteri, iki sipariş (biri `a_owner`'ın, biri `a_staff`'ın sorumluluğunda), her siparişte oda → pencere → segment → katman → aksesuar + kalem + ödeme + sözleşme + bütün fiyat satırları. Satırlar `postgres` rolüyle eklenir; taklit K1'deki gibi.

1. **Firma ayrımı:** `a_owner` B'nin hiçbir tablosundan satır görmez; `b_owner` A'nınkinden görmez (her tablo için).
2. **Sorumlu kuralı:** `a_owner` yalnız kendi siparişini ve altındaki bütün tabloları görür; `a_staff`'ınkini görmez. Tersi de.
3. **Müşteri kuralı:** başkasının açtığı müşteri, sorumlusu ben olan siparişi varsa görünür; yoksa görünmez; kendi açtığım siparişsiz müşteri görünür.
4. **Katalog:** iki üye de firmanın kataloğunu, pile türlerini, varyantlarını, sözleşme maddelerini ve katalog fiyatlarını görür.
5. **Fiyat tabloları** sipariş ile aynı kuralla görünür (`layer_prices` … `order_contracts`).
6. **Pasif üye** hiçbir tablodan satır görmez; `anon` hiçbir tablodan satır görmez.
7. **Yazma yok:** `authenticated` hiçbir yeni tabloya insert/update/delete yapamaz.
8. **Sunucu alanları:** `postgres` ile eski `updated_at` ve sahte `row_version` verilerek eklenen satırda ikisi de sunucu değeriyle ezilir; update'te `row_version` büyür; `updated_by` taklit edilen üyede o üye. *(Not: yazma grant'i olmadığından `updated_by`'ı üye olarak görmek için test, tetikleyiciyi `set local request.jwt.claims` ile `postgres` rolünde çalıştırır; yol dev'in, raporda açıklanır.)*
9. **Zincir bütünlüğü:** başka siparişin odasına bağlı pencere; başka firmanın siparişine bağlı oda; başka firmanın müşterisine bağlı sipariş; ana satırla farklı `order_id`'li fiyat satırı — dördü de fk hatası verir.
10. **Silme temizliği:** §5'teki her tabloda `deleted = true` güncellemesi listedeki alanları temizler, listede olmayanlara dokunmaz; canlı satıra dokunmaz.
11. **Numara:** 1–41 eklenince `reserve_order_numbers()` → 42–51, ikinci çağrı 52–61; `p_count = 0` ve `51` hata; aynı firmada `number` tekrarı hata, farklı firmada serbest; süresi dolmuş firmada (`subscription_ends_on` 9 gün önce) hata; `anon` çağıramaz.
12. **Boş ölçü:** ölçü ve miktar sütunlarında varsayılan yok (katalogdan `column_default` sorgusu: `width`, `height`, `left_height`, `right_height`, `quantity`, `unit_price`, `amount` … hepsi null varsayılanlı).
13. **Logo sınırı:** 262144 karakter geçer, 262145 hata.
14. K1'in iki koruma testi (her tabloda RLS açık; `anon`'un execute'u yok) yeni tablolar ve fonksiyonlarla da geçer; K1 testlerinin tamamı hâlâ geçer.

## 9. Doğrulama ve uzağa uygulama

**Dev (yerelde):** `supabase start` → `supabase db reset` hatasız → `supabase test db` tamamı geçer (K1 + K3). Commit, push yok.

**PM + sahibi (dev bittikten sonra):** migration'ı okur → uzağa `db push --remote --agent no` → SQL Editor'da iki firmalı görünürlük denetimi (deneme firmaları K1'den duruyor) → push.

## 10. Taşınabilirlik (§6.8)

Yeni Supabase'e özgü bağımlılık yok: `auth.uid()` hâlâ yalnız `app.current_member_id()` içinde. Edge Functions, Realtime, Storage yok. İş kuralları SQL kısıtlarında ve bu belgede.

## 11. Alt görevler ve commit

- **K3a** tablolar + fiyat tabloları + `company_settings` alanları + bileşik fk'ler + `stamp_row` + `purge_tombstone` + testler 7–10, 12–14.
- **K3b** RLS + yardımcılar + numara sayacı ve RPC + testler 1–6, 11.

Önek `Bulut K3a: …` / `Bulut K3b: …`, sonunda `Co-Authored-By` satırı. Satır sonlarını koru. `.env`, anahtar commit'lenmez.

## 12. Rapor

Commit hash'leri; oluşan dosyalar; `supabase test db` özeti (K1 + K3 test sayısı); test 8'deki `updated_by` yolunun nasıl kurulduğu; contract'tan sapma ve gerekçesi; tip eşlemede yorum gerektiren yer (ör. yerelde boş metin olup bulutta `not null` olan alan).
