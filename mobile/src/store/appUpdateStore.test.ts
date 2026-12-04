import type { UpdateCheckResult, UpdateStatusEvent } from '../../modules/in-app-update';

// Senkron K5-3: güncelleme store'u (contract §6/6). Play köprüsü ve senkron store sahte.

const mockCheck = jest.fn<Promise<UpdateCheckResult | null>, []>();
const mockStart = jest.fn<Promise<boolean>, []>();
const mockComplete = jest.fn<Promise<void>, []>();
let mockStatusListener: ((event: UpdateStatusEvent) => void) | null = null;
const mockListenerRemove = jest.fn();
jest.mock('../../modules/in-app-update', () => ({
  checkForUpdate: () => mockCheck(),
  startUpdate: () => mockStart(),
  completeUpdate: () => mockComplete(),
  addUpdateStatusListener: (listener: (event: UpdateStatusEvent) => void) => {
    mockStatusListener = listener;
    return { remove: mockListenerRemove };
  },
}));

type AppStateHandler = (state: string) => void;
let mockAppStateHandler: AppStateHandler | null = null;
jest.mock('react-native', () => ({
  AppState: {
    currentState: 'active',
    addEventListener: (_event: string, handler: AppStateHandler) => {
      mockAppStateHandler = handler;
      return { remove: jest.fn() };
    },
  },
}));

jest.mock('./syncStore', () => {
  const { create } = require('zustand');
  return { useSyncStore: create(() => ({ status: 'idle' })) };
});

import { resetAppUpdateForTests, startAppUpdateTriggers, UPDATE_CHECK_INTERVAL_MS, useAppUpdateStore } from './appUpdateStore';
import { useSyncStore } from './syncStore';

const syncStore = useSyncStore as unknown as { setState: (state: { status: string }) => void };
const AVAILABLE: UpdateCheckResult = { available: true, downloaded: false, versionCode: 20 };
const NONE: UpdateCheckResult = { available: false, downloaded: false, versionCode: 19 };

async function flush(): Promise<void> {
  for (let i = 0; i < 3; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
}

beforeEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
  mockCheck.mockReset();
  mockStart.mockReset();
  mockComplete.mockReset();
  mockStatusListener = null;
  mockAppStateHandler = null;
  resetAppUpdateForTests();
  syncStore.setState({ status: 'idle' });
});

