import type { AppNotification, NotificationList } from '@shared/domain/notifications';
import { RemoteFailure } from '../remote/errors';
import { useNotificationStore } from './notificationStore';

// Tablet N3 §3: bildirim store'u (yalnız bellek, yalnız sipariş bildirimleri, iyimser okundu).

jest.mock('../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));

jest.mock('./authStore', () => {
  const { create } = require('zustand');
  return { useAuthStore: create(() => ({ phase: 'ready', access: { kind: 'active' } })) };
});

const mockList = jest.fn<Promise<NotificationList>, []>();
const mockMark = jest.fn<Promise<void>, [string[]]>();
jest.mock('../remote/notifications', () => ({
  listNotifications: () => mockList(),
  markNotificationsRead: (ids: string[]) => mockMark(ids),
}));

const auth = () => (require('./authStore') as { useAuthStore: { setState: (s: Record<string, unknown>) => void } }).useAuthStore;
const store = () => useNotificationStore.getState();

function note(id: string, patch: Partial<AppNotification> = {}): AppNotification {
  return { id, kind: 'delivery_due', orderId: 'o1', refId: null, title: id, body: '', createdAt: '2026-12-23T06:00:00Z', readAt: null, ...patch };
}
const list = (items: AppNotification[]): NotificationList => ({ items, unreadCount: items.filter((i) => i.readAt === null).length });

async function flush(): Promise<void> {
  for (let i = 0; i < 3; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
}

beforeEach(() => {
  jest.clearAllMocks();
  auth().setState({ phase: 'ready', access: { kind: 'active' } });
  store().clear();
  mockList.mockResolvedValue(list([]));
  mockMark.mockResolvedValue(undefined);
});

describe('refresh', () => {
  it('sipariş, destek cevabı ve duyuru tutulur; abonelik bildirimi atılır', async () => {
    mockList.mockResolvedValue(list([note('n1'), note('s1', { orderId: null, kind: 'subscription_expiring' }), note('r1', { orderId: null, kind: 'support_reply', refId: 't1' }), note('d1', { orderId: null, kind: 'announcement', refId: 'a1' })]));
    await store().refresh();
    expect(store().items.map((item) => item.id)).toEqual(['n1', 'r1', 'd1']);
    expect(store()).toMatchObject({ loaded: true, error: null });
  });

  it('salt okunur hesapta da çekilir; oturum yokken ya da kilitliyken çekilmez', async () => {
    auth().setState({ access: { kind: 'readOnly' } });
    await store().refresh();
    expect(mockList).toHaveBeenCalledTimes(1);
    auth().setState({ access: { kind: 'locked' } });
    await store().refresh();
    auth().setState({ phase: 'signedOut', access: null });
    await store().refresh();
    expect(mockList).toHaveBeenCalledTimes(1);
  });

  it('hata: ağ ve diğer ayrılır; eldeki liste kalır', async () => {
    mockList.mockResolvedValueOnce(list([note('n1')]));
    await store().refresh();
    mockList.mockRejectedValueOnce(new RemoteFailure('network'));
    await store().refresh();
    expect(store()).toMatchObject({ error: 'network', loaded: true });
    expect(store().items).toHaveLength(1);
    mockList.mockRejectedValueOnce(new Error('x'));
    await store().refresh();
    expect(store().error).toBe('unknown');
  });

  it('çekme sürerken gelen istek tek ek çekmeye katlanır', async () => {
    let release: (value: NotificationList) => void = () => {};
    mockList.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const first = store().refresh();
    const second = store().refresh();
    const third = store().refresh();
    release(list([]));
    await Promise.all([first, second, third]);
    expect(mockList).toHaveBeenCalledTimes(2);
  });

  it('temizlenince liste boşalır; yoldaki cevap başka oturuma sızmaz', async () => {
    let release: (value: NotificationList) => void = () => {};
    mockList.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const pending = store().refresh();
    store().clear();
    release(list([note('eski')]));
    await pending;
    expect(store()).toMatchObject({ items: [], loaded: false, error: null });
  });
});

describe('okundu', () => {
  beforeEach(async () => {
    mockList.mockResolvedValue(list([note('n1'), note('n2'), note('okunmus', { readAt: '2026-12-23T07:00:00Z' })]));
    await store().refresh();
    mockList.mockClear();
  });

  it('iyimser işaretler ve yalnız okunmamış verilen kimlikleri yollar', async () => {
    const pending = store().markRead(['n1', 'okunmus']);
    expect(store().items.find((item) => item.id === 'n1')?.readAt).not.toBeNull();
    await pending;
    expect(mockMark).toHaveBeenCalledWith(['n1']);
    expect(mockList).not.toHaveBeenCalled();
  });

  it('tümü: yalnız gösterilen (sipariş) satırların kimlikleri gider; okunacak yoksa çağrı yok', async () => {
    await store().markAllRead();
    expect(mockMark).toHaveBeenCalledWith(['n1', 'n2']);
    mockMark.mockClear();
    await store().markAllRead();
    expect(mockMark).not.toHaveBeenCalled();
  });

  it('sunucu reddederse yeniden çekilir', async () => {
    mockMark.mockRejectedValueOnce(new Error('ret'));
    await store().markRead(['n1']);
    await flush();
    expect(mockList).toHaveBeenCalledTimes(1);
    expect(store().items.find((item) => item.id === 'n1')?.readAt).toBeNull();
  });
});
