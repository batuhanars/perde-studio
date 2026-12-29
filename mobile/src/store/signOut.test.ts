import type { AccountStatus } from '@shared/domain/accountAccess';
import type { Db } from '@shared/persistence/db';
import { migrate } from '../persistence/migrations';
import { readLastBackupAt, writeLastBackupAt } from '../persistence/backup';
import { TABLES_PARENT_FIRST } from '@shared/persistence/rows';
import { openNodeDb } from '../persistence/testing/nodeDb';
import { clearPending, seedFixture } from '../persistence/testing/syncFixture';
import type { PulledPayload } from '@shared/sync/mapping';
import type { PushPayload, PushResponse } from '../remote/sync/engine';

// Kimlik K6: Çıkış Yap (contract §3, test 1–7). Gerçek SQLite, gerçek authStore/syncStore, sahte ağ/auth/depo.

jest.mock('../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));

const mockKv = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockKv.get(key) ?? null,
    setItemSync: (key: string, value: string) => {
      mockKv.set(key, value);
    },
    removeItemSync: (key: string) => {
      mockKv.delete(key);
    },
  },
}));

let mockDb: Db;
const mockReload = jest.fn();
jest.mock('../persistence/startPersistence', () => ({
  getAppDb: () => mockDb,
  reloadFromDb: () => mockReload(),
  onPersisted: () => () => {},
}));

const mockSecure = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockSecure.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockSecure.set(key, value),
  deleteItemAsync: async (key: string) => void mockSecure.delete(key),
}));

const mockFetchStatus = jest.fn();
jest.mock('../remote/accountStatus', () => ({ fetchAccountStatus: () => mockFetchStatus() }));

const mockSignOutLocal = jest.fn(async () => {});
const mockRemoteSignIn = jest.fn(async () => {});
jest.mock('../remote/auth', () => ({
  signIn: () => mockRemoteSignIn(),
  signOutLocal: () => mockSignOutLocal(),
  onSignedOut: () => () => {},
  hasStoredSession: async () => true,
  updatePassword: jest.fn(),
  getStoredEmail: async () => 'usta@ornek.com',
}));

const mockPush = jest.fn<Promise<PushResponse>, [PushPayload]>();
const mockPull = jest.fn<Promise<PulledPayload>, [string | null]>();
jest.mock('../remote/sync/transport', () => ({
  createRemoteTransport: () => ({ push: (p: PushPayload) => mockPush(p), pull: (c: string | null) => mockPull(c) }),
}));

import { useAuthStore } from './authStore';
import { useBackupStore } from './backupStore';
import { useCalendarStore } from './calendarStore';
import * as pushStore from './pushStore';
import { checkSignOutAllowed, performSignOut } from './signOut';
import { resetSyncRunStateForTests, useSyncStore } from './syncStore';

const EMPTY_PULL: PulledPayload = { cursor: '9', company_settings: null, tables: {} };

function status(companyId = 'c1'): AccountStatus {
  return {
    memberId: 'm1',
    fullName: 'Ayşe Usta',
    role: 'owner',
    active: true,
    companyId,
    companyName: 'Usta Perde',
    subscriptionEndsOn: '2099-01-01',
    serverNow: new Date().toISOString(),
  };
}

function totalRows(db: Db): number {
  return TABLES_PARENT_FIRST.reduce(
    (sum, table) => sum + (db.all<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)[0]?.n ?? 0),
    0,
  );
}

/** Senkron KV'si dolu, veri bulutla eşit (bekleyen yok). */
function seedSyncedAccount(): void {
  seedFixture(mockDb);
  clearPending(mockDb);
  writeLastBackupAt(mockDb, '2026-12-01T10:00:00.000Z');
  mockDb.run("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('snapshot_at', 'x')", []);
  mockKv.set('perde.sync.initialSyncDone', '1');
  mockKv.set('perde.sync.cursor', '5');
  mockKv.set('perde.sync.cursorSchema', '28');
  mockKv.set('perde.sync.lastSuccessAt', '2026-12-04T09:00:00.000Z');
  mockKv.set('perde.sync.rejections', '[]');
  mockKv.set('perde.auth.status', '{"x":1}');
  mockKv.set('perde.auth.boundCompanyId', 'c1');
}

