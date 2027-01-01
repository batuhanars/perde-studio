import { useCatalogStore } from './catalogStore';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';
import { isReadOnlyMode, setReadOnlyMode } from './writeGate';

const ms = () => useMeasurementStore.getState();
const BOX = 412;

let orderId: string;

beforeEach(() => {
  setReadOnlyMode(false);
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [] });
  useCustomerStore.setState({ customers: [] });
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
  orderId = ms().createOrder('c1');
  ms().addRoom();
  ms().addWindow(BOX);
});

afterAll(() => setReadOnlyMode(false));

describe('salt okunur kapısı (store)', () => {
  it('readOnly iken sipariş, oda, pencere, ödeme, kilit ve silme eylemleri reddedilir, state aynı kalır', () => {
    const before = ms();
    setReadOnlyMode(true);

    expect(ms().createOrder('c2')).toBe('');
    expect(ms().addRoom()).toBeNull();
    ms().addWindow(BOX);
    ms().setOrderDiscount(orderId, 'amount', 50);
    ms().setOrderDeposit(orderId, 100);
    expect(ms().addOrderPayment(orderId, 10, '2026-12-01')).toBeNull();
    ms().lockOrder(orderId, '2026-12-01T10:00:00.000Z');
    ms().holdOrder(orderId, '2026-12-01T10:00:00.000Z', 'not');
    ms().archiveOrders([orderId], '2026-12-01T10:00:00.000Z');
    expect(ms().deleteOrder(orderId)).toBe(false);
    ms().undo();

    expect(ms().orders).toBe(before.orders);
    expect(ms().rooms).toBe(before.rooms);
    expect(ms().historyByRoom).toBe(before.historyByRoom);
    expect(ms().orders[0].lockedAt).toBeNull();
  });

  it('readOnly iken müşteri ve katalog (firma ayarı, madde, kumaş) yazımları reddedilir', () => {
    setReadOnlyMode(true);
    expect(useCustomerStore.getState().addCustomer({ name: 'A', phone: '1', address: 'x' })).toBeNull();
    expect(useCustomerStore.getState().customers).toHaveLength(0);

    expect(useCatalogStore.getState().addContractClause('madde')).toBeNull();
    expect(useCatalogStore.getState().addFabric({ category: 'fabric', brand: 'A', model: 'B', color: '', unit: 'mt', unitPrice: 1 })).toBeNull();
    const shopBefore = useCatalogStore.getState().settings;
    useCatalogStore.getState().setShopInfo({ name: 'Yeni Ad', address: '', phone: '' });
    expect(useCatalogStore.getState().settings).toBe(shopBefore);
    expect(useCatalogStore.getState().setFabricAllowance(10)).toBe(false);
  });

  it('okuma yolları açık kalır: seçim, sunucudan yükleme (hydrate)', () => {
    setReadOnlyMode(true);
    ms().selectOrder(orderId);
    expect(ms().selectedOrderId).toBe(orderId);

    const orders = ms().orders;
    ms().hydrateOrders(orders, 5);
    expect(ms().orderNumberFloor).toBe(5);

    useCustomerStore.getState().hydrateCustomers([{ id: 'c9', name: 'B', phone: '2', address: 'y', createdAt: 'x', archivedAt: null }]);
    expect(useCustomerStore.getState().customers).toHaveLength(1);
    const catalog = useCatalogStore.getState();
    useCatalogStore.getState().hydrateCatalog({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: catalog.settings });
  });

  it('readOnly -> open dönüşünde yazma yeniden çalışır', () => {
    setReadOnlyMode(true);
    expect(isReadOnlyMode()).toBe(true);
    ms().setOrderDiscount(orderId, 'amount', 50);
    expect(ms().orders[0].discount).not.toBe(50);

    setReadOnlyMode(false);
    ms().setOrderDiscount(orderId, 'amount', 50);
    expect(ms().orders[0].discount).toBe(50);
  });
});
