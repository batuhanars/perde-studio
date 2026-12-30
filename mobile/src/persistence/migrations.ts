import type { Db } from '@shared/persistence/db';
import { completeLegacyLocks } from './legacyLocks';

/**
 * v1 şema (contract §3, birebir). Ölçü kolonlarında `NOT NULL` ve `DEFAULT 0`
 * YOK: boş ölçü `NULL`'dur (CLAUDE.md kural 1). `ON DELETE CASCADE` yok:
 * hiçbir satır gerçekten silinmez (K5).
 */
const SCHEMA_V1 = `
CREATE TABLE customers (
  id          TEXT PRIMARY KEY NOT NULL,
  firm_id     TEXT,
  name        TEXT NOT NULL,
  phone       TEXT,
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
  number        INTEGER NOT NULL,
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
  left_height  REAL,
  right_height REAL,
  canvas_x     REAL NOT NULL,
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
  width      REAL,
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE TABLE product_layers (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  sort_index INTEGER NOT NULL,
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
`;

/**
 * v2 (F1-11 contract §3): `app_meta`. Domain DEĞİL: store'da durmaz, fark
 * üzerinden yazılmaz, `firm_id`/`updated_at`/`deleted` yok. Yalnız
 * `persistence/backup.ts` okur ve yazar.
 */
const SCHEMA_V2 = `
CREATE TABLE app_meta (
  key   TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
`;

/**
 * v3 (Fiyat contract §3): kumaş kataloğu, pile türleri, dükkân ayarı ve
 * `product_layers`ın fiyat kolonları + `guneslik` tipi. SQLite `CHECK`'i
 * `ALTER` ile değiştiremez: `product_layers` yeniden kurulur (yeni tablo →
 * eski satırlar kopyalanır → eskisi düşer → yeni adlandırılır → index). Hiçbir
 * tablo `product_layers`a referans vermez, `foreign_keys` açık kalabilir. Eski
 * kolonlar ve sırası aynen; yeni kolonlar sona eklenir, eski satırlarda
 * `NULL`/`0`. Boş fiyat `NULL`dur (kural 1).
 */
const SCHEMA_V3 = `
CREATE TABLE fabrics (
  id               TEXT PRIMARY KEY NOT NULL,
  firm_id          TEXT,
  brand            TEXT NOT NULL,
  model            TEXT NOT NULL,
  color            TEXT,
  unit             TEXT NOT NULL CHECK (unit IN ('mt', 'm2', 'adet')),
  unit_price       REAL,
  price_updated_at TEXT,
  last_used_at     TEXT,
  created_at       TEXT NOT NULL,
  archived_at      TEXT,
  updated_at       TEXT NOT NULL,
  deleted          INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE TABLE pleat_types (
  id          TEXT PRIMARY KEY NOT NULL,
  firm_id     TEXT,
  sort_index  INTEGER NOT NULL,
  name        TEXT NOT NULL,
  ratio       REAL NOT NULL CHECK (ratio > 0),
  archived_at TEXT,
  updated_at  TEXT NOT NULL,
  deleted     INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

-- Tek satır, id = 'shop'.
CREATE TABLE shop_settings (
  id                  TEXT PRIMARY KEY NOT NULL,
  firm_id             TEXT,
  fabric_allowance_cm REAL CHECK (fabric_allowance_cm >= 0),
  updated_at          TEXT NOT NULL,
  deleted             INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE TABLE product_layers_new (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  sort_index INTEGER NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('tul', 'fon', 'guneslik', 'stor', 'jaluzi', 'plise')),
  side       TEXT CHECK (side IN ('left', 'right')),
  has_rustik INTEGER CHECK (has_rustik IN (0, 1)),
  segment_id TEXT REFERENCES width_segments(id),
  width      REAL,
  height     REAL,
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  fabric_id       TEXT REFERENCES fabrics(id),
  pleat_type_id   TEXT REFERENCES pleat_types(id),
  quantity        REAL,
  quantity_manual INTEGER NOT NULL DEFAULT 0 CHECK (quantity_manual IN (0, 1)),
  unit_price      REAL,
  CHECK ((type = 'fon') = (side IS NOT NULL)),
  CHECK ((type = 'fon') = (has_rustik IS NOT NULL)),
  CHECK (type IN ('stor', 'jaluzi', 'plise') OR segment_id IS NULL)
);

INSERT INTO product_layers_new
  (id, firm_id, window_id, sort_index, type, side, has_rustik, segment_id, width, height, note, updated_at, deleted)
SELECT
  id, firm_id, window_id, sort_index, type, side, has_rustik, segment_id, width, height, note, updated_at, deleted
FROM product_layers;

DROP TABLE product_layers;
ALTER TABLE product_layers_new RENAME TO product_layers;
CREATE INDEX idx_product_layers_window ON product_layers(window_id);
`;

/**
 * v4 (Sipariş Özeti contract §3): `orders.discount` / `orders.deposit` (TL,
 * `NULL` = girilmedi, kural 1) ve oda dışı kalemler için `order_items`
 * (aksesuar, korniş). Mevcut siparişler iki yeni kolonda `NULL` alır.
 */
const SCHEMA_V4 = `
ALTER TABLE orders ADD COLUMN discount REAL;
ALTER TABLE orders ADD COLUMN deposit REAL;

CREATE TABLE order_items (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  order_id   TEXT NOT NULL REFERENCES orders(id),
  sort_index INTEGER NOT NULL,
  name       TEXT NOT NULL,
  quantity   REAL,
  unit       TEXT NOT NULL CHECK (unit IN ('mt', 'm2', 'adet')),
  unit_price REAL,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE INDEX idx_order_items_order ON order_items(order_id);
`;

/**
 * v5 (Siparişi Kilitle contract §3): `orders.locked_at` (`NULL` = açık, dolu =
 * kilitlendiği an, ISO). Mevcut siparişler açık kalır.
 */
const SCHEMA_V5 = `
ALTER TABLE orders ADD COLUMN locked_at TEXT;
`;

/**
 * v6 (PDF Belge contract §3): firma bilgisi, belge başlığına basılır. `NULL` =
 * girilmedi (kural 1); mevcut ayar satırı üç kolonda `NULL` alır.
 */
const SCHEMA_V6 = `
ALTER TABLE shop_settings ADD COLUMN shop_name TEXT;
ALTER TABLE shop_settings ADD COLUMN shop_address TEXT;
ALTER TABLE shop_settings ADD COLUMN shop_phone TEXT;
`;

/**
 * v7 (Sözleşme + İmza contract §3): sözleşme maddeleri. Silme `archived_at`
 * (pile türleriyle aynı desen). Mevcut veriye dokunmaz, tablo boş başlar.
 */
const SCHEMA_V7 = `
CREATE TABLE contract_clauses (
  id          TEXT PRIMARY KEY NOT NULL,
  firm_id     TEXT,
  sort_index  INTEGER NOT NULL,
  text        TEXT NOT NULL,
  archived_at TEXT,
  updated_at  TEXT NOT NULL,
  deleted     INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);
`;

/**
 * v8 (Sözleşme + İmza contract §3): siparişin sözleşme kaydı (anlık görüntü +
 * iki imza). Sipariş başına en çok bir satır. `id` = sipariş kimliği (genel satır
 * yazıcısı `id` ile eşler); `order_id` ayrıca FK + UNIQUE (cascade yok, silme
 * store farkından). Kilit açılınca satır tombstone olur, yeniden imzada diriltilir.
 * İmza sütunları imza JSON'u (yalnız çizgi şekli, S-b), zamanlar ISO.
 */
const SCHEMA_V8 = `
CREATE TABLE order_contracts (
  id                 TEXT PRIMARY KEY NOT NULL,
  firm_id            TEXT,
  order_id           TEXT NOT NULL UNIQUE REFERENCES orders(id),
  snapshot           TEXT NOT NULL,
  customer_signature TEXT,
  customer_signed_at TEXT,
  seller_signature   TEXT,
  seller_signed_at   TEXT,
  updated_at         TEXT NOT NULL,
  deleted            INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);
`;

