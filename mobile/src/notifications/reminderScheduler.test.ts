import type { Order } from '@shared/domain/order';
import { createTul } from '@shared/domain/product';
import { defaultShopSettings } from '@shared/domain/catalog';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { requestReminderPermission, resetReminderSchedulerForTests, syncReminders } from './reminderScheduler';

// Teslim Revize AK: zamanlayıcı. `expo-notifications` taklitle değiştirilir; çağrı sırası ve imza davranışı sınanır.

const calls: string[] = [];
const mockState = { granted: true, canAsk: true, gate: null as Promise<void> | null };
const mockNotifications = {
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async (id: string) => {
    calls.push(`channel:${id}`);
    return null;
  }),
  getPermissionsAsync: jest.fn(async () => {
    calls.push('permissions');
    return { granted: mockState.granted };
  }),
  requestPermissionsAsync: jest.fn(async () => {
    calls.push('request');
    mockState.granted = mockState.canAsk;
    return { granted: mockState.granted };
  }),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {
    calls.push('cancel');
  }),
  scheduleNotificationAsync: jest.fn(async (request: { content: { data: { orderId: string } } }) => {
    calls.push(`schedule:${request.content.data.orderId}`);
    if (mockState.gate !== null) await mockState.gate;
    return 'id';
  }),
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
};

jest.mock('expo-notifications', () => mockNotifications, { virtual: false });
let mockPushRegistered = false;
jest.mock('./pushState', () => ({ pushRegistered: () => mockPushRegistered }));

const NOW = new Date(2026, 10, 5, 8, 0, 0);
const now = () => NOW;

function order(id: string, deliveryDate: string | null): Order {
  return {
    id,
    customerId: 'c1',
    number: 1,
    status: 'measuring',
    orderDate: '2026-10-01T12:00:00.000Z',
    deliveryDate,
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: true,
    paymentTerms: null,
    deposit: null,
    depositMethod: null, payments: [],
    lockedAt: null,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [],
    rooms: [{ id: `${id}-r`, sortIndex: 0, name: 'Salon', windows: [{ id: `${id}-w`, sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: [createTul()], canvasPosition: { x: 0, y: 0 }, note: null }] }],
  };
}

function setState(orders: Order[], days: number | null) {
  useMeasurementStore.setState({ orders });
  useCustomerStore.setState({ customers: [{ id: 'c1', name: 'Ayşe', phone: null, address: null, createdAt: '2026-10-01T00:00:00.000Z', archivedAt: null }] });
  useCatalogStore.setState({ settings: { ...defaultShopSettings(), deliveryReminderDays: days } });
}

