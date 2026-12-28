import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TABLET_PLACEMENT_BOX_DP } from '../../../theme/layout';
import { ensureSampleOrder, SAMPLE_CUSTOMER_NAME } from './sampleOrder';

beforeEach(() => {
  useCustomerStore.setState({ customers: [] });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
});

describe('ensureSampleOrder', () => {
  it('bir müşteri, bir sipariş, ürünlü pencereyle tek oda kurar; ölçüler boştur', () => {
    ensureSampleOrder(TABLET_PLACEMENT_BOX_DP);
    const state = useMeasurementStore.getState();
    expect(useCustomerStore.getState().customers.map((c) => c.name)).toEqual([SAMPLE_CUSTOMER_NAME]);
    expect(state.orders).toHaveLength(1);
    expect(state.selectedOrderId).toBe(state.orders[0].id);
    expect(state.rooms.map((r) => r.name)).toEqual(['Salon']);
    expect(state.rooms[0].windows).toHaveLength(2);
    expect(state.rooms[0].windows[1].productLayers.length).toBeGreaterThan(0);
    expect(state.rooms[0].windows[0].leftHeight).toBeNull();
    expect(state.historyByRoom).toEqual({}); // örnek veri "Geri Al"a girmez
  });

  it('ikinci açılışta aynı siparişi seçer, yenisini kurmaz', () => {
    ensureSampleOrder(TABLET_PLACEMENT_BOX_DP);
    const firstId = useMeasurementStore.getState().selectedOrderId;
    useMeasurementStore.setState({ selectedOrderId: null, rooms: [], selectedRoomId: null });
    ensureSampleOrder(TABLET_PLACEMENT_BOX_DP);
    expect(useMeasurementStore.getState().orders).toHaveLength(1);
    expect(useMeasurementStore.getState().selectedOrderId).toBe(firstId);
  });
});