/**
 * v9 (Logo contract §1/3): firma logosu, `data:image/png;base64,...` ya da
 * `NULL` (yok). Veritabanı içinde durur ki yedek/geri yükleme logoyu da taşısın.
 * (Contract v8 demişti; v8 sözleşme kaydı turuna gitmişti, logo v9 oldu.)
 */
const SCHEMA_V9 = `
ALTER TABLE shop_settings ADD COLUMN shop_logo TEXT;
`;

/**
 * v10 (Teslim Revize A, A-a): `orders.discount_percent` (iskonto yüzdesi,
 * `NULL` = yüzde girilmedi). Mevcut satırlarda `NULL` kalır; eski `discount`
 * (TL) sütununa dokunulmaz — tutar olarak girilmiş iskontolar tutar olarak
 * kalır. `discount` ile `discount_percent`ten en fazla biri dolu olur.
 */
const SCHEMA_V10 = `
ALTER TABLE orders ADD COLUMN discount_percent REAL;
`;

/**
 * v11 (Teslim Revize B, B-a): `product_layers` yeniden kurulur (v3 deseni).
 * Değişenler: `type`'a `rustik`; `has_rustik` sütunu ve iki CHECK'i kalkar;
 * `chain_side` (yalnız stor/jaluzi/plise) ve `included` (varsayılan 1) gelir.
 * Fon rustikleri dönüşür: canlı bir fonu `has_rustik = 1` olan her canlı
 * pencereye TEK rustik satırı (UUID v4 biçiminde id, ölçü ve fiyat `NULL`,
 * penceredeki son sıra). Silinmiş fonun rustiği sayılmaz. Hiçbir tablo
 * `product_layers`a referans vermez; `foreign_keys` açık kalabilir. Bütün eski
 * kolonlar (fiyat dahil) ve silinmiş satırlar aynen taşınır.
 */
const SCHEMA_V11 = `
CREATE TABLE product_layers_new (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  sort_index INTEGER NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('tul', 'fon', 'guneslik', 'rustik', 'stor', 'jaluzi', 'plise')),
  side       TEXT CHECK (side IN ('left', 'right')),
  segment_id TEXT REFERENCES width_segments(id),
  width      REAL,
  height     REAL,
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  fabric_id       TEXT REFERENCES fabrics(id),
  pleat_type_id   TEXT REFERENCES pleat_types(id),
  quantity        REAL,
  quantity_manual INTEGER NOT NULL DEFAULT 0 CHECK (quantity_manual IN (0, 1)),
  unit_price      REAL,
  chain_side      TEXT CHECK (chain_side IN ('left', 'right')),
  included        INTEGER NOT NULL DEFAULT 1 CHECK (included IN (0, 1)),
  CHECK ((type = 'fon') = (side IS NOT NULL)),
  CHECK (type IN ('stor', 'jaluzi', 'plise') OR segment_id IS NULL),
  CHECK (type IN ('stor', 'jaluzi', 'plise') OR chain_side IS NULL)
);

INSERT INTO product_layers_new
  (id, firm_id, window_id, sort_index, type, side, segment_id, width, height, note, updated_at, deleted,
   fabric_id, pleat_type_id, quantity, quantity_manual, unit_price)
SELECT
  id, firm_id, window_id, sort_index, type, side, segment_id, width, height, note, updated_at, deleted,
  fabric_id, pleat_type_id, quantity, quantity_manual, unit_price
FROM product_layers;

INSERT INTO product_layers_new
  (id, window_id, sort_index, type, quantity, quantity_manual, updated_at, deleted, included)
SELECT
  lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
  w.id,
  (SELECT MAX(l.sort_index) + 1 FROM product_layers l WHERE l.window_id = w.id),
  'rustik',
  -- Önerilen miktar (B1-b): uzunluk boş => pencere toplamı / 100 (suggestedQuantity, rustik). Silinmemiş
  -- parça en az bir ve hepsi dolu ise SUM(width) / 100, aksi halde NULL (totalWidth kuralı).
  CASE
    WHEN (SELECT COUNT(*) FROM width_segments s WHERE s.window_id = w.id AND s.deleted = 0) > 0
     AND (SELECT COUNT(*) FROM width_segments s WHERE s.window_id = w.id AND s.deleted = 0 AND s.width IS NULL) = 0
    THEN (SELECT SUM(s.width) FROM width_segments s WHERE s.window_id = w.id AND s.deleted = 0) / 100.0
    ELSE NULL
  END,
  0,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  0,
  1
FROM windows w
WHERE w.deleted = 0
  AND EXISTS (
    SELECT 1 FROM product_layers f
    WHERE f.window_id = w.id AND f.type = 'fon' AND f.has_rustik = 1 AND f.deleted = 0
  );

DROP TABLE product_layers;
ALTER TABLE product_layers_new RENAME TO product_layers;
CREATE INDEX idx_product_layers_window ON product_layers(window_id);
`;

/**
 * v12 (Teslim Revize H, H2 + H4): rustik ataması ve birimi.
 * - `rustik_attachments`: bir rustiğe asılan tül/fon. `id` = asılan katmanın kimliği
 *   (bir perde en çok bir rustikte, H2/3; tek `id` sütunu diff/upsert düzenini korur).
 *   Soft-delete sütunları diğer tablolar gibi. Mevcut rustiklerin ataması BOŞ:
 *   kime ait oldukları bilinmiyor, tahmin edilmez.
 * - `product_layers.quantity_unit` (`'mt' | 'adet'`, yalnız rustikte dolu). Mevcut
 *   rustikler `'mt'`; başka satırlara dokunulmaz, kilitli siparişlerin saklı miktarı
 *   da aynen kalır; kilitsiz siparişte yalnız uzunluğu boş otomatik rustiğin miktarı
 *   NULL olur (H3, aşağıda), elle miktarlar ve fiyat değişmez.
 */
const SCHEMA_V12 = `
ALTER TABLE product_layers ADD COLUMN quantity_unit TEXT CHECK (quantity_unit IN ('mt', 'adet'));
UPDATE product_layers SET quantity_unit = 'mt' WHERE type = 'rustik';

CREATE TABLE rustik_attachments (
  id              TEXT PRIMARY KEY NOT NULL REFERENCES product_layers(id),
  firm_id         TEXT,
  rustik_layer_id TEXT NOT NULL REFERENCES product_layers(id),
  updated_at      TEXT NOT NULL,
  deleted         INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);
CREATE INDEX idx_rustik_attachments_rustik ON rustik_attachments(rustik_layer_id);

-- H3: rustikte pencere toplamından ön değer kalktı. Uzunluğu boş, miktarı otomatik rustiğin saklı
-- miktarı (v11'in pencere toplamı / 100'ü) artık hiçbir girdiden türemiyor: NULL olur. Elle girilmiş miktar
-- ve fiyat değişmez. KİLİTLİ siparişe dokunulmaz (F1-8: kilitli siparişin saklı miktarı olduğu gibi kalır).
UPDATE product_layers SET quantity = NULL
WHERE type = 'rustik' AND quantity_manual = 0 AND width IS NULL AND quantity IS NOT NULL
  AND window_id IN (
    SELECT w.id FROM windows w
    JOIN rooms r ON r.id = w.room_id
    JOIN orders o ON o.id = r.order_id
    WHERE o.locked_at IS NULL
  );
`;

/**
 * v13 (Teslim J5 + J6):
 * - `orders.discount_includes_items` (0/1): iskonto aksesuarı da kapsar mı. Mevcut
 *   BÜTÜN siparişler (kilitli, imzalı dahil) `0` kalır: tutarları eski hesapla aynı.
 *   Yalnız bundan sonra açılan siparişler `1` doğar (uygulama yazar).
 * - `windows.canvas_y` x1,7: J6'da pencere gövdesi uzadı (kare); elle alt alta dizilmiş
 *   pencereler üst üste binmesin. `0` kalır (çarpım zaten 0), başka satıra dokunulmaz.
 */
const SCHEMA_V13 = `
ALTER TABLE orders ADD COLUMN discount_includes_items INTEGER NOT NULL DEFAULT 0 CHECK (discount_includes_items IN (0, 1));
UPDATE windows SET canvas_y = canvas_y * 1.7 WHERE canvas_y <> 0;
`;

