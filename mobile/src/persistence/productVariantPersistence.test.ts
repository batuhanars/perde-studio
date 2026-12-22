import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defaultShopSettings } from '@shared/domain/catalog';
import { renderDocumentHtml } from '@shared/documents/renderDocumentHtml';
import { buildOrderDocument } from '@shared/domain/document';
import { useBackupStore } from '../store/backupStore';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { migrate } from './migrations';
import { getAppDb, reloadFromDb, resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';
import { withPrices } from './testing/priceViews';

// Teslim Revize V2: perde türü kalıcılık gidiş-dönüşü, yedek ve geri yükleme.
jest.mock('./expoDb', () => ({
  openAppDb: () => {
    throw new Error('testte kullanılmaz');
  },
}));

const BOX = 412;
const T0 = '2026-11-04T08:00:00.000Z';

const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();
const cat = () => useCatalogStore.getState();

let tmpDir: string;
let opened: Db[];

function resetStores() {
  useCustomerStore.setState({ customers: [] });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
  useBackupStore.setState({ lastBackupAt: null });
  useMeasurementStore.setState({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
    editingNote: null,
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
  });
}

function openFile(name: string): Db {
  const db = openNodeDb(path.join(tmpDir, name));
  opened.push(db);
  return db;
}

function startOn(db: Db): void {
  expect(startPersistence({ openDb: () => db, onSaveFailed: jest.fn() })).toEqual({ ok: true });
}

/** Müşteri + sipariş + jaluzi (türlü, kayıtlı); `{ variantId, fabricId, layerId }`. */
function buildVariantTree() {
  const customerId = cs().addCustomer({ name: 'Ayşe', phone: '1', address: 'x' })!;
  ms().createOrder(customerId);
  ms().addRoom();
  ms().addWindow(BOX);
  const room = ms().rooms[0];
  const windowId = room.windows[0].id;
  ms().addMechanical(windowId, 'jaluzi');
  const layerId = ms().rooms[0].windows[0].productLayers[0].id;
  ms().setProductSize(windowId, layerId, 'width', 100);
  ms().setProductSize(windowId, layerId, 'height', 121);
  const variantId = cat().addProductVariant('jaluzi', 'Ahşap 25 mm', '900,5')!;
  const fabricId = cat().addFabric({ category: 'mechanical', brand: 'Taç', model: 'Picasso', color: 'Beyaz', unit: 'm2', unitPrice: 555 }, T0)!;
  ms().setLayerVariant(windowId, layerId, variantId);
  ms().setLayerFabric(windowId, layerId, fabricId);
  return { customerId, windowId, layerId, variantId, fabricId };
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v19-variant-'));
  opened = [];
  resetPersistenceForTests();
  resetStores();
});

