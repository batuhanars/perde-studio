import { monthGridDays, shiftMonth } from '@shared/domain/deliveryCalendar';
import { daySelectionFor, maxCellItems, monthCellItems, monthTitle, splitCellItems } from './monthItems';

it('ay ızgarası pazartesi başlar, haftalar tamamlanır (en çok 42 gün)', () => {
  const january = monthGridDays('2027-01'); // 1 Ocak cuma
  expect([january[0], january.at(-1), january.length]).toEqual(['2026-12-28', '2027-01-31', 35]);
  expect(monthGridDays('2027-02')).toHaveLength(28); // pazartesi başlayan 28 gün
  expect(monthGridDays('2027-08')).toHaveLength(42); // 1 Ağustos pazar
  expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  expect(monthTitle('2027-01')).toBe('Ocak 2027');
});

it('başka aya geçince bugünün ayında bugün, diğerinde ayın ilk günü seçilir', () => {
  expect(daySelectionFor('2026-12', '2026-12-29')).toBe('2026-12-29');
  expect(daySelectionFor('2027-01', '2026-12-29')).toBe('2027-01-01');
});

it('sığmayanlar "+N"; tek fazlalıkta kayıt kendisi gösterilir', () => {
  const items = [1, 2, 3, 4, 5];
  expect(splitCellItems(items.slice(0, 3), 2)).toEqual({ shown: [1, 2, 3], hidden: 0 });
  expect(splitCellItems(items, 2)).toEqual({ shown: [1, 2], hidden: 3 });
  expect(maxCellItems(0)).toBe(1);
  expect(maxCellItems(110)).toBeGreaterThan(maxCellItems(70));
});

it('hücrede teslimler önce, sonra kayıtlar saat ve konu ile', () => {
  const items = monthCellItems(
    [{ orderId: 'o1', number: 12, customerName: 'Ayşe', state: 'overdue' }],
    [
      { id: 'e1', kind: 'arrival', day: '2027-01-04', time: null, customerId: null, brandId: 'b1', title: '4 top', note: null, doneAt: null },
      { id: 'e2', kind: 'install', day: '2027-01-04', time: '10:00', customerId: 'c1', brandId: null, title: null, note: null, doneAt: 'x' },
    ],
    new Map([['c1', 'Veli']]),
    new Map([['b1', 'Marka']])
  );
  expect(items.map((item) => [item.text, item.done])).toEqual([
    ['#12 Ayşe', false],
    ['Marka, 4 top', false],
    ['10:00 Veli', true],
  ]);
  expect(items[0].icon).toBe('error');
});
