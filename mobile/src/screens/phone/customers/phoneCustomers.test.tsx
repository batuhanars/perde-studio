import { AppAlert } from '../../../store/alertStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { PhoneCustomerScreen } from './PhoneCustomerScreen';
import { PhoneCustomersScreen } from './PhoneCustomersScreen';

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

let tree: ReturnType<typeof create>;
let customerId = '';
const customers = () => useCustomerStore.getState().customers;
const orders = () => useMeasurementStore.getState().orders;
const textOf = (node: Node | string): string => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const buttons = (label: string): Node[] =>
  tree.root.findAll(
    (node: Node) => typeof node.props.onPress === 'function' && (node.props.accessibilityLabel === label || textOf(node) === label)
  );
const press = (label: string) => act(() => (buttons(label)[0].props.onPress as () => void)());
const type = (label: string, text: string) => {
  const input = tree.root.find((node: Node) => node.props.accessibilityLabel === label && typeof node.props.onChangeText === 'function');
  act(() => input.props.onChangeText(text));
};
const answer = (text: string) => {
  const shown = (AppAlert.alert as jest.Mock).mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
  act(() => shown.find((button) => button.text === text)?.onPress?.());
};
function Page() {
  const customer = useCustomerStore((state) => state.customers.find((candidate) => candidate.id === customerId));
  return customer === undefined ? null : <PhoneCustomerScreen customer={customer} />;
}
const show = () => act(() => { tree = create(<Page />); });

beforeEach(() => {
  mockReadOnly = false;
  mockRouter.push.mockClear();
  mockRouter.back.mockClear();
  jest.spyOn(AppAlert, 'alert').mockImplementation(() => {});
  useCustomerStore.setState({ customers: [] });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0 });
  customerId = useCustomerStore.getState().addCustomer({ name: 'Ayşe Yılmaz', phone: '0532', address: '' })!;
  useMeasurementStore.getState().createOrder(customerId);
});
afterEach(() => {
  act(() => tree.unmount());
  jest.restoreAllMocks();
});

it('bilgiler düzeltilir; sonradan girilen adresle Yol Tarifi çıkar, telefon boşken kaydedilmez', () => {
  show();
  expect(textOf(tree.root)).toContain('Adres girilmedi');
  expect(buttons('Yol Tarifi')).toEqual([]);
  press('Müşteriyi Düzenle');
  type('Telefon', '');
  expect(buttons('Kaydet')[0].props.disabled).toBe(true);
  type('Telefon', '0533');
  type('Adres (isteğe bağlı)', 'Moda Cad. 5');
  press('Kaydet');
  expect(customers()[0]).toMatchObject({ name: 'Ayşe Yılmaz', phone: '0533', address: 'Moda Cad. 5' });
  expect(buttons('Yol Tarifi').length).toBeGreaterThan(0);
  expect(buttons('Kaydet')).toEqual([]);
});

it('silme onayda kaç iş gideceğini söyler, Vazgeç bir şey silmez', () => {
  show();
  press('Müşteriyi Sil');
  expect((AppAlert.alert as jest.Mock).mock.calls[0][1]).toContain('1 işi kalıcı olarak silinecek');
  answer('Vazgeç');
  expect(customers()).toHaveLength(1);
  answer('Sil');
  expect(customers()).toHaveLength(0);
  expect(orders()).toHaveLength(0);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});

it('işiyle arşivlenir; arşivdeyken düzenleme ve Yeni İş yok, geri alınır', () => {
  show();
  press('Müşteriyi Arşivle');
  answer('Arşivle');
  expect(customers()[0].archivedAt).not.toBeNull();
  expect(orders()[0].archivedAt).not.toBeNull();
  for (const label of ['Müşteriyi Düzenle', 'Yeni İş', 'Müşteriyi Arşivle']) expect(buttons(label)).toEqual([]);
  expect(textOf(tree.root)).toContain('İŞLER · 1');
  press('Arşivden Çıkar');
  expect(customers()[0].archivedAt).toBeNull();
});

it('Yeni İş onayla açılır ve ölçüye gider; iş satırı iş sayfasını açar', () => {
  show();
  press('Yeni İş');
  expect(orders()).toHaveLength(1);
  answer('İş Aç');
  expect(orders()).toHaveLength(2);
  expect(mockRouter.push).toHaveBeenLastCalledWith(`/orders/${orders()[1].id}/measurement`);
  const row = tree.root.findAll((node: Node) => typeof node.props.onPress === 'function' && textOf(node).startsWith('İş #1'))[0];
  act(() => row.props.onPress());
  expect(mockRouter.push).toHaveBeenLastCalledWith(`/orders/${orders()[0].id}/summary`);
});

it('salt okunur hesapta yazan düğme yok', () => {
  mockReadOnly = true;
  show();
  for (const label of ['Müşteriyi Düzenle', 'Müşteriyi Sil', 'Müşteriyi Arşivle', 'Yeni İş']) expect(buttons(label)).toEqual([]);
});

it('listeden müşteri açılır, yeni müşteri iş açmadan eklenir', () => {
  act(() => { tree = create(<PhoneCustomersScreen />); });
  press('Yeni Müşteri');
  type('Ad Soyad', 'Can Demir');
  type('Telefon', '0544');
  press('Kaydet');
  expect(customers()).toHaveLength(2);
  expect(orders()).toHaveLength(1);
  expect(mockRouter.push).toHaveBeenCalledWith(`/jobs/customers/${customers()[1].id}`);
});
