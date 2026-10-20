import { isOrderLocked, lockedLabel } from '../domain/order';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

const BOX = 412;
const T0 = '2026-10-12T10:00:00.000Z';
const T1 = '2026-11-03T09:00:00.000Z';

const ms = () => useMeasurementStore.getState();
const order = () => ms().orders.find((candidate) => candidate.id === orderId)!;
const room = () => ms().rooms.find((candidate) => candidate.id === ms().selectedRoomId)!;
const win = () => room().windows[0];

let orderId: string;
let fabricId: string;

beforeEach(() => {
  useCatalogStore.setState({ fabrics: [], pleatTypes: [] });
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
  fabricId = useCatalogStore.getState().addFabric({ brand: 'A', model: 'B', color: '', unit: 'mt', unitPrice: 100 })!;
  orderId = ms().createOrder('c1');
  ms().addRoom();
  ms().addWindow(BOX);
  ms().addTul(win().id);
  ms().setSegmentWidth(win().id, win().widthSegments[1].id, 100);
});

/** Engellenen eylem sonrası referans-eşitliği: persister bu state'i diff'ler, aynı referans = yazım yok. */
function snapshot() {
  const s = ms();
  return {
    orders: s.orders,
    rooms: s.rooms,
    history: s.historyByRoom,
    selectedWindowId: s.selectedWindowId,
    selectedRoomId: s.selectedRoomId,
  };
}

describe('lockOrder / unlockOrder', () => {
  it('yeni sipariş açık; kilitle lockedAt yazar, açınca null, yeniden kilitle yeni an', () => {
    expect(order().lockedAt).toBeNull();
    expect(isOrderLocked(order())).toBe(false);

    ms().lockOrder(orderId, T0);
    expect(order().lockedAt).toBe(T0);
    expect(isOrderLocked(order())).toBe(true);

    ms().lockOrder(orderId, T1); // zaten kilitli: tarih değişmez
    expect(order().lockedAt).toBe(T0);

    ms().unlockOrder(orderId);
    expect(order().lockedAt).toBeNull();

    ms().lockOrder(orderId, T1);
    expect(order().lockedAt).toBe(T1);
  });

  it('bilinmeyen sipariş no-op; başka siparişe dokunmaz', () => {
    const other = ms().createOrder('c1');
    const before = ms().orders;
    ms().lockOrder('yok', T0);
    ms().unlockOrder('yok');
    expect(ms().orders).toBe(before);
    ms().lockOrder(orderId, T0);
    expect(ms().orders.find((o) => o.id === other)!.lockedAt).toBeNull();
  });

  it('lockedLabel: kilitliyse "Sipariş tamamlandı · GG.AA.YYYY", açıksa null', () => {
    expect(lockedLabel({ lockedAt: null })).toBeNull();
    const d = new Date(T0);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    expect(lockedLabel({ lockedAt: T0 })).toBe(`Sipariş tamamlandı · ${dd}.${mm}.${d.getFullYear()}`);
  });
});

describe('kilitliyken store koruması (L-b)', () => {
  const blocked: [string, () => void][] = [
    ['genişlik parçası değeri', () => ms().setSegmentWidth(win().id, win().widthSegments[1].id, 150)],
    ['yükseklik', () => ms().setWindowHeight(win().id, 'left', 210)],
    ['parça ekle', () => ms().addSegment(win().id, 'wall')],
    ['parça sil', () => ms().removeSegment(win().id, win().widthSegments[0].id)],
    ['ürün ekle (tül)', () => ms().addTul(win().id)],
    ['ürün ekle (fon)', () => ms().addFon(win().id, 'left')],
    ['mekanik ekle', () => ms().addMechanical(win().id, 'stor')],
    ['kumaş seç', () => ms().setLayerFabric(win().id, win().productLayers[0].id, fabricId)],
    ['miktar elle', () => ms().setLayerQuantity(win().id, win().productLayers[0].id, 12)],
    ['birim fiyat', () => ms().setLayerUnitPrice(win().id, win().productLayers[0].id, 999)],
    ['not', () => ms().setNote(win().id, { kind: 'window' }, 'not')],
    ['pencere ekle', () => ms().addWindow(BOX)],
    ['pencere sil', () => ms().removeWindow(win().id)],
    ['oda ekle', () => void ms().addRoom()],
    ['oda sil', () => ms().removeRoom(room().id)],
    ['oda adı', () => ms().renameRoom(room().id, 'Yeni Ad')],
    ['oda adı düzenlemeyi başlat', () => ms().beginEditingRoomName(room().id, false)],
    ['iskonto', () => ms().setOrderDiscount(orderId, 500)],
    ['iskonto yüzdesi', () => ms().setOrderDiscountPercent(orderId, 10)],
    ['aksesuar ekle', () => void ms().addOrderItem(orderId, { name: 'Korniş', quantity: 1, unit: 'mt', unitPrice: 10 })],
    ['geri al', () => ms().undo()],
    ['ileri al', () => ms().redo()],
  ];

  it.each(blocked)('%s: state değişmez, geçmiş adımı yok', (_name, action) => {
    ms().addOrderItem(orderId, { name: 'Önceki', quantity: 1, unit: 'mt', unitPrice: 10 });
    ms().lockOrder(orderId, T0);
    const before = snapshot();
    const item = order().items[0];

    action();

    const after = snapshot();
    expect(after.orders).toBe(before.orders);
    expect(after.rooms).toBe(before.rooms);
    expect(after.history).toBe(before.history);
    expect(after.selectedWindowId).toBe(before.selectedWindowId);
    expect(after.selectedRoomId).toBe(before.selectedRoomId);
    expect(order().items[0]).toBe(item);
  });

  it('aksesuar düzenle / sil de engelli', () => {
    const itemId = ms().addOrderItem(orderId, { name: 'Korniş', quantity: 1, unit: 'mt', unitPrice: 10 })!;
    ms().lockOrder(orderId, T0);
    const before = ms().orders;
    ms().updateOrderItem(orderId, itemId, { name: 'Başka', quantity: 2, unit: 'mt', unitPrice: 20 });
    ms().removeOrderItem(orderId, itemId);
    expect(ms().orders).toBe(before);
  });

  it('geri al: geçmişte adım varken bile kilitliyken işlemez', () => {
    expect(ms().historyByRoom[room().id].past.length).toBeGreaterThan(0);
    ms().lockOrder(orderId, T0);
    const before = snapshot();
    ms().undo();
    expect(ms().orders).toBe(before.orders);
    expect(ms().historyByRoom).toBe(before.history);
  });

  it('izinli iki eylem çalışır: kapora ve teslim tarihi', () => {
    ms().lockOrder(orderId, T0);
    const history = ms().historyByRoom;
    ms().setOrderDeposit(orderId, 4000);
    ms().setDeliveryDate(orderId, '2026-12-01');
    expect(order().deposit).toBe(4000);
    expect(order().deliveryDate).toBe('2026-12-01');
    expect(order().lockedAt).toBe(T0);
    expect(ms().historyByRoom).toBe(history);
  });

  it('bakmak serbest: pencere seçimi çalışır', () => {
    ms().lockOrder(orderId, T0);
    ms().selectWindow(win().id);
    expect(ms().selectedWindowId).toBe(win().id);
    ms().selectWindow(null);
    expect(ms().selectedWindowId).toBeNull();
  });

  it('başka (açık) sipariş kilitli siparişten etkilenmez', () => {
    ms().lockOrder(orderId, T0);
    const other = ms().createOrder('c1');
    ms().addRoom();
    expect(ms().orders.find((o) => o.id === other)!.rooms).toHaveLength(1);
    ms().setOrderDiscount(other, 7);
    expect(ms().orders.find((o) => o.id === other)!.discount).toBe(7);
  });

  it('arşivleme kilitliyken serbest', () => {
    ms().lockOrder(orderId, T0);
    ms().archiveOrders([orderId], T1);
    expect(order().archivedAt).toBe(T1);
  });
});