/**
 * v14 (Teslim K1): katalog kaydı grubu (`fabrics.category`). Önce birimden tahmin
 * (adet -> aksesuar, m2 -> mekanik), sonra katmanlarda kullanıldığı yere göre
 * (rustik -> aksesuar, stor/jaluzi/plise -> mekanik, tul/fon/guneslik -> kumaş);
 * iki yerde kullanılan kayıtta kumaş kazanır (en son çalışan UPDATE). Arşivliler
 * de aynı işlemi görür. Hiçbiri eşleşmezse varsayılan `fabric` kalır.
 */
const SCHEMA_V14 = `
ALTER TABLE fabrics ADD COLUMN category TEXT NOT NULL DEFAULT 'fabric'
  CHECK (category IN ('fabric','mechanical','side_product','accessory','wallpaper'));
UPDATE fabrics SET category = 'accessory' WHERE unit = 'adet';
UPDATE fabrics SET category = 'mechanical' WHERE unit = 'm2';
UPDATE fabrics SET category = 'accessory'
  WHERE id IN (SELECT fabric_id FROM product_layers WHERE type = 'rustik' AND fabric_id IS NOT NULL);
UPDATE fabrics SET category = 'mechanical'
  WHERE id IN (SELECT fabric_id FROM product_layers WHERE type IN ('stor','jaluzi','plise') AND fabric_id IS NOT NULL);
UPDATE fabrics SET category = 'fabric'
  WHERE id IN (SELECT fabric_id FROM product_layers WHERE type IN ('tul','fon','guneslik') AND fabric_id IS NOT NULL);
`;

/**
 * v15 (Teslim Revize L1): `product_layers` yeniden kurulur (v11 deseni).
 * - `type`'a `dikey_stor`, `zebra`, `tul_stor`, `duvar_kagidi`; `segment_id` mekanik VE fon için serbest
 *   (Revize M'de orta fon); `chain_side` yalnız mekanik (altısı).
 * - Yeni sütunlar: `options` (JSON, `NULL` = seçim yok), `pair_id` + `pair_part` (bitişik bölme çifti, L3).
 *   Mevcut satırlarda üçü de `NULL`.
 * - Yeni tablo `layer_addons` (katmanın ek kalemleri, L6), boş başlar.
 * `rustik_attachments` (id ve rustik_layer_id) `product_layers`a bağlıdır. `DROP TABLE` örtük `DELETE`
 * yapar ve çocuk satır varken ertelenmiş FK sayacını artırır; yeni tablo aynı adla gelse de sayaç düşmez,
 * COMMIT "FOREIGN KEY constraint failed" ile patlar (ölçüldü: yalnız `defer_foreign_keys` YETMİYOR).
 * Bu yüzden atamalar önce geçici tabloya alınıp silinir, tablo yeniden kurulunca aynen geri konur
 * (`defer_foreign_keys` yine açık: işlem içinde kalan başka bir ihlal de commit'e ertelenir).
 * Bütün eski sütunlar (fiyat, `quantity_unit`, `included`, `chain_side` dahil) ve silinmiş satırlar aynen taşınır.
 */
const SCHEMA_V15 = `
PRAGMA defer_foreign_keys = ON;

CREATE TEMP TABLE rustik_attachments_keep AS SELECT * FROM rustik_attachments;
DELETE FROM rustik_attachments;

CREATE TABLE product_layers_new (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  sort_index INTEGER NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('tul', 'fon', 'guneslik', 'rustik', 'stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'duvar_kagidi')),
  side       TEXT CHECK (side IN ('left', 'right')),
  segment_id TEXT REFERENCES width_segments(id),
  width      REAL,
  height     REAL,
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  fabric_id       TEXT REFERENCES fabrics(id),
  pleat_type_id   TEXT REFERENCES pleat_types(id),
  quantity        REAL,
  quantity_manual INTEGER NOT NULL DEFAULT 0 CHECK (quantity_manual IN (0, 1)),
  unit_price      REAL,
  chain_side      TEXT CHECK (chain_side IN ('left', 'right')),
  included        INTEGER NOT NULL DEFAULT 1 CHECK (included IN (0, 1)),
  quantity_unit   TEXT CHECK (quantity_unit IN ('mt', 'adet')),
  options         TEXT,
  pair_id         TEXT,
  pair_part       TEXT CHECK (pair_part IN ('upper', 'lower', 'tul', 'stor')),
  CHECK ((type = 'fon') = (side IS NOT NULL)),
  CHECK (type IN ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'fon') OR segment_id IS NULL),
  CHECK (type IN ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise') OR chain_side IS NULL)
);

INSERT INTO product_layers_new
  (id, firm_id, window_id, sort_index, type, side, segment_id, width, height, note, updated_at, deleted,
   fabric_id, pleat_type_id, quantity, quantity_manual, unit_price, chain_side, included, quantity_unit)
SELECT
  id, firm_id, window_id, sort_index, type, side, segment_id, width, height, note, updated_at, deleted,
  fabric_id, pleat_type_id, quantity, quantity_manual, unit_price, chain_side, included, quantity_unit
FROM product_layers;

DROP TABLE product_layers;
ALTER TABLE product_layers_new RENAME TO product_layers;
CREATE INDEX idx_product_layers_window ON product_layers(window_id);

INSERT INTO rustik_attachments SELECT * FROM rustik_attachments_keep;
DROP TABLE rustik_attachments_keep;

CREATE TABLE layer_addons (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  layer_id   TEXT NOT NULL REFERENCES product_layers(id),
  sort_index INTEGER NOT NULL,
  name       TEXT NOT NULL,
  unit       TEXT NOT NULL CHECK (unit IN ('mt', 'm2', 'adet')),
  quantity   REAL,
  unit_price REAL,
  source     TEXT NOT NULL CHECK (source IN ('manual', 'drive')),
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);
CREATE INDEX idx_layer_addons_layer ON layer_addons(layer_id);
`;

/**
 * v16 (Teslim Revize P): vergi bilgisi (firma ayarı), sipariş başına ödeme şartları,
 * sözleşme kaydında müşteri TC'si ve "imzalar kalarak yeniden açıldı" zamanı.
 * Hepsi `NULL` doğar; boş metin saklanmaz.
 */
const SCHEMA_V16 = `
ALTER TABLE shop_settings ADD COLUMN shop_tax_office TEXT;
ALTER TABLE shop_settings ADD COLUMN shop_tax_number TEXT;
ALTER TABLE orders ADD COLUMN payment_terms TEXT;
ALTER TABLE order_contracts ADD COLUMN customer_national_id TEXT;
ALTER TABLE order_contracts ADD COLUMN reopened_at TEXT;
`;

/**
 * v17 (Teslim Revize R1): `product_layers.quantity_unit` CHECK'i `('mt', 'm2', 'adet')` olur (katalogda serbest
 * birim: kumaş ve mekanik kayıtta üç birim de seçilebilir). SQLite `CHECK`'i `ALTER` ile değiştiremez:
 * tablo v15'teki gibi yeniden kurulur. `rustik_attachments` VE `layer_addons` `product_layers`a bağlıdır; ikisi de
 * önce geçici tabloya alınıp silinir, tablo yeniden kurulunca aynen geri konur (gerekçe v15'te). Bütün sütunlar
 * (v15'in 23'ü), indeks ve silinmiş satırlar aynen taşınır; `quantity_unit` değerleri olduğu gibi kalır
 * (rustikte `mt`/`adet`, diğerlerinde `NULL`).
 */
