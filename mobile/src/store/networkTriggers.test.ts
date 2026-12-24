import { NETWORK_RETRY_MS, NETWORK_SETTLE_MS, startNetworkTriggers } from './networkTriggers';

let mockEnabled = true;
jest.mock('../remote/config', () => ({
  get AUTH_ENABLED() {
    return mockEnabled;
  },
}));

let mockAppState = 'active';
jest.mock('react-native', () => ({
  AppState: {
    get currentState() {
      return mockAppState;
    },
  },
}));

let mockConnected = true;
let mockListener: ((state: { isConnected: boolean }) => void) | null = null;
const mockRemove = jest.fn();
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: mockConnected }),
  addNetworkStateListener: (listener: (state: { isConnected: boolean }) => void) => {
    mockListener = listener;
    return { remove: mockRemove };
  },
}));

let mockEligible = true;
let mockStatus = 'idle';
let mockResult = 'idle';
const mockSyncNow = jest.fn(async () => {
  mockStatus = mockResult;
});
jest.mock('./syncStore', () => ({
  isSyncEligible: () => mockEligible,
  useSyncStore: { getState: () => ({ status: mockStatus, syncNow: mockSyncNow }) },
}));

let stop: () => void = () => {};

function network(connected: boolean): void {
  mockConnected = connected;
  mockListener?.({ isConnected: connected });
}

const settle = () => jest.advanceTimersByTimeAsync(NETWORK_SETTLE_MS);

beforeEach(() => {
  jest.useFakeTimers();
  mockEnabled = true;
  mockAppState = 'active';
  mockConnected = true;
  mockListener = null;
  mockEligible = true;
  mockStatus = 'idle';
  mockResult = 'idle';
  jest.clearAllMocks();
});

afterEach(() => {
  stop();
  stop = () => {};
  jest.useRealTimers();
});

describe('startNetworkTriggers', () => {
  test('internet kopup dönünce bir kez eşitler', async () => {
    stop = startNetworkTriggers();
    network(false);
    await settle();
    expect(mockSyncNow).not.toHaveBeenCalled();
    network(true);
    await settle();
    expect(mockSyncNow).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(120_000);
    expect(mockSyncNow).toHaveBeenCalledTimes(1);
  });

  test('uygulama internetsiz açıldıysa (kopma olayı yok) ilk bağlantıda eşitler', async () => {
    mockStatus = 'offline';
    stop = startNetworkTriggers();
    network(true);
    await settle();
    expect(mockSyncNow).toHaveBeenCalledTimes(1);
  });

  test('kopma yokken gelen ağ olayı (Wi-Fi ↔ mobil) eşitleme başlatmaz', async () => {
    stop = startNetworkTriggers();
    network(true);
    await settle();
    expect(mockSyncNow).not.toHaveBeenCalled();
  });

  test('olay henüz bağlantısız dese de bekleme sonunda bağlantı varsa eşitler', async () => {
    stop = startNetworkTriggers();
    mockListener?.({ isConnected: false });
    mockConnected = true;
    await settle();
    expect(mockSyncNow).toHaveBeenCalledTimes(1);
  });

  test('tur yine internetsiz biterse sayılı kez dener, sonra durur', async () => {
    mockResult = 'offline';
    stop = startNetworkTriggers();
    network(false);
    network(true);
    await settle();
    expect(mockSyncNow).toHaveBeenCalledTimes(1);
    for (const delay of NETWORK_RETRY_MS) await jest.advanceTimersByTimeAsync(delay);
    expect(mockSyncNow).toHaveBeenCalledTimes(1 + NETWORK_RETRY_MS.length);
    await jest.advanceTimersByTimeAsync(600_000);
    expect(mockSyncNow).toHaveBeenCalledTimes(1 + NETWORK_RETRY_MS.length);
  });

  test('arkadayken, kilitliyken ve anahtar kapalıyken eşitlemez', async () => {
    stop = startNetworkTriggers();
    mockAppState = 'background';
    network(false);
    network(true);
    await settle();
    mockAppState = 'active';
    mockEligible = false;
    network(true);
    await settle();
    expect(mockSyncNow).not.toHaveBeenCalled();
    stop();

    mockEnabled = false;
    mockListener = null;
    stop = startNetworkTriggers();
    expect(mockListener).toBeNull();
  });

  test('durdurulunca bekleyen denetim çalışmaz', async () => {
    stop = startNetworkTriggers();
    network(false);
    network(true);
    stop();
    await settle();
    expect(mockRemove).toHaveBeenCalled();
    expect(mockSyncNow).not.toHaveBeenCalled();
  });
});
