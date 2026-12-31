import type { ReactElement } from 'react';

import { defaultShopSettings } from '@shared/domain/catalog';
import { useCatalogStore } from '../../../store/catalogStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { setReadOnlyMode } from '../../../store/writeGate';
import { useSetupStore } from '../../setup/setupStore';
import { TodayScreen } from '../today/TodayScreen';
import { PhoneSetupScreen } from './PhoneSetupScreen';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const mockPush = jest.fn();
const mockNavigate = jest.fn();
let mockPathname = '/today';
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockNavigate, back: mockBack, replace: mockReplace, setParams: jest.fn() }),
  useLocalSearchParams: () => ({}),
  usePathname: () => mockPathname,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('../../../remote/config', () => ({ AUTH_ENABLED: false, isRemoteConfigured: () => false }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {} } }));
jest.mock('../today/TodayJobs', () => ({ TodayJobs: () => null }));
jest.mock('../today/PhoneSyncBar', () => ({ PhoneSyncBar: () => null }));
jest.mock('../today/PushCard', () => ({ PushCard: () => null }));
jest.mock('../PhoneFab', () => ({ PhoneFab: () => null, FAB_CLEARANCE: 0 }));
jest.mock('../PhoneHeader', () => ({ PhoneHeader: () => null }));
jest.mock('../calendar/AgendaSections', () => ({ AgendaSections: () => null }));
jest.mock('../calendar/PendingInstallations', () => ({ PendingInstallations: () => null, usePendingInstallations: () => [] }));
jest.mock('../calendar/EntryModals', () => ({ EntryModals: () => null }));
jest.mock('../calendar/useAgendaRows', () => ({ useAgendaRows: () => [] }));
jest.mock('../calendar/useCalendarWritable', () => ({ useCalendarWritable: () => false }));
jest.mock('../calendar/useOnFocusAndResume', () => ({ useOnFocusAndResume: () => {} }));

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
  setReadOnlyMode(false);
  useSetupStore.setState({ records: {} });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], settings: defaultShopSettings() });
  useMeasurementStore.setState({ orders: [], rooms: [] });
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

it('üç soru sırayla kaydeder, geri dönüş ikinci kayıt açmaz, sonunda tutar çıkar', () => {
  show(<PhoneSetupScreen />);
  press('Başla');
  write('Pile adı', 'Sık');
  write('Katsayı', '3');
  press('Devam');
  expect(catalog().pleatTypes).toHaveLength(1);

  press('Geri');
  expect(screenText()).toContain('3 kat');
  press('Devam');
  expect(catalog().pleatTypes).toHaveLength(1);

  write('Kumaş payı', '20');
  press('Devam');
  expect(catalog().settings.fabricAllowanceCm).toBe(20);

  write('Marka', 'Örnek');
  write('Model', 'Keten');
  write('Birim fiyat (TL / mt)', '200');
  press('Devam');
  expect(catalog().fabrics).toHaveLength(1);
  expect(screenText()).toContain('Hazırsınız');
  expect(screenText()).toContain('1.240 TL');

  press('İlk İşi Aç');
  expect(mockReplace).toHaveBeenCalledWith('/jobs/new');
  expect(useSetupStore.getState().records?.local.dismissed).toBe(true);
});

it('"Sonra" ile geçilenler soru işaretiyle kalır', () => {
  show(<PhoneSetupScreen />);
  press('Başla');
  press('Sonra');
  press('Sonra');
  press('Sonra');
  expect(screenText()).toContain('Başlayabilirsiniz');
  expect(screenText()).toContain('Soru işaretli bilgiler');
  expect(catalog().pleatTypes).toEqual([]);
});

it('Bugün boş firmada kurulumu bir kez açar; kart durur, kapatılan kurulum dönmez', () => {
  show(<TodayScreen />);
  act(() => jest.runOnlyPendingTimers());
  expect(mockNavigate).toHaveBeenCalledWith('/setup');
  expect(screenText()).toContain('Başlangıç: 0 / 3');
  act(() => tree.unmount());

  mockNavigate.mockClear();
  useSetupStore.getState().patch('local', { dismissed: true });
  show(<TodayScreen />);
  act(() => jest.runOnlyPendingTimers());
  expect(mockNavigate).not.toHaveBeenCalled();
});

it('kök yönlendirme bitmeden kurulum açılmaz; açılış ezilirse yeniden denenir', () => {
  useSetupStore.setState({ records: {} });
  mockNavigate.mockClear();
  mockPathname = '/';
  show(<TodayScreen />);
  act(() => jest.advanceTimersByTime(2000));
  expect(mockNavigate).not.toHaveBeenCalled();

  mockPathname = '/today';
  act(() => tree.update(<TodayScreen />));
  act(() => jest.advanceTimersByTime(600));
  expect(mockNavigate).toHaveBeenCalledTimes(2);

  act(() => tree.unmount()); // Bugün odağı bıraktı: deneme durur
  act(() => jest.advanceTimersByTime(2000));
  expect(mockNavigate).toHaveBeenCalledTimes(2);
});
