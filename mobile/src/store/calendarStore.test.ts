import type { CalendarEntry, CalendarEntryInput } from '@shared/domain/calendarEntry';
import { RemoteFailure } from '../remote/errors';
import { dayAgenda, useCalendarStore } from './calendarStore';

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
const mockSave = jest.fn();
const mockDone = jest.fn();
const mockDelete = jest.fn();
jest.mock('../remote/calendar', () => ({
  listCalendar: (from: string, to: string) => mockList(from, to),
  saveCalendarEntry: (...args: unknown[]) => mockSave(...args),
  setCalendarEntryDone: (...args: unknown[]) => mockDone(...args),
  deleteCalendarEntry: (...args: unknown[]) => mockDelete(...args),
}));

const mockPending = jest.fn<boolean, [string]>();
const mockSync = jest.fn(async () => {});
jest.mock('./customerSync', () => ({ isCustomerUnsent: (id: string) => mockPending(id), syncWithTimeout: () => mockSync() }));

const auth = () => (require('./authStore') as { useAuthStore: { setState: (s: Record<string, unknown>) => void } }).useAuthStore;
const store = () => useCalendarStore.getState();
const ids = (day: string) => dayAgenda(store().days, day)?.map((row) => row.id) ?? null;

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
const input = (day: string): CalendarEntryInput => ({ kind: 'measure', day, time: '10:00', customerId: 'c1', brandId: null, title: null, note: null });

/** 2026-12-29 12:00 İstanbul. */
const NOON = Date.parse('2026-12-29T09:00:00Z');

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(NOON);
  jest.clearAllMocks();
  auth().setState({ phase: 'ready', access: { kind: 'active' } });
  store().clear();
  mockList.mockResolvedValue([]);
  mockSave.mockResolvedValue(null);
  mockDone.mockResolvedValue(null);
  mockDelete.mockResolvedValue(null);
  mockPending.mockReturnValue(false);
});
afterEach(() => jest.useRealTimers());

describe('okuma', () => {
  it('aralık verilmezse bugün ve sonraki 7 gün; saatliler sırayla, saatsizler sonda', async () => {
    mockList.mockResolvedValue([entry('b', '2026-12-29', '14:00'), entry('a', '2026-12-29', '09:00'), entry('s', '2026-12-29')]);
    await store().refresh();
    expect(mockList).toHaveBeenCalledWith('2026-12-29', '2027-01-05');
    expect(ids('2026-12-29')).toEqual(['a', 'b', 's']);
    expect(ids('2027-01-05')).toEqual([]);
    expect(ids('2027-01-06')).toBeNull();
    expect(store().days['2026-12-29'].fetchedAt).toBe(new Date(NOON).toISOString());
  });

  it('başka hafta okununca önceki haftalar kalır', async () => {
    mockList.mockResolvedValueOnce([entry('a', '2026-12-29')]);
    await store().refresh();
    mockList.mockResolvedValueOnce([entry('n', '2027-01-12')]);
    await store().refresh('2027-01-11', '2027-01-17');
    expect(ids('2026-12-29')).toEqual(['a']);
    expect(ids('2027-01-12')).toEqual(['n']);
  });

  it('çevrimdışı: saklanan haftalar açılışta okunur; hata boş güne dönüşmez', async () => {
    mockList.mockResolvedValue([entry('a', '2026-12-29')]);
    await store().refresh();
    useCalendarStore.setState({ days: {}, error: null }); // uygulama yeniden açıldı
    mockList.mockRejectedValue(new RemoteFailure('network', 'yok'));
    await store().refresh();
    expect(store().error).toBe('network');
    expect(ids('2026-12-29')).toEqual(['a']);
    expect(ids('2027-02-01')).toBeNull();
  });

  it('aynı günü iki istek okursa sonra başlayan kazanır', async () => {
    let answer: (entries: CalendarEntry[]) => void = () => {};
    mockList.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const first = store().refresh();
    mockList.mockResolvedValueOnce([entry('yeni', '2026-12-29')]);
    await store().refresh('2026-12-28', '2027-01-03');
    answer([entry('eski', '2026-12-29')]);
    await first;
    expect(ids('2026-12-29')).toEqual(['yeni']);
    expect(ids('2027-01-05')).toEqual([]);
  });

  it('silinince saklanan da gider; yoldaki istek geç dönüp yeniden yazamaz', async () => {
    mockList.mockResolvedValue([entry('a', '2026-12-29')]);
    await store().refresh();
    let answer: (entries: CalendarEntry[]) => void = () => {};
    mockList.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const late = store().refresh('2027-01-11', '2027-01-17');
    store().clear();
    answer([entry('z', '2027-01-12')]);
    await late;
    expect(store().days).toEqual({});
    expect(mockKv.size).toBe(0);
  });

  it('oturum yokken ya da kilitliyken okunmaz; bozuk kayıt yok sayılır', async () => {
    auth().setState({ phase: 'signedOut', access: null });
    await store().refresh();
    expect(mockList).not.toHaveBeenCalled();
    mockKv.set('perde.calendar', '{bozuk');
    store().load();
    expect(store().days).toEqual({});
  });
});