const INITIAL_AUTH = useAuthStore.getState();

beforeEach(() => {
  jest.clearAllMocks();
  resetSyncRunStateForTests();
  mockKv.clear();
  mockDb = openNodeDb();
  migrate(mockDb);
  mockPush.mockReset();
  mockPull.mockReset();
  mockPush.mockResolvedValue({ accepted: [], rejected: [] });
  mockPull.mockResolvedValue(EMPTY_PULL);
  mockFetchStatus.mockReset();
  useAuthStore.setState({ ...INITIAL_AUTH, phase: 'ready', status: status(), access: { kind: 'open' } as never, email: 'usta@ornek.com' }, true);
  useSyncStore.setState({ pendingOrderCount: 3, rejections: [], initialSyncDone: true, lastSuccessAt: 'x' });
});

describe('Çıkış Yap (K6)', () => {
  it('Rapor PIN\'i çıkışta silinir; engellenen çıkışta kalır (BO)', async () => {
    mockSecure.set('perde.reportPin', '{}');
    seedFixture(mockDb);
    expect((await performSignOut()).ok).toBe(false);
    expect(mockSecure.has('perde.reportPin')).toBe(true);
    seedSyncedAccount();
    expect(await performSignOut()).toEqual({ ok: true });
    expect(mockSecure.has('perde.reportPin')).toBe(false);
  });

  it('1 engel A: ilk yükleme yapılmadı ve veri var, çıkış yok', async () => {
    seedFixture(mockDb); // initialSyncDone KV'de yok
    expect(await checkSignOutAllowed()).toBe('initial_upload');
    expect(await performSignOut()).toEqual({ ok: false, reason: 'initial_upload' });
    expect(totalRows(mockDb)).toBeGreaterThan(0);
    expect(useAuthStore.getState().phase).toBe('ready');
    expect(mockSignOutLocal).not.toHaveBeenCalled();
  });

  it('2 engel B: bekleyen satır ve ayrı vakada reddedilmiş satır', async () => {
    seedSyncedAccount();
    mockPush.mockRejectedValue(new Error('ağ yok')); // tur gönderemez
    mockDb.run("UPDATE customers SET sync_pending = 1 WHERE id = (SELECT id FROM customers LIMIT 1)", []);
    expect(await checkSignOutAllowed()).toBe('pending');
    expect(await performSignOut()).toEqual({ ok: false, reason: 'pending' });
    expect(totalRows(mockDb)).toBeGreaterThan(0);
    expect(useAuthStore.getState().phase).toBe('ready');

    // Reddedilmiş satır: bekleme işareti yok ama ret listesinde.
    clearPending(mockDb);
    mockKv.set('perde.sync.rejections', JSON.stringify([{ table: 'customers', id: 'x', reason: 'invalid', detail: 'd', at: 't' }]));
    expect(await checkSignOutAllowed()).toBe('pending');
    expect(await performSignOut()).toEqual({ ok: false, reason: 'pending' });
  });

  it('3 engel yok: tablolar boş, KV temiz, last_backup_at yok, signedOut', async () => {
    seedSyncedAccount();
    expect(await checkSignOutAllowed()).toBeNull();
    expect(await performSignOut()).toEqual({ ok: true });
    expect(totalRows(mockDb)).toBe(0);
    for (const key of [
      'perde.sync.cursor',
      'perde.sync.cursorSchema',
      'perde.sync.lastSuccessAt',
      'perde.sync.initialSyncDone',
      'perde.sync.rejections',
      'perde.auth.status',
      'perde.auth.boundCompanyId',
    ]) {
      expect(mockKv.has(key)).toBe(false);
    }
    expect(readLastBackupAt(mockDb)).toBeNull();
    expect(mockDb.all('SELECT 1 FROM app_meta WHERE key = ?', ['snapshot_at'])).toHaveLength(1);
    expect(useAuthStore.getState().phase).toBe('signedOut');
    expect(mockSignOutLocal).toHaveBeenCalledTimes(1);
    expect(mockReload).toHaveBeenCalledTimes(1);
    expect(useBackupStore.getState().lastBackupAt).toBeNull();
    expect(useSyncStore.getState().pendingOrderCount).toBe(0);
    expect(useSyncStore.getState().initialSyncDone).toBe(false);
  });

  it('4 tombstone yok: pending/deleted satır kalmaz, buluta hiçbir push gitmez', async () => {
    seedSyncedAccount();
    await performSignOut();
    for (const table of TABLES_PARENT_FIRST) {
      expect(mockDb.all(`SELECT 1 FROM ${table} WHERE sync_pending = 1 OR deleted = 1`)).toHaveLength(0);
    }
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('5 silme sırasında hata: veri tam yerinde, oturum açık', async () => {
    seedSyncedAccount();
    const before = totalRows(mockDb);
    const real = mockDb;
    mockDb = {
      ...real,
      exec: (sql) => {
        if (sql.includes('DELETE FROM main.customers')) throw new Error('disk');
        real.exec(sql);
      },
      run: (sql, params) => real.run(sql, params),
      all: (sql, params) => real.all(sql, params),
      transaction: (work) => real.transaction(work),
    };
    expect(await performSignOut()).toEqual({ ok: false, reason: 'failed' });
    expect(totalRows(real)).toBe(before);
    expect(readLastBackupAt(real)).not.toBeNull();
    expect(mockKv.get('perde.sync.initialSyncDone')).toBe('1');
    expect(useAuthStore.getState().phase).toBe('ready');
    expect(mockSignOutLocal).not.toHaveBeenCalled();
  });

  it('6 çıkıştan sonra başka firma ile giriş other_company vermez', async () => {
    seedSyncedAccount();
    await performSignOut();
    mockFetchStatus.mockResolvedValue(status('c2'));
    expect(await useAuthStore.getState().signIn('b@ornek.com', 'x')).toEqual({ ok: true });
    expect(mockKv.get('perde.auth.boundCompanyId')).toBe('c2');
  });

  it('7 çıkış + aynı hesapla giriş: motor tam çekmeyi başlatır', async () => {
    seedSyncedAccount();
    await performSignOut();
    mockFetchStatus.mockResolvedValue(status('c1'));
    expect(await useAuthStore.getState().signIn('a@ornek.com', 'x')).toEqual({ ok: true });
    await useSyncStore.getState().syncNow();
    expect(mockPull).toHaveBeenCalledWith(null);
    expect(mockKv.get('perde.sync.initialSyncDone')).toBe('1');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('1b tur zaman aşımına düşüp sürüyorsa engel B: veri yerinde, silme yok', async () => {
    jest.useFakeTimers();
    try {
      seedSyncedAccount();
      mockPull.mockImplementation(() => new Promise<PulledPayload>(() => {})); // hiç bitmeyen tur
      const before = totalRows(mockDb);
      const pending = checkSignOutAllowed();
      await jest.advanceTimersByTimeAsync(10_000);
      expect(await pending).toBe('pending');
      const performing = performSignOut();
      await jest.advanceTimersByTimeAsync(10_000);
      expect(await performing).toEqual({ ok: false, reason: 'pending' });
      expect(totalRows(mockDb)).toBe(before);
      expect(useAuthStore.getState().phase).toBe('ready');
      expect(mockReload).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});

it('Çıkış Yap saklanan randevu listesini siler (AT4)', async () => {
  mockKv.set('perde.calendar', JSON.stringify({ days: { '2026-12-29': { fetchedAt: 'x', entries: [] } } }));
  useCalendarStore.getState().load();
  expect(useCalendarStore.getState().days).not.toEqual({});
  await expect(performSignOut()).resolves.toEqual({ ok: true });
  expect(useCalendarStore.getState().days).toEqual({});
  expect(mockKv.has('perde.calendar')).toBe(false);
});

it('çıkışta bildirim kaydı oturum kapanmadan bırakılır (§6g)', async () => {
  const order: string[] = [];
  const release = jest.spyOn(pushStore, 'releaseBeforeSignOut').mockImplementation(async () => void order.push('release'));
  mockSignOutLocal.mockImplementationOnce(async () => void order.push('signOut'));
  await expect(performSignOut()).resolves.toEqual({ ok: true });
  expect(order).toEqual(['release', 'signOut']);
  release.mockRestore();
});