const SCHEMA_V17 = `
PRAGMA defer_foreign_keys = ON;

CREATE TEMP TABLE rustik_attachments_keep AS SELECT * FROM rustik_attachments;
CREATE TEMP TABLE layer_addons_keep AS SELECT * FROM layer_addons;
DELETE FROM rustik_attachments;
DELETE FROM layer_addons;

CREATE TABLE product_layers_new (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  sort_index INTEGER NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('tul', 'fon', 'guneslik', 'rustik', 'stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'duvar_kagidi')),
  side       TEXT CHECK (side IN ('left', 'right')),
  segment_id TEXT REFERENCES width_segments(id),
  width      REAL,
  height     REAL,
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  fabric_id       TEXT REFERENCES fabrics(id),
  pleat_type_id   TEXT REFERENCES pleat_types(id),
  quantity        REAL,
  quantity_manual INTEGER NOT NULL DEFAULT 0 CHECK (quantity_manual IN (0, 1)),
  unit_price      REAL,
  chain_side      TEXT CHECK (chain_side IN ('left', 'right')),
  included        INTEGER NOT NULL DEFAULT 1 CHECK (included IN (0, 1)),
  quantity_unit   TEXT CHECK (quantity_unit IN ('mt', 'm2', 'adet')),
  options         TEXT,
  pair_id         TEXT,
  pair_part       TEXT CHECK (pair_part IN ('upper', 'lower', 'tul', 'stor')),
  CHECK ((type = 'fon') = (side IS NOT NULL)),
  CHECK (type IN ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'fon') OR segment_id IS NULL),
  CHECK (type IN ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise') OR chain_side IS NULL)
);

INSERT INTO product_layers_new
  (id, firm_id, window_id, sort_index, type, side, segment_id, width, height, note, updated_at, deleted,
   fabric_id, pleat_type_id, quantity, quantity_manual, unit_price, chain_side, included, quantity_unit,
   options, pair_id, pair_part)
SELECT
  id, firm_id, window_id, sort_index, type, side, segment_id, width, height, note, updated_at, deleted,
  fabric_id, pleat_type_id, quantity, quantity_manual, unit_price, chain_side, included, quantity_unit,
  options, pair_id, pair_part
FROM product_layers;

DROP TABLE product_layers;
ALTER TABLE product_layers_new RENAME TO product_layers;
CREATE INDEX idx_product_layers_window ON product_layers(window_id);

INSERT INTO rustik_attachments SELECT * FROM rustik_attachments_keep;
INSERT INTO layer_addons SELECT * FROM layer_addons_keep;
DROP TABLE rustik_attachments_keep;
DROP TABLE layer_addons_keep;
`;

/**
 * v18 (Teslim Revize S2): silinmiş (`deleted = 1`) satırlardaki kişisel veri temizlenir; tombstone yalnız kimlik
 * ve silinme bilgisini taşır (uygulama da artık silerken aynısını yapar, `applyRowOps` `TOMBSTONE_PURGE`).
 * Yalnız `deleted = 1` satırlara dokunur, canlı satır aynen kalır. Şema değişmez. `snapshot` ve `name`
 * `NOT NULL` olduğu için boş metne çekilir.
 */
const SCHEMA_V18 = `
UPDATE order_contracts SET snapshot = '', customer_signature = NULL, customer_signed_at = NULL,
  seller_signature = NULL, seller_signed_at = NULL, customer_national_id = NULL, reopened_at = NULL
WHERE deleted = 1;
UPDATE customers SET name = '', phone = NULL, address = NULL WHERE deleted = 1;
UPDATE orders SET note = NULL, payment_terms = NULL WHERE deleted = 1;
`;

/**
 * v19 (Teslim Revize V): miktar kuralları, perde türü, süs ek kalemleri, silinmiş serbest metin temizliği.
 * - `shop_settings`: üç miktar kuralı (plise minimum m², diğer mekanik minimum m², yuvarlama adımı). Üçü de
 *   `NULL` doğar (kural yok), girilirse `> 0`. Hazır değer yok.
 * - `product_variants` (perde türü: ad + birim fiyat), boş başlar, hazır kayıt yok. Silme `archived_at`
 *   (`pleat_types` deseni). `product_layers.variant_id` seçilen tür (`NULL` = yok); mevcut satırlar `NULL`.
 * - `layer_addons.source` CHECK'i `'option'` (seçenekten doğan süs kalemi) kabul eder. CHECK `ALTER` ile
 *   değişmediği için tablo yeniden kurulur (v15/v17 deseni). Hiçbir tablo `layer_addons`a bağlı değil,
 *   `product_layers`a yalnız bu tablo bağlı; satırlar ve indeks aynen taşınır.
 * - Silinmiş (`deleted = 1`) satırlardaki serbest metin temizlenir (v18'in devamı; `applyRowOps`
 *   `TOMBSTONE_PURGE` aynı eşlemeyi yazar). `NOT NULL` sütunlar boş metne çekilir. Canlı satıra dokunulmaz.
 */
const SCHEMA_V19 = `
ALTER TABLE shop_settings ADD COLUMN min_plise_m2 REAL CHECK (min_plise_m2 > 0);
ALTER TABLE shop_settings ADD COLUMN min_mechanical_m2 REAL CHECK (min_mechanical_m2 > 0);
ALTER TABLE shop_settings ADD COLUMN quantity_round_step REAL CHECK (quantity_round_step > 0);

CREATE TABLE product_variants (
  id           TEXT PRIMARY KEY NOT NULL,
  firm_id      TEXT,
  product_type TEXT NOT NULL,
  sort_index   INTEGER NOT NULL,
  name         TEXT NOT NULL,
  unit_price   REAL,
  archived_at  TEXT,
  updated_at   TEXT NOT NULL,
  deleted      INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

ALTER TABLE product_layers ADD COLUMN variant_id TEXT REFERENCES product_variants(id);

CREATE TABLE layer_addons_new (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  layer_id   TEXT NOT NULL REFERENCES product_layers(id),
  sort_index INTEGER NOT NULL,
  name       TEXT NOT NULL,
  unit       TEXT NOT NULL CHECK (unit IN ('mt', 'm2', 'adet')),
  quantity   REAL,
  unit_price REAL,
  source     TEXT NOT NULL CHECK (source IN ('manual', 'drive', 'option')),
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

INSERT INTO layer_addons_new (id, firm_id, layer_id, sort_index, name, unit, quantity, unit_price, source, updated_at, deleted)
SELECT id, firm_id, layer_id, sort_index, name, unit, quantity, unit_price, source, updated_at, deleted
FROM layer_addons;

DROP TABLE layer_addons;
ALTER TABLE layer_addons_new RENAME TO layer_addons;
CREATE INDEX idx_layer_addons_layer ON layer_addons(layer_id);

UPDATE rooms SET name = '' WHERE deleted = 1;
UPDATE windows SET note = NULL WHERE deleted = 1;
UPDATE width_segments SET note = NULL WHERE deleted = 1;
UPDATE product_layers SET note = NULL WHERE deleted = 1;
UPDATE order_items SET name = '' WHERE deleted = 1;
UPDATE orders SET model_no = NULL WHERE deleted = 1;
`;

/**
 * v20 (Teslim Revize AG): iskonto böleni, tür birimi, fiyatsız Kurdele kaleminin temizliği.
 * - `orders.discount_divisor`: iskonto böleni (`35.000 / 1,2`); `NULL` = bölen girilmedi, mevcut satırlar `NULL`.
 *   `discount`, `discount_percent`, `discount_divisor`tan en fazla biri dolu olur (uygulama kuralı).
 * - `product_variants.unit`: tür birimi; mevcut türler `m2` (fiyat o zamana kadar TL / m²ydi).
 * - Kurdele artık ek kalem değil: fiyatı girilmemiş `option` Kurdele kalemleri silinmiş (`deleted = 1`) sayılır.
 *   Fiyatlı kalem ve başka `option` kalemleri durur.
 */
const SCHEMA_V20 = `
ALTER TABLE orders ADD COLUMN discount_divisor REAL CHECK (discount_divisor > 1);
ALTER TABLE product_variants ADD COLUMN unit TEXT NOT NULL DEFAULT 'm2' CHECK (unit IN ('mt', 'm2', 'adet'));
UPDATE layer_addons SET deleted = 1 WHERE deleted = 0 AND source = 'option' AND name = 'Kurdele' AND unit_price IS NULL;
`;

/**
 * v21 (Teslim Revize AI): kurdele aralığı ayarı. `shop_settings.ribbon_spacing_cm`: jaluzide kurdele çizgisi aralığı (cm);
 * `NULL` = girilmedi (2 kurdele çizilir), girilirse `> 0`. Yalnız çizimi etkiler, fiyata girmez. Mevcut satır `NULL`.
 */
