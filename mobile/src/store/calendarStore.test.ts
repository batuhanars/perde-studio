import type { CalendarEntry } from '@shared/domain/calendarEntry';
import { RemoteFailure } from '../remote/errors';
import { todayAgenda, useCalendarStore } from './calendarStore';

jest.mock('../remote/config', () => ({ AUTH_ENABLED: true, isRemoteConfigured: () => true }));

jest.mock('./authStore', () => {
  const { create } = require('zustand');
  return { useAuthStore: create(() => ({ phase: 'ready', access: { kind: 'active' } })) };
});

const mockKv = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockKv.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mockKv.set(key, value),
    removeItemSync: (key: string) => void mockKv.delete(key),
  },
}));

const mockList = jest.fn<Promise<CalendarEntry[]>, [string, string]>();
jest.mock('../remote/calendar', () => ({ listCalendar: (from: string, to: string) => mockList(from, to) }));

const auth = () => (require('./authStore') as { useAuthStore: { setState: (s: Record<string, unknown>) => void } }).useAuthStore;
const store = () => useCalendarStore.getState();

const entry = (id: string, day: string, time: string | null = null): CalendarEntry => ({
  id,
  kind: 'measure',
  day,
  time,
  customerId: 'c1',
  brandId: null,
  title: null,
  note: null,
  doneAt: null,
});

/** 2026-12-29 12:00 İstanbul. */
const NOON = Date.parse('2026-12-29T09:00:00Z');

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(NOON);
  jest.clearAllMocks();
  auth().setState({ phase: 'ready', access: { kind: 'active' } });
  store().clear();
});
afterEach(() => jest.useRealTimers());

it('bugün ve sonraki 7 gün okunur, liste okunduğu zamanla saklanır', async () => {
  mockList.mockResolvedValue([entry('b', '2026-12-29', '14:00'), entry('a', '2026-12-29', '09:00'), entry('s', '2026-12-29')]);
  await store().refresh();
  expect(mockList).toHaveBeenCalledWith('2026-12-29', '2027-01-05');
  expect(store().cache?.fetchedAt).toBe(new Date(NOON).toISOString());
  expect(todayAgenda(store().cache, '2026-12-29')!.map((row) => row.id)).toEqual(['a', 'b', 's']);
  expect(mockKv.size).toBe(1);
});

it('çevrimdışı: saklanan liste açılışta okunur ve hata boş güne dönüşmez', async () => {
  mockList.mockResolvedValue([entry('a', '2026-12-29')]);
  await store().refresh();
  useCalendarStore.setState({ cache: null, error: null }); // uygulama yeniden açıldı
  mockList.mockRejectedValue(new RemoteFailure('network', 'yok'));
  await store().refresh();
  expect(store().error).toBe('network');
  expect(todayAgenda(store().cache, '2026-12-29')!.map((row) => row.id)).toEqual(['a']);
});

it('hiç liste yokken hata: bugün bilinmiyor (null)', async () => {
  mockList.mockRejectedValue(new RemoteFailure('network', 'yok'));
  await store().refresh();
  expect(todayAgenda(store().cache, '2026-12-29')).toBeNull();
});

it('gün değişince liste yeni güne göre süzülür; aralık dışındaki gün bilinmiyor', async () => {
  mockList.mockResolvedValue([entry('a', '2026-12-29'), entry('b', '2026-12-30')]);
  await store().refresh();
  expect(todayAgenda(store().cache, '2026-12-30')!.map((row) => row.id)).toEqual(['b']);
  expect(todayAgenda(store().cache, '2027-01-05')).toEqual([]);
  expect(todayAgenda(store().cache, '2027-01-06')).toBeNull();
});

it('silinince saklanan da gider; yoldaki istek geç dönüp yeniden yazamaz', async () => {
  mockList.mockResolvedValue([entry('a', '2026-12-29')]);
  await store().refresh();
  let answer: (entries: CalendarEntry[]) => void = () => {};
  mockList.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  const late = store().refresh();
  store().clear();
  answer([entry('z', '2026-12-29')]);
  await late;
  expect(store().cache).toBeNull();
  expect(mockKv.size).toBe(0);
});

it('oturum yokken ya da kilitliyken okunmaz', async () => {
  auth().setState({ phase: 'signedOut', access: null });
  await store().refresh();
  auth().setState({ phase: 'ready', access: { kind: 'locked' } });
  await store().refresh();
  expect(mockList).not.toHaveBeenCalled();
});

it('bozuk kayıt: liste yok sayılır', () => {
  mockKv.set('perde.calendar', '{bozuk');
  store().load();
  expect(store().cache).toBeNull();
});