beforeEach(() => {
  calls.length = 0;
  mockState.granted = true;
  mockState.canAsk = true;
  jest.clearAllMocks();
  resetReminderSchedulerForTests();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('sunucu bildirimi açıkken (§6g)', () => {
  afterEach(() => {
    mockPushRegistered = false;
  });

  it('yerel hatırlatmaları bir kez iptal eder ve kurmaz; kapanınca geri kurar', async () => {
    setState([order('a', '2026-11-12')], 2);
    await syncReminders(() => NOW);
    calls.length = 0;
    mockPushRegistered = true;
    await syncReminders(() => NOW);
    await syncReminders(() => NOW);
    expect(calls).toEqual(['cancel']);

    mockPushRegistered = false;
    calls.length = 0;
    await syncReminders(() => NOW);
    expect(calls.filter((call) => call.startsWith('schedule'))).toHaveLength(1);
  });
});

describe('syncReminders', () => {
  it('önce iptal, sonra en erken olandan başlayarak kurar; kanal izinden önce', async () => {
    setState([order('late', '2026-12-10'), order('soon', '2026-11-12')], 2);
    await syncReminders(now);
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions', 'cancel', 'schedule:soon', 'schedule:late']);
    const first = mockNotifications.scheduleNotificationAsync.mock.calls[0][0] as unknown as { content: { title: string; body: string }; trigger: { type: string; channelId: string; date: Date } };
    expect(first.content.title).toBe('Ayşe, teslime 2 gün kaldı');
    expect(first.content.body).toBe('1 ürün henüz mağazada değil: 1 sipariş edilmedi');
    expect(first.trigger).toMatchObject({ type: 'date', channelId: 'delivery-reminders' });
    expect([first.trigger.date.getDate(), first.trigger.date.getHours()]).toEqual([10, 9]);
  });

  it('liste imzası aynıysa ikinci çağrı hiçbir şey kurmaz', async () => {
    setState([order('o1', '2026-11-12')], 2);
    await syncReminders(now);
    calls.length = 0;
    await syncReminders(now);
    expect(calls).toEqual([]);
  });

  it('ilgisiz değişiklik (liste aynı) bildirim kurmaz; liste değişince iptal + yeniden kurar', async () => {
    setState([order('o1', '2026-11-12')], 2);
    await syncReminders(now);
    calls.length = 0;
    useMeasurementStore.setState({ orders: [...useMeasurementStore.getState().orders] }); // yeni referans, aynı içerik
    await syncReminders(now);
    expect(calls).toEqual([]);

    setState([order('o1', '2026-11-13')], 2);
    await syncReminders(now);
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions', 'cancel', 'schedule:o1']);
  });

  it('izin yoksa kurulmaz ve iptal edilmez; izin gelince bir sonraki çağrı kurar', async () => {
    mockState.granted = false;
    setState([order('o1', '2026-11-12')], 2);
    await syncReminders(now);
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions']);
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();

    mockState.granted = true;
    calls.length = 0;
    await syncReminders(now);
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions', 'cancel', 'schedule:o1']);
  });

  it('gün ayarı boşalınca kurulu bildirimler iptal edilir, yenisi kurulmaz', async () => {
    setState([order('o1', '2026-11-12')], 2);
    await syncReminders(now);
    calls.length = 0;
    setState([order('o1', '2026-11-12')], null);
    await syncReminders(now);
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions', 'cancel']);
  });

  it('çağrılar sıraya girer: üst üste binmez', async () => {
    setState([order('a', '2026-11-12')], 2);
    let release: () => void = () => undefined;
    mockState.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const first = syncReminders(now);
    // Birinci kurulum yarıda (kurma çağrısında bekliyor), ikinci istek gelir.
    for (let tick = 0; tick < 20 && !calls.includes('schedule:a'); tick += 1) await Promise.resolve();
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions', 'cancel', 'schedule:a']);
    setState([order('b', '2026-11-14')], 2);
    const second = syncReminders(now);
    for (let tick = 0; tick < 20; tick += 1) await Promise.resolve();
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions', 'cancel', 'schedule:a']); // ikinci bekliyor, araya girmedi
    mockState.gate = null;
    release();
    await Promise.all([first, second]);
    expect(calls).toEqual([
      'channel:delivery-reminders', 'permissions', 'cancel', 'schedule:a',
      'channel:delivery-reminders', 'permissions', 'cancel', 'schedule:b',
    ]);
  });

  it('hata uygulamayı düşürmez; imza işlenmediği için sonraki çağrı yeniden dener', async () => {
    setState([order('o1', '2026-11-12')], 2);
    mockNotifications.scheduleNotificationAsync.mockRejectedValueOnce(new Error('alarm yok'));
    await expect(syncReminders(now)).resolves.toBeUndefined();
    calls.length = 0;
    await syncReminders(now);
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions', 'cancel', 'schedule:o1']);
  });
});

describe('requestReminderPermission', () => {
  it('kanalı kurar, izin açıksa pencere açmaz', async () => {
    expect(await requestReminderPermission()).toBe(true);
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions']);
  });

  it('izin yoksa ister; verilirse true, reddedilirse false', async () => {
    mockState.granted = false;
    expect(await requestReminderPermission()).toBe(true);
    expect(calls).toEqual(['channel:delivery-reminders', 'permissions', 'request']);

    mockState.granted = false;
    mockState.canAsk = false;
    expect(await requestReminderPermission()).toBe(false);
  });
});
