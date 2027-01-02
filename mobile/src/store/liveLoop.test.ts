import type { Db } from '@shared/persistence/db';
import { CURRENT_SCHEMA_VERSION, migrate } from '../persistence/migrations';
import { onPersisted, resetPersistenceForTests, startPersistence } from '../persistence/startPersistence';
import { openNodeDb } from '../persistence/testing/nodeDb';
import type { PushPayload, PushResponse } from '../remote/sync/engine';
import { LIVE_BATCH_WINDOW_MS, type LiveSignal } from '@shared/sync/liveSignal';
import type { PulledPayload } from '@shared/sync/mapping';
import { useCustomerStore } from './customerStore';
import { startLiveTriggers } from './liveTriggers';
import { resetSyncRunStateForTests, useSyncStore } from './syncStore';
import { startSyncTriggers, WRITE_DEBOUNCE_MS } from './syncTriggers';

// Tablet Canlı B2 §2.2 "döngü yok": gerçek kalıcılık + gerçek motor. Canlı sinyalle çekilen veri yazım sayılmaz,
// yeni push ya da yeni tur doğurmaz.

// Cihaz metinleri ekran ölçüsü okur; bu testlerin react-native taklidinde yok.
jest.mock('../lib/deviceLayout', () => ({ deviceText: (tablet: string) => tablet }));
jest.mock('../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));
jest.mock('../persistence/expoDb', () => ({ openAppDb: () => { throw new Error('testte kullanılmaz'); } }));
jest.mock('react-native', () => ({
  AppState: { currentState: 'active', addEventListener: () => ({ remove: () => {} }) },
}));

const mockKv = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockKv.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mockKv.set(key, value),
    removeItemSync: (key: string) => void mockKv.delete(key),
  },
}));

jest.mock('./authStore', () => {
  const { create } = require('zustand');
  return { useAuthStore: create(() => ({ phase: 'ready', access: { kind: 'active' }, status: { companyId: 'c1' } })) };
});

const mockPush = jest.fn<Promise<PushResponse>, [PushPayload]>();
const mockPull = jest.fn<Promise<PulledPayload>, [string | null]>();
jest.mock('../remote/sync/transport', () => ({
  createRemoteTransport: () => ({ push: (p: PushPayload) => mockPush(p), pull: (c: string | null) => mockPull(c) }),
}));
jest.mock('../remote/reportClientError', () => ({ reportSyncError: jest.fn() }));
jest.mock('../remote/sync/resolveConflict', () => ({ resolveSyncConflict: jest.fn() }));
jest.mock('../remote/editHold', () => ({
  claimOrderEdit: jest.fn().mockResolvedValue({ heldByMe: true, holder: null }),
  releaseOrderEdit: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../remote/notifications', () => ({ listNotifications: jest.fn(), markNotificationsRead: jest.fn() }));

let mockSignal: ((signal: LiveSignal) => void) | null = null;
jest.mock('../remote/live', () => ({
  getLiveClientId: () => 'ben',
  subscribeCompanyLive: (_companyId: string, handlers: { onSignal: (signal: LiveSignal) => void }) => {
    mockSignal = handlers.onSignal;
    return () => {};
  },
}));

const REMOTE_CUSTOMER = {
  id: '00000000-0000-4000-8000-000000000099',
  name: 'Panelden Gelen',
  phone: '0500',
  address: 'Örnek',
  created_at: '2026-12-23T10:00:00.000Z',
  archived_at: null,
  deleted: false,
};

it('canlı sinyalle çekilen veri yeni yazım, push ya da tur doğurmaz', async () => {
  jest.useFakeTimers();
  mockKv.set('perde.sync.initialSyncDone', '1');
  mockKv.set('perde.sync.cursor', '5');
  mockKv.set('perde.sync.cursorSchema', String(CURRENT_SCHEMA_VERSION));
  const db: Db = openNodeDb();
  migrate(db);
  startPersistence({ openDb: () => db });
  resetSyncRunStateForTests();
  mockPush.mockResolvedValue({ accepted: [], rejected: [] });
  mockPull.mockResolvedValue({ cursor: '6', company_settings: null, tables: {} });
  const persisted = jest.fn();
  onPersisted(persisted);

  const stopSync = startSyncTriggers();
  const stopLive = startLiveTriggers();
  await jest.advanceTimersByTimeAsync(0); // açılış turu
  expect(mockPull).toHaveBeenCalledTimes(1);

  mockPull.mockResolvedValue({ cursor: '7', company_settings: null, tables: { customers: [REMOTE_CUSTOMER] } });
  mockSignal?.({ kind: 'data', orderIds: [], all: false, clientId: 'panel' });
  await jest.advanceTimersByTimeAsync(LIVE_BATCH_WINDOW_MS);
  expect(useCustomerStore.getState().customers.map((c) => c.name)).toContain('Panelden Gelen');
  expect(mockPull).toHaveBeenCalledTimes(2);

  await jest.advanceTimersByTimeAsync(WRITE_DEBOUNCE_MS * 4);
  expect(persisted).not.toHaveBeenCalled();
  expect(mockPush).not.toHaveBeenCalled();
  expect(mockPull).toHaveBeenCalledTimes(2);
  expect(useSyncStore.getState().status).toBe('idle');
  expect(db.all<{ n: number }>('SELECT COUNT(*) AS n FROM customers WHERE sync_pending = 1')[0].n).toBe(0);

  stopSync();
  stopLive();
  resetPersistenceForTests();
  jest.useRealTimers();
});
