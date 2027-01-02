import type { Db } from '@shared/persistence/db';
import { CURRENT_SCHEMA_VERSION, migrate } from '../persistence/migrations';
import { openNodeDb } from '../persistence/testing/nodeDb';
import { clearPending, FIXTURE, IDS, NOW, seedFixture } from '../persistence/testing/syncFixture';
import { syncRailLine } from '../screens/sync/syncTexts';
import { applyRowOps } from '../persistence/applyRowOps';
import { RemoteFailure } from '../remote/errors';
import type { PulledPayload } from '@shared/sync/mapping';
import type { PushPayload, PushResponse } from '../remote/sync/engine';

// Senkron K4b-3: tetikleyiciler ve store (contract §7: 8, 10). Gerçek SQLite, sahte ağ/auth/depo.

let mockEnabled = true;
// Cihaz metinleri ekran ölçüsü okur; bu testlerin react-native taklidinde yok.
jest.mock('../lib/deviceLayout', () => ({ deviceText: (tablet: string) => tablet }));
jest.mock('../remote/config', () => ({
  get AUTH_ENABLED() {
    return mockEnabled;
  },
  isRemoteConfigured: () => true,
}));

const mockKv = new Map<string, string>();
const mockKvOps = jest.fn();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => {
      mockKvOps('get', key);
      return mockKv.get(key) ?? null;
    },
    setItemSync: (key: string, value: string) => {
      mockKvOps('set', key);
      mockKv.set(key, value);
    },
    removeItemSync: (key: string) => {
      mockKvOps('remove', key);
      mockKv.delete(key);
    },
  },
}));

let mockDb: Db;
const mockGetAppDb = jest.fn(() => mockDb);
const mockReload = jest.fn();
const mockPersistedListeners = new Set<() => void>();
jest.mock('../persistence/startPersistence', () => ({
  getAppDb: () => mockGetAppDb(),
  reloadFromDb: () => mockReload(),
  onPersisted: (listener: () => void) => {
    mockPersistedListeners.add(listener);
    return () => mockPersistedListeners.delete(listener);
  },
}));

jest.mock('./authStore', () => {
  const { create } = require('zustand');
  return { useAuthStore: create(() => ({ phase: 'checking', access: null })) };
});

const mockPush = jest.fn<Promise<PushResponse>, [PushPayload]>();
const mockPull = jest.fn<Promise<PulledPayload>, [string | null]>();
jest.mock('../remote/sync/transport', () => ({
  createRemoteTransport: () => ({ push: (p: PushPayload) => mockPush(p), pull: (c: string | null) => mockPull(c) }),
}));

const mockReport = jest.fn();
jest.mock('../remote/reportClientError', () => ({ reportSyncError: (message: string) => mockReport(message) }));
const mockResolve = jest.fn();
jest.mock('../remote/sync/resolveConflict', () => ({ resolveSyncConflict: (id: string, remove: boolean) => mockResolve(id, remove) }));

// Web D1: syncStore düzenleme tutuşu store'unu bağlar; tutuş RPC'leri bu testte ağa çıkmaz.
jest.mock('../remote/editHold', () => ({
  claimOrderEdit: jest.fn().mockResolvedValue({ heldByMe: false, holder: null }),
  releaseOrderEdit: jest.fn().mockResolvedValue(undefined),
}));

type AppStateHandler = (state: string) => void;
let mockAppStateHandler: AppStateHandler | null = null;
const mockAppStateRemove = jest.fn();
jest.mock('react-native', () => ({
  AppState: {
    currentState: 'background',
    addEventListener: (_event: string, handler: AppStateHandler) => {
      mockAppStateHandler = handler;
      return { remove: mockAppStateRemove };
    },
  },
}));

import { useAuthStore } from './authStore';
import { canRestoreBackup, canRestoreBackupFor } from './restoreGate';
import { resetSyncRunStateForTests, useSyncStore } from './syncStore';
import { startSyncTriggers, WRITE_DEBOUNCE_MS } from './syncTriggers';

