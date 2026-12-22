import fs from 'fs';
import os from 'os';
import path from 'path';

import { defaultShopSettings } from '@shared/domain/catalog';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { writeBackupFile, restoreFromFile } from './backup';
import type { Db } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { migrate } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';

const ms = () => useMeasurementStore.getState();
const CATALOG = { brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() };

function reset(): void {
  useCustomerStore.setState({ customers: [] });
  useMeasurementStore.setState({
    orders: [],
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
    editingNote: null,
  });
}

describe('rustik ataması: emülatörde görülen dizi (Teslim H2d)', () => {
  beforeEach(reset);

  /** Sol Fon, Sağ Fon, Tül, R1 [iki fon], R2 [tül]; fiyatlar; Sol Fon sil + Geri Al. Her adımda flush. */
  function scenario(db: Db) {
    const persister = createPersister(db, { customers: [], orders: [], ...CATALOG });
    const customerId = useCustomerStore.getState().addCustomer({ name: 'Ayşe', phone: '0532', address: 'Kadıköy' })!;
    const flush = () => persister.flush({ customers: useCustomerStore.getState().customers, orders: ms().orders, ...CATALOG });
    flush();
    const steps: (() => void)[] = [
      () => ms().createOrder(customerId),
      () => ms().addRoom(),
      () => ms().addWindow(412),
      () => ms().addFon(win().id, 'left'),
      () => ms().addFon(win().id, 'right'),
      () => ms().addTul(win().id),
      () => ms().addRustik(win().id, [win().productLayers[0].id, win().productLayers[1].id]),
      () => ms().setProductSize(win().id, win().productLayers[3].id, 'width', 320),
      () => ms().setLayerUnitPrice(win().id, win().productLayers[3].id, 2900),
      () => ms().addRustik(win().id, [win().productLayers[2].id]),
      () => ms().setLayerQuantity(win().id, win().productLayers[4].id, 2),
      () => ms().setLayerUnitPrice(win().id, win().productLayers[4].id, 450),
      () => ms().removeProductLayer(win().id, win().productLayers[0].id),
      () => ms().undo(),
    ];
    for (const step of steps) {
      step();
      flush();
      expect(loadAll(db).orders).toStrictEqual(ms().orders);
    }
    return { persister, flush };
  }

  const win = () => ms().rooms[0].windows[0];

  it('her adımdan sonra loadAll === store; yeniden açılışta 5 katman, 2 rustik', () => {
    const db = openNodeDb();
    migrate(db);
    scenario(db);
    const layers = loadAll(db).orders[0].rooms[0].windows[0].productLayers;
    expect(layers.map((layer) => layer.type)).toEqual(['fon', 'fon', 'tul', 'rustik', 'rustik']);
    expect(layers[3]).toMatchObject({ attachedLayerIds: [layers[0].id, layers[1].id], width: 320 });
    expect(layers[4]).toMatchObject({ attachedLayerIds: [layers[2].id] });
  });

  it('yedekten geri yükleme aynı veriyi verir', () => {
    const db = openNodeDb();
    migrate(db);
    scenario(db);
    const before = loadAll(db);

    const dir = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'h2d-'));
    const file = require('path').join(dir, 'yedek.db');
    const live = require('node:sqlite');
    // Yedeği dosya tabanlı bir veritabanından al: VACUUM INTO bellek veritabanında da çalışır.
    writeBackupFile(db, file, '2026-10-22T10:00:00.000Z');
    const target = openNodeDb();
    migrate(target);
    restoreFromFile(target, file, '2026-10-22T10:00:00.000Z');
    expect(loadAll(target)).toStrictEqual(before);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
