import type { ReactElement } from 'react';
import { BackHandler } from 'react-native';

import { defaultShopSettings } from '@shared/domain/catalog';
import { AppAlert } from '../../store/alertStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useEditHoldStore } from '../../store/editHoldStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { PhoneHeader } from './PhoneHeader';
import { PhoneSettingsScreen } from './settings/PhoneSettingsScreen';
import { PhoneShell } from './PhoneShell';
import { PhoneSupplyScreen } from './supply/PhoneSupplyScreen';
import { TodayJobs } from './today/TodayJobs';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockPathname = '/today';
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, canDismiss: () => false, dismissAll: jest.fn() }),
  useFocusEffect: () => {},
  usePathname: () => mockPathname,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));
jest.mock('../../components/ui/Icon', () => ({ MaterialIcons: () => null }));
jest.mock('../shell/SubscriptionStrip', () => ({ SubscriptionStrip: () => null }));
jest.mock('../../documents/exportDocument', () => ({ ShareUnavailableError: class extends Error {} }));
jest.mock('../../components/shared/DocumentPreviewModal', () => ({ DocumentPreviewModal: () => null }));
jest.mock('../../remote/deviceInfo', () => ({ collectDeviceInfo: () => ({ appVersion: '9.9.9' }) }));
jest.mock('../settings/ReportPinCard', () => ({ ReportPinCard: () => null }));
jest.mock('../settings/PasswordFormBox', () => ({ PasswordFormBox: () => null }));
jest.mock('./settings/SyncRow', () => ({ SyncRow: () => null }));
const mockCheck = jest.fn();
jest.mock('../../store/signOut', () => ({ checkSignOutAllowed: () => mockCheck(), performSignOut: jest.fn() }));

const ms = () => useMeasurementStore.getState();
let orderId: string;
let tree: ReturnType<typeof create>;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockPathname = '/today';
  useEditHoldStore.setState({ holders: {} });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], settings: defaultShopSettings() });
  useCustomerStore.setState({ customers: [{ id: 'c1', name: 'Ayşe Yılmaz', archivedAt: null } as never] });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  orderId = ms().createOrder('c1');
  ms().addOrderItem(orderId, { name: 'Korniş', quantity: 2, unit: 'mt', unitPrice: 50 });
  ms().lockOrder(orderId, '2026-12-20T09:00:00.000Z');
  useMeasurementStore.setState((state) => ({
    orders: state.orders.map((order) => ({ ...order, completedAt: order.lockedAt, completionKind: 'installed' as const })),
  }));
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

type Node = { type: unknown; props: { accessibilityLabel?: string; onPress?: () => void; children?: unknown } };
const text = () =>
  tree.root
    .findAll((node: Node) => node.type === 'Text')
    .map((node: Node) => [node.props.children].flat().filter((child) => typeof child === 'string' || typeof child === 'number').join(''))
    .join('|');
const pressLabel = (label: RegExp) =>
  act(() => tree.root.findAll((node: Node) => label.test(node.props.accessibilityLabel ?? '') && node.props.onPress !== undefined)[0].props.onPress!());
/** Görünen yazısına göre düğme. */
const pressText = (label: string) =>
  act(() => {
    const buttons = tree.root.findAll(
      (node: Node & { findAll: (match: (inner: Node) => boolean) => Node[] }) =>
        node.props.onPress !== undefined && node.findAll((inner) => inner.type === 'Text' && [inner.props.children].flat().join('') === label).length > 0
    );
    buttons[buttons.length - 1].props.onPress!();
  });

it('PIN varken alacaklar bölümü hiç çizilmez', () => {
  show(<TodayJobs today="2026-12-29" showMoney={false} />);
  expect(text()).not.toContain('ALACAKLAR');
  expect(text()).not.toContain('100');
  act(() => tree.update(<TodayJobs today="2026-12-29" showMoney />));
  expect(text()).toContain('ALACAKLAR');
  expect(text()).toContain('Ayşe Yılmaz');
});

it('Ürünler: seç, işaretle, Geri Al', () => {
  show(<PhoneSupplyScreen />);
  pressLabel(/seç$/);
  expect(text()).toContain('1 ürün seçildi');
  pressText('Sipariş verildi');
  act(() => jest.runAllTimers());
  expect(ms().orders[0].items[0].supplyStatus).toBe('ordered');
  pressText('Geri Al');
  act(() => jest.runAllTimers());
  expect(ms().orders[0].items[0].supplyStatus).toBe('not_ordered');
});

it('zil bildirim sayfasını açar', () => {
  show(<PhoneHeader title="Bugün" />);
  pressLabel(/^Bildirimler/);
  expect(mockPush).toHaveBeenCalledWith('/notifications');
});

it('başka sekmede geri tuşu Bugün’e döner; Bugün’de ve iş sayfasında karışmaz', () => {
  const add = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
  for (const path of ['/today', '/orders/a/summary']) {
    mockPathname = path;
    show(<PhoneShell>{null}</PhoneShell>);
    act(() => tree.unmount());
  }
  expect(add).not.toHaveBeenCalled();
  // Ayarlar ve Katalog sekme çubuğu olmadan açılır.
  for (const path of ['/settings/price', '/catalog', '/today']) {
    mockPathname = path;
    show(<PhoneShell>{null}</PhoneShell>);
    expect(text().includes('Takvim')).toBe(path === '/today');
    act(() => tree.unmount());
  }
  mockPathname = '/supply';
  show(<PhoneShell>{null}</PhoneShell>);
  expect(add.mock.calls[0][1]()).toBe(true);
  expect(mockReplace).toHaveBeenCalledWith('/today');
  add.mockRestore();
});

it('gönderilmemiş kayıt varken Çıkış Yap engellenir', async () => {
  const alert = jest.spyOn(AppAlert, 'alert').mockImplementation(() => {});
  mockCheck.mockResolvedValue('offline');
  show(<PhoneSettingsScreen />);
  expect(text()).toContain('Sürüm 9.9.9');
  await act(async () => {
    pressText('Çıkış Yap');
    await Promise.resolve();
  });
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][2]).toHaveLength(1);
  alert.mockRestore();
});
