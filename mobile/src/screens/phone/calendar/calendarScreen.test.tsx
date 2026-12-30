import type { ReactElement } from 'react';
import { Dimensions } from 'react-native';

import type { CalendarEntry } from '@shared/domain/calendarEntry';
import { useCalendarStore } from '../../../store/calendarStore';
import { useMessageStore } from '../../../store/messageStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { CalendarScreen } from './CalendarScreen';
import { EntryFormSheet } from './EntryFormSheet';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

let mockParams: { day?: string; entry?: string } = {};
const mockSetParams = jest.fn();
const mockRouter = { push: jest.fn(), setParams: (...args: unknown[]) => mockSetParams(...args) };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: () => {},
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('../../../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));
const mockOpenPicker = jest.fn();
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: (options: unknown) => mockOpenPicker(options) },
}));
jest.mock('../PhoneBell', () => ({ PhoneBell: () => null }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => {} } }));
let mockReadOnly = false;
jest.mock('../../../store/authStore', () => ({
  useAccountReadOnly: () => mockReadOnly,
  useAuthStore: { getState: () => ({ phase: 'ready', access: { kind: 'active' } }) },
}));
const mockSave = jest.fn();
jest.mock('../../../remote/calendar', () => ({
  listCalendar: async () => [],
  saveCalendarEntry: (...args: unknown[]) => mockSave(...args),
  setCalendarEntryDone: async () => null,
  deleteCalendarEntry: async () => null,
}));
jest.mock('../../../store/customerSync', () => ({ isCustomerUnsent: () => false, syncWithTimeout: async () => {} }));

const entry: CalendarEntry = {
  id: 'e1',
  kind: 'measure',
  day: '2026-12-29',
  time: '10:00',
  customerId: 'c1',
  brandId: null,
  title: null,
  note: null,
  doneAt: null,
};

let tree: ReturnType<typeof create>;

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(Date.parse('2026-12-29T09:00:00Z'));
  mockReadOnly = false;
  mockParams = {};
  mockSetParams.mockClear();
  mockSave.mockReset();
  useCustomerStore.setState({ customers: [{ id: 'c1', name: 'Ayşe Yılmaz', phone: null, address: null, archivedAt: null } as never] });
  useMeasurementStore.setState({ orders: [] });
  useCalendarStore.setState({ days: { '2026-12-29': { fetchedAt: '2026-12-29T09:00:00Z', entries: [entry] } }, error: null });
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
  props: { accessibilityLabel?: string; onPress?: () => void; disabled?: boolean; children?: unknown };
  findAll: (match: (inner: Node) => boolean) => Node[];
};
const words = (node: Node) => [node.props.children].flat().filter((child) => typeof child === 'string' || typeof child === 'number').join('');
const text = () => tree.root.findAll((node: Node) => node.type === 'Text').map(words).join('|');
/** Görünen yazısına ya da erişilebilirlik adına göre düğme. */
function button(label: string | RegExp): Node | undefined {
  const match = (value: string) => (typeof label === 'string' ? value === label : label.test(value));
  const found = tree.root.findAll(
    (node: Node) =>
      node.props.onPress !== undefined &&
      (match(node.props.accessibilityLabel ?? '') || node.findAll((inner) => inner.type === 'Text' && match(words(inner))).length > 0)
  );
  return found[found.length - 1];
}
const press = (label: string | RegExp) =>
  act(async () => {
    button(label)!.props.onPress!();
    await Promise.resolve();
  });

it('kaydırınca hafta değişir, "Bugün" geri döner', async () => {
  show(<CalendarScreen />);
  expect(text()).toContain('28 Aralık - 3 Ocak');
  expect(text()).toContain('Ölçü · Ayşe Yılmaz');
  expect(button('Bugün')).toBeUndefined();
  const strip = tree.root.findAll((node: { props: { testID?: string; onMomentumScrollEnd?: unknown } }) => node.props.testID === 'week-strip' && node.props.onMomentumScrollEnd)[0];
  const { width } = Dimensions.get('window');
  act(() => strip.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: width * 105 } } }));
  expect(text()).toContain('4 - 10 Ocak');
  expect(text()).not.toContain('Ölçü · Ayşe Yılmaz');
  await press('Bugün');
  expect(text()).toContain('28 Aralık - 3 Ocak');
});

