import type { ReactElement } from 'react';

import type { CalendarEntry } from '@shared/domain/calendarEntry';
import { useCalendarStore } from '../../store/calendarStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { EntryFormSheet } from '../phone/calendar/EntryFormSheet';
import { CalendarEntryModal } from './CalendarEntryModal';
import { TabletCalendarScreen } from './TabletCalendarScreen';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

let mockParams: Record<string, string> = {};
const mockSetParams = jest.fn();
const mockRouter = { push: jest.fn(), setParams: (next: unknown) => mockSetParams(next) };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: () => {},
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('../../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));
jest.mock('../shell/ScreenTopBar', () => ({ ScreenTopBar: () => null }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => {} } }));
let mockReadOnly = false;
jest.mock('../../store/authStore', () => ({
  useAccountReadOnly: () => mockReadOnly,
  useAuthStore: { getState: () => ({ phase: 'ready', access: { kind: 'active' } }) },
}));
const mockSave = jest.fn();
jest.mock('../../remote/calendar', () => ({
  listCalendar: async () => [],
  saveCalendarEntry: (...args: unknown[]) => mockSave(...args),
  setCalendarEntryDone: async () => null,
  deleteCalendarEntry: async () => null,
}));
jest.mock('../../store/customerSync', () => ({ isCustomerUnsent: () => false, syncWithTimeout: async () => {} }));

const base: CalendarEntry = {
  id: 'e1',
  kind: 'arrival',
  day: '2026-12-29',
  time: null,
  customerId: null,
  brandId: null,
  title: '4 top tül',
  note: null,
  doneAt: null,
};

let tree: ReturnType<typeof create>;

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(Date.parse('2026-12-29T09:00:00Z'));
  mockReadOnly = false;
  mockParams = {};
  mockSetParams.mockReset();
  mockSave.mockReset().mockResolvedValue(null);
  useCustomerStore.setState({ customers: [] });
  useCatalogStore.setState({ brands: [] });
  useMeasurementStore.setState({ orders: [] });
  useCalendarStore.setState({ days: { '2026-12-29': { fetchedAt: '2026-12-29T09:00:00Z', entries: [base] } }, error: null, notice: null });
});

afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

function show(element: ReactElement) {
  act(() => {
    tree = create(element);
  });
}

type Node = {
  type: unknown;
  props: { accessibilityLabel?: string; onPress?: () => void; disabled?: boolean; children?: unknown; onChangeText?: (text: string) => void };
  findAll: (match: (inner: Node) => boolean) => Node[];
};
const words = (node: Node) => [node.props.children].flat().filter((child) => typeof child === 'string' || typeof child === 'number').join('');
const text = () => tree.root.findAll((node: Node) => node.type === 'Text').map(words).join('|');
function button(label: string): Node | undefined {
  const found = tree.root.findAll(
    (node: Node) =>
      node.props.onPress !== undefined &&
      (node.props.accessibilityLabel === label || node.findAll((inner) => inner.type === 'Text' && words(inner) === label).length > 0)
  );
  return found[found.length - 1];
}
const press = (label: string) =>
  act(async () => {
    button(label)!.props.onPress!();
    await Promise.resolve();
  });
const type = (label: string, value: string) =>
  act(() => {
    tree.root.findAll((node: Node) => node.props.accessibilityLabel === label && node.props.onChangeText !== undefined)[0].props.onChangeText!(value);
  });

it('ay okları başlığı değiştirir; "Bugün" yalnız başka gündeyken görünür', async () => {
  show(<TabletCalendarScreen />);
  expect(text()).toContain('Aralık 2026');
  expect(button('Bugün')).toBeUndefined();
  await press('Sonraki ay');
  expect(text()).toContain('Ocak 2027');
  await press('Bugün');
  expect(text()).toContain('Aralık 2026');
});

it('salt okunurda yazan düğme çizilmez', async () => {
  mockReadOnly = true;
  show(<TabletCalendarScreen />);
  expect(button('Yeni Kayıt')).toBeUndefined();
  expect(text()).toContain('Ürün gelecek · 4 top tül');
  await act(async () => {
    tree.root.findAll((node: Node) => node.props.onPress !== undefined && node.findAll((inner) => inner.type === 'Text' && words(inner) === 'Ürün gelecek · 4 top tül').length > 0)[0].props.onPress!();
  });
  expect(text()).toContain('Takvim Kaydı');
  for (const label of ['Kaydet', 'Yapıldı', 'Sil']) expect(button(label)).toBeUndefined();
});

it('bildirimden gelen kayıt açılır ve parametre silinir', () => {
  mockParams = { day: '2026-12-29', entry: 'e1' };
  show(<TabletCalendarScreen />);
  expect(text()).toContain('Takvim Kaydı');
  expect(mockSetParams).toHaveBeenCalledWith({ entry: undefined, day: undefined });
});

it('dört tür: her türün zorunlu alanı girilmeden kaydedilmez', async () => {
  show(<CalendarEntryModal entry={null} day="2026-12-30" onClose={jest.fn()} onSaved={jest.fn()} />);
  for (const kind of ['Ölçü', 'Montaj', 'Ürün gelecek', 'Diğer']) {
    await press(kind);
    expect(button('Kaydet')!.props.disabled).toBe(true);
  }
  type('Başlık', 'Depo sayımı');
  await press('Kaydet');
  expect(mockSave).toHaveBeenLastCalledWith(expect.any(String), {
    kind: 'other',
    day: '2026-12-30',
    time: null,
    customerId: null,
    brandId: null,
    title: 'Depo sayımı',
    note: null,
  });
});

