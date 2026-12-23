import { defaultShopSettings } from '@shared/domain/catalog';
import { useAuthStore } from '../../store/authStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useEditHoldStore } from '../../store/editHoldStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { SupplyScreen } from './SupplyScreen';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: () => {},
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const ms = () => useMeasurementStore.getState();
let orderId: string;
let tree: ReturnType<typeof create>;

beforeEach(() => {
  jest.useFakeTimers();
  mockPush.mockClear();
  useEditHoldStore.setState({ holders: {} });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], settings: defaultShopSettings() });
  useCustomerStore.setState({ customers: [{ id: 'c1', name: 'Ayşe Yılmaz', archivedAt: null } as never] });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  orderId = ms().createOrder('c1');
  ms().addOrderItem(orderId, { name: 'Korniş', quantity: 2, unit: 'mt', unitPrice: 50 });
  ms().lockOrder(orderId, '2026-12-20T09:00:00.000Z');
  act(() => {
    tree = create(<SupplyScreen />);
  });
});

afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

type Node = { props: { accessibilityLabel?: string; onPress?: () => void; children?: unknown } };
const find = (label: RegExp): Node[] =>
  tree.root.findAll((node: Node) => label.test(node.props.accessibilityLabel ?? '') && node.props.onPress !== undefined);
const press = (label: RegExp) => act(() => find(label)[0].props.onPress!());
const text = () =>
  tree.root
    .findAll((node: { type: unknown }) => node.type === 'Text')
    .map((node: Node) => [node.props.children].flat().filter((child) => typeof child === 'string').join(''))
    .join('|');

describe('Ürün Takibi ekranı', () => {
  it('seç, "Sipariş verildi" işaretle, Geri Al', () => {
    press(/^Seç: /);
    expect(text()).toContain('1 ürün seçildi');
    press(/^Sipariş verildi$/);
    act(() => jest.runAllTimers());
    expect(ms().orders[0].items[0].supplyStatus).toBe('ordered');
    expect(text()).toContain('1 ürün "Sipariş verildi" olarak işaretlendi');

    press(/^Geri Al$/);
    act(() => jest.runAllTimers());
    expect(ms().orders[0].items[0].supplyStatus).toBe('not_ordered');
    expect(text()).toContain('1 ürün eski durumuna döndü');
  });

  it('tutuşu başkasında olan iş atlanır, söylenir ve seçili kalır', () => {
    useEditHoldStore.setState({ holders: { [orderId]: { name: 'Ali', client: 'panel' } as never } });
    press(/^Seç: /);
    press(/^Mağazada$/);
    act(() => jest.runAllTimers());
    expect(ms().orders[0].items[0].supplyStatus).toBe('not_ordered');
    expect(text()).toContain('işi başka yerde düzenleniyor, 1 ürün değişmedi');
    expect(text()).toContain('1 ürün seçildi');
  });

  it('müşteri adı işin Özet\'ini açar', () => {
    press(/^Özeti aç: /);
    expect(mockPush).toHaveBeenCalledWith(`/orders/${orderId}/summary?from=supply`);
    expect(ms().selectedOrderId).toBe(orderId);
  });

  it('salt okunur hesapta seçim yok', () => {
    act(() => useAuthStore.setState({ access: { kind: 'readOnly' } as never }));
    expect(find(/tümünü seç$/)).toHaveLength(0);
    act(() => useAuthStore.setState({ access: null as never }));
  });
});