const SCHEMA_V21 = `
ALTER TABLE shop_settings ADD COLUMN ribbon_spacing_cm REAL CHECK (ribbon_spacing_cm > 0);
`;

/**
 * v22 (Teslim Revize AK): ürün durumu + teslim bildirimi günü.
 * - `product_layers`, `layer_addons`, `order_items`: `supply_status` (`not_ordered` / `ordered` / `in_production` / `in_shop`);
 *   mevcut satırlar `not_ordered`.
 * - `shop_settings.delivery_reminder_days`: teslim tarihinden kaç gün önce bildirim; `NULL` = ayar yok (bildirim kurulmaz).
 */
const SUPPLY_STATUS_COLUMN = `supply_status TEXT NOT NULL DEFAULT 'not_ordered' CHECK (supply_status IN ('not_ordered', 'ordered', 'in_production', 'in_shop'))`;
const SCHEMA_V22 = `
ALTER TABLE product_layers ADD COLUMN ${SUPPLY_STATUS_COLUMN};
ALTER TABLE layer_addons ADD COLUMN ${SUPPLY_STATUS_COLUMN};
ALTER TABLE order_items ADD COLUMN ${SUPPLY_STATUS_COLUMN};
ALTER TABLE shop_settings ADD COLUMN delivery_reminder_days INTEGER CHECK (delivery_reminder_days >= 0);
`;

/**
 * v23 (Teslim Revize AN): tür farkı (pizza modeli).
 * - `layer_addons.source` CHECK'i `'variant'` (tür farkı kalemi) kabul eder. CHECK `ALTER` ile değişmediği için tablo
 *   yeniden kurulur (v19 deseni; `supply_status` v22'den dahil); hiçbir tablo `layer_addons`a bağlı değil.
 * - `product_variants.option_key`: kod listesinden gelen türün anahtarı (plise: `PliseKind`); `NULL` = perdecinin serbest
 *   türü (jaluzi). Hazır satır eklenmez, perdeci birim/tutar girince oluşur.
 * - Sahibi kararı (2026-11-07): jaluzi türlerinin eski tam fiyatı artık fark anlamına geldiğinden boşaltılır
 *   (`unit_price = NULL`); ad ve birim kalır. Siparişlerdeki katmanlara dokunulmaz.
 */
const SCHEMA_V23 = `
ALTER TABLE product_variants ADD COLUMN option_key TEXT;
UPDATE product_variants SET unit_price = NULL WHERE product_type = 'jaluzi';

CREATE TABLE layer_addons_new (
  id            TEXT PRIMARY KEY NOT NULL,
  firm_id       TEXT,
  layer_id      TEXT NOT NULL REFERENCES product_layers(id),
  sort_index    INTEGER NOT NULL,
  name          TEXT NOT NULL,
  unit          TEXT NOT NULL CHECK (unit IN ('mt', 'm2', 'adet')),
  quantity      REAL,
  unit_price    REAL,
  source        TEXT NOT NULL CHECK (source IN ('manual', 'drive', 'option', 'variant')),
  updated_at    TEXT NOT NULL,
  deleted       INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  ${SUPPLY_STATUS_COLUMN}
);

INSERT INTO layer_addons_new (id, firm_id, layer_id, sort_index, name, unit, quantity, unit_price, source, updated_at, deleted, supply_status)
SELECT id, firm_id, layer_id, sort_index, name, unit, quantity, unit_price, source, updated_at, deleted, supply_status
FROM layer_addons;

DROP TABLE layer_addons;
ALTER TABLE layer_addons_new RENAME TO layer_addons;
CREATE INDEX idx_layer_addons_layer ON layer_addons(layer_id);
`;

/**
 * v24 (Teslim Revize AR): sonraki ödemeler. Kapora `orders.deposit`te kalır; kaporadan sonra alınan her tutar
 * ayrı satır (`order_payments`): tarih (`YYYY-MM-DD`) + tutar (> 0). Mevcut veriye dokunulmaz, tablo boş açılır;
 * ödemesiz eski siparişte Kalan = Genel Toplam − Kapora aynen kalır. Silme tombstone (`deleted = 1`).
 */
const SCHEMA_V24 = `
CREATE TABLE order_payments (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  order_id   TEXT NOT NULL REFERENCES orders(id),
  paid_on    TEXT NOT NULL,
  amount     REAL NOT NULL CHECK (amount > 0),
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);
CREATE INDEX idx_order_payments_order ON order_payments(order_id);
`;

/**
 * v25 (Teslim Revize AU): ödeme türü. Ödemede ve kaporada isteğe bağlı (`NULL` = türsüz; eski kayıtlar türsüz kalır).
 * Bilinçli olarak CHECK kısıtı YOK: yeni tür (çek/senet) migration'sız eklenebilsin. Geçerlilik domain'de
 * (`normalizePaymentMethod`): `cash`, `transfer`, `card` dışındaki her değer okunurken `null`'a düşer.
 */
const SCHEMA_V25 = `
ALTER TABLE order_payments ADD COLUMN method TEXT;
ALTER TABLE orders ADD COLUMN deposit_method TEXT;
`;

/**
 * v26 (Senkron K4b-1): senkron sütunları, 16 yerel tablonun hepsinde. `sync_pending` = buluta gönderilmeyi bekliyor,
 * `sync_rev` = satır her yazıldığında artan sayaç (gönderim sürerken yapılan düzeltme kaybolmasın), `sync_changed_at` =
 * ilk bekleyen değişikliğin zamanı. Veri dönüştürülmez: mevcut satırlar `sync_pending = 0` kalır, ilk yükleme
 * (K4b-3) canlı satırları kendisi işaretler.
 */
const SCHEMA_V26 = `
ALTER TABLE customers ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE customers ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN sync_changed_at TEXT;
ALTER TABLE orders ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE orders ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN sync_changed_at TEXT;
ALTER TABLE order_items ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE order_items ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_items ADD COLUMN sync_changed_at TEXT;
ALTER TABLE order_payments ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE order_payments ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_payments ADD COLUMN sync_changed_at TEXT;
ALTER TABLE order_contracts ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE order_contracts ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_contracts ADD COLUMN sync_changed_at TEXT;
ALTER TABLE rooms ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE rooms ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rooms ADD COLUMN sync_changed_at TEXT;
ALTER TABLE windows ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE windows ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE windows ADD COLUMN sync_changed_at TEXT;
ALTER TABLE width_segments ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE width_segments ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE width_segments ADD COLUMN sync_changed_at TEXT;
ALTER TABLE product_layers ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE product_layers ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_layers ADD COLUMN sync_changed_at TEXT;
ALTER TABLE rustik_attachments ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE rustik_attachments ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rustik_attachments ADD COLUMN sync_changed_at TEXT;
ALTER TABLE layer_addons ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE layer_addons ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE layer_addons ADD COLUMN sync_changed_at TEXT;
ALTER TABLE fabrics ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE fabrics ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE fabrics ADD COLUMN sync_changed_at TEXT;
ALTER TABLE pleat_types ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE pleat_types ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE pleat_types ADD COLUMN sync_changed_at TEXT;
ALTER TABLE product_variants ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE product_variants ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_variants ADD COLUMN sync_changed_at TEXT;
ALTER TABLE contract_clauses ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE contract_clauses ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE contract_clauses ADD COLUMN sync_changed_at TEXT;
ALTER TABLE shop_settings ADD COLUMN sync_pending INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1));
ALTER TABLE shop_settings ADD COLUMN sync_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shop_settings ADD COLUMN sync_changed_at TEXT;
`;

