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
