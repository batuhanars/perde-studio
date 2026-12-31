import type { ReactElement } from 'react';

import { defaultShopSettings } from '@shared/domain/catalog';
import { useCatalogStore } from '../../../store/catalogStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { setReadOnlyMode } from '../../../store/writeGate';
import { CustomersScreen } from '../../customers/CustomersScreen';
import { exampleBill } from '@shared/domain/setupExample';
import { exampleDraft } from '../setupSteps';
import { useSetupStore } from '../setupStore';
import { TabletSetupScreen } from './TabletSetupScreen';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockPathname = '/customers';
let mockFromNotification = false;
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: mockNavigate, back: mockBack, replace: mockReplace }),
  usePathname: () => mockPathname,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('../../../components/ui/actionIcons', () => ({ ActionIcon: () => null }));
jest.mock('../../../remote/config', () => ({ AUTH_ENABLED: false, isRemoteConfigured: () => false }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {} } }));
jest.mock('../../../notifications/notificationEntry', () => ({ enteredFromNotification: () => mockFromNotification }));
jest.mock('../../../store/syncMode', () => ({ useSyncMode: () => false }));
jest.mock('../../shell/ScreenTopBar', () => ({ ScreenTopBar: () => null }));
jest.mock('../../customers/components/BackupReminderBar', () => ({ BackupReminderBar: () => null }));
jest.mock('../../customers/components/SyncReminderBar', () => ({ SyncReminderBar: () => null }));
jest.mock('../../customers/components/CustomerSearchBar', () => ({ CustomerSearchBar: () => null }));
jest.mock('../../customers/components/SearchResultsList', () => ({ SearchResultsList: () => null }));
jest.mock('../../customers/components/EmptyCustomersState', () => ({ EmptyCustomersState: () => null }));
jest.mock('../../customers/components/NewCustomerBox', () => ({
  NewCustomerBox: ({ visible }: { visible: boolean }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text } = require('react-native');
    return visible ? <Text>KUTU AÇIK</Text> : null;
  },
}));
jest.mock('../../customers/useArchiveSearch', () => ({ useArchiveSearch: () => ({ customers: [], orders: [], result: null }) }));

interface Node {
  props: Record<string, unknown>;
  children: (Node | string)[];
}

let tree: ReturnType<typeof create>;
const textOf = (node: Node | string): string => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const screenText = () => textOf(tree.root);
const buttons = (label: string): Node[] =>
  tree.root.findAll(
    (node: Node) => typeof node.props.onPress === 'function' && (node.props.accessibilityLabel === label || textOf(node) === label)
  );
function press(label: string): void {
  const [button] = buttons(label);
  if (button === undefined) throw new Error(`Düğme yok: ${label}\n${screenText()}`);
  act(() => (button.props.onPress as () => void)());
}
const write = (label: string, value: string) => {
  const [input] = tree.root.findAll((node: Node) => node.props.accessibilityLabel === label && typeof node.props.onChangeText === 'function');
  act(() => (input.props.onChangeText as (text: string) => void)(value));
};
const show = (element: ReactElement) => act(() => { tree = create(element); });
const catalog = () => useCatalogStore.getState();

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockPathname = '/customers';
  mockFromNotification = false;
  setReadOnlyMode(false);
  useSetupStore.setState({ records: {}, newCustomerRequested: false });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], settings: defaultShopSettings() });
  useMeasurementStore.setState({ orders: [], rooms: [] });
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

it('hesap yazılırken dolar, her "Devam" bir kez kaydeder, "Yeni Müşteri" kutuyu ister', () => {
  show(<TabletSetupScreen />);
  press('Başla');
  write('Katsayı', '3');
  expect(screenText()).toContain('200 × 3 = 600 cm');
  expect(catalog().pleatTypes).toEqual([]);
  write('Pile adı', 'Sık');
  press('Devam');

  write('Kumaş payı', '20');
  expect(screenText()).toContain('6,20 mt');
  expect(catalog().settings.fabricAllowanceCm).toBeNull();
  press('Devam');
  press('Geri');
  press('Devam');

  write('Marka', 'Örnek');
  write('Model', 'Keten');
  write('Birim fiyat (TL / mt)', '200');
  expect(screenText()).toContain('1.240 TL');
  expect(catalog().fabrics).toEqual([]);
  press('Devam');
  expect(screenText()).toContain('Hazırsınız');
  expect(catalog().pleatTypes).toHaveLength(1);
  expect(catalog().fabrics).toHaveLength(1);

  press('Yeni Müşteri');
  expect(mockBack).toHaveBeenCalled();
  expect(useSetupStore.getState()).toMatchObject({ newCustomerRequested: true });
  expect(useSetupStore.getState().records?.local.dismissed).toBe(true);
});

