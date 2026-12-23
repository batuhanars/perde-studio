import { startEditHoldTriggers } from './editHoldTriggers';
import { useEditHoldStore } from './editHoldStore';
import { useMeasurementStore } from './measurementStore';
import { syncThenPeek } from './syncThenPeek';
import { useSyncStore } from './syncStore';
import type { EditClaimResult, EditHoldHolder } from '@shared/domain/editHold';

// Tablet Canlı B2-3: öne gelişte eşitle → tutuş sırası; "Düzenlemeye Aç" ile bırakılan tutuş kendiliğinden geri alınmaz.

jest.mock('../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));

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

let mockReloading = false;
jest.mock('../persistence/startPersistence', () => ({ isReloadingFromDb: () => mockReloading }));

jest.mock('./syncCache', () => ({ readSyncCache: () => ({ initialSyncDone: true }) }));
jest.mock('./authStore', () => {
  const { create } = require('zustand');
  return { useAuthStore: create(() => ({ phase: 'ready', access: { kind: 'active' } })) };
});

const mockLog: string[] = [];
let mockSync: () => Promise<void> = async () => {};
jest.mock('./syncStore', () => {
  const { create } = require('zustand');
  return { useSyncStore: create(() => ({ lastSuccessAt: null, syncNow: () => mockSync() })) };
});

const mockClaim = jest.fn<Promise<EditClaimResult>, [string]>();
const mockStatus = jest.fn<Promise<EditClaimResult>, [string]>();
jest.mock('../remote/editHold', () => ({
  claimOrderEdit: (orderId: string) => {
    mockLog.push('claim');
    return mockClaim(orderId);
  },
  orderEditStatus: (orderId: string) => {
    mockLog.push('status');
    return mockStatus(orderId);
  },
  releaseOrderEdit: jest.fn().mockResolvedValue(undefined),
}));

const holder: EditHoldHolder = { memberId: 'm2', fullName: 'Ayşe', clientKind: 'web', clientId: 'w1', claimedAt: null, expiresAt: null };
const OTHER: EditClaimResult = { heldByMe: false, holder };
const MINE: EditClaimResult = { heldByMe: true, holder: { ...holder, clientKind: 'tablet' } };
const FREE: EditClaimResult = { heldByMe: false, holder: null };

const ms = () => useMeasurementStore.getState();
const holds = () => useEditHoldStore.getState();

async function flush(): Promise<void> {
  for (let i = 0; i < 3; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
}
async function foreground(): Promise<void> {
  mockAppStateHandler?.('background');
  mockAppStateHandler?.('active');
  await flush();
}

let orderId: string;
let stop: () => void = () => {};

beforeEach(async () => {
  jest.clearAllMocks();
  mockReloading = false;
  mockSync = async () => {
    mockLog.push('sync');
  };
  mockClaim.mockResolvedValue(MINE);
  mockStatus.mockResolvedValue(FREE);
  useEditHoldStore.setState({ holders: {}, mine: {}, unheld: {} });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null });
  orderId = ms().createOrder('c1');
  ms().selectOrder(orderId);
  stop = startEditHoldTriggers();
  await flush();
  mockLog.length = 0;
});

afterEach(() => stop());

describe('öne geliş', () => {
  it('tutuş bizdeyken ya da sahipsizken bekletmeden claim (eşitleme beklenmez)', async () => {
    await foreground();
    expect(mockLog).toEqual(['claim']);
    useEditHoldStore.setState({ holders: {}, mine: {} });
    mockLog.length = 0;
    await foreground();
    expect(mockLog).toEqual(['claim']);
  });

  it('tutuş BAŞKASINDAYSA önce eşitleme biter, sonra yalnız durum okunur', async () => {
    useEditHoldStore.setState({ holders: { [orderId]: holder }, mine: {} });
    let release: () => void = () => {};
    mockSync = () => {
      mockLog.push('sync');
      return new Promise<void>((resolve) => (release = resolve));
    };
    await foreground();
    expect(mockLog).toEqual(['sync']);
    release();
    await flush();
    expect(mockLog).toEqual(['sync', 'status']);
  });

  it('eşitleme başarısızsa durum yine okunur', async () => {
    useEditHoldStore.setState({ holders: { [orderId]: holder }, mine: {} });
    mockSync = async () => {
      throw new Error('ağ');
    };
    await foreground();
    expect(mockLog).toEqual(['status']);
  });
});