const auth = useAuthStore as unknown as {
  setState: (state: Record<string, unknown>) => void;
};

const EMPTY_PULL: PulledPayload = { cursor: '7', company_settings: null, tables: {} };
const OK_PUSH: PushResponse = { accepted: [], rejected: [] };

function setAuth(phase: string, access: unknown = { kind: 'open' }): void {
  auth.setState({ phase, access });
}

function markSynced(): void {
  mockKv.set('perde.sync.initialSyncDone', '1');
  mockKv.set('perde.sync.cursor', '5');
  mockKv.set('perde.sync.cursorSchema', String(CURRENT_SCHEMA_VERSION));
}

/** Gönderimi hep kabul eden sunucu: yükteki her satır kabul. */
function acceptAll(): void {
  mockPush.mockImplementation(async (payload) => ({
    accepted: [
      ...(payload.company_settings !== undefined ? [{ table: 'company_settings', id: null }] : []),
      ...Object.entries(payload.tables).flatMap(([table, rows]) => (rows ?? []).map((row) => ({ table, id: row.id as string }))),
    ],
    rejected: [],
  }));
}

beforeEach(() => {
  jest.useRealTimers();
  resetSyncRunStateForTests();
  jest.clearAllMocks();
  mockEnabled = true;
  mockKv.clear();
  mockPersistedListeners.clear();
  mockAppStateHandler = null;
  mockDb = openNodeDb();
  migrate(mockDb);
  mockPush.mockReset();
  mockPull.mockReset();
  mockPush.mockResolvedValue(OK_PUSH);
  mockPull.mockResolvedValue(EMPTY_PULL);
  setAuth('ready');
  useSyncStore.setState({
    status: 'idle',
    errorMessage: null,
    lastSuccessAt: null,
    initialSyncDone: false,
    awaitingInitialUpload: false,
    pendingOrderCount: 0,
    pendingCustomerCount: 0,
    pendingSettings: false,
    oldestPendingAt: null,
    rejections: [],
  });
});

describe('anahtar ve kapılar (test 8)', () => {
  it('anahtar kapalıyken hiçbir ağ, depo ya da veritabanı çağrısı yok; tetikleyici kurulmaz', async () => {
    mockEnabled = false;
    seedFixture(mockDb);
    markSynced();
    mockKvOps.mockClear();
    const stop = trackedStart();
    expect(mockAppStateHandler).toBeNull();
    expect(mockPersistedListeners.size).toBe(0);
    await useSyncStore.getState().syncNow();
    await useSyncStore.getState().startInitialUpload();
    useSyncStore.getState().refreshPending();
    useSyncStore.getState().acknowledgeRejection('x');
    stop();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockPull).not.toHaveBeenCalled();
    expect(mockGetAppDb).not.toHaveBeenCalled();
    expect(mockKvOps).not.toHaveBeenCalled();
    expect(useSyncStore.getState().status).toBe('idle');
  });

  it('erişim kilitliyken ağ çağrısı yok; kilit açılınca (ready + open) tur çalışır', async () => {
    seedFixture(mockDb);
    markSynced();
    setAuth('ready', { kind: 'locked', reason: 'subscription' });
    const stop = trackedStart();
    await useSyncStore.getState().syncNow();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockPull).not.toHaveBeenCalled();
    setAuth('ready', { kind: 'open' });
    await flush();
    expect(mockPull).toHaveBeenCalledTimes(1);
    stop();
  });

  it('oturum hazır değilken (checking, signedOut) ağ çağrısı yok', async () => {
    seedFixture(mockDb);
    markSynced();
    for (const phase of ['checking', 'signedOut', 'configError']) {
      setAuth(phase);
      await useSyncStore.getState().syncNow();
    }
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockPull).not.toHaveBeenCalled();
  });

  it('initialSyncDone false iken normal tur yok: yerelde veri varsa hiç ağ çağrısı yok, düğme beklenir', async () => {
    seedFixture(mockDb);
    await useSyncStore.getState().syncNow();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockPull).not.toHaveBeenCalled();
    expect(useSyncStore.getState()).toMatchObject({ status: 'idle', awaitingInitialUpload: true, initialSyncDone: false });
  });

  it('initialSyncDone false ve yerel boş: otomatik tam indirme (push yok)', async () => {
    await useSyncStore.getState().syncNow();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockPull).toHaveBeenCalledTimes(1);
    expect(mockPull).toHaveBeenCalledWith(null);
    expect(useSyncStore.getState()).toMatchObject({ initialSyncDone: true, awaitingInitialUpload: false, status: 'idle' });
    expect(mockKv.get('perde.sync.initialSyncDone')).toBe('1');
    expect(mockKv.get('perde.sync.cursor')).toBe('7');
  });
});