describe('appUpdateStore durum geçişleri', () => {
  it('modül yok (kontrol null): durum idle kalır', async () => {
    mockCheck.mockResolvedValue(null);
    await useAppUpdateStore.getState().check();
    expect(useAppUpdateStore.getState()).toMatchObject({ phase: 'idle', progress: null });
  });

  it('Play güncelleme sunmuyorsa idle; sunuyorsa available; hazır inmişse ready', async () => {
    mockCheck.mockResolvedValueOnce(NONE);
    await useAppUpdateStore.getState().check({ force: true });
    expect(useAppUpdateStore.getState().phase).toBe('idle');
    mockCheck.mockResolvedValueOnce(AVAILABLE);
    await useAppUpdateStore.getState().check({ force: true });
    expect(useAppUpdateStore.getState().phase).toBe('available');
    mockCheck.mockResolvedValueOnce({ ...AVAILABLE, downloaded: true });
    await useAppUpdateStore.getState().check({ force: true });
    expect(useAppUpdateStore.getState()).toMatchObject({ phase: 'ready', progress: 100 });
  });

  it('available → downloading (yüzde) → ready; boyut bilinmiyorsa yüzde null', async () => {
    mockCheck.mockResolvedValue(AVAILABLE);
    await useAppUpdateStore.getState().check();
    expect(useAppUpdateStore.getState().phase).toBe('available');
    mockStatusListener?.({ status: 'downloading', bytesDownloaded: 25, totalBytes: 100 });
    expect(useAppUpdateStore.getState()).toMatchObject({ phase: 'downloading', progress: 25 });
    mockStatusListener?.({ status: 'downloading', bytesDownloaded: 0, totalBytes: 0 });
    expect(useAppUpdateStore.getState()).toMatchObject({ phase: 'downloading', progress: null });
    mockStatusListener?.({ status: 'downloaded', bytesDownloaded: 100, totalBytes: 100 });
    expect(useAppUpdateStore.getState()).toMatchObject({ phase: 'ready', progress: 100 });
  });

  it('failed ve canceled available\'a döner', async () => {
    mockCheck.mockResolvedValue(AVAILABLE);
    await useAppUpdateStore.getState().check();
    for (const status of ['failed', 'canceled'] as const) {
      mockStatusListener?.({ status: 'downloading', bytesDownloaded: 10, totalBytes: 100 });
      mockStatusListener?.({ status, bytesDownloaded: 10, totalBytes: 100 });
      expect(useAppUpdateStore.getState()).toMatchObject({ phase: 'available', progress: null });
    }
  });

  it('indirme sürerken ya da hazırken yeniden sorulmaz', async () => {
    mockCheck.mockResolvedValue(AVAILABLE);
    await useAppUpdateStore.getState().check();
    mockStatusListener?.({ status: 'downloading', bytesDownloaded: 1, totalBytes: 2 });
    await useAppUpdateStore.getState().check({ force: true });
    expect(mockCheck).toHaveBeenCalledTimes(1);
  });

  it('start Play penceresini açar; açılmazsa sonraki kontrol aralık beklemez; restart tamamlar', async () => {
    mockCheck.mockResolvedValue(AVAILABLE);
    await useAppUpdateStore.getState().check();
    mockStart.mockResolvedValueOnce(false);
    await useAppUpdateStore.getState().start();
    await useAppUpdateStore.getState().check();
    expect(mockCheck).toHaveBeenCalledTimes(2);
    await useAppUpdateStore.getState().restart();
    expect(mockComplete).toHaveBeenCalledTimes(1);
  });
});

describe('kontrol aralığı', () => {
  it('30 dk içinde ikinci kontrol Play\'e gitmez; 30 dk sonra gider', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    jest.setSystemTime(new Date('2026-12-04T10:00:00Z'));
    mockCheck.mockResolvedValue(NONE);
    await useAppUpdateStore.getState().check();
    jest.setSystemTime(Date.now() + UPDATE_CHECK_INTERVAL_MS - 1000);
    await useAppUpdateStore.getState().check();
    expect(mockCheck).toHaveBeenCalledTimes(1);
    jest.setSystemTime(Date.now() + 2000);
    await useAppUpdateStore.getState().check();
    expect(mockCheck).toHaveBeenCalledTimes(2);
  });

  it('force aralığı atlar', async () => {
    mockCheck.mockResolvedValue(NONE);
    await useAppUpdateStore.getState().check();
    await useAppUpdateStore.getState().check({ force: true });
    expect(mockCheck).toHaveBeenCalledTimes(2);
  });
});

describe('tetikleyiciler', () => {
  it('açılışta bir kontrol; öne gelişte aralık içindeyse yenisi yok', async () => {
    mockCheck.mockResolvedValue(NONE);
    const stop = startAppUpdateTriggers();
    await flush();
    expect(mockCheck).toHaveBeenCalledTimes(1);
    mockAppStateHandler?.('background');
    mockAppStateHandler?.('active');
    await flush();
    expect(mockCheck).toHaveBeenCalledTimes(1);
    stop();
  });

  it('senkron update_required\'a geçince aralık beklenmeden bir kez sorar; durum kalıyorsa tekrarlamaz', async () => {
    mockCheck.mockResolvedValue(NONE);
    const stop = startAppUpdateTriggers();
    await flush();
    expect(mockCheck).toHaveBeenCalledTimes(1);
    syncStore.setState({ status: 'update_required' });
    await flush();
    expect(mockCheck).toHaveBeenCalledTimes(2);
    syncStore.setState({ status: 'update_required' });
    await flush();
    expect(mockCheck).toHaveBeenCalledTimes(2);
    syncStore.setState({ status: 'syncing' });
    syncStore.setState({ status: 'update_required' });
    await flush();
    expect(mockCheck).toHaveBeenCalledTimes(3);
    stop();
  });
});
