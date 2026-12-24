import { entriesByDay, normalizeCalendarEntry, parseCalendarEntries, type CalendarEntry, type CalendarEntryInput } from './calendarEntry';

const input = (extra: Partial<CalendarEntryInput>): CalendarEntryInput => ({
  kind: 'measure', day: '2026-12-28', time: '14:00', customerId: 'c1', brandId: null, title: null, note: null, ...extra,
});

describe('normalizeCalendarEntry', () => {
  it('drops the fields that do not belong to the kind', () => {
    expect(normalizeCalendarEntry(input({ brandId: 'b1', title: 'x', note: '  ' }))).toEqual(input({}));
    expect(normalizeCalendarEntry(input({ kind: 'arrival', brandId: 'b1' }))).toMatchObject({ customerId: null, brandId: 'b1' });
    expect(normalizeCalendarEntry(input({ kind: 'other', title: ' Kumaşçı   uğrayacak ', time: '' }))).toMatchObject({
      title: 'Kumaşçı uğrayacak', time: null,
    });
  });

  it('rejects incomplete or invalid input', () => {
    const invalid: Partial<CalendarEntryInput>[] = [
      { customerId: null }, { day: '' }, { day: '2019-12-31' }, { time: '25:00' }, { note: 'a'.repeat(1001) },
      { kind: 'arrival' }, { kind: 'other', title: ' ' }, { kind: 'other', title: 'a'.repeat(121) },
    ];
    for (const extra of invalid) expect(normalizeCalendarEntry(input(extra))).toBeNull();
  });
});

it('parses the server rows; a missing value stays null', () => {
  expect(parseCalendarEntries([{ id: 'e1', kind: 'other', day: '2026-12-28', time: null, title: 'T' }])).toEqual([
    { id: 'e1', kind: 'other', day: '2026-12-28', time: null, customerId: null, brandId: null, title: 'T', note: null, doneAt: null },
  ]);
  expect(parseCalendarEntries(null)).toEqual([]);
});

it('groups by day, timed entries first', () => {
  const entry = (id: string, day: string, time: string | null) => ({ id, day, time }) as CalendarEntry;
  const grouped = entriesByDay([entry('a', 'd1', null), entry('b', 'd1', '16:00'), entry('c', 'd1', '09:30'), entry('d', 'd2', null)]);
  expect(grouped.d1.map((e) => e.id)).toEqual(['c', 'b', 'a']);
  expect(grouped.d2).toHaveLength(1);
});
