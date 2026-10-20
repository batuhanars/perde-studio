import { defaultShopSettings } from '../domain/catalog';
import { newId } from '../lib/id';
import { quantityBoxState, quantityFormula, suggestedQuantity, suggestedQuantityMissing } from '../domain/pricing';
import { inspectBackup } from './backup';
import type { Db, SqlValue } from './db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';

const NOW = '2026-10-20T10:00:00.000Z';

/** RFC 4122 sürüm 4: 8-4-4-4-12 küçük harf hex, sürüm hanesi 4, varyant hanesi 8-b. */
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

type LayerRow = Record<string, SqlValue>;

function layers(db: Db): LayerRow[] {
  return db.all<LayerRow>('SELECT * FROM product_layers ORDER BY window_id, sort_index, id');
}

/**
 * Gerçek tabletteki durumun küçük hali (contract §3 test 1), `version` sürümünde:
 * - A: iki rüstikli fon + tül (fiyatlı) + güneşlik
 * - B: rüstiksiz fon + fiyatlı stor (cama bağlı)
 * - C: silinmiş (`deleted = 1`) rüstikli fon
 * - D: silinmiş pencere, canlı rüstikli fon (yetim kalmasın: rüstik eklenmez)
 */
function oldDb(version: 9 | 10): Db {
  const db = openNodeDb();
  for (let index = 0; index < version; index += 1) db.exec(MIGRATIONS[index]);
  db.exec(`PRAGMA user_version = ${version}`);

  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, updated_at: NOW });
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  for (const [index, id] of ['wa', 'wb', 'wc'].entries()) {
    insert(db, 'windows', { id, room_id: 'r1', sort_index: index, left_height: 250, right_height: 250, canvas_x: index, canvas_y: 0, updated_at: NOW });
  }
  insert(db, 'windows', { id: 'wd', room_id: 'r1', sort_index: 3, canvas_x: 3, canvas_y: 0, updated_at: NOW, deleted: 1 });
  insert(db, 'width_segments', { id: 'sb', window_id: 'wb', sort_index: 0, kind: 'glass', width: 120, updated_at: NOW });
  insert(db, 'fabrics', { id: 'f1', brand: 'Karaca', model: 'Valens', unit: 'mt', unit_price: 2850, created_at: NOW, updated_at: NOW });
  insert(db, 'pleat_types', { id: 'p1', sort_index: 0, name: '3 lü', ratio: 3, updated_at: NOW });

  const base = { updated_at: NOW };
  insert(db, 'product_layers', { ...base, id: 'a-fon-l', window_id: 'wa', sort_index: 0, type: 'fon', side: 'left', has_rustik: 1, width: 90, height: 250, note: 'sol', fabric_id: 'f1', pleat_type_id: 'p1', quantity: 5.9, quantity_manual: 1, unit_price: 2850 });
  insert(db, 'product_layers', { ...base, id: 'a-fon-r', window_id: 'wa', sort_index: 1, type: 'fon', side: 'right', has_rustik: 1, width: 90, height: 250 });
  insert(db, 'product_layers', { ...base, id: 'a-tul', window_id: 'wa', sort_index: 2, type: 'tul', width: 364, fabric_id: 'f1', quantity: 9.71, unit_price: 670 });
  insert(db, 'product_layers', { ...base, id: 'a-gun', window_id: 'wa', sort_index: 3, type: 'guneslik', quantity: 3.9, unit_price: 100, note: 'gün' });
  insert(db, 'product_layers', { ...base, id: 'b-fon', window_id: 'wb', sort_index: 0, type: 'fon', side: 'left', has_rustik: 0 });
  insert(db, 'product_layers', { ...base, id: 'b-stor', window_id: 'wb', sort_index: 1, type: 'stor', segment_id: 'sb', width: 100, height: 150, quantity: 1.5, unit_price: 1000 });
  insert(db, 'product_layers', { ...base, id: 'c-fon', window_id: 'wc', sort_index: 0, type: 'fon', side: 'left', has_rustik: 1, deleted: 1 });
  insert(db, 'product_layers', { ...base, id: 'd-fon', window_id: 'wd', sort_index: 0, type: 'fon', side: 'left', has_rustik: 1 });
  return db;
}