/**
 * v27 (Senkron K4b2): yerel yapı bulutla bire bir. Fiyat sütunları ana tablolardan bulutla aynı adlı altı fiyat
 * tablosuna taşınır; sipariş altındaki beş tabloya `order_id` eklenir. Veri aynen korunur.
 * - Fiyat tabloları: `order_prices` (iskonto + kapora), `layer_prices`, `addon_prices`, `order_item_prices`,
 *   `fabric_prices`, `variant_prices`. `id` ana satırınkiyle aynı; her ana satır (silinmişler dahil) için bir fiyat
 *   satırı yazılır, `deleted` / `updated_at` / `sync_*` ana satırdan kopyalanır. Boş fiyat `NULL`dur (DEFAULT 0 yok).
 * - `order_id` (`windows`, `width_segments`, `product_layers`, `layer_addons`, `rustik_attachments`) zincirden
 *   (`rooms.order_id`) doldurulur. `ALTER ... ADD COLUMN` NOT NULL + FK eklemeye izin vermediği için bu beş tablo
 *   yeniden kurulur (v15/v17 deseni: önce geçici tabloya alınır, çocuktan ebeveyne boşaltılıp düşürülür,
 *   ebeveynden çocuğa yeniden kurulup doldurulur). Geçici tablolar LEFT JOIN ile kurulur: zincir çözülemezse
 *   `order_id` NULL gelir, NOT NULL kısıtı migration'ı hata ile geri sarar (sessiz NULL yok).
 * - `orders`, `order_items`, `fabrics`, `product_variants`: fiyat sütunları `DROP COLUMN` ile düşer. `orders.discount_divisor`
 *   yalnız kendi sütun CHECK'ine sahip (hiçbir tablo CHECK'i ona bağlanmıyor), bu yüzden düşer; `orders`ı yeniden kurmak
 *   (bütün ağacı çocuklarıyla taşımak) gerekmedi.
 * - `fabrics.last_used_at` yerelde kalır (buluta gitmez).
 */
const PRICE_TABLE_TAIL = `
  updated_at      TEXT NOT NULL,
  deleted         INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  sync_pending    INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1)),
  sync_rev        INTEGER NOT NULL DEFAULT 0,
  sync_changed_at TEXT`;
const SYNC_COPY = 'updated_at, deleted, sync_pending, sync_rev, sync_changed_at';
const SCHEMA_V27 = `
PRAGMA defer_foreign_keys = ON;

CREATE TEMP TABLE keep_windows AS
  SELECT w.*, r.order_id AS order_id FROM windows w LEFT JOIN rooms r ON r.id = w.room_id;
CREATE TEMP TABLE keep_width_segments AS
  SELECT s.*, r.order_id AS order_id FROM width_segments s
  LEFT JOIN windows w ON w.id = s.window_id LEFT JOIN rooms r ON r.id = w.room_id;
CREATE TEMP TABLE keep_product_layers AS
  SELECT p.*, r.order_id AS order_id FROM product_layers p
  LEFT JOIN windows w ON w.id = p.window_id LEFT JOIN rooms r ON r.id = w.room_id;
CREATE TEMP TABLE keep_layer_addons AS
  SELECT a.*, r.order_id AS order_id FROM layer_addons a
  LEFT JOIN product_layers p ON p.id = a.layer_id LEFT JOIN windows w ON w.id = p.window_id LEFT JOIN rooms r ON r.id = w.room_id;
CREATE TEMP TABLE keep_rustik_attachments AS
  SELECT ra.*, r.order_id AS order_id FROM rustik_attachments ra
  LEFT JOIN product_layers p ON p.id = ra.rustik_layer_id LEFT JOIN windows w ON w.id = p.window_id LEFT JOIN rooms r ON r.id = w.room_id;

DELETE FROM layer_addons;
DELETE FROM rustik_attachments;
DELETE FROM product_layers;
DELETE FROM width_segments;
DELETE FROM windows;
DROP TABLE layer_addons;
DROP TABLE rustik_attachments;
DROP TABLE product_layers;
DROP TABLE width_segments;
DROP TABLE windows;

CREATE TABLE windows (
  id           TEXT PRIMARY KEY NOT NULL,
  firm_id      TEXT,
  room_id      TEXT NOT NULL REFERENCES rooms(id),
  order_id     TEXT NOT NULL REFERENCES orders(id),
  sort_index   INTEGER NOT NULL,
  left_height  REAL,
  right_height REAL,
  canvas_x     REAL NOT NULL,
  canvas_y     REAL NOT NULL,
  note         TEXT,
  updated_at   TEXT NOT NULL,
  deleted      INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  sync_pending    INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1)),
  sync_rev        INTEGER NOT NULL DEFAULT 0,
  sync_changed_at TEXT
);
CREATE INDEX idx_windows_room          ON windows(room_id);
CREATE INDEX idx_windows_order         ON windows(order_id);

CREATE TABLE width_segments (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  order_id   TEXT NOT NULL REFERENCES orders(id),
  sort_index INTEGER NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('wall', 'glass')),
  width      REAL,
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  sync_pending    INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1)),
  sync_rev        INTEGER NOT NULL DEFAULT 0,
  sync_changed_at TEXT
);
CREATE INDEX idx_width_segments_window ON width_segments(window_id);
CREATE INDEX idx_width_segments_order  ON width_segments(order_id);

CREATE TABLE product_layers (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  order_id   TEXT NOT NULL REFERENCES orders(id),
  sort_index INTEGER NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('tul', 'fon', 'guneslik', 'rustik', 'stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'duvar_kagidi')),
  side       TEXT CHECK (side IN ('left', 'right')),
  segment_id TEXT REFERENCES width_segments(id),
  width      REAL,
  height     REAL,
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  fabric_id       TEXT REFERENCES fabrics(id),
  pleat_type_id   TEXT REFERENCES pleat_types(id),
  quantity        REAL,
  quantity_manual INTEGER NOT NULL DEFAULT 0 CHECK (quantity_manual IN (0, 1)),
  chain_side      TEXT CHECK (chain_side IN ('left', 'right')),
  included        INTEGER NOT NULL DEFAULT 1 CHECK (included IN (0, 1)),
  quantity_unit   TEXT CHECK (quantity_unit IN ('mt', 'm2', 'adet')),
  options         TEXT,
  pair_id         TEXT,
  pair_part       TEXT CHECK (pair_part IN ('upper', 'lower', 'tul', 'stor')),
  variant_id      TEXT REFERENCES product_variants(id),
  supply_status   TEXT NOT NULL DEFAULT 'not_ordered' CHECK (supply_status IN ('not_ordered', 'ordered', 'in_production', 'in_shop')),
  sync_pending    INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1)),
  sync_rev        INTEGER NOT NULL DEFAULT 0,
  sync_changed_at TEXT,
  CHECK ((type = 'fon') = (side IS NOT NULL)),
  CHECK (type IN ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'fon') OR segment_id IS NULL),
  CHECK (type IN ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise') OR chain_side IS NULL)
);
CREATE INDEX idx_product_layers_window ON product_layers(window_id);
CREATE INDEX idx_product_layers_order  ON product_layers(order_id);

CREATE TABLE rustik_attachments (
  id              TEXT PRIMARY KEY NOT NULL REFERENCES product_layers(id),
  firm_id         TEXT,
  rustik_layer_id TEXT NOT NULL REFERENCES product_layers(id),
  order_id        TEXT NOT NULL REFERENCES orders(id),
  updated_at      TEXT NOT NULL,
  deleted         INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  sync_pending    INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1)),
  sync_rev        INTEGER NOT NULL DEFAULT 0,
  sync_changed_at TEXT
);
CREATE INDEX idx_rustik_attachments_rustik ON rustik_attachments(rustik_layer_id);
CREATE INDEX idx_rustik_attachments_order  ON rustik_attachments(order_id);

CREATE TABLE layer_addons (
  id            TEXT PRIMARY KEY NOT NULL,
  firm_id       TEXT,
  layer_id      TEXT NOT NULL REFERENCES product_layers(id),
  order_id      TEXT NOT NULL REFERENCES orders(id),
  sort_index    INTEGER NOT NULL,
  name          TEXT NOT NULL,
  unit          TEXT NOT NULL CHECK (unit IN ('mt', 'm2', 'adet')),
  quantity      REAL,
  source        TEXT NOT NULL CHECK (source IN ('manual', 'drive', 'option', 'variant')),
  updated_at    TEXT NOT NULL,
  deleted       INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  supply_status TEXT NOT NULL DEFAULT 'not_ordered' CHECK (supply_status IN ('not_ordered', 'ordered', 'in_production', 'in_shop')),
  sync_pending    INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1)),
  sync_rev        INTEGER NOT NULL DEFAULT 0,
  sync_changed_at TEXT
);
CREATE INDEX idx_layer_addons_layer ON layer_addons(layer_id);
CREATE INDEX idx_layer_addons_order ON layer_addons(order_id);

INSERT INTO windows (id, firm_id, room_id, order_id, sort_index, left_height, right_height, canvas_x, canvas_y, note, ${SYNC_COPY})
SELECT id, firm_id, room_id, order_id, sort_index, left_height, right_height, canvas_x, canvas_y, note, ${SYNC_COPY} FROM keep_windows;
INSERT INTO width_segments (id, firm_id, window_id, order_id, sort_index, kind, width, note, ${SYNC_COPY})
SELECT id, firm_id, window_id, order_id, sort_index, kind, width, note, ${SYNC_COPY} FROM keep_width_segments;
INSERT INTO product_layers
  (id, firm_id, window_id, order_id, sort_index, type, side, segment_id, width, height, note, fabric_id, pleat_type_id, quantity,
   quantity_manual, chain_side, included, quantity_unit, options, pair_id, pair_part, variant_id, supply_status, ${SYNC_COPY})
SELECT
  id, firm_id, window_id, order_id, sort_index, type, side, segment_id, width, height, note, fabric_id, pleat_type_id, quantity,
  quantity_manual, chain_side, included, quantity_unit, options, pair_id, pair_part, variant_id, supply_status, ${SYNC_COPY}
FROM keep_product_layers;
INSERT INTO rustik_attachments (id, firm_id, rustik_layer_id, order_id, ${SYNC_COPY})
SELECT id, firm_id, rustik_layer_id, order_id, ${SYNC_COPY} FROM keep_rustik_attachments;
INSERT INTO layer_addons (id, firm_id, layer_id, order_id, sort_index, name, unit, quantity, source, supply_status, ${SYNC_COPY})
SELECT id, firm_id, layer_id, order_id, sort_index, name, unit, quantity, source, supply_status, ${SYNC_COPY} FROM keep_layer_addons;

CREATE TABLE order_prices (
  id                      TEXT PRIMARY KEY NOT NULL REFERENCES orders(id),
  firm_id                 TEXT,
  order_id                TEXT NOT NULL REFERENCES orders(id) CHECK (order_id = id),
  discount                REAL,
  discount_percent        REAL,
  discount_divisor        REAL CHECK (discount_divisor > 1),
  discount_includes_items INTEGER NOT NULL DEFAULT 0 CHECK (discount_includes_items IN (0, 1)),
  deposit                 REAL,
  deposit_method          TEXT,${PRICE_TABLE_TAIL}
);
CREATE TABLE layer_prices (
  id         TEXT PRIMARY KEY NOT NULL REFERENCES product_layers(id),
  firm_id    TEXT,
  order_id   TEXT NOT NULL REFERENCES orders(id),
  unit_price REAL,${PRICE_TABLE_TAIL}
);
CREATE TABLE addon_prices (
  id         TEXT PRIMARY KEY NOT NULL REFERENCES layer_addons(id),
  firm_id    TEXT,
  order_id   TEXT NOT NULL REFERENCES orders(id),
  unit_price REAL,${PRICE_TABLE_TAIL}
);
CREATE TABLE order_item_prices (
  id         TEXT PRIMARY KEY NOT NULL REFERENCES order_items(id),
  firm_id    TEXT,
  order_id   TEXT NOT NULL REFERENCES orders(id),
  unit_price REAL,${PRICE_TABLE_TAIL}
);
CREATE TABLE fabric_prices (
  id               TEXT PRIMARY KEY NOT NULL REFERENCES fabrics(id),
  firm_id          TEXT,
  unit_price       REAL,
  price_updated_at TEXT,${PRICE_TABLE_TAIL}
);
CREATE TABLE variant_prices (
  id         TEXT PRIMARY KEY NOT NULL REFERENCES product_variants(id),
  firm_id    TEXT,
  unit_price REAL,${PRICE_TABLE_TAIL}
);
CREATE INDEX idx_layer_prices_order      ON layer_prices(order_id);
CREATE INDEX idx_addon_prices_order      ON addon_prices(order_id);
CREATE INDEX idx_order_item_prices_order ON order_item_prices(order_id);

INSERT INTO order_prices (id, firm_id, order_id, discount, discount_percent, discount_divisor, discount_includes_items, deposit, deposit_method, ${SYNC_COPY})
SELECT id, firm_id, id, discount, discount_percent, discount_divisor, discount_includes_items, deposit, deposit_method, ${SYNC_COPY} FROM orders;
INSERT INTO layer_prices (id, firm_id, order_id, unit_price, ${SYNC_COPY})
SELECT id, firm_id, order_id, unit_price, ${SYNC_COPY} FROM keep_product_layers;
INSERT INTO addon_prices (id, firm_id, order_id, unit_price, ${SYNC_COPY})
SELECT id, firm_id, order_id, unit_price, ${SYNC_COPY} FROM keep_layer_addons;
INSERT INTO order_item_prices (id, firm_id, order_id, unit_price, ${SYNC_COPY})
SELECT id, firm_id, order_id, unit_price, ${SYNC_COPY} FROM order_items;
INSERT INTO fabric_prices (id, firm_id, unit_price, price_updated_at, ${SYNC_COPY})
SELECT id, firm_id, unit_price, price_updated_at, ${SYNC_COPY} FROM fabrics;
INSERT INTO variant_prices (id, firm_id, unit_price, ${SYNC_COPY})
SELECT id, firm_id, unit_price, ${SYNC_COPY} FROM product_variants;

DROP TABLE keep_windows;
DROP TABLE keep_width_segments;
DROP TABLE keep_product_layers;
DROP TABLE keep_layer_addons;
DROP TABLE keep_rustik_attachments;

ALTER TABLE orders DROP COLUMN discount;
ALTER TABLE orders DROP COLUMN discount_percent;
ALTER TABLE orders DROP COLUMN discount_divisor;
ALTER TABLE orders DROP COLUMN discount_includes_items;
ALTER TABLE orders DROP COLUMN deposit;
ALTER TABLE orders DROP COLUMN deposit_method;
ALTER TABLE order_items DROP COLUMN unit_price;
ALTER TABLE fabrics DROP COLUMN unit_price;
ALTER TABLE fabrics DROP COLUMN price_updated_at;
ALTER TABLE product_variants DROP COLUMN unit_price;
`;