it('hafta başlığından seçilen uzak güne gider; vazgeçince yerinde kalır', async () => {
  show(<CalendarScreen />);
  await press(/tarih seç/);
  const { onChange } = mockOpenPicker.mock.calls[0][0];
  act(() => onChange({ type: 'dismissed' }));
  expect(text()).toContain('28 Aralık - 3 Ocak');
  act(() => onChange({ type: 'set' }, new Date(2027, 2, 18)));
  expect(text()).toContain('15 - 21 Mart');
});

it('salt okunurda yazan düğmeler çizilmez', async () => {
  mockReadOnly = true;
  show(<CalendarScreen />);
  expect(button('+ Randevu Ekle')).toBeUndefined();
  await press(/Ölçü · Ayşe/);
  for (const label of ['Yapıldı', 'Düzenle', 'Sil']) expect(button(label)).toBeUndefined();
});

it('müşterisiz randevu kaydedilemez', () => {
  show(<EntryFormSheet entry={null} day="2026-12-30" onClose={jest.fn()} onSaved={jest.fn()} />);
  expect(button('Kaydet')!.props.disabled).toBe(true);
});

it('internet yoksa form kapanmaz; yeniden denemede aynı kimlik gider', async () => {
  const onSaved = jest.fn();
  mockSave.mockResolvedValueOnce('network').mockResolvedValue(null);
  show(<EntryFormSheet entry={{ ...entry, id: 'yeni' }} day="2026-12-30" onClose={jest.fn()} onSaved={onSaved} />);
  await press('Kaydet');
  expect(text()).toContain('Randevu için internet gerekir.');
  expect(onSaved).not.toHaveBeenCalled();
  await press('Kaydet');
  expect(mockSave.mock.calls.map((call) => call[0])).toEqual(['yeni', 'yeni']);
  expect(onSaved).toHaveBeenCalledWith('2026-12-29');
  expect(useMessageStore.getState().message?.text).toBe('Takvim kaydı güncellendi.');
});

it('yeni formun kimliği yeniden denemede değişmez', async () => {
  mockSave.mockResolvedValue('network');
  show(<EntryFormSheet entry={null} day="2026-12-30" onClose={jest.fn()} onSaved={jest.fn()} />);
  await press(/Müşteri seç/);
  await press(/Ayşe Yılmaz/);
  await press('Kaydet');
  await press('Kaydet');
  const sent = mockSave.mock.calls.map((call) => call[0]);
  expect(sent).toHaveLength(2);
  expect(sent[0]).toBe(sent[1]);
});

it('bildirimden gelen gün ve kayıt açılır, parametre silinir (§6g)', () => {
  useCalendarStore.setState({
    days: { '2027-01-05': { fetchedAt: '2026-12-29T09:00:00Z', entries: [{ ...entry, id: 'e9', day: '2027-01-05' }] } },
    refresh: async () => {},
  });
  mockParams = { day: '2027-01-05', entry: 'e9' };
  show(<CalendarScreen />);
  expect(mockSetParams).toHaveBeenCalledWith({ entry: undefined, day: undefined });
  expect(tree.root.findAll((node: Node) => words(node).includes('Ayşe Yılmaz')).length).toBeGreaterThan(0);
});

it('kayıtlar türüne göre bölümlenir; bölüm kapanınca satırları gizlenir, sayısı kalır', async () => {
  const arrival: CalendarEntry = { ...entry, id: 'e2', kind: 'arrival', time: null, customerId: null, title: '4 top tül' };
  useCalendarStore.setState({ days: { '2026-12-29': { fetchedAt: '2026-12-29T09:00:00Z', entries: [entry, arrival] } } });
  show(<CalendarScreen />);
  expect(text()).toContain('RANDEVULAR');
  expect(text().indexOf('RANDEVULAR')).toBeLessThan(text().indexOf('Ölçü · Ayşe Yılmaz'));
  expect(text().indexOf('Ölçü · Ayşe Yılmaz')).toBeLessThan(text().indexOf('GELECEK ÜRÜNLER'));
  expect(text()).not.toContain('DİĞER');

  await press('Gelecek Ürünler, 1');
  expect(text()).not.toContain('4 top tül');
  expect(text()).toContain('Ölçü · Ayşe Yılmaz');
  expect(button('Gelecek Ürünler, 1')).toBeDefined();
  await press('Gelecek Ürünler, 1');
  expect(text()).toContain('4 top tül');
});
