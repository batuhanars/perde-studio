import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createMechanical, createTul, createWallpaper } from '@shared/domain/product';
import type { ProductLayer, Room } from '@shared/domain/types';
import { applyRowOps } from './applyRowOps';
import { inspectBackup, restoreFromFile } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { diffOrders } from './diff';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { withPrices } from './testing/priceViews';
import { stripSync } from './testing/stripSync';

const NOW = '2026-11-03T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

type Row = Record<string, SqlValue>;

function layerRows(db: Db): Row[] {
  return stripSync(withPrices<Row>(db, 'product_layers', 'ORDER BY id'));
}

/**
 * Tabletteki gerçek durumun küçük hali, `version` şemasında (12 ya da 14):
 * - açık sipariş: fon + tül (fiyatlı) + iki rustik (biri iki perdeye atanmış, biri atamasız),
 *   cama bağlı zincirli stor (dahil değil), silinmiş jaluzi
 * - kilitli sipariş: tül + atanmış rustik
 */
function oldDb(version: 12 | 14): Db {
  const db = openNodeDb();
  for (let index = 0; index < version; index += 1) db.exec(MIGRATIONS[index]);
  db.exec(`PRAGMA user_version = ${version}`);

  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o-open', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o-lock', customer_id: 'c1', number: 2, status: 'measuring', order_date: NOW, locked_at: NOW, updated_at: NOW });
  insert(db, 'rooms', { id: 'r-open', order_id: 'o-open', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'rooms', { id: 'r-lock', order_id: 'o-lock', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'wa', room_id: 'r-open', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
  insert(db, 'windows', { id: 'wb', room_id: 'r-lock', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
  insert(db, 'width_segments', { id: 'sa', window_id: 'wa', sort_index: 0, kind: 'glass', width: 180, updated_at: NOW });
  insert(db, 'fabrics', { id: 'f1', brand: 'Karaca', model: 'Valens', unit: 'mt', unit_price: 2850, created_at: NOW, updated_at: NOW });
  insert(db, 'pleat_types', { id: 'p1', sort_index: 0, name: '3 lü', ratio: 3, updated_at: NOW });

  const base = { updated_at: NOW };
  const layer = (row: Row) => insert(db, 'product_layers', { ...base, ...row });
  layer({ id: 'a-fon', window_id: 'wa', sort_index: 0, type: 'fon', side: 'left', width: 90, height: 250, fabric_id: 'f1', pleat_type_id: 'p1', quantity: 6.5, quantity_manual: 1, unit_price: 670 });
  layer({ id: 'a-tul', window_id: 'wa', sort_index: 1, type: 'tul', width: 364, fabric_id: 'f1', quantity: 9.71, unit_price: 670, note: 'tül notu' });
  layer({ id: 'a-rustik-1', window_id: 'wa', sort_index: 2, type: 'rustik', width: 364, fabric_id: 'f1', quantity: 3.64, unit_price: 450, quantity_unit: 'mt' });
  layer({ id: 'a-rustik-2', window_id: 'wa', sort_index: 3, type: 'rustik', quantity: 2, quantity_manual: 1, unit_price: 100, quantity_unit: 'adet' });
  layer({ id: 'a-stor', window_id: 'wa', sort_index: 4, type: 'stor', segment_id: 'sa', width: 120, height: 150, chain_side: 'right', included: 0, quantity: 1.8, unit_price: 900 });
  layer({ id: 'a-jaluzi-deleted', window_id: 'wa', sort_index: 5, type: 'jaluzi', segment_id: 'sa', deleted: 1 });
  layer({ id: 'b-tul', window_id: 'wb', sort_index: 0, type: 'tul', width: 200, quantity: 5, unit_price: 100 });
  layer({ id: 'b-rustik', window_id: 'wb', sort_index: 1, type: 'rustik', width: 200, quantity: 2, quantity_manual: 1, unit_price: 50, quantity_unit: 'mt' });
  insert(db, 'rustik_attachments', { id: 'a-fon', rustik_layer_id: 'a-rustik-1', updated_at: NOW });
  insert(db, 'rustik_attachments', { id: 'a-tul', rustik_layer_id: 'a-rustik-1', updated_at: NOW });
  insert(db, 'rustik_attachments', { id: 'b-tul', rustik_layer_id: 'b-rustik', updated_at: NOW });
  return db;
}

describe('migration v15: ürün tipleri, seçenekler, çift bölme, ek kalem (Teslim Revize L1)', () => {
  it.each([12, 14] as const)('v%i -> v15: sürüm 15, bütün eski sütunlar ve rustik atamaları korunur, yeni sütunlar boş', (version) => {
    const db = oldDb(version);
    const before = layerRows(db);
    const attachmentsBefore = db.all<Row>('SELECT * FROM rustik_attachments ORDER BY id');
    expect(attachmentsBefore).toHaveLength(3);

    migrate(db);

    expect(readUserVersion(db)).toBe(34);
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    const after = layerRows(db);
    expect(after).toHaveLength(before.length);
    for (let index = 0; index < before.length; index += 1) {
      // `variant_id` v19'da gelir (bu test tüm zinciri çalıştırır).
      const { options, pair_id, pair_part, variant_id: _variantId, supply_status: _supply, supply_ordered_at: _orderedAt, order_id: _orderId, ...old } = after[index];
      expect(old).toEqual(before[index]);
      expect([options, pair_id, pair_part]).toEqual([null, null, null]);
    }
    // Atamalar aynen, FK ihlali yok.
    // v27: `order_id` eklendi; eski sütunlar aynen.
    expect(stripSync(db.all<Row>('SELECT * FROM rustik_attachments ORDER BY id')).map(({ order_id: _orderId, ...rest }) => rest)).toEqual(attachmentsBefore);
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(db.all<{ foreign_keys: number }>('PRAGMA foreign_keys')[0].foreign_keys).toBe(1);
    // layer_addons boş.
    expect(db.all('SELECT id FROM layer_addons')).toEqual([]);
  });

  it('kilitli sipariş ve açık sipariş loadAll ile aynı: atamalar, dahil değil, zincir, fiyatlar', () => {
    const db = oldDb(14);
    migrate(db);

    const state = loadAll(db);
    const open = state.orders.find((order) => order.id === 'o-open')!;
    const layers = open.rooms[0].windows[0].productLayers;
    expect(layers.map((layer) => layer.id)).toEqual(['a-fon', 'a-tul', 'a-rustik-1', 'a-rustik-2', 'a-stor']);
    const rustik1 = layers.find((layer) => layer.id === 'a-rustik-1')!;
    expect(rustik1.type === 'rustik' && rustik1.attachedLayerIds).toEqual(['a-fon', 'a-tul']);
    const rustik2 = layers.find((layer) => layer.id === 'a-rustik-2')!;
    expect(rustik2.type === 'rustik' && rustik2.attachedLayerIds).toEqual([]);
    const stor = layers.find((layer) => layer.id === 'a-stor')!;
    expect(stor).toMatchObject({ type: 'stor', included: false, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, chainSide: 'right', pairId: null, pairPart: null, addons: [] });
    expect(stor.type === 'stor' && stor.options).toEqual({ color: null, drive: { kind: null, power: null, side: null }, jumboFrame: null, slatCount: 0, slatColor: null, slatColorOther: null, laser: false });

    const locked = state.orders.find((order) => order.id === 'o-lock')!;
    // Fiyatı eksik eski kilitli iş v32'de açık işe döner (MT §8).
    expect(locked.lockedAt).toBeNull();
    const lockedLayers = locked.rooms[0].windows[0].productLayers;
    expect(lockedLayers.map((layer) => layer.id)).toEqual(['b-tul', 'b-rustik']);
    expect(lockedLayers[0].pricing).toMatchObject({ quantity: 5, unitPrice: 100 });
    const lockedRustik = lockedLayers[1];
    expect(lockedRustik.type === 'rustik' && lockedRustik.attachedLayerIds).toEqual(['b-tul']);
  });

  it('eski kısıt hâlâ geçerli: yeni tipler yazılır, kısıtlar (fon side, tül segment_id, tül zinciri) sürer', () => {
    const db = oldDb(14);
    migrate(db);
    const base = { updated_at: NOW, window_id: 'wa', order_id: 'o-open', sort_index: 9 };
    for (const [index, type] of (['dikey_stor', 'zebra', 'tul_stor', 'duvar_kagidi'] as const).entries()) {
      expect(() => insert(db, 'product_layers', { ...base, id: `n-${type}`, sort_index: 10 + index, type })).not.toThrow();
    }
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-type', type: 'kornis' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-fon', type: 'fon' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-tul', type: 'tul', side: 'left' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-seg', type: 'tul', segment_id: 'sa' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-chain', type: 'tul', chain_side: 'left' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-wall', type: 'duvar_kagidi', chain_side: 'left' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-part', type: 'plise', pair_id: 'x', pair_part: 'middle' })).toThrow();
    // Yeni kurallar: mekanik zinciri (altısı) ve fonda segment_id serbest.
    expect(() => insert(db, 'product_layers', { ...base, id: 'ok-chain', type: 'zebra', chain_side: 'left', segment_id: 'sa', pair_id: 'x', pair_part: 'upper', options: '{}' })).not.toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'ok-fon-seg', type: 'fon', side: 'right', segment_id: 'sa' })).not.toThrow();
  });

  it('FK gerçekten uygulanıyor: olmayan katmana ek kalem ve atama reddedilir', () => {
    const db = oldDb(14);
    migrate(db);
    expect(() =>
      insert(db, 'layer_addons', { id: 'x', layer_id: 'yok', order_id: 'o-open', sort_index: 0, name: 'Motor', unit: 'adet', source: 'drive', updated_at: NOW }),
    ).toThrow();
    expect(() => insert(db, 'rustik_attachments', { id: 'yok', rustik_layer_id: 'a-rustik-1', order_id: 'o-open', updated_at: NOW })).toThrow();
    expect(() =>
      insert(db, 'layer_addons', { id: 'x', layer_id: 'a-stor', order_id: 'o-open', sort_index: 0, name: 'Motor', unit: 'adet', source: 'drive', updated_at: NOW }),
    ).not.toThrow();
    expect(() =>
      insert(db, 'layer_addons', { id: 'y', layer_id: 'a-stor', order_id: 'o-open', sort_index: 1, name: 'Motor', unit: 'kg', source: 'drive', updated_at: NOW }),
    ).toThrow();
  });

  it('ikinci migrate no-op, veri yerinde', () => {
    const db = oldDb(14);
    migrate(db);
    const first = layerRows(db);
    migrate(db);
    expect(layerRows(db)).toEqual(first);
  });

  it('seçenek, çift bölme ve ek kalem JSON/satır gidiş-dönüşü (diff -> yaz -> loadAll)', () => {
    const db = openNodeDb();
    migrate(db);
    insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });

    const tul = createTul();
    const wall = createWallpaper();
    const pair = { pairId: 'pr1', pairPart: 'tul' as const };
    const tulStor = createMechanical('tul_stor', null, pair);
    const storPart = createMechanical('tul_stor', null, { pairId: 'pr1', pairPart: 'stor' });
    const jaluzi = createMechanical('jaluzi');
    if (jaluzi.type !== 'jaluzi') throw new Error('tip');
    const jaluziWithOptions: ProductLayer = {
      ...jaluzi,
      options: { color: null, material: 'wood', variant: '25 mm', drive: { kind: 'motor', power: 'rechargeable', side: 'right' }, ribbon: true, ribbonColor: null, zigil: false },
      addons: [{ id: 'ad1', name: 'Motor · Şarjlı', unit: 'adet', quantity: 1, unitPrice: null, source: 'drive', supplyStatus: 'not_ordered', supplyOrderedAt: null }],
    };
    const layers: ProductLayer[] = [tul, wall, tulStor, storPart, jaluziWithOptions];
    const room: Room = {
      id: 'r1',
      sortIndex: 0,
      name: 'Salon',
      windows: [{ id: 'w1', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null }],
    };
    const order = {
      id: 'o1', customerId: 'c1', number: 1, status: 'measuring' as const, orderDate: NOW, deliveryDate: null, modelNo: null, note: null,
      archivedAt: null, discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, paymentTerms: null, deposit: null, depositMethod: null, payments: [], lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [], rooms: [room],
    };

    applyRowOps(db, diffOrders([], [order]), NOW);
    const loaded = loadAll(db).orders[0].rooms[0].windows[0].productLayers;
    expect(loaded).toEqual(layers);

    // Seçenek metni varsayılandan farklıysa saklanır, varsayılansa NULL kalır.
    const stored = db.all<{ id: string; options: string | null }>('SELECT id, options FROM product_layers ORDER BY sort_index');
    expect(stored.find((row) => row.id === tul.id)!.options).toBeNull();
    expect(stored.find((row) => row.id === jaluzi.id)!.options).not.toBeNull();
    expect(db.all('SELECT id FROM layer_addons')).toEqual([{ id: 'ad1' }]);

    // Ek kalem değişince yalnız o satır yazılır; kaldırılınca tombstone.
    const withoutAddon: Room = { ...room, windows: [{ ...room.windows[0], productLayers: layers.map((layer) => (layer.id === jaluzi.id ? { ...layer, addons: [] } : layer)) }] };
    const ops = diffOrders([order], [{ ...order, rooms: [withoutAddon] }]);
    expect(ops).toEqual([
      { kind: 'tombstone', table: 'layer_addons', id: 'ad1' },
      { kind: 'tombstone', table: 'addon_prices', id: 'ad1' },
    ]);
    applyRowOps(db, ops, NOW);
    expect(loadAll(db).orders[0].rooms[0].windows[0].productLayers.find((layer) => layer.id === jaluzi.id)!.addons).toEqual([]);
  });

  describe('yedekten geri yükleme', () => {
    let tmpDir: string;
    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v15-'));
    });
    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it.each([12, 14] as const)('v%i yedeği incelenince v15e çıkar, geri yüklenince rustik atamaları ve eski sütunlar yerinde', (version) => {
      const file = path.join(tmpDir, `yedek-v${version}.db`);
      const candidate = openNodeDb(file);
      // v(version) şemasını dosyaya kur.
      for (let index = 0; index < version; index += 1) candidate.exec(MIGRATIONS[index]);
      candidate.exec(`PRAGMA user_version = ${version}`);
      candidate.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
      insert(candidate, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
      insert(candidate, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, updated_at: NOW });
      insert(candidate, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
      insert(candidate, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
      insert(candidate, 'product_layers', { id: 'tul1', window_id: 'w1', sort_index: 0, type: 'tul', width: 300, updated_at: NOW });
      insert(candidate, 'product_layers', { id: 'rus1', window_id: 'w1', sort_index: 1, type: 'rustik', width: 300, quantity_unit: 'mt', updated_at: NOW });
      insert(candidate, 'rustik_attachments', { id: 'tul1', rustik_layer_id: 'rus1', updated_at: NOW });

      expect(inspectBackup(candidate)).toMatchObject({ ok: true, customerCount: 1, orderCount: 1 });
      expect(readUserVersion(candidate)).toBe(34);
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      restoreFromFile(live, file, NOW);

      const layers = loadAll(live).orders[0].rooms[0].windows[0].productLayers;
      expect(layers.map((layer) => layer.id)).toEqual(['tul1', 'rus1']);
      const rustik = layers[1];
      expect(rustik.type === 'rustik' && rustik.attachedLayerIds).toEqual(['tul1']);
      expect(live.all('PRAGMA foreign_key_check')).toEqual([]);
    });
  });
});