describe('migration v11: product_layers yeniden kurulur (rüstik ürünü, chain_side, included)', () => {
  it('v10 -> v11: eski satırlar aynı, A\'da TEK rüstik (son sırada, boş), B/C/D\'de rüstik yok', () => {
    const db = oldDb(10);
    const before = layers(db);
    expect(before).toHaveLength(8);

    migrate(db);

    expect(readUserVersion(db)).toBe(11);
    expect(CURRENT_SCHEMA_VERSION).toBe(11);
    const after = layers(db);
    const rustiks = after.filter((row) => row.type === 'rustik');
    expect(rustiks).toHaveLength(1);
    expect(after).toHaveLength(9);

    // Eski satırların her sütunu (fiyat dahil, silinmiş dahil) aynı; `has_rustik` kalktı.
    for (const old of before) {
      const row = after.find((candidate) => candidate.id === old.id)!;
      for (const column of Object.keys(old)) {
        if (column === 'has_rustik') expect(row).not.toHaveProperty('has_rustik');
        else expect(row[column]).toStrictEqual(old[column]);
      }
      expect(row.chain_side).toBeNull();
      expect(row.included).toBe(1);
    }
    expect(Object.keys(after[0])).not.toContain('has_rustik');

    // A: iki rüstikli fon olsa da tek rüstik; penceredeki son sıra (en büyük 3 + 1); ölçü ve fiyat boş.
    const rustik = rustiks[0];
    expect(rustik).toMatchObject({
      window_id: 'wa',
      sort_index: 4,
      type: 'rustik',
      side: null,
      segment_id: null,
      width: null,
      height: null,
      note: null,
      fabric_id: null,
      pleat_type_id: null,
      quantity: null,
      quantity_manual: 0,
      unit_price: null,
      chain_side: null,
      included: 1,
      deleted: 0,
    });
    expect(typeof rustik.updated_at).toBe('string');
    expect(rustik.id).toMatch(UUID_V4);
    // B (rüstiksiz fon), C (silinmiş fon) ve D (silinmiş pencere) rüstik almaz.
    expect(after.filter((row) => ['wb', 'wc', 'wd'].includes(row.window_id as string) && row.type === 'rustik')).toEqual([]);
  });

  it('indeks yeniden kuruldu; yabancı anahtar ihlali yok; uygulama yükleyicisi rüstiği ürün olarak okur', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {}); // D: silinmiş pencerenin canlı fonu (eski yetim satır), beklenen
    const db = oldDb(10);
    migrate(db);

    const indexes = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'product_layers'");
    expect(indexes.map((index) => index.name)).toContain('idx_product_layers_window');
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);

    const windowA = loadAll(db).orders[0].rooms[0].windows.find((win) => win.id === 'wa')!;
    expect(windowA.productLayers.map((layer) => layer.type)).toEqual(['fon', 'fon', 'tul', 'guneslik', 'rustik']);
    expect(windowA.productLayers.every((layer) => layer.included)).toBe(true);
    expect(windowA.productLayers[4]).toMatchObject({ type: 'rustik', width: null, note: null });
    const windowB = loadAll(db).orders[0].rooms[0].windows.find((win) => win.id === 'wb')!;
    expect(windowB.productLayers[1]).toMatchObject({ type: 'stor', chainSide: null, included: true });
  });

  it('CHECK: zincir yalnız stor/jaluzi/plise; chain_side değeri left/right; rüstikte segment_id yok; included 0/1', () => {
    const db = oldDb(10);
    migrate(db);
    const add = (extra: Record<string, SqlValue>) =>
      insert(db, 'product_layers', { id: `x${Math.random()}`, window_id: 'wb', sort_index: 9, updated_at: NOW, ...extra });

    expect(() => add({ type: 'fon', side: 'left', chain_side: 'left' })).toThrow();
    expect(() => add({ type: 'tul', chain_side: 'right' })).toThrow();
    expect(() => add({ type: 'rustik', chain_side: 'right' })).toThrow();
    expect(() => add({ type: 'stor', segment_id: 'sb', chain_side: 'up' })).toThrow();
    expect(() => add({ type: 'rustik', segment_id: 'sb' })).toThrow();
    expect(() => add({ type: 'tul', included: 2 })).toThrow();
    expect(() => add({ type: 'stor', segment_id: 'sb', chain_side: 'right', included: 0 })).not.toThrow();
    expect(() => add({ type: 'rustik', included: 0 })).not.toThrow();
  });

  it('ikinci migrate no-op: ikinci rüstik eklenmez', () => {
    const db = oldDb(10);
    migrate(db);
    migrate(db);
    expect(layers(db).filter((row) => row.type === 'rustik')).toHaveLength(1);
  });

  it.each([9, 10] as const)('v%i yedeği geri yükleme yolunda (inspectBackup) v11\'e çıkar, veri ve rüstik dönüşümü aynı', (version) => {
    const db = oldDb(version);
    insert(db, 'app_meta', { key: 'snapshot_at', value: NOW });
    expect(inspectBackup(db)).toMatchObject({ ok: true, orderCount: 1 });
    expect(readUserVersion(db)).toBe(11);
    const after = layers(db);
    expect(after.filter((row) => row.type === 'rustik')).toHaveLength(1);
    expect(after.find((row) => row.id === 'b-stor')).toMatchObject({ unit_price: 1000, quantity: 1.5, segment_id: 'sb', included: 1, chain_side: null });
    expect(after.find((row) => row.id === 'a-tul')).toMatchObject({ unit_price: 670, quantity: 9.71, width: 364 });
  });

  it('rüstik kimlikleri çok pencerede benzersiz ve UUID v4 biçiminde', () => {
    const db = oldDb(10);
    // İkinci canlı rüstikli pencere ekle.
    insert(db, 'windows', { id: 'we', room_id: 'r1', sort_index: 4, canvas_x: 4, canvas_y: 0, updated_at: NOW });
    insert(db, 'product_layers', { id: 'e-fon', window_id: 'we', sort_index: 0, type: 'fon', side: 'right', has_rustik: 1, updated_at: NOW });
    migrate(db);
    const ids = layers(db).filter((row) => row.type === 'rustik').map((row) => row.id as string);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(id).toMatch(UUID_V4);
    // Uygulamanın kendi kimliği (`newId` = expo-crypto randomUUID) ile aynı biçim.
    expect(newId()).toMatch(UUID_V4);
  });

  it('rüstik miktarı önerilen: 60/244/60 -> 3,64; NULL parça -> NULL; silinmiş parça toplamaya girmez (B1-b)', () => {
    const db = oldDb(10);
    const seg = (id: string, windowId: string, index: number, width: number | null, deleted = 0) =>
      insert(db, 'width_segments', { id, window_id: windowId, sort_index: index, kind: 'wall', width, updated_at: NOW, deleted });
    const fonWindow = (id: string, index: number) => {
      insert(db, 'windows', { id, room_id: 'r1', sort_index: index, canvas_x: index, canvas_y: 0, updated_at: NOW });
      insert(db, 'product_layers', { id: `${id}-fon`, window_id: id, sort_index: 0, type: 'fon', side: 'left', has_rustik: 1, updated_at: NOW });
    };
    fonWindow('wq', 10); // 60 + 244 + 60
    seg('q1', 'wq', 0, 60);
    seg('q2', 'wq', 1, 244);
    seg('q3', 'wq', 2, 60);
    fonWindow('wn', 11); // bir parça NULL
    seg('n1', 'wn', 0, 100);
    seg('n2', 'wn', 1, null);
    fonWindow('wdel', 12); // silinmiş parça (NULL) toplamaya girmez
    seg('d1', 'wdel', 0, 200);
    seg('d2', 'wdel', 1, null, 1);
    fonWindow('wnone', 13); // parça yok

    migrate(db);

    const quantityOf = (windowId: string) =>
      layers(db).find((row) => row.type === 'rustik' && row.window_id === windowId)!.quantity;
    expect(quantityOf('wq')).toBe(3.64);
    expect(quantityOf('wn')).toBeNull();
    expect(quantityOf('wdel')).toBe(2);
    expect(quantityOf('wnone')).toBeNull();
    expect(quantityOf('wa')).toBeNull(); // eski senaryo penceresinde parça yok
  });

  it('eşdeğerlik: yüklenen rüstikte kayıtlı miktar = suggestedQuantity; kutu durumu "otomatik, önerilen = kayıtlı" (B1-b)', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const db = oldDb(10);
    insert(db, 'width_segments', { id: 'e1', window_id: 'wa', sort_index: 0, kind: 'wall', width: 60, updated_at: NOW });
    insert(db, 'width_segments', { id: 'e2', window_id: 'wa', sort_index: 1, kind: 'glass', width: 244, updated_at: NOW });
    insert(db, 'width_segments', { id: 'e3', window_id: 'wa', sort_index: 2, kind: 'wall', width: 60, updated_at: NOW });
    migrate(db);

    const win = loadAll(db).orders[0].rooms[0].windows.find((candidate) => candidate.id === 'wa')!;
    const rustik = win.productLayers.find((layer) => layer.type === 'rustik')!;
    const settings = defaultShopSettings();
    const suggested = suggestedQuantity(rustik, win, [], settings);
    expect(suggested).toBe(3.64);
    expect(rustik.pricing.quantity).toBe(suggested);
    expect(rustik.pricing.quantityManual).toBe(false);

    const state = quantityBoxState(
      rustik.pricing,
      suggestedQuantityMissing(rustik, win, [], settings),
      suggested,
      quantityFormula(rustik, win, [], settings),
    );
    expect(state).toEqual({ showSuggestedTag: true, hint: '364 cm = 3,64 mt', showReset: false });
  });
});