const startedStops: (() => void)[] = [];
/** Test bitince (başarısız olsa da) tetikleyiciler sökülsün: auth store testler arası paylaşılır. */
function trackedStart(): () => void {
  const stop = startSyncTriggers();
  startedStops.push(stop);
  return stop;
}

afterEach(() => {
  jest.useRealTimers();
  while (startedStops.length > 0) startedStops.pop()?.();
});

/** Bekleyen mikro görevleri boşaltır (gerçek zamanlayıcılarla: sahte zamanlayıcı açıkken çağrılmaz). */
async function flush(): Promise<void> {
  for (let i = 0; i < 3; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
}

describe('tetikleyiciler (test 8)', () => {
  it('açılışta: oturum zaten hazırsa hemen bir tur; sonraki auth değişikliği yeni tur doğurmaz', async () => {
    markSynced();
    const stop = trackedStart();
    await flush();
    expect(mockPull).toHaveBeenCalledTimes(1);
    auth.setState({ email: 'x' }); // eligibility değişmedi
    await flush();
    expect(mockPull).toHaveBeenCalledTimes(1);
    stop();
  });

  it('açılışta: oturum sonradan hazır olunca tur', async () => {
    markSynced();
    setAuth('checking');
    const stop = trackedStart();
    await flush();
    expect(mockPull).not.toHaveBeenCalled();
    setAuth('ready');
    await flush();
    expect(mockPull).toHaveBeenCalledTimes(1);
    stop();
  });

  it('öne gelişte tur (arka plandan aktife); aktifken aktif tekrar tetiklemez', async () => {
    markSynced();
    setAuth('checking');
    const stop = trackedStart();
    setAuth('ready');
    await flush();
    mockPull.mockClear();
    mockAppStateHandler?.('background');
    mockAppStateHandler?.('active');
    await flush();
    expect(mockPull).toHaveBeenCalledTimes(1);
    mockAppStateHandler?.('active');
    await flush();
    expect(mockPull).toHaveBeenCalledTimes(1);
    stop();
    expect(mockAppStateRemove).toHaveBeenCalled();
  });

  it('yazımdan 5 sn sonra TEK tur (son yazımdan itibaren sayılır)', async () => {
    markSynced();
    seedFixture(mockDb);
    acceptAll();
    const stop = trackedStart();
    await flush();
    mockPush.mockClear();
    mockPull.mockClear();
    jest.useFakeTimers();

    // gerçek yazım: kalıcılık satırı yazar, sonra dinleyicileri çağırır
    applyRowOps(mockDb, [{ kind: 'upsert', table: 'customers', row: { ...FIXTURE.customers[0], phone: '0555' } }], '2026-11-30T15:00:00.000Z');
    const notify = () => mockPersistedListeners.forEach((listener) => listener());
    notify();
    jest.advanceTimersByTime(WRITE_DEBOUNCE_MS - 1000);
    notify();
    jest.advanceTimersByTime(WRITE_DEBOUNCE_MS - 1000);
    notify();
    expect(mockPull).not.toHaveBeenCalled();
    jest.advanceTimersByTime(WRITE_DEBOUNCE_MS - 1);
    expect(mockPull).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    jest.useRealTimers();
    await flush();
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPull).toHaveBeenCalledTimes(1);
    stop();
  });

  it('yazımdan hemen sonra (5 sn beklemeden, tur başlamadan) rail "N sipariş bekliyor" der (K5 §4.1)', async () => {
    markSynced();
    seedFixture(mockDb);
    clearPending(mockDb);
    const stop = trackedStart();
    await flush();
    mockPush.mockClear();
    mockPull.mockClear();
    jest.useFakeTimers();
    useSyncStore.setState({ lastSuccessAt: '2026-11-30T11:41:00.000Z' });
    useSyncStore.getState().refreshPending();
    const lineOf = () => {
      const s = useSyncStore.getState();
      return syncRailLine(
        {
          rejectionCount: s.rejections.length,
          awaitingInitialUpload: s.awaitingInitialUpload,
          status: s.status,
          pendingOrderCount: s.pendingOrderCount,
          pendingCustomerCount: s.pendingCustomerCount,
          pendingSettings: s.pendingSettings,
          lastSuccessAt: s.lastSuccessAt,
        },
        new Date('2026-11-30T12:00:00.000Z'),
      ).text;
    };
    expect(lineOf()).toBe('Gönderildi · 14:41');

    applyRowOps(mockDb, [{ kind: 'upsert', table: 'orders', row: { ...FIXTURE.orders[0], note: 'yeni not' } }], '2026-11-30T15:00:00.000Z');
    mockPersistedListeners.forEach((listener) => listener());
    // zamanlayıcı ilerletilmedi, tur başlamadı
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockPull).not.toHaveBeenCalled();
    expect(lineOf()).toBe('1 iş bekliyor');
    jest.clearAllTimers();
    jest.useRealTimers();
    stop();
  });

  it('yazım dinleyicisi kilitliyken / ilk eşitleme yokken zamanlayıcı kurmaz ve ağa çıkmaz', async () => {
    jest.useFakeTimers();
    seedFixture(mockDb);
    const stop = trackedStart();
    setAuth('ready', { kind: 'locked', reason: 'inactive' });
    mockPersistedListeners.forEach((listener) => listener());
    jest.advanceTimersByTime(WRITE_DEBOUNCE_MS * 2);
    jest.useRealTimers();
    await flush();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockPull).not.toHaveBeenCalled();
    stop();
  });

  it('tur sürerken gelen tetikler tek ek tura katlanır', async () => {
    markSynced();
    let release: (() => void) | null = null;
    mockPull.mockImplementationOnce(
      () =>
        new Promise<PulledPayload>((resolve) => {
          release = () => resolve(EMPTY_PULL);
        }),
    );
    const first = useSyncStore.getState().syncNow();
    await flush();
    expect(useSyncStore.getState().status).toBe('syncing');
    const second = useSyncStore.getState().syncNow();
    const third = useSyncStore.getState().syncNow();
    const fourth = useSyncStore.getState().syncNow();
    await flush();
    expect(mockPull).toHaveBeenCalledTimes(1); // ikinci tur başlamadı
    (release as unknown as () => void)();
    await Promise.all([first, second, third, fourth]);
    expect(mockPull).toHaveBeenCalledTimes(2); // üç tetik = bir ek tur
    expect(useSyncStore.getState().status).toBe('idle');
  });

  it('durdurma: abonelikler ve zamanlayıcı kalkar', async () => {
    markSynced();
    const stop = trackedStart();
    expect(mockPersistedListeners.size).toBe(1);
    stop();
    expect(mockPersistedListeners.size).toBe(0);
  });
});

