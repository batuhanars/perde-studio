import { startNotificationTriggers } from './notificationTriggers';

// Tablet N3 §3: ne zaman çekilir, ne zaman temizlenir. (`notice` sinyali ve kopma: liveTriggers testi.)

let mockEnabled = true;
jest.mock('../remote/config', () => ({
  get AUTH_ENABLED() {
    return mockEnabled;
  },
}));

let mockAppStateHandler: ((state: string) => void) | null = null;
jest.mock('react-native', () => ({
  AppState: {
    currentState: 'active',
    addEventListener: (_event: string, handler: (state: string) => void) => {
      mockAppStateHandler = handler;
      return { remove: () => {} };
    },
  },
}));

jest.mock('./authStore', () => {
  const { create } = require('zustand');
  return { useAuthStore: create(() => ({ phase: 'checking', access: null })) };
});

const mockRefresh = jest.fn().mockResolvedValue(undefined);
const mockClear = jest.fn();
jest.mock('./notificationStore', () => ({
  canUseNotifications: () => (require('./authStore') as { useAuthStore: { getState: () => { phase: string } } }).useAuthStore.getState().phase === 'ready',
  useNotificationStore: { getState: () => ({ refresh: mockRefresh, clear: mockClear }) },
}));

const auth = () => (require('./authStore') as { useAuthStore: { setState: (s: Record<string, unknown>) => void } }).useAuthStore;

beforeEach(() => {
  jest.clearAllMocks();
  mockEnabled = true;
  mockAppStateHandler = null;
  auth().setState({ phase: 'checking' });
});

it('oturum hazır olunca ve öne gelişte çeker; aynı durumun tekrarı çekmez', () => {
  const stop = startNotificationTriggers();
  expect(mockRefresh).not.toHaveBeenCalled();
  auth().setState({ phase: 'ready' });
  auth().setState({ access: { kind: 'active' } });
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  mockAppStateHandler?.('background');
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  mockAppStateHandler?.('active');
  expect(mockRefresh).toHaveBeenCalledTimes(2);
  stop();
});

it('açılışta oturum zaten hazırsa hemen çeker; çıkışta temizler', () => {
  auth().setState({ phase: 'ready' });
  const stop = startNotificationTriggers();
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  auth().setState({ phase: 'signedOut' });
  expect(mockClear).toHaveBeenCalledTimes(1);
  stop();
});

it('anahtar kapalıyken hiçbir şey kurulmaz', () => {
  mockEnabled = false;
  auth().setState({ phase: 'ready' });
  startNotificationTriggers()();
  expect(mockRefresh).not.toHaveBeenCalled();
  expect(mockAppStateHandler).toBeNull();
});
