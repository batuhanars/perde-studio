import type { Db } from './db';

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
 * `MIGRATIONS[i]`, `user_version = i` iken uygulanır; sonra `user_version`
 * `i + 1` olur (K9). Yayınlanmış bir migration bir daha düzenlenmez:
 * değişiklik yeni eleman olarak eklenir.
 */
export const MIGRATIONS: readonly string[] = [SCHEMA_V1, SCHEMA_V2];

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
      // PRAGMA parametre almaz; `version` kendi ürettiğimiz bir tam sayı.
      db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
