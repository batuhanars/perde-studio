import { startEditHoldTriggers } from './editHoldTriggers';
import { useEditHoldStore } from './editHoldStore';
import { useMeasurementStore } from './measurementStore';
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
  useEditHoldStore.setState({ holders: {}, mine: {}, released: {} });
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

  it('tutuş BAŞKASINDAYSA önce eşitleme biter, sonra claim', async () => {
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
    expect(mockLog).toEqual(['sync', 'claim']);
  });

  it('eşitleme başarısızsa claim yine denenir', async () => {
    useEditHoldStore.setState({ holders: { [orderId]: holder }, mine: {} });
    mockSync = async () => {
      throw new Error('ağ');
    };
    await foreground();
    expect(mockLog).toEqual(['claim']);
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
    expect(holds().released[orderId]).toBe(true);
    expect(holds().mine[orderId]).toBeUndefined();
  });

  it('panel almışsa şerit (holders) dolar; bırakmışsa kalkar, tutuş alınmaz', async () => {
    mockStatus.mockResolvedValueOnce(OTHER);
    await holds().reclaim(orderId);
    expect(holds().holders[orderId]?.fullName).toBe('Ayşe');
    mockLog.length = 0;
    await foreground(); // tutuş başkasında: önce eşitle, sonra yine yalnız durum
    expect(mockLog).toEqual(['sync', 'status']);
    expect(holds().holders[orderId]).toBeUndefined();
    expect(holds().released[orderId]).toBe(true);
    expect(mockClaim).toHaveBeenCalledTimes(1); // yalnız açılıştaki
  });

  it('durum okunamazsa düzenlemeye izin verilir, bırakılmışlık kalır', async () => {
    useEditHoldStore.setState({ holders: { [orderId]: holder } });
    mockStatus.mockRejectedValueOnce(new Error('ağ'));
    await holds().reclaim(orderId);
    expect(holds().holders[orderId]).toBeUndefined();
    expect(holds().released[orderId]).toBe(true);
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
    expect(holds().released[orderId]).toBeUndefined();
  });

  it('bırakılmamış siparişte reclaim bugünkü gibi claim eder', async () => {
    useEditHoldStore.setState({ released: {} });
    await holds().reclaim(orderId);
    expect(mockLog).toEqual(['claim']);
  });
});