afterEach(() => {
  resetPersistenceForTests();
  for (const db of opened) {
    try {
      db.close();
    } catch {
      // zaten kapalı
    }
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('perde türü kalıcılığı (V2)', () => {
  it('tür ve katmandaki variant_id kaydedilir, yeniden başlatınca aynı yüklenir', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const { variantId, fabricId, layerId } = buildVariantTree();

    const variantRow = withPrices<Record<string, SqlValue>>(db, 'product_variants')[0];
    expect(variantRow).toMatchObject({ id: variantId, product_type: 'jaluzi', name: 'Ahşap 25 mm', unit_price: 900.5, archived_at: null, deleted: 0 });
    const layerRow = withPrices<Record<string, SqlValue>>(db, 'product_layers', 'WHERE id = ?', [layerId])[0];
    expect(layerRow).toMatchObject({ variant_id: variantId, fabric_id: fabricId, unit_price: 555 });
    // Tür farkı ayrı ek kalem satırı (AN): kaynak 'variant', tür fiyatı kopya.
    expect(db.all<Record<string, SqlValue>>('SELECT a.source, ap.unit_price, a.quantity FROM layer_addons a JOIN addon_prices ap ON ap.id = a.id WHERE a.layer_id = ?', [layerId])).toEqual([{ source: 'variant', unit_price: 900.5, quantity: 1.21 }]);

    const ordersBefore = ms().orders;
    const variantsBefore = cat().productVariants;
    resetPersistenceForTests();
    resetStores();
    startOn(db);
    expect(cat().productVariants).toStrictEqual(variantsBefore);
    expect(ms().orders).toStrictEqual(ordersBefore);
    expect(ms().orders[0].rooms[0].windows[0].productLayers[0].pricing).toMatchObject({ variantId, fabricId, unitPrice: 555 });
  });

  it('tür fiyatı boş kalır null (0 değil); düzenleme ve arşiv yazılır; arşivli tür seçili satırda okunmaya devam eder', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const { variantId, layerId } = buildVariantTree();
    const free = cat().addProductVariant('jaluzi', 'Fiyatsız', '')!;
    expect(db.all<Record<string, SqlValue>>('SELECT unit_price FROM variant_prices WHERE id = ?', [free])[0].unit_price).toBeNull();

    cat().updateProductVariant(variantId, 'Ahşap 35 mm', '950');
    cat().archiveProductVariant(variantId, T0);
    expect(withPrices<Record<string, SqlValue>>(db, 'product_variants', 'WHERE id = ?', [variantId])[0]).toMatchObject({
      name: 'Ahşap 35 mm',
      unit_price: 950,
      archived_at: T0,
      deleted: 0,
    });

    const state = loadAll(db);
    expect(state.productVariants.find((variant) => variant.id === variantId)).toMatchObject({ archivedAt: T0, name: 'Ahşap 35 mm' });
    // Kullanan satır bozulmadı: birim fiyat 555, tür kimliği yerinde.
    const layer = state.orders[0].rooms[0].windows[0].productLayers.find((candidate) => candidate.id === layerId)!;
    expect(layer.pricing).toMatchObject({ variantId, unitPrice: 555 });
  });

  it('tür birimi (AG) kaydedilir ve yüklenir; birim düzenlemesi de yazılır', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const mt = cat().addProductVariant('jaluzi', 'Metreli', '950', 'mt')!;
    expect(db.all<Record<string, SqlValue>>('SELECT unit FROM product_variants WHERE id = ?', [mt])[0].unit).toBe('mt');
    cat().updateProductVariant(mt, 'Metreli', '950', 'adet');
    expect(db.all<Record<string, SqlValue>>('SELECT unit FROM product_variants WHERE id = ?', [mt])[0].unit).toBe('adet');
    expect(loadAll(db).productVariants.find((variant) => variant.id === mt)).toMatchObject({ unit: 'adet', unitPrice: 950 });
  });

  it('yedek: tür ve variant_id yedeğe girer, aynı dosyadan geri yüklenince döner; ham dökümde yeni alanlar var', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const { variantId, fabricId, layerId } = buildVariantTree();

    const target = path.join(tmpDir, 'yedek.db');
    writeBackupFile(getAppDb(), target, T0);
    const backup = openFile('yedek.db');
    expect(inspectBackup(backup)).toMatchObject({ ok: true });
    expect(backup.all<Record<string, SqlValue>>('SELECT id, name FROM product_variants')).toEqual([{ id: variantId, name: 'Ahşap 25 mm' }]);
    backup.close();

    // Başka bir veritabanına geri yükle, sonra yükle.
    const other = openFile('other.db');
    migrate(other);
    restoreFromFile(other, target, T0);
    const reloaded = loadAll(other);
    expect(reloaded.productVariants.map((variant) => variant.id)).toEqual([variantId]);
    expect(reloaded.orders[0].rooms[0].windows[0].productLayers.find((layer) => layer.id === layerId)!.pricing).toMatchObject({
      variantId,
      fabricId,
      unitPrice: 555,
    });

    // Canlı kalıcılık üzerinden geri yükleme de aynı: boşalt, geri yükle, yeniden kur.
    reloadFromDb();
    expect(cat().productVariants).toHaveLength(1);
  });

  it('belge HTML: kayıt adı kumaş sütununda, tür adı altında; eski görüntüde fabricSub yok sayılır', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    buildVariantTree();
    ms().lockOrder(ms().orders[0].id, T0);

    const input = {
      order: ms().orders[0],
      customer: { name: 'Ayşe', address: null, phone: null },
      shop: { ...defaultShopSettings(), shopName: 'Perde Evi' },
      fabrics: cat().fabrics,
      pleatTypes: cat().pleatTypes,
      variants: cat().productVariants,
    };
    const html = renderDocumentHtml(buildOrderDocument(input, 'quote'), '');
    expect(html).toContain('Ahşap 25 mm');
    expect(html).toContain('Taç – Picasso – Beyaz');
    expect(html.indexOf('Taç – Picasso – Beyaz')).toBeLessThan(html.indexOf('Ahşap 25 mm'));

    // Eski sözleşme görüntüsü: DocLine'da fabricSub alanı yok -> çökmeden, ikinci satırsız basılır.
    const legacy = buildOrderDocument({ ...input, variants: [] }, 'quote');
    for (const room of legacy.rooms) for (const win of room.windows) for (const line of win.lines) delete (line as { fabricSub?: unknown }).fabricSub;
    const legacyHtml = renderDocumentHtml(legacy, '');
    expect(legacyHtml).toContain('Taç – Picasso – Beyaz');
    expect(legacyHtml).not.toContain('undefined');
  });

  it('süs ek kalemi (source option) kaydedilir, yüklenir; kapanınca tombstone olur', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const customerId = cs().addCustomer({ name: 'Ayşe', phone: '1', address: 'x' })!;
    ms().createOrder(customerId);
    ms().addRoom();
    ms().addWindow(BOX);
    const windowId = ms().rooms[0].windows[0].id;
    ms().addFon(windowId, 'left');
    const layerId = ms().rooms[0].windows[0].productLayers[0].id;
    ms().setLayerOptions(windowId, layerId, { border: 'left' });

    const addon = ms().rooms[0].windows[0].productLayers[0].addons[0];
    expect(addon).toMatchObject({ name: 'Bordür', source: 'option' });
    expect(withPrices<Record<string, SqlValue>>(db, 'layer_addons', 'WHERE id = ?', [addon.id])[0]).toMatchObject({
      source: 'option',
      name: 'Bordür',
      quantity: 1,
      unit_price: null,
      deleted: 0,
    });

    const ordersBefore = ms().orders;
    resetPersistenceForTests();
    resetStores();
    startOn(db);
    expect(ms().orders).toStrictEqual(ordersBefore);

    ms().selectOrder(ms().orders[0].id);
    ms().setLayerOptions(windowId, layerId, { border: null });
    expect(db.all<Record<string, SqlValue>>('SELECT deleted FROM layer_addons WHERE id = ?', [addon.id])[0].deleted).toBe(1);
    expect(loadAll(db).orders[0].rooms[0].windows[0].productLayers[0].addons).toEqual([]);
  });
});
