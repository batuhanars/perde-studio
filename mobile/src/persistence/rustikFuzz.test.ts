import { defaultShopSettings } from '@shared/domain/catalog';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { loadAll } from './loadAll';
import { migrate } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';
const ms = () => useMeasurementStore.getState();
it('rastgele eylem dizisi (rustik atama, geri al/ileri al, kumaş, pencere sil): her adımda flush başarılı ve loadAll === store (Teslim H2d)', () => {
  let seed = 11;
  const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  for (let run = 0; run < 40; run++) {
    useCustomerStore.setState({ customers: [] });
    useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [] });
    useMeasurementStore.setState({ orders: [], selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {}, editingRoomId: null, editingRoomDraft: '', editingRoomSelectAll: false, editingNote: null });
    const db = openNodeDb(); migrate(db);
    const cat = () => useCatalogStore.getState();
    const state = () => ({ customers: useCustomerStore.getState().customers, orders: ms().orders, brands: cat().brands, fabrics: cat().fabrics, pleatTypes: cat().pleatTypes, productVariants: cat().productVariants, contractClauses: cat().contractClauses, settings: cat().settings });
    const persister = createPersister(db, { customers: [], orders: [], brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
    const cid = useCustomerStore.getState().addCustomer({ name: 'A', phone: '1', address: 'x' })!;
    const mt = cat().addFabric({ category: 'fabric', brand: 'V', model: 'M', color: '', unit: 'mt', unitPrice: 2900 })!;
    const ad = cat().addFabric({ category: 'fabric', brand: 'V', model: 'A', color: '', unit: 'adet', unitPrice: 450 })!;
    ms().createOrder(cid); ms().addRoom(); ms().addWindow(412); ms().addWindow(412);
    const log: number[] = [];
    for (let i = 0; i < 60; i++) {
      const room = ms().rooms[0];
      if (!room || room.windows.length === 0) { if (!room) ms().addRoom(); ms().addWindow(412); }
      const win = ms().rooms[0].windows[rnd(ms().rooms[0].windows.length)];
      const layers = win.productLayers;
      const pick = () => layers[rnd(layers.length)];
      const ids = () => layers.filter(() => rnd(2) === 0).map((l) => l.id);
      const a = rnd(14);
      log.push(a);
      if (a === 0) ms().addFon(win.id, rnd(2) ? 'left' : 'right');
      else if (a === 1) ms().addTul(win.id);
      else if (a === 2) ms().addRustik(win.id, ids());
      else if (a === 3 && layers.length) ms().removeProductLayer(win.id, pick().id);
      else if (a === 4) ms().undo();
      else if (a === 5) ms().redo();
      else if (a === 6) { const r = layers.filter((l) => l.type === 'rustik'); if (r.length) ms().setRustikAttachments(win.id, r[rnd(r.length)].id, ids()); }
      else if (a === 7 && layers.length) ms().setLayerFabric(win.id, pick().id, rnd(2) ? mt : ad);
      else if (a === 8 && layers.length) ms().setLayerQuantity(win.id, pick().id, 1 + rnd(5));
      else if (a === 9) ms().removeWindow(win.id);
      else if (a === 10) ms().addWindow(412);
      else if (a === 11 && layers.length) ms().setProductSize(win.id, pick().id, 'width', 100 + rnd(300));
      else if (a === 12) ms().addGuneslik(win.id);
      else ms().addMechanical(win.id, 'stor');
      const res = persister.flush(state());
      if (res.status === 'failed') throw new Error(`flush failed run ${run} step ${i} log ${log} ${String((res as any).error)}`);
      let same = true; try { expect(loadAll(db).orders).toStrictEqual(ms().orders); } catch (e) { same = false; }
      if (!same) throw new Error(`mismatch run ${run} step ${i} log ${log}`);
    }
  }
});
