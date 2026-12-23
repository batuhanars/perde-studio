import type { LiveSignal } from '@shared/sync/liveSignal';
import { LIVE_BATCH_WINDOW_MS } from '@shared/sync/liveSignal';
import { startLiveTriggers } from './liveTriggers';

// Tablet Canlı B2 §2.2 / §2.3: ne zaman bağlanır, hangi sinyal ne yapar, eşitle → tutuş sırası.

let mockEnabled = true;
jest.mock('../remote/config', () => ({
  get AUTH_ENABLED() {
    return mockEnabled;
  },
}));

type AppStateHandler = (state: string) => void;
let mockAppStateHandler: AppStateHandler | null = null;
let mockCurrentAppState = 'active';
const mockAppStateRemove = jest.fn();
jest.mock('react-native', () => ({
  AppState: {
    get currentState() {
      return mockCurrentAppState;
    },
    addEventListener: (_event: string, handler: AppStateHandler) => {
      mockAppStateHandler = handler;
      return { remove: mockAppStateRemove };
    },
  },
}));

interface MockConnection {
  companyId: string;
  onSignal: (signal: LiveSignal) => void;
  onStatus: (status: string) => void;
  stop: jest.Mock;
}
const mockConnections: MockConnection[] = [];
jest.mock('../remote/live', () => ({
  getLiveClientId: () => 'ben',
  subscribeCompanyLive: (companyId: string, handlers: Pick<MockConnection, 'onSignal' | 'onStatus'>) => {
    const stop = jest.fn();
    mockConnections.push({ companyId, ...handlers, stop });
    return stop;
  },
}));

let mockInitialDone = true;
jest.mock('./syncCache', () => ({ readSyncCache: () => ({ initialSyncDone: mockInitialDone }) }));

jest.mock('./authStore', () => {
  const { create } = require('zustand');
  return { useAuthStore: create(() => ({ phase: 'ready', access: { kind: 'active' }, status: { companyId: 'c1' } })) };
});

const mockLog: string[] = [];
let mockSyncResolve: (() => void) | null = null;
const mockSyncNow = jest.fn(() => {
  mockLog.push('sync:start');
  return new Promise<void>((resolve) => {
    mockSyncResolve = () => {
      mockLog.push('sync:end');
      resolve();
    };
  });
});
jest.mock('./syncStore', () => {
  const { create } = require('zustand');
  const { useAuthStore } = require('./authStore');
  return {
    useSyncStore: create(() => ({ syncNow: () => mockSyncNow(), tick: 0 })),
    isSyncEligible: () => {
      const { phase, access } = useAuthStore.getState();
      return phase === 'ready' && access?.kind !== 'locked';
    },
  };
});

const mockClaim = jest.fn(async (orderId: string) => {
  mockLog.push(`claim:${orderId}`);
});
jest.mock('./editHoldStore', () => ({ useEditHoldStore: { getState: () => ({ reclaim: mockClaim }) } }));

const mockNoticeRefresh = jest.fn().mockResolvedValue(undefined);
jest.mock('./notificationStore', () => ({ useNotificationStore: { getState: () => ({ refresh: mockNoticeRefresh }) } }));

let mockSelectedOrderId: string | null = 'o1';
jest.mock('./measurementStore', () => ({ useMeasurementStore: { getState: () => ({ selectedOrderId: mockSelectedOrderId }) } }));

const auth = () => (require('./authStore') as { useAuthStore: { setState: (s: Record<string, unknown>) => void } }).useAuthStore;
const sync = () => (require('./syncStore') as { useSyncStore: { setState: (s: Record<string, unknown>) => void } }).useSyncStore;

const signal = (patch: Partial<LiveSignal>): LiveSignal => ({ kind: 'data', orderIds: [], all: false, clientId: 'panel', ...patch });

let stopTriggers: () => void = () => {};
function start(): void {
  stopTriggers = startLiveTriggers();
}
const current = () => mockConnections[mockConnections.length - 1];
const open = () => mockConnections.filter((connection) => connection.stop.mock.calls.length === 0);

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i += 1) await Promise.resolve();
}
async function windowPasses(): Promise<void> {
  jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
  await settle();
}
async function finishSync(): Promise<void> {
  mockSyncResolve?.();
  mockSyncResolve = null;
  await settle();
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockEnabled = true;
  mockInitialDone = true;
  mockSelectedOrderId = 'o1';
  mockCurrentAppState = 'active';
  mockAppStateHandler = null;
  mockSyncResolve = null;
  mockConnections.length = 0;
  mockLog.length = 0;
  auth().setState({ phase: 'ready', access: { kind: 'active' }, status: { companyId: 'c1' } });
});

afterEach(() => {
  stopTriggers();
  jest.useRealTimers();
});

