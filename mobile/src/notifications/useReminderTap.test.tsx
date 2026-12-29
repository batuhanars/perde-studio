import { useReminderTap } from './useReminderTap';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const mockRouter = { push: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/customers',
  useRootNavigationState: () => ({ key: 'k' }),
}));
jest.mock('../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));
let mockPhone = true;
jest.mock('../lib/deviceLayout', () => ({
  get SHOWS_PHONE_LAYOUT() {
    return mockPhone;
  },
}));
const mockMarkRead = jest.fn(async (_ids: string[]) => {});
jest.mock('../remote/notifications', () => ({ markNotificationsRead: (ids: string[]) => mockMarkRead(ids) }));
let mockPhase = 'ready';
jest.mock('../store/authStore', () => ({ useAuthStore: (pick: (state: { phase: string }) => unknown) => pick({ phase: mockPhase }) }));
const mockStore = { refresh: jest.fn(async () => {}), requestPanel: jest.fn() };
jest.mock('../store/notificationStore', () => ({ useNotificationStore: { getState: () => mockStore } }));
jest.mock('../store/measurementStore', () => ({
  useMeasurementStore: { getState: () => ({ orders: [{ id: 'o1', archivedAt: null }] }) },
}));
let mockLast: unknown = null;
jest.mock('./reminderScheduler', () => ({
  loadNotifications: () => ({
    getLastNotificationResponse: () => mockLast,
    clearLastNotificationResponse: () => {},
    addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  }),
}));

const response = (data: Record<string, string>) => ({ notification: { date: 1, request: { identifier: 'x', content: { data } } } });

function Probe() {
  useReminderTap(true);
  return null;
}
async function open(data: Record<string, string>) {
  mockLast = response(data);
  await act(async () => {
    create(<Probe />);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPhone = true;
  mockPhase = 'ready';
});

it('iş bildirimi iş sayfasını açar ve okundu olur', async () => {
  await open({ id: 'n1', kind: 'delivery_due', orderId: 'o1' });
  expect(mockRouter.push).toHaveBeenCalledWith('/orders/o1/summary');
  expect(mockMarkRead).toHaveBeenCalledWith(['n1']);
  expect(mockStore.refresh).toHaveBeenCalled();
});

it('diğerleri telefonda Bildirimler ekranı, tablette zil kutusu', async () => {
  await open({ id: 'n1', kind: 'announcement' });
  expect(mockRouter.navigate).toHaveBeenCalledWith('/notifications');
  mockRouter.navigate.mockClear();
  mockPhone = false;
  await open({ id: 'n2', kind: 'support_reply' });
  expect(mockRouter.navigate).not.toHaveBeenCalled();
  expect(mockStore.requestPanel).toHaveBeenCalledWith(true);
});

it('oturum hazır değilken bekler', async () => {
  mockPhase = 'signedOut';
  await open({ id: 'n1', kind: 'delivery_due', orderId: 'o1' });
  expect(mockRouter.push).not.toHaveBeenCalled();
  expect(mockMarkRead).not.toHaveBeenCalled();
});

it('yerel hatırlatma eskisi gibi açılır', async () => {
  await open({ orderId: 'o1' });
  expect(mockRouter.push).toHaveBeenCalledWith('/orders/o1/summary');
  expect(mockMarkRead).not.toHaveBeenCalled();
});