/**
 * v28 (Teslim Revize BB): marka tablosu + `fabrics.brand_id`. Yerelde veri göçü YOK: marka kimlikleri sunucudan gelir
 * (sunucu tetiği kumaşları marka kayıtlarına bağlar), yerel `brand_id` o zamana kadar NULL kalır. Ek sütun/tablo,
 * mevcut hiçbir şey değişmez (eski sürümler bulutla çalışmaya devam eder).
 */
const SCHEMA_V28 = `
CREATE TABLE brands (
  id            TEXT PRIMARY KEY NOT NULL,
  firm_id       TEXT,
  name          TEXT NOT NULL,
  supplier_name TEXT,
  phone         TEXT,
  email         TEXT,
  address       TEXT,
  note          TEXT,
  created_at    TEXT NOT NULL,
  archived_at   TEXT,${PRICE_TABLE_TAIL}
);

ALTER TABLE fabrics ADD COLUMN brand_id TEXT REFERENCES brands(id);
`;

/**
 * v29 (Teslim Revize BE): `orders.cancelled_at` (`NULL` = iptal değil, dolu = iptal edildiği an). Yalnız ekleme;
 * `status` değerleri değişmez. Mevcut satırlar `NULL` kalır.
 */
const SCHEMA_V29 = `
ALTER TABLE orders ADD COLUMN cancelled_at TEXT;
`;

/**
 * v30 (Teslim Revize BM): `product_layers` CHECK'lerine `katlama` eklenir (tip, `segment_id`, `chain_side` listeleri).
 * SQLite CHECK değiştiremediği için tablo yeniden kurulur (v27 deseni): ona bağlı satırlar (`rustik_attachments`,
 * `layer_addons`, `layer_prices`, `addon_prices`) geçici tabloya alınır, çocuktan ebeveyne boşaltılır, ebeveynden
 * çocuğa aynen (silinmişler ve `sync_*` dahil) geri yazılır. Çocuk tabloların yapısı değişmez; yalnız `product_layers`
 * düşer, indeksleri yeniden kurulur.
 */