describe('bağlanma koşulları', () => {
  it('hazırsa firmanın kanalına bir kez bağlanır; başlarken eşitleme başlatmaz (çift tur yok)', async () => {
    start();
    expect(mockConnections.map((c) => c.companyId)).toEqual(['c1']);
    sync().setState({ tick: 1 }); // ilgisiz değişiklik yeni bağlantı açmaz
    expect(mockConnections).toHaveLength(1);
    await windowPasses();
    expect(mockSyncNow).not.toHaveBeenCalled();
  });

  it('anahtar kapalıyken hiçbir şey kurulmaz', () => {
    mockEnabled = false;
    start();
    expect(mockConnections).toHaveLength(0);
    expect(mockAppStateHandler).toBeNull();
  });

  it('ilk eşitleme bitmeden bağlanmaz; bitince bağlanır', () => {
    mockInitialDone = false;
    start();
    expect(mockConnections).toHaveLength(0);
    mockInitialDone = true;
    sync().setState({ tick: 2 });
    expect(mockConnections).toHaveLength(1);
  });

  it('arka planda kapanır, öne gelince yeniden kurulur, eşitleme çağırmaz', async () => {
    start();
    mockAppStateHandler?.('background');
    expect(open()).toHaveLength(0);
    sync().setState({ tick: 3 }); // arkadayken yeniden bağlanmaz
    expect(mockConnections).toHaveLength(1);
    mockAppStateHandler?.('active');
    expect(mockConnections).toHaveLength(2);
    expect(open()).toHaveLength(1);
    await windowPasses();
    expect(mockSyncNow).not.toHaveBeenCalled();
  });

  it('arkada başlarsa öne gelene kadar bağlanmaz', () => {
    mockCurrentAppState = 'background';
    start();
    expect(mockConnections).toHaveLength(0);
    mockAppStateHandler?.('active');
    expect(mockConnections).toHaveLength(1);
  });

  it('çıkışta ve kilitte kapanır; firma değişince eskisi kapanıp yenisi açılır', () => {
    start();
    auth().setState({ phase: 'signedOut', status: null });
    expect(open()).toHaveLength(0);
    auth().setState({ phase: 'ready', status: { companyId: 'c2' } });
    expect(current().companyId).toBe('c2');
    auth().setState({ status: { companyId: 'c3' } });
    expect(open().map((c) => c.companyId)).toEqual(['c3']);
    auth().setState({ access: { kind: 'locked' } });
    expect(open()).toHaveLength(0);
  });

  it('sökülünce bağlantı ve dinleyiciler kalkar, bekleyen sinyal iş yapmaz', async () => {
    start();
    current().onSignal(signal({}));
    stopTriggers();
    expect(open()).toHaveLength(0);
    expect(mockAppStateRemove).toHaveBeenCalled();
    await windowPasses();
    expect(mockSyncNow).not.toHaveBeenCalled();
    auth().setState({ status: { companyId: 'c9' } });
    expect(mockConnections).toHaveLength(1);
  });
});

describe('sinyaller', () => {
  it('kendi client_id sinyali yok sayılır (data ve hold)', async () => {
    start();
    current().onSignal(signal({ clientId: 'ben', orderIds: ['o1'] }));
    current().onSignal(signal({ kind: 'hold', clientId: 'ben', orderIds: ['o1'] }));
    await windowPasses();
    expect(mockSyncNow).not.toHaveBeenCalled();
    expect(mockClaim).not.toHaveBeenCalled();
  });

  it('art arda data sinyalleri tek eşitlemeye iner, tutuş çağrılmaz', async () => {
    start();
    current().onSignal(signal({ orderIds: ['o1'] }));
    current().onSignal(signal({ orderIds: ['o2'] }));
    await windowPasses();
    await finishSync();
    expect(mockSyncNow).toHaveBeenCalledTimes(1);
    expect(mockClaim).not.toHaveBeenCalled();
  });

  it('notice yalnız bildirim listesini yeniler; eşitleme ve tutuş doğurmaz', async () => {
    start();
    current().onSignal(signal({ kind: 'notice', clientId: null }));
    await windowPasses();
    expect(mockNoticeRefresh).toHaveBeenCalledTimes(1);
    expect(mockSyncNow).not.toHaveBeenCalled();
    expect(mockClaim).not.toHaveBeenCalled();
  });

  it('açık siparişin hold sinyali: ÖNCE eşitleme biter, SONRA claim', async () => {
    start();
    current().onSignal(signal({ kind: 'hold', orderIds: ['o1'] }));
    await windowPasses();
    expect(mockLog).toEqual(['sync:start']);
    await finishSync();
    expect(mockLog).toEqual(['sync:start', 'sync:end', 'claim:o1']);
  });

  it('başka siparişin ya da açık sipariş yokken hold sinyali hiçbir şey yapmaz', async () => {
    start();
    current().onSignal(signal({ kind: 'hold', orderIds: ['o2'] }));
    await windowPasses();
    mockSelectedOrderId = null;
    current().onSignal(signal({ kind: 'hold', orderIds: ['o1'] }));
    await windowPasses();
    expect(mockSyncNow).not.toHaveBeenCalled();
    expect(mockClaim).not.toHaveBeenCalled();
  });

  it('eşitleme hata atsa da claim denenir', async () => {
    start();
    mockSyncNow.mockImplementationOnce(() => Promise.reject(new Error('ağ')));
    current().onSignal(signal({ kind: 'hold', orderIds: ['o1'] }));
    await windowPasses();
    expect(mockClaim).toHaveBeenCalledWith('o1');
  });

  it('eşitleme sırasında açık sipariş kalktıysa claim yok', async () => {
    start();
    current().onSignal(signal({ kind: 'hold', orderIds: ['o1'] }));
    await windowPasses();
    mockSelectedOrderId = null;
    await finishSync();
    expect(mockClaim).not.toHaveBeenCalled();
  });
});

describe('kopup geri gelme', () => {
  it('ilk SUBSCRIBED iş yapmaz; sonraki SUBSCRIBED bir kez tam yenileme (eşitle, sonra tutuş)', async () => {
    start();
    current().onStatus('SUBSCRIBED');
    await settle();
    expect(mockSyncNow).not.toHaveBeenCalled();
    current().onStatus('CHANNEL_ERROR');
    current().onStatus('TIMED_OUT');
    await settle();
    expect(mockSyncNow).not.toHaveBeenCalled();
    current().onStatus('SUBSCRIBED');
    await finishSync();
    expect(mockSyncNow).toHaveBeenCalledTimes(1);
    expect(mockNoticeRefresh).toHaveBeenCalledTimes(1);
    expect(mockLog).toEqual(['sync:start', 'sync:end', 'claim:o1']);
  });
});