it('atlayan soru işaretiyle biter', () => {
  show(<TabletSetupScreen />);
  press('Başla');
  press('Sonra');
  press('Sonra');
  press('Sonra');
  expect(screenText()).toContain('Başlayabilirsiniz');
  press('Müşteriler’e Git');
  expect(mockBack).toHaveBeenCalled();
  expect(useSetupStore.getState().newCustomerRequested).toBe(false);
});

it('taslaklı örnek hesap: yalnız açık adımın geçerli yazılanı girer, mekanikte m²', () => {
  const flowValues = { pleat: { name: '', ratio: '2,5' }, allowance: '', product: null };
  const pleat = exampleBill([], [], defaultShopSettings(), exampleDraft({ step: 'pleat', ...flowValues }));
  expect(pleat).toMatchObject({ pleat: { ratio: 2.5 }, total: '?' });
  expect(exampleDraft({ step: 'pleat', ...flowValues, pleat: { name: 'x', ratio: '0' } })).toEqual({});
  expect(exampleDraft({ step: 'allowance', ...flowValues })).toEqual({ allowanceCm: null });
  const product = { category: 'mechanical' as const, brand: 'B', model: 'M', color: '', priceText: '900' };
  const bill = exampleBill([], [], defaultShopSettings(), exampleDraft({ step: 'product', ...flowValues, product }));
  expect(bill).toMatchObject({ mechanical: true, total: '4.680 TL' });
});

it('Müşteriler boş firmada kurulumu açar; kart üç kutuyla durur ve istek kutuyu açar', () => {
  show(<CustomersScreen />);
  act(() => jest.runOnlyPendingTimers());
  expect(mockNavigate).toHaveBeenCalledWith('/setup');
  expect(screenText()).toContain('Başlangıç: 0 / 3');
  expect(screenText()).not.toContain('KUTU AÇIK');

  press('Pile ve kumaş payı');
  expect(mockReplace).toHaveBeenLastCalledWith('/settings?tab=pleat');
  press('Kataloğa ilk ürün');
  expect(mockReplace).toHaveBeenLastCalledWith('/catalog');

  act(() => useSetupStore.getState().requestNewCustomer());
  expect(screenText()).toContain('KUTU AÇIK');
  expect(useSetupStore.getState().newCustomerRequested).toBe(false);
});

it('detaydayken, bildirimden gelince ve salt okunurda kurulum açılmaz', () => {
  mockPathname = '/';
  show(<CustomersScreen />);
  act(() => jest.advanceTimersByTime(2000));
  act(() => tree.unmount());

  mockPathname = '/customers';
  mockFromNotification = true;
  show(<CustomersScreen />);
  act(() => jest.advanceTimersByTime(2000));
  act(() => tree.unmount());

  mockFromNotification = false;
  setReadOnlyMode(true);
  useSetupStore.setState({ records: { local: { dismissed: true, cardSeen: false, cardClosed: true } } });
  show(<CustomersScreen />);
  act(() => jest.advanceTimersByTime(2000));
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(screenText()).not.toContain('Başlangıç');
});

it('yerleşik firmada kurulum da kart da görünmez', () => {
  useCatalogStore.setState({
    settings: { ...defaultShopSettings(), fabricAllowanceCm: 20 },
    pleatTypes: [{ id: 'p', sortIndex: 0, name: 'Sık', ratio: 3, archivedAt: null }],
    fabrics: [{ id: 'f', category: 'fabric', brand: 'B', model: 'M', color: null, unit: 'mt', unitPrice: 1, createdAt: '2026', archivedAt: null } as never],
  });
  useMeasurementStore.setState({ orders: [{ id: 'o' } as never] });
  show(<CustomersScreen />);
  act(() => jest.advanceTimersByTime(2000));
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(screenText()).not.toContain('Başlangıç');
  expect(screenText()).not.toContain('Kurulum tamam');
});