describe('oda adı düzenleme taslağı kilitten sonra (PM L2 maddesi 1)', () => {
  it('commitEditingRoomName kilitliyken adı yazmaz, düzenlemeyi kapatır', () => {
    const roomId = room().id;
    const originalName = room().name;
    ms().beginEditingRoomName(roomId, false);
    ms().setEditingRoomDraft('Yeni Ad');
    expect(ms().editingRoomId).toBe(roomId);

    ms().lockOrder(orderId, T0);
    const before = snapshot();
    ms().commitEditingRoomName();

    expect(room().name).toBe(originalName);
    expect(ms().editingRoomId).toBeNull();
    expect(ms().editingRoomDraft).toBe('');
    expect(snapshot()).toEqual(before);
  });
});

describe('kilit açılınca eylemler geri gelir', () => {
  it('aynı eylemler yeniden çalışır', () => {
    ms().lockOrder(orderId, T0);
    ms().setSegmentWidth(win().id, win().widthSegments[1].id, 150);
    ms().setOrderDiscount(orderId, 500);
    expect(win().widthSegments[1].width).toBe(100);
    expect(order().discount).toBeNull();

    ms().unlockOrder(orderId);
    ms().setSegmentWidth(win().id, win().widthSegments[1].id, 150);
    ms().setOrderDiscount(orderId, 500);
    expect(win().widthSegments[1].width).toBe(150);
    expect(order().discount).toBe(500);
    const roomCount = ms().rooms.length;
    ms().addRoom();
    expect(ms().rooms).toHaveLength(roomCount + 1);
  });
});

describe('setOrderModelNo / setOrderNote (Sipariş Başlığı H-a)', () => {
  it('kırpar, boşu null yapar, çok satırlı notu korur', () => {
    ms().setOrderModelNo(orderId, '  A-12  ');
    expect(order().modelNo).toBe('A-12');
    ms().setOrderNote(orderId, ' satir1\nsatir2 ');
    expect(order().note).toBe('satir1\nsatir2');

    ms().setOrderModelNo(orderId, '   ');
    ms().setOrderNote(orderId, '');
    expect(order().modelNo).toBeNull();
    expect(order().note).toBeNull();
  });

  it('değişmeyen değer no-op: sipariş referansı aynı kalır', () => {
    ms().setOrderModelNo(orderId, 'A-12');
    ms().setOrderNote(orderId, 'not');
    const before = snapshot();
    ms().setOrderModelNo(orderId, ' A-12 ');
    ms().setOrderNote(orderId, 'not');
    expect(snapshot()).toStrictEqual(before);
    expect(ms().orders).toBe(before.orders);
  });

  it('kilitliyken yazmaz (state referansı aynı), kilit açılınca yazar', () => {
    ms().setOrderModelNo(orderId, 'A-12');
    ms().setOrderNote(orderId, 'not');
    ms().lockOrder(orderId, T0);
    const before = snapshot();
    ms().setOrderModelNo(orderId, 'B-99');
    ms().setOrderNote(orderId, 'baska');
    ms().setOrderNote(orderId, '');
    expect(ms().orders).toBe(before.orders);
    expect(order().modelNo).toBe('A-12');
    expect(order().note).toBe('not');

    ms().unlockOrder(orderId);
    ms().setOrderModelNo(orderId, 'B-99');
    ms().setOrderNote(orderId, 'baska');
    expect(order().modelNo).toBe('B-99');
    expect(order().note).toBe('baska');
  });
});