describe('"Düzenlemeye Aç" ile bırakılmış sipariş', () => {
  beforeEach(async () => {
    await holds().release(orderId);
    mockLog.length = 0;
  });

  it('öne geliş tutuşu geri almaz; yalnız durumu okur', async () => {
    await foreground();
    expect(mockLog).toEqual(['status']);
    expect(holds().unheld[orderId]).toBe('released');
    expect(holds().mine[orderId]).toBeUndefined();
  });

  it('panel almışsa şerit (holders) dolar; bırakmışsa kalkar, tutuş alınmaz', async () => {
    mockStatus.mockResolvedValueOnce(OTHER);
    await holds().peek(orderId);
    expect(holds().holders[orderId]?.fullName).toBe('Ayşe');
    mockLog.length = 0;
    await foreground(); // tutuş başkasında: önce eşitle, sonra yine yalnız durum
    expect(mockLog).toEqual(['sync', 'status']);
    expect(holds().holders[orderId]).toBeUndefined();
    expect(holds().unheld[orderId]).toBe('released');
    expect(mockClaim).toHaveBeenCalledTimes(1); // yalnız açılıştaki
  });

  it('durum okunamazsa düzenlemeye izin verilir, bırakılmışlık kalır', async () => {
    useEditHoldStore.setState({ holders: { [orderId]: holder } });
    mockStatus.mockRejectedValueOnce(new Error('ağ'));
    await holds().peek(orderId);
    expect(holds().holders[orderId]).toBeUndefined();
    expect(holds().unheld[orderId]).toBe('released');
  });

  it('çekilen veri tutuşu geri almaz', async () => {
    mockReloading = true;
    useMeasurementStore.setState((state) => ({ orders: state.orders.map((order) => ({ ...order, note: 'uzaktan' })) }));
    await flush();
    expect(mockLog).toEqual([]);
  });

  it('kullanıcı yazınca tutuş alınır', async () => {
    ms().setOrderNote(orderId, 'sahada');
    await flush();
    expect(mockLog).toEqual(['claim']);
    expect(holds().unheld[orderId]).toBeUndefined();
  });
});

// B2-5 (PM cihaz bulgusu): kendiliğinden tazeleme tutuşu ASLA almaz.
describe('kendiliğinden tazeleme', () => {
  /** Yabancı `hold` sinyalinin yaptığı: eşitle (başarılı tur `lastSuccessAt`i ilerletir), sonra durumu oku. */
  let turn = 0;
  async function holdSignal(): Promise<void> {
    mockSync = async () => {
      mockLog.push('sync');
      turn += 1;
      useSyncStore.setState({ lastSuccessAt: `tur-${turn}` });
    };
    await syncThenPeek(orderId);
    await flush();
  }

  beforeEach(async () => {
    // Panel devraldı: tablet salt okunur.
    mockStatus.mockResolvedValueOnce(OTHER);
    await holdSignal();
    expect(holds().holders[orderId]).toBeDefined();
    mockLog.length = 0;
  });

  it('panel bir an bırakıp geri alırken tablet tutuşu kapmaz; sonunda panel tutucu görünür', async () => {
    mockStatus.mockResolvedValueOnce(FREE).mockResolvedValueOnce(OTHER);
    await holdSignal();
    await holdSignal();
    expect(mockLog).not.toContain('claim');
    expect(holds().holders[orderId]?.fullName).toBe('Ayşe');
    expect(holds().mine[orderId]).toBeUndefined();
  });

  it('panel gerçekten bırakınca düzenlenebilir ama claim yok; sonraki eşitleme ve öne geliş de almaz', async () => {
    await holdSignal(); // boşta
    useSyncStore.setState({ lastSuccessAt: 'sonraki' });
    await flush();
    await foreground();
    expect(mockLog).not.toContain('claim');
    expect(holds().holders[orderId]).toBeUndefined();
    expect(holds().unheld[orderId]).toBe('free'); // "Düzenlemeye açıldı" şeridi çıkmaz
  });

  it('boşa çıkan işe ilk kullanıcı yazımında tek claim', async () => {
    await holdSignal();
    mockLog.length = 0;
    ms().setOrderNote(orderId, 'a');
    ms().setOrderNote(orderId, 'ab');
    await flush();
    expect(mockLog).toEqual(['claim']);
    expect(holds().mine[orderId]).toBe(true);
    expect(holds().unheld[orderId]).toBeUndefined();
  });

  it('ilk yazımda claim "başkasında" dönerse salt okunura geçer', async () => {
    await holdSignal();
    mockClaim.mockResolvedValueOnce(OTHER);
    ms().setOrderNote(orderId, 'a');
    await flush();
    expect(holds().holders[orderId]).toBeDefined();
  });

  it('çekilen veri claim doğurmaz (uzaktan kilit açılması dahil)', async () => {
    await holdSignal();
    mockLog.length = 0;
    mockReloading = true;
    const patch = async (change: Record<string, unknown>) => {
      useMeasurementStore.setState((state) => ({ orders: state.orders.map((order) => ({ ...order, ...change })) }));
      useSyncStore.setState({ lastSuccessAt: JSON.stringify(change) });
      await flush();
    };
    await patch({ note: 'uzaktan' });
    await patch({ lockedAt: '2026-12-23T10:00:00Z' });
    await patch({ lockedAt: null });
    expect(mockLog).toEqual([]);
    expect(holds().unheld[orderId]).toBe('free');
  });

  it('durum okunamazsa düzenlenebilir, tutuş yine kendiliğinden alınmaz', async () => {
    mockStatus.mockRejectedValueOnce(new Error('ağ'));
    await holdSignal();
    useSyncStore.setState({ lastSuccessAt: 'sonraki' });
    await flush();
    expect(holds().holders[orderId]).toBeUndefined();
    expect(mockLog).not.toContain('claim');
  });

  it('tutuş bizdeyken sinyal gelir ve sunucu bizi gösterirse bizde kalır', async () => {
    await holds().claim(orderId);
    mockLog.length = 0;
    mockStatus.mockResolvedValueOnce(MINE);
    await holdSignal();
    expect(holds().mine[orderId]).toBe(true);
    expect(mockLog).not.toContain('claim');
  });
});