const SCHEMA_V30 = `
PRAGMA defer_foreign_keys = ON;

CREATE TEMP TABLE keep_product_layers AS SELECT * FROM product_layers;
CREATE TEMP TABLE keep_rustik_attachments AS SELECT * FROM rustik_attachments;
CREATE TEMP TABLE keep_layer_addons AS SELECT * FROM layer_addons;
CREATE TEMP TABLE keep_layer_prices AS SELECT * FROM layer_prices;
CREATE TEMP TABLE keep_addon_prices AS SELECT * FROM addon_prices;

DELETE FROM addon_prices;
DELETE FROM layer_prices;
DELETE FROM layer_addons;
DELETE FROM rustik_attachments;
DELETE FROM product_layers;
DROP TABLE product_layers;

CREATE TABLE product_layers (
  id         TEXT PRIMARY KEY NOT NULL,
  firm_id    TEXT,
  window_id  TEXT NOT NULL REFERENCES windows(id),
  order_id   TEXT NOT NULL REFERENCES orders(id),
  sort_index INTEGER NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('tul', 'fon', 'guneslik', 'rustik', 'stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama', 'duvar_kagidi')),
  side       TEXT CHECK (side IN ('left', 'right')),
  segment_id TEXT REFERENCES width_segments(id),
  width      REAL,
  height     REAL,
  note       TEXT,
  updated_at TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  fabric_id       TEXT REFERENCES fabrics(id),
  pleat_type_id   TEXT REFERENCES pleat_types(id),
  quantity        REAL,
  quantity_manual INTEGER NOT NULL DEFAULT 0 CHECK (quantity_manual IN (0, 1)),
  chain_side      TEXT CHECK (chain_side IN ('left', 'right')),
  included        INTEGER NOT NULL DEFAULT 1 CHECK (included IN (0, 1)),
  quantity_unit   TEXT CHECK (quantity_unit IN ('mt', 'm2', 'adet')),
  options         TEXT,
  pair_id         TEXT,
  pair_part       TEXT CHECK (pair_part IN ('upper', 'lower', 'tul', 'stor')),
  variant_id      TEXT REFERENCES product_variants(id),
  supply_status   TEXT NOT NULL DEFAULT 'not_ordered' CHECK (supply_status IN ('not_ordered', 'ordered', 'in_production', 'in_shop')),
  sync_pending    INTEGER NOT NULL DEFAULT 0 CHECK (sync_pending IN (0, 1)),
  sync_rev        INTEGER NOT NULL DEFAULT 0,
  sync_changed_at TEXT,
  CHECK ((type = 'fon') = (side IS NOT NULL)),
  CHECK (type IN ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama', 'fon') OR segment_id IS NULL),
  CHECK (type IN ('stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama') OR chain_side IS NULL)
);
CREATE INDEX idx_product_layers_window ON product_layers(window_id);
CREATE INDEX idx_product_layers_order  ON product_layers(order_id);

INSERT INTO product_layers
  (id, firm_id, window_id, order_id, sort_index, type, side, segment_id, width, height, note, fabric_id, pleat_type_id, quantity,
   quantity_manual, chain_side, included, quantity_unit, options, pair_id, pair_part, variant_id, supply_status, ${SYNC_COPY})
SELECT
  id, firm_id, window_id, order_id, sort_index, type, side, segment_id, width, height, note, fabric_id, pleat_type_id, quantity,
   quantity_manual, chain_side, included, quantity_unit, options, pair_id, pair_part, variant_id, supply_status, ${SYNC_COPY}
FROM keep_product_layers;
INSERT INTO rustik_attachments SELECT * FROM keep_rustik_attachments;
INSERT INTO layer_addons SELECT * FROM keep_layer_addons;
INSERT INTO layer_prices SELECT * FROM keep_layer_prices;
INSERT INTO addon_prices SELECT * FROM keep_addon_prices;

DROP TABLE keep_product_layers;
DROP TABLE keep_rustik_attachments;
DROP TABLE keep_layer_addons;
DROP TABLE keep_layer_prices;
DROP TABLE keep_addon_prices;
`;

/** v31 (Ürün Takibi UT1): sipariş tarihi. Yalnız sunucu yazar, tablet çeker; eski satırlar `NULL` kalır. */
const SCHEMA_V31 = `
ALTER TABLE product_layers ADD COLUMN supply_ordered_at TEXT;
ALTER TABLE layer_addons ADD COLUMN supply_ordered_at TEXT;
ALTER TABLE order_items ADD COLUMN supply_ordered_at TEXT;
`;

/**
 * v32 (Montaj ve Tamamlandı): montaj günü ve tamamlanma. Yalnız ekleme; değerleri senkronlu cihazda tam çekiş
 * getirir, yerel veri ve eski yedek için `DATA_STEPS[31]` ortak kuralı uygular.
 */
const SCHEMA_V32 = `
ALTER TABLE orders ADD COLUMN installation_on TEXT;
ALTER TABLE orders ADD COLUMN completed_at TEXT;
ALTER TABLE orders ADD COLUMN completion_kind TEXT CHECK (completion_kind IN ('installed', 'delivered'));
`;

/**
 * v33 (Beklemede ve ön ödeme, BO1): bekletme ve kapora günü. Yalnız ekleme; eski satırlar `NULL` kalır
 * (kapora günü yoksa iş günü sayılır).
 */
const SCHEMA_V33 = `
ALTER TABLE orders ADD COLUMN on_hold_at TEXT;
ALTER TABLE orders ADD COLUMN on_hold_note TEXT;
ALTER TABLE orders ADD COLUMN deposit_on TEXT;
`;

const SCHEMA_V34 = `
ALTER TABLE orders ADD COLUMN installation_time TEXT;
`;

/**
 * `MIGRATIONS[i]`, `user_version = i` iken uygulanır; sonra `user_version`
 * `i + 1` olur (K9). Yayınlanmış bir migration bir daha düzenlenmez:
 * değişiklik yeni eleman olarak eklenir.
 */
export const MIGRATIONS: readonly string[] = [SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, SCHEMA_V5, SCHEMA_V6, SCHEMA_V7, SCHEMA_V8, SCHEMA_V9, SCHEMA_V10, SCHEMA_V11, SCHEMA_V12, SCHEMA_V13, SCHEMA_V14, SCHEMA_V15, SCHEMA_V16, SCHEMA_V17, SCHEMA_V18, SCHEMA_V19, SCHEMA_V20, SCHEMA_V21, SCHEMA_V22, SCHEMA_V23, SCHEMA_V24, SCHEMA_V25, SCHEMA_V26, SCHEMA_V27, SCHEMA_V28, SCHEMA_V29, SCHEMA_V30, SCHEMA_V31, SCHEMA_V32, SCHEMA_V33, SCHEMA_V34];

/** SQL ile yazılamayan veri dönüşümleri: `MIGRATIONS[i]` ile aynı işlemde, ondan sonra çalışır. */
const DATA_STEPS: Readonly<Record<number, ((db: Db) => void) | undefined>> = {
  31: completeLegacyLocks,
};

export const CURRENT_SCHEMA_VERSION = MIGRATIONS.length;

export function readUserVersion(db: Db): number {
  const rows = db.all<{ user_version: number }>('PRAGMA user_version');
  return rows[0]?.user_version ?? 0;
}

/**
 * Bekleyen migration'ları sırayla uygular. Her biri kendi işleminde çalışır
 * (şema + `user_version` birlikte geri sarılır). Güncel veritabanında no-op.
 */
export function migrate(db: Db): void {
  const current = readUserVersion(db);
  for (let version = current; version < MIGRATIONS.length; version += 1) {
    db.transaction(() => {
      db.exec(MIGRATIONS[version]);
      DATA_STEPS[version]?.(db);
      // PRAGMA parametre almaz; `version` kendi ürettiğimiz bir tam sayı.
      db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
