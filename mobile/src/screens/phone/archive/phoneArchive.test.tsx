import { newOrder } from '@shared/domain/order';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { PhoneArchiveScreen } from './PhoneArchiveScreen';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

let mockReadOnly = false;
const mockRouter = { push: jest.fn(), back: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('../../../store/authStore', () => ({ useAccountReadOnly: () => mockReadOnly }));

interface Node {
  props: Record<string, unknown>;
  children: (Node | string)[];
}

const AT = '2026-12-30T09:00:00.000Z';
let tree: ReturnType<typeof create>;
const textOf = (node: Node | string): string => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const buttons = (label: string): Node[] =>
  tree.root.findAll(
    (node: Node) => typeof node.props.onPress === 'function' && (node.props.accessibilityLabel === label || textOf(node) === label)
  );
const press = (label: string) => act(() => (buttons(label)[0].props.onPress as () => void)());
const show = () => act(() => { tree = create(<PhoneArchiveScreen />); });

beforeEach(() => {
  jest.useFakeTimers();
  mockReadOnly = false;
  mockRouter.push.mockClear();
  const customer = { id: 'c1', name: 'Ayşe Demir', phone: '0532 000 00 00', address: null, createdAt: AT, archivedAt: AT };
  useCustomerStore.setState({ customers: [customer] });
  const order = { ...newOrder({ id: 'o1', customerId: 'c1', number: 1, orderDate: AT }), archivedAt: AT };
  useMeasurementStore.setState({ orders: [order] });
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

it('arşivdeki iş listelenir ve iş sayfasını açar', () => {
  show();
  expect(textOf(tree.root)).toContain('İşler · 1');
  const row = tree.root.findAll(
    (node: Node) => typeof node.props.onPress === 'function' && textOf(node).startsWith('Ayşe Demir')
  )[0];
  act(() => row.props.onPress());
  expect(mockRouter.push).toHaveBeenCalledWith(`/orders/${useMeasurementStore.getState().orders[0].id}/summary`);
});

it('müşteri, kendisiyle arşivlenen işiyle birlikte geri alınır', () => {
  show();
  press('Müşteriler · 1');
  expect(textOf(tree.root)).toContain('0532 000 00 00 · 1 iş');
  press('Arşivden Çıkar');
  expect(useCustomerStore.getState().customers[0].archivedAt).toBeNull();
  expect(useMeasurementStore.getState().orders[0].archivedAt).toBeNull();
  expect(textOf(tree.root)).toContain('Arşivde müşteri yok.');
});

it('salt okunur hesapta geri alma düğmesi yok', () => {
  mockReadOnly = true;
  show();
  press('Müşteriler · 1');
  expect(buttons('Arşivden Çıkar')).toEqual([]);
});
