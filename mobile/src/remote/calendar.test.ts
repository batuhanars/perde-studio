import { deleteCalendarEntry, saveCalendarEntry, setCalendarEntryDone } from './calendar';

const mockRpc = jest.fn();
jest.mock('./client', () => ({
  getClient: () => ({ rpc: (name: string, args: unknown) => ({ abortSignal: () => mockRpc(name, args) }) }),
}));

beforeEach(() => mockRpc.mockReset().mockResolvedValue({ data: null, error: null }));

it('yazma sunucudaki adlarla gider', async () => {
  const input = { kind: 'install' as const, day: '2026-12-29', time: null, customerId: 'c1', brandId: null, title: null, note: 'n' };
  await expect(saveCalendarEntry('e1', input)).resolves.toBeNull();
  await setCalendarEntryDone('e1', true);
  await deleteCalendarEntry('e1');
  expect(mockRpc.mock.calls).toEqual([
    ['calendar_save', { p_id: 'e1', p_kind: 'install', p_day: '2026-12-29', p_time: null, p_customer: 'c1', p_brand: null, p_title: null, p_note: 'n' }],
    ['calendar_set_done', { p_id: 'e1', p_done: true }],
    ['calendar_delete', { p_id: 'e1' }],
  ]);
});

it('yetki reddi, bulunamadı ve ağ hatası ayrılır', async () => {
  for (const [error, expected] of [
    [{ code: 'PY403', message: 'forbidden' }, 'forbidden'],
    [{ code: 'PY404', message: 'not_found' }, 'not_found'],
    [{ message: 'TypeError: Network request failed' }, 'network'],
    [{ code: 'PY429', message: 'too_many' }, 'unknown'],
  ] as const) {
    mockRpc.mockResolvedValueOnce({ data: null, error });
    await expect(deleteCalendarEntry('e1')).resolves.toBe(expected);
  }
});