describe('store durumu', () => {
  it('ağ hatası: status offline, işaretler kalır; sonraki başarılı tur idle', async () => {
    markSynced();
    seedFixture(mockDb);
    mockPush.mockRejectedValueOnce(Object.assign(new Error('Network request failed'), { name: 'TypeError' }));
    await useSyncStore.getState().syncNow();
    expect(useSyncStore.getState().status).toBe('offline');
    expect(useSyncStore.getState().pendingOrderCount).toBe(2);
    acceptAll();
    await useSyncStore.getState().syncNow();
    expect(useSyncStore.getState()).toMatchObject({ status: 'idle', pendingOrderCount: 0, pendingSettings: false, pendingCustomerCount: 0, oldestPendingAt: null });
    expect(useSyncStore.getState().lastSuccessAt).not.toBeNull();
  });

  it('sunucu hatası: status error + mesaj', async () => {
    markSynced();
    seedFixture(mockDb);
    mockPush.mockRejectedValueOnce(new Error('Abonelik süresi dolmuş'));
    await useSyncStore.getState().syncNow();
    expect(useSyncStore.getState()).toMatchObject({ status: 'error', errorMessage: 'Abonelik süresi dolmuş' });
  });

  it('bekleyen sayaçları: sipariş, müşteri, ayar ayrı sayılır; en eski değişiklik zamanı', async () => {
    markSynced();
    applyRowOps(mockDb, [{ kind: 'upsert', table: 'customers', row: FIXTURE.customers[0] }], '2026-11-30T09:00:00.000Z');
    applyRowOps(mockDb, [{ kind: 'upsert', table: 'orders', row: FIXTURE.orders[0] }], '2026-11-30T10:00:00.000Z');
    applyRowOps(mockDb, [{ kind: 'upsert', table: 'orders', row: FIXTURE.orders[1] }], '2026-11-30T10:30:00.000Z');
    applyRowOps(mockDb, [{ kind: 'upsert', table: 'rooms', row: FIXTURE.rooms[0] }], '2026-11-30T11:00:00.000Z');
    applyRowOps(mockDb, [{ kind: 'upsert', table: 'shop_settings', row: FIXTURE.shop_settings[0] }], '2026-11-30T08:00:00.000Z');
    useSyncStore.getState().refreshPending();
    expect(useSyncStore.getState()).toMatchObject({
      pendingOrderCount: 2, // iki sipariş (oda birinciye ait, ayrı sayılmaz)
      pendingCustomerCount: 1,
      pendingSettings: true,
      oldestPendingAt: '2026-11-30T08:00:00.000Z',
    });
  });

  it('startInitialUpload: tamamlanınca düğme kalkar; ret varsa düğme kalır ve liste dolar; reddi Tamam deyince listeden çıkar', async () => {
    seedFixture(mockDb);
    mockPush.mockImplementation(async (payload) => {
      const accepted = Object.entries(payload.tables).flatMap(([table, rows]) =>
        (rows ?? []).filter((row) => !(table === 'rooms' && row.id === IDS.room)).map((row) => ({ table, id: row.id as string })),
      );
      const rejected = (payload.tables.rooms ?? []).map((row) => ({ table: 'rooms', id: row.id as string, reason: 'invalid', detail: 'x' }));
      return { accepted, rejected };
    });
    await useSyncStore.getState().syncNow();
    expect(useSyncStore.getState().awaitingInitialUpload).toBe(true);

    const outcome = await useSyncStore.getState().startInitialUpload();
    expect(outcome).toEqual({ kind: 'rejected', count: 1 });
    expect(useSyncStore.getState()).toMatchObject({ awaitingInitialUpload: true, initialSyncDone: false });
    expect(useSyncStore.getState().rejections).toEqual([expect.objectContaining({ table: 'rooms', id: IDS.room })]);
    expect(mockPull).not.toHaveBeenCalled();

    useSyncStore.getState().acknowledgeRejection(IDS.room, 'rooms');
    expect(useSyncStore.getState().rejections).toEqual([]);

    acceptAll();
    const second = await useSyncStore.getState().startInitialUpload();
    expect(second).toEqual({ kind: 'done' });
    expect(useSyncStore.getState()).toMatchObject({ awaitingInitialUpload: false, initialSyncDone: true, pendingOrderCount: 0 });
    expect(mockPull).toHaveBeenCalledWith(null);
  });

  it('çekme yerel satırı değiştirirse reloadFromDb bir kez çağrılır', async () => {
    markSynced();
    mockPull.mockResolvedValueOnce({
      cursor: '9',
      company_settings: null,
      tables: { customers: [{ id: IDS.customer, name: 'Uzaktan', phone: null, address: null, created_at: NOW, archived_at: null, deleted: false }] },
    });
    await useSyncStore.getState().syncNow();
    expect(mockReload).toHaveBeenCalledTimes(1);
    await useSyncStore.getState().syncNow(); // aynı içerik değil ama boş çekme: reload yok
    expect(mockReload).toHaveBeenCalledTimes(1);
  });
});

