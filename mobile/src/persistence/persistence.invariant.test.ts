import { defaultShopSettings } from '@shared/domain/catalog';
import { isMechanicalLayer } from '@shared/domain/product';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import type { Db } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { migrate } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';

/**
 * ANA INVARIANT (contract §7/S1): gerçek store eylemleriyle bir senaryo
 * yürütülür; HER adımdan sonra flush edilir ve `loadAll` sonucu store'daki
 * `orders`/`customers` ile derin (strict) eşit olmalıdır. Karşılaştırma
 * gevşetilmez: `toStrictEqual`, arşivliler dahil, sıra dahil.
 */

const BOX = 412;
const CATALOG = { brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() };

const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();

function selectedRoom() {
  const room = ms().rooms.find((candidate) => candidate.id === ms().selectedRoomId);
  if (room === undefined) throw new Error('seçili oda yok');
  return room;
}

function lastWindow() {
  const windows = selectedRoom().windows;
  return windows[windows.length - 1];
}

function windowById(id: string) {
  for (const room of ms().rooms) {
    const found = room.windows.find((win) => win.id === id);
    if (found !== undefined) return found;
  }
  throw new Error(`pencere yok: ${id}`);
}

interface Step {
  name: string;
  run: () => void;
}

describe('ana invariant: her store eyleminden sonra loadAll(flush) === store', () => {
  let db: Db;

  beforeEach(() => {
    db = openNodeDb();
    migrate(db);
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
  });

  it('müşteri -> sipariş -> odalar -> pencere -> parçalar -> ölçü -> not -> ürünler -> cam sil -> pencere sil/geri al/taşı -> oda sil', () => {
    const persister = createPersister(db, { customers: [], orders: [], brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
    let customerId = '';
    let room1 = '';
    let room2 = '';
    let w1 = '';
    let w2 = '';
    let w3 = '';

    const seenTypes = new Set<string>();
    let sawGlasslessMechanical = false;
    const unchangedSteps: string[] = [];

    const steps: Step[] = [
      { name: 'müşteri ekle', run: () => { customerId = cs().addCustomer({ name: 'Ayşe Yılmaz', phone: '0532', address: 'Kadıköy' })!; } },
      { name: 'sipariş oluştur', run: () => { ms().createOrder(customerId); } },
      { name: 'oda 1 ekle (sipariş draft -> measuring)', run: () => { room1 = ms().addRoom()!; } },
      { name: 'oda 2 ekle', run: () => { room2 = ms().addRoom()!; } },
      { name: 'oda 2 yeniden adlandır (satır içi düzenleme)', run: () => { ms().beginEditingRoomName(room2, false); ms().setEditingRoomDraft('S.O'); ms().commitEditingRoomName(); } },
      { name: 'oda 1 seç', run: () => { ms().selectRoom(room1); } },
      { name: 'pencere 1 ekle (duvar-cam-duvar)', run: () => { ms().addWindow(BOX); w1 = lastWindow().id; } },
      { name: '+ Cam', run: () => { ms().addSegment(w1, 'glass'); } },
      { name: '+ Duvar', run: () => { ms().addSegment(w1, 'wall'); } },
      { name: 'parça genişliği 92,5', run: () => { ms().setSegmentWidth(w1, windowById(w1).widthSegments[1].id, 92.5); } },
      { name: 'sol yükseklik 210', run: () => { ms().setWindowHeight(w1, 'left', 210); } },
      { name: 'parçayı yukarı taşı', run: () => { ms().moveSegmentUp(w1, windowById(w1).widthSegments[3].id); } },
      { name: 'parça türünü değiştir (duvar -> cam)', run: () => { ms().setSegmentKind(w1, windowById(w1).widthSegments[4].id, 'glass'); } },
      { name: 'pencere notu', run: () => { ms().setNote(w1, { kind: 'window' }, 'tavan eğimli'); } },
      { name: 'parça notu', run: () => { ms().setNote(w1, { kind: 'segment', segmentId: windowById(w1).widthSegments[1].id }, 'kapı'); } },
      { name: 'tül ekle (ölçüsüz)', run: () => { ms().addTul(w1); } },
      { name: 'fon (sol) ekle', run: () => { ms().addFon(w1, 'left'); } },
      { name: 'rustik ekle', run: () => { ms().addRustik(w1); } },
      { name: 'fon (sağ) ekle', run: () => { ms().addFon(w1, 'right'); } },
      { name: 'fon ölçüsü (genişlik)', run: () => { ms().setProductSize(w1, windowById(w1).productLayers[1].id, 'width', 180); } },
      { name: 'ürün notu', run: () => { ms().setNote(w1, { kind: 'product', layerId: windowById(w1).productLayers[1].id }, 'pile 2.5'); } },
      { name: 'stor ekle', run: () => { ms().addMechanical(w1, 'stor'); } },
      { name: 'boş camlara jaluzi', run: () => { ms().addMechanicalToEmptyGlasses(w1, 'jaluzi'); } },
      { name: 'stor ölçüsü', run: () => { const stor = windowById(w1).productLayers.find((layer) => layer.type === 'stor')!; ms().setProductSize(w1, stor.id, 'height', 140); } },
      {
        name: 'mekaniği başka cama bağla',
        run: () => {
          const win = windowById(w1);
          const glasses = win.widthSegments.filter((segment) => segment.kind === 'glass');
          const stor = win.productLayers.find((layer) => layer.type === 'stor')!;
          ms().setMechanicalSegment(w1, stor.id, glasses[glasses.length - 1].id);
        },
      },
      { name: 'bir cam parçayı SİL: bağlı mekanikler komşu cama taşınır / silinir', run: () => { const glass = windowById(w1).widthSegments.find((segment) => segment.kind === 'glass')!; ms().removeSegment(w1, glass.id); } },
      { name: 'ölçüyü temizle (null)', run: () => { ms().setSegmentWidth(w1, windowById(w1).widthSegments[0].id, 40); ms().setSegmentWidth(w1, windowById(w1).widthSegments[0].id, null); } },
      { name: 'ürün katmanı sil', run: () => { ms().removeProductLayer(w1, windowById(w1).productLayers[0].id); } },
      { name: 'pencere 2 ekle', run: () => { ms().addWindow(BOX); w2 = lastWindow().id; } },
      { name: 'pencere 3 ekle, tüm parçaları sil, camsız mekanik (segmentId = null)', run: () => { ms().addWindow(BOX); w3 = lastWindow().id; for (const segment of [...windowById(w3).widthSegments]) ms().removeSegment(w3, segment.id); } },
      { name: 'camsız pencereye plise', run: () => { ms().addMechanical(w3, 'plise'); } },
      { name: 'pencere 2 sürükle (moveWindow)', run: () => { ms().moveWindow(w2, { x: 3.5, y: 1.25 }); } },
      { name: 'pencere 1 SİL', run: () => { ms().removeWindow(w1); } },
      { name: 'GERİ AL (pencere dirilir)', run: () => { ms().undo(); } },
      { name: 'ileri al (yine silinir)', run: () => { ms().redo(); } },
      { name: 'geri al (yine dirilir)', run: () => { ms().undo(); } },
      { name: 'pencere taşı (geri alınmış pencere)', run: () => { ms().moveWindow(w1, { x: 0.5, y: 2 }); } },
      { name: 'oda 2 seç, pencere ekle', run: () => { ms().selectRoom(room2); ms().addWindow(BOX); } },
      { name: 'müşteri bilgisi düzenle', run: () => { cs().updateCustomer(customerId, { name: 'Ayşe Yıldız', phone: '0533', address: 'Moda' }); } },
      { name: 'oda 1 SİL (altındaki her şey)', run: () => { ms().removeRoom(room1); } },
      { name: 'ikinci sipariş', run: () => { ms().createOrder(customerId); } },
      { name: 'ikinci siparişe oda', run: () => { ms().addRoom(); } },
    ];

    expect(steps.length).toBeGreaterThanOrEqual(40);
    expect(steps.length).toBe(42);

    for (const step of steps) {
      step.run();
      for (const order of ms().orders) {
        for (const layer of order.rooms.flatMap((room) => room.windows.flatMap((win) => win.productLayers))) {
          seenTypes.add(layer.type);
          if (isMechanicalLayer(layer) && layer.segmentId === null) sawGlasslessMechanical = true;
        }
      }
      const state = { customers: cs().customers, orders: ms().orders, ...CATALOG };
      const result = persister.flush(state);
      expect({ step: step.name, result: result.status === 'failed' ? String(result.error) : 'ok' }).toEqual({
        step: step.name,
        result: 'ok',
      });
      if (result.status === 'unchanged') unchangedSteps.push(step.name);
      // Gevşetme yok: strict, sıra dahil, arşivliler dahil.
      const loaded = loadAll(db);
      expect({ step: step.name, ...loaded }).toStrictEqual({ step: step.name, ...state });
    }

    // Senaryo gerçekten bütün ürün tiplerine ve camsız mekaniğe dokundu mu?
    expect([...seenTypes].sort()).toEqual(['fon', 'jaluzi', 'plise', 'rustik', 'stor', 'tul']);
    expect(sawGlasslessMechanical).toBe(true);
    // Yalnız UI durumu (oda seçimi) SQL'e dokunmaz; geri kalan her adım gerçekten veri değiştirmeli.
    expect(unchangedSteps).toEqual(['oda 1 seç']);
    expect(db.all("SELECT id FROM windows WHERE deleted = 1").length).toBeGreaterThan(0);
  });
});