it('ürün gelişi yalnız markayla kaydedilir', async () => {
  useCatalogStore.setState({ brands: [{ id: 'b1', name: 'Marka A', archivedAt: null } as never] });
  show(<CalendarEntryModal entry={null} day="2026-12-30" onClose={jest.fn()} onSaved={jest.fn()} />);
  await press('Ürün gelecek');
  await press('Marka A');
  await press('Kaydet');
  expect(mockSave.mock.calls[0][1]).toMatchObject({ kind: 'arrival', brandId: 'b1', title: null });
});

it('telefon formunda yalnız iki tür vardır', () => {
  show(<EntryFormSheet entry={null} day="2026-12-30" onClose={jest.fn()} onSaved={jest.fn()} />);
  expect(button('Ölçü')).toBeDefined();
  expect(button('Montaj')).toBeDefined();
  expect(button('Ürün gelecek')).toBeUndefined();
  expect(button('Diğer')).toBeUndefined();
});

it.each([
  ['tablet', CalendarEntryModal],
  ['telefon', EntryFormSheet],
])('%s: montaj takvim kaydı açmaz, işin montaj gününü yazar', async (_name, Form) => {
  useCustomerStore.setState({ customers: [{ id: 'c1', name: 'Ayşe Örnek', phone: null, address: null, createdAt: '2026-12-01', archivedAt: null }] });
  const orderId = useMeasurementStore.getState().createOrder('c1');
  const onSaved = jest.fn();
  show(<Form entry={null} day="2027-01-04" onClose={jest.fn()} onSaved={onSaved} />);
  await press('Montaj');
  if (button('Müşteri seç') !== undefined) await press('Müşteri seç');
  await press('Ayşe Örnek');
  expect(button('Yeni müşteri')).toBeUndefined();
  expect(button('Yeni Müşteri')).toBeUndefined();
  expect(text()).not.toContain('Not (isteğe bağlı)');
  // Tek iş seçili gelir.
  await press('Kaydet');
  expect(useMeasurementStore.getState().orders.find((order) => order.id === orderId)).toMatchObject({ installationOn: '2027-01-04', installationTime: null });
  expect(onSaved).toHaveBeenCalledWith('2027-01-04');
  expect(mockSave).not.toHaveBeenCalled();
});

it.each([
  ['tablet', CalendarEntryModal],
  ['telefon', EntryFormSheet],
])('%s: açık işi olmayan müşteri "Diğer" olarak eklenir', async (_name, Form) => {
  useCustomerStore.setState({ customers: [{ id: 'c1', name: 'Ayşe Örnek', phone: null, address: null, createdAt: '2026-12-01', archivedAt: null }] });
  show(<Form entry={null} day="2027-01-04" onClose={jest.fn()} onSaved={jest.fn()} />);
  await press('Montaj');
  if (button('Müşteri seç') !== undefined) await press('Müşteri seç');
  await press('Ayşe Örnek');
  expect(text()).toContain('Bu müşterinin açık işi yok.');
  await press('Diğer Olarak Ekle');
  await press('Kaydet');
  expect(mockSave.mock.calls[0][1]).toMatchObject({ kind: 'other', title: 'Montaj, Ayşe Örnek', day: '2027-01-04', customerId: null });
});

it.each([
  ['tablet', CalendarEntryModal],
  ['telefon', EntryFormSheet],
])('%s: montaj saati olan iş seçilince saat dolu gelir, kaydedince silinmez', async (_name, Form) => {
  useCustomerStore.setState({ customers: [{ id: 'c1', name: 'Ayşe Örnek', phone: null, address: null, createdAt: '2026-12-01', archivedAt: null }] });
  const orderId = useMeasurementStore.getState().createOrder('c1');
  useMeasurementStore.getState().setInstallationDay(orderId, '2026-12-31', '14:00');
  show(<Form entry={null} day="2027-01-04" onClose={jest.fn()} onSaved={jest.fn()} />);
  await press('Montaj');
  if (button('Müşteri seç') !== undefined) await press('Müşteri seç');
  await press('Ayşe Örnek');
  expect(text()).toContain('14:00');
  await press('Kaydet');
  expect(useMeasurementStore.getState().orders.find((order) => order.id === orderId)).toMatchObject({ installationOn: '2027-01-04', installationTime: '14:00' });
});

it('gün panelinde montaj saati ve arama düğmesiyle, randevuların üstünde', () => {
  useCustomerStore.setState({ customers: [{ id: 'c1', name: 'Ayşe Örnek', phone: '0500 000 00 00', address: null, createdAt: '2026-12-01', archivedAt: null }] });
  const orderId = useMeasurementStore.getState().createOrder('c1');
  useMeasurementStore.getState().setInstallationDay(orderId, '2026-12-30', '14:00');
  mockParams = { day: '2026-12-30' };
  useCalendarStore.setState({ days: { '2026-12-30': { fetchedAt: '2026-12-29T09:00:00Z', entries: [] } } });
  show(<TabletCalendarScreen />);
  expect(button('Ayşe Örnek, ara')).toBeDefined();
  expect(text()).toContain('14:00');
  const shown = text();
  expect(shown.indexOf('MONTAJLAR')).toBeGreaterThanOrEqual(0);
  expect(shown.indexOf('MONTAJLAR')).toBeLessThan(shown.indexOf('RANDEVULAR'));
});