describe('sürüm kapısı (K5-2)', () => {
  it('sunucu update_required derse: status update_required, işaretler yerinde, ret listesi boş; sonraki tetik yine dener', async () => {
    markSynced();
    seedFixture(mockDb);
    mockPush.mockRejectedValueOnce(new RemoteFailure('update_required', 'update_required'));
    await useSyncStore.getState().syncNow();
    expect(useSyncStore.getState()).toMatchObject({ status: 'update_required', rejections: [] });
    expect(useSyncStore.getState().pendingOrderCount).toBeGreaterThan(0);
    expect(mockPull).not.toHaveBeenCalled();

    // güncelleme gelmiş olabilir: bir sonraki tetik tekrar dener (ek zamanlayıcı yok)
    acceptAll();
    await useSyncStore.getState().syncNow();
    expect(useSyncStore.getState().status).toBe('idle');
    expect(useSyncStore.getState().pendingOrderCount).toBe(0);
  });
});

describe('silme sorusu', () => {
  const raw = { id: 'q1', kind: 'customer', name: 'Ayşe', order_id: 'o1', order_number: 12 };

  it('çekmeyle gelir; cevap kabul edilince listeden çıkar ve eşitler', async () => {
    markSynced();
    mockPull.mockResolvedValueOnce({ ...EMPTY_PULL, conflicts: [raw] });
    await useSyncStore.getState().syncNow();
    expect(useSyncStore.getState().conflicts.map((item) => item.name)).toEqual(['Ayşe']);

    mockResolve.mockResolvedValueOnce('done');
    await expect(useSyncStore.getState().resolveConflict('q1', true)).resolves.toBe('done');
    expect(mockResolve).toHaveBeenCalledWith('q1', true);
    expect(useSyncStore.getState().conflicts).toEqual([]);
    expect(mockPull).toHaveBeenCalledTimes(2);
  });

  it('cevap ulaşmazsa soru durur', async () => {
    markSynced();
    mockPull.mockResolvedValueOnce({ ...EMPTY_PULL, conflicts: [raw] });
    await useSyncStore.getState().syncNow();
    mockResolve.mockResolvedValueOnce('busy');
    await expect(useSyncStore.getState().resolveConflict('q1', true)).resolves.toBe('busy');
    expect(useSyncStore.getState().conflicts).toHaveLength(1);
  });

  it('tur hatayla biterse hata bildirilir', async () => {
    markSynced();
    mockPull.mockRejectedValueOnce(new Error('bozuk'));
    await useSyncStore.getState().syncNow();
    expect(useSyncStore.getState().status).toBe('error');
    expect(mockReport).toHaveBeenCalledWith('bozuk');
  });
});

describe('canRestoreBackup (test 10)', () => {
  it('anahtar açık + oturum varken false; anahtar kapalıyken true', () => {
    expect(canRestoreBackup({ authEnabled: true, phase: 'ready' })).toBe(false);
    expect(canRestoreBackup({ authEnabled: false, phase: 'ready' })).toBe(true);
    expect(canRestoreBackup({ authEnabled: false, phase: 'checking' })).toBe(true);
    expect(canRestoreBackup({ authEnabled: true, phase: 'signedOut' })).toBe(true);
  });

  it('kısa yol derleme anahtarını okur', () => {
    mockEnabled = true;
    expect(canRestoreBackupFor('ready')).toBe(false);
    mockEnabled = false;
    expect(canRestoreBackupFor('ready')).toBe(true);
  });
});
