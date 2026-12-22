import { RemoteFailure } from '../remote/errors';
import type { EditClaimResult } from '@shared/domain/editHold';
import { useEditHoldStore } from './editHoldStore';
import { isEditBlocked } from './editHoldGate';
import { useCatalogStore } from './catalogStore';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

// Web D1 §2b/§2e: claim sonucuna göre salt okunur kararı, store koruması, "sahayı engelleme".

jest.mock('../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));

let mockInitialDone = true;
jest.mock('./syncCache', () => ({
  readSyncCache: () => ({ cursor: null, lastSuccessAt: null, initialSyncDone: mockInitialDone, rejections: [] }),
}));

jest.mock('./authStore', () => {
  const { create } = require('zustand');
  return { useAuthStore: create(() => ({ phase: 'ready', access: { kind: 'active' } })) };
});

const mockClaim = jest.fn<Promise<EditClaimResult>, [string]>();
const mockRelease = jest.fn<Promise<void>, [string]>();
jest.mock('../remote/editHold', () => ({
  claimOrderEdit: (orderId: string) => mockClaim(orderId),
  releaseOrderEdit: (orderId: string) => mockRelease(orderId),
}));

const ms = () => useMeasurementStore.getState();
const holds = () => useEditHoldStore.getState();

const OTHER: EditClaimResult = {
  heldByMe: false,
  holder: { memberId: 'm2', fullName: 'Ayşe Yılmaz', clientKind: 'web', clientId: 'w1', claimedAt: '2026-12-17T10:00:00Z', expiresAt: null },
};
const MINE: EditClaimResult = { heldByMe: true, holder: { ...OTHER.holder!, fullName: 'Ben', clientKind: 'tablet' } };

let orderId: string;

beforeEach(() => {
  mockInitialDone = true;
  mockClaim.mockReset();
  mockRelease.mockReset();
  useEditHoldStore.setState({ holders: {}, mine: {}, released: {} });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [] });
  useCustomerStore.setState({ customers: [] });
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  orderId = ms().createOrder('c1');
});

describe('claim sonucu', () => {
  it('tutuş bende: sipariş açık, mine işaretlenir', async () => {
    mockClaim.mockResolvedValue(MINE);
    await holds().claim(orderId);
    expect(holds().mine[orderId]).toBe(true);
    expect(isEditBlocked(orderId)).toBe(false);
  });

  it('tutuş başkasında: sipariş salt okunur, yazma eylemleri etkisiz', async () => {
    mockClaim.mockResolvedValue(OTHER);
    await holds().claim(orderId);
    expect(holds().holders[orderId]?.fullName).toBe('Ayşe Yılmaz');
    expect(isEditBlocked(orderId)).toBe(true);
    const before = ms().orders;
    ms().setOrderNote(orderId, 'yazılmamalı');
    expect(ms().orders).toBe(before);
    ms().setDeliveryDate(orderId, '2026-12-30'); // kilitliyken bile yazılan eylem (allowLocked) tutuşta da kapalı
    expect(ms().orders).toBe(before);
  });

  it('Yenile: tutuş boşalmışsa claim başarılı olur, sipariş yeniden açılır', async () => {
    mockClaim.mockResolvedValueOnce(OTHER).mockResolvedValueOnce(MINE);
    await holds().claim(orderId);
    expect(isEditBlocked(orderId)).toBe(true);
    await holds().claim(orderId);
    expect(isEditBlocked(orderId)).toBe(false);
    ms().setOrderNote(orderId, 'yazıldı');
    expect(ms().orders.find((order) => order.id === orderId)?.note).toBe('yazıldı');
  });

  it('tutuş kimsede yok (tamamlanmış sipariş cevabı): engel yok', async () => {
    mockClaim.mockResolvedValue({ heldByMe: false, holder: null });
    await holds().claim(orderId);
    expect(isEditBlocked(orderId)).toBe(false);
    expect(holds().mine[orderId]).toBeUndefined();
  });

  it('internet yok ya da çağrı başarısız: düzenlemeye izin verilir (sahayı engelleme)', async () => {
    mockClaim.mockRejectedValue(new RemoteFailure('network'));
    await holds().claim(orderId);
    expect(isEditBlocked(orderId)).toBe(false);
    ms().setOrderNote(orderId, 'sahada');
    expect(ms().orders.find((order) => order.id === orderId)?.note).toBe('sahada');
  });

  it('başarısız yenileme önceki engeli kaldırır (sunucu gerekirse gönderimi reddeder)', async () => {
    mockClaim.mockResolvedValueOnce(OTHER).mockRejectedValueOnce(new RemoteFailure('network'));
    await holds().claim(orderId);
    await holds().claim(orderId);
    expect(isEditBlocked(orderId)).toBe(false);
  });

  it('tamamlanmış sipariş için claim çağrılmaz', async () => {
    ms().lockOrder(orderId, '2026-12-17T10:00:00.000Z');
    await holds().claim(orderId);
    expect(mockClaim).not.toHaveBeenCalled();
  });

  it('ilk eşitleme yapılmadıysa claim çağrılmaz', async () => {
    mockInitialDone = false;
    await holds().claim(orderId);
    expect(mockClaim).not.toHaveBeenCalled();
  });

  it('aynı sipariş için eşzamanlı claim tek çağrıya katlanır', async () => {
    mockClaim.mockResolvedValue(MINE);
    await Promise.all([holds().claim(orderId), holds().claim(orderId)]);
    expect(mockClaim).toHaveBeenCalledTimes(1);
  });
});

describe('Düzenlemeye Aç ve edit_held reddi', () => {
  it('release: tutuş bırakılır, sipariş açık kalır, released işaretlenir', async () => {
    mockClaim.mockResolvedValue(MINE);
    await holds().claim(orderId);
    mockRelease.mockResolvedValue();
    await holds().release(orderId);
    expect(mockRelease).toHaveBeenCalledWith(orderId);
    expect(holds().mine[orderId]).toBeUndefined();
    expect(holds().released[orderId]).toBe(true);
    expect(isEditBlocked(orderId)).toBe(false);
  });

  it('release başarısızsa tutuş yerinde kalır', async () => {
    mockClaim.mockResolvedValue(MINE);
    await holds().claim(orderId);
    mockRelease.mockRejectedValue(new RemoteFailure('network'));
    await holds().release(orderId);
    expect(holds().mine[orderId]).toBe(true);
    expect(holds().released[orderId]).toBeUndefined();
  });

  it('edit_held reddi siparişi hemen salt okunura alır, sonra gerçek tutan öğrenilir', async () => {
    mockClaim.mockResolvedValue(OTHER);
    holds().markHeldByOther(orderId, 'Ayşe Yılmaz düzenliyor');
    expect(isEditBlocked(orderId)).toBe(true);
    expect(holds().holders[orderId]?.fullName).toBe('Ayşe Yılmaz');
    await holds().claim(orderId);
    expect(holds().holders[orderId]?.clientKind).toBe('web');
  });
});