describe('yazma', () => {
  beforeEach(async () => {
    mockList.mockResolvedValueOnce([entry('a', '2026-12-29', '09:00')]);
    await store().refresh();
    mockList.mockRejectedValue(new RemoteFailure('network', 'yok')); // yazma sonrası yenileme düşse de liste doğru kalsın
  });

  it('eklenen kayıt listede görünür; taşınan kayıt eski gününden kalkar', async () => {
    await expect(store().save('n', input('2026-12-30'))).resolves.toBeNull();
    expect(mockSave).toHaveBeenCalledWith('n', input('2026-12-30'));
    expect(ids('2026-12-30')).toEqual(['n']);
    await store().save('n', input('2026-12-29'));
    expect(ids('2026-12-30')).toEqual([]);
    expect(ids('2026-12-29')).toEqual(['a', 'n']);
  });

  it('hiç okunmamış güne kaydedilen randevu için o gün okunur', async () => {
    mockList.mockResolvedValueOnce([entry('n', '2027-03-01')]);
    await store().save('n', input('2027-03-01'));
    await Promise.resolve();
    expect(mockList).toHaveBeenLastCalledWith('2027-03-01', '2027-03-01');
    expect(ids('2027-03-01')).toEqual(['n']);
  });

  it('Yapıldı, Geri Al ve Sil', async () => {
    await store().setDone('a', true);
    expect(dayAgenda(store().days, '2026-12-29')![0].doneAt).not.toBeNull();
    await store().setDone('a', false);
    expect(dayAgenda(store().days, '2026-12-29')![0].doneAt).toBeNull();
    await store().remove('a');
    expect(ids('2026-12-29')).toEqual([]);
  });

  it('internet yokken yazılmaz: neden döner, liste değişmez', async () => {
    mockSave.mockResolvedValue('network');
    await expect(store().save('n', input('2026-12-29'))).resolves.toBe('network');
    expect(ids('2026-12-29')).toEqual(['a']);
  });

  it('buluta gitmemiş müşteri: önce eşitlenir; sunucu tanımazsa nedeni söylenir', async () => {
    mockPending.mockReturnValue(true);
    mockSave.mockResolvedValue('not_found');
    await expect(store().save('n', input('2026-12-29'))).resolves.toBe('customer_pending');
    expect(mockSync).toHaveBeenCalledTimes(1);
    expect(mockSync.mock.invocationCallOrder[0]).toBeLessThan(mockSave.mock.invocationCallOrder[0]);
  });

  it('gönderilmiş müşteride eşitleme beklenmez; tanınmayan kayıt olduğu gibi döner', async () => {
    mockSave.mockResolvedValue('not_found');
    await expect(store().save('n', input('2026-12-29'))).resolves.toBe('not_found');
    expect(mockSync).not.toHaveBeenCalled();
  });

  it('çıkıştan sonra dönen yazma cevabı listeyi geri getirmez', async () => {
    let answer: (result: null) => void = () => {};
    mockSave.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const late = store().save('n', input('2026-12-29'));
    store().clear();
    answer(null);
    await late;
    expect(store().days).toEqual({});
    expect(mockKv.size).toBe(0);
  });
});
