import { TABLET_PLACEMENT_BOX_DP } from '../theme/layout';
import { setEditBlockedOrders } from './editHoldGate';
import { useMeasurementStore } from './measurementStore';
import { setReadOnlyMode } from './writeGate';

const ms = () => useMeasurementStore.getState();
let orderId: string;

beforeEach(() => {
  setReadOnlyMode(false);
  setEditBlockedOrders([]);
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  orderId = ms().createOrder('c1');
});

afterAll(() => {
  setReadOnlyMode(false);
  setEditBlockedOrders([]);
});

describe('addNamedRoom', () => {
  it('adıyla oda ve bir boş pencere ekler, odayı seçer, işi ölçülüyor yapar', () => {
    const added = ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP);

    expect(ms().rooms.map((room) => room.name)).toEqual(['Salon']);
    expect(ms().rooms[0].windows.map((win) => win.id)).toEqual([added?.windowId]);
    expect(ms().selectedRoomId).toBe(added?.roomId);
    expect(ms().orders[0].status).toBe('measuring');
  });

  it('aynı ad ikinci kez verilince sıra alır; boş ad oda açmaz', () => {
    ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP);
    ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP);

    expect(ms().addNamedRoom('   ', TABLET_PLACEMENT_BOX_DP)).toBeNull();
    expect(ms().rooms.map((room) => room.name)).toEqual(['Salon', 'Salon 2']);
  });

  it('tamamlanmış, tutuşu başkasında ve salt okunur işte yazmaz', () => {
    ms().lockOrder(orderId, '2026-12-01T10:00:00.000Z');
    expect(ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP)).toBeNull();
    ms().unlockOrder(orderId);

    setEditBlockedOrders([orderId]);
    expect(ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP)).toBeNull();
    setEditBlockedOrders([]);

    setReadOnlyMode(true);
    expect(ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP)).toBeNull();
    expect(ms().rooms).toEqual([]);
  });
});

describe('copyWindow', () => {
  it('ölçüleriyle aynı odanın sonuna kopyalar ve Geri Al ile döner', () => {
    ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP);
    const source = ms().rooms[0].windows[0];
    ms().setSegmentWidth(source.id, source.widthSegments[0].id, 180);
    ms().setWindowHeight(source.id, 'left', 260);

    const copyId = ms().copyWindow(source.id, TABLET_PLACEMENT_BOX_DP);

    const [, copy] = ms().rooms[0].windows;
    expect(copy.id).toBe(copyId);
    expect(copy.widthSegments[0].width).toBe(180);
    expect(copy.leftHeight).toBe(260);
    expect(ms().selectedWindowId).toBe(copyId);

    ms().undo();
    expect(ms().rooms[0].windows).toHaveLength(1);
  });

  it('bulunmayan pencere ve salt okunur iş: null', () => {
    ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP);
    const source = ms().rooms[0].windows[0];

    expect(ms().copyWindow('yok', TABLET_PLACEMENT_BOX_DP)).toBeNull();
    setReadOnlyMode(true);
    expect(ms().copyWindow(source.id, TABLET_PLACEMENT_BOX_DP)).toBeNull();
    expect(ms().rooms[0].windows).toHaveLength(1);
  });
});

const layers = (roomIndex = 0, winIndex = 0) => ms().rooms[roomIndex].windows[winIndex].productLayers;

/** İki odada birer stor; kaynak (ilk oda) fiyatlı, seçili oda ikinci. */
function twoRoomStors(): { sourceId: string; peerId: string; rooms: [string, string] } {
  const first = ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP)!;
  const sourceId = ms().addQuickProduct(first.windowId, 'stor')!;
  ms().setLayerUnitPrice(first.windowId, sourceId, 900);
  const second = ms().addNamedRoom('Mutfak', TABLET_PLACEMENT_BOX_DP)!;
  const peerId = ms().addQuickProduct(second.windowId, 'stor')!;
  return { sourceId, peerId, rooms: [first.roomId, second.roomId] };
}

describe('addQuickProduct', () => {
  it('çipin türünden ürün ekler, kimliğini döner ve Geri Al ile kalkar', () => {
    const { windowId } = ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP)!;
    const id = ms().addQuickProduct(windowId, 'tul');

    expect(layers().map((layer) => layer.id)).toEqual([id]);
    ms().undo();
    expect(layers()).toEqual([]);
  });

  it('bilinmeyen çipte ve yazım kapalıyken eklemez', () => {
    const { windowId } = ms().addNamedRoom('Salon', TABLET_PLACEMENT_BOX_DP)!;
    expect(ms().addQuickProduct(windowId, 'yok')).toBeNull();
    setReadOnlyMode(true);
    expect(ms().addQuickProduct(windowId, 'tul')).toBeNull();
    expect(layers()).toEqual([]);
  });
});

describe('applyPricingInJob ve undoRooms', () => {
  it('bütün odalardaki eşlere yazar; Geri Al yalnız değişen odayı döndürür, açık oda değişmez', () => {
    const { sourceId, rooms } = twoRoomStors();
    ms().selectRoom(rooms[0]);

    const result = ms().applyPricingInJob(sourceId);

    expect(result).toEqual({ count: 1, roomIds: [rooms[1]] });
    expect(layers(1)[0].pricing.unitPrice).toBe(900);

    ms().undoRooms(result.roomIds);
    expect(layers(1)[0].pricing.unitPrice).toBeNull();
    expect(layers(0)[0].pricing.unitPrice).toBe(900);
    expect(ms().selectedRoomId).toBe(rooms[0]);
  });

  it('eş yoksa, tamamlanmış ya da salt okunur işte yazmaz', () => {
    const { sourceId } = twoRoomStors();
    const before = ms().orders;
    ms().lockOrder(orderId, '2026-12-01T10:00:00.000Z');
    expect(ms().applyPricingInJob(sourceId)).toEqual({ count: 0, roomIds: [] });
    ms().unlockOrder(orderId);
    setReadOnlyMode(true);
    expect(ms().applyPricingInJob(sourceId)).toEqual({ count: 0, roomIds: [] });
    setReadOnlyMode(false);
    expect(ms().applyPricingInJob('yok')).toEqual({ count: 0, roomIds: [] });
    expect(ms().rooms).toEqual(before[0].rooms);
  });
});
