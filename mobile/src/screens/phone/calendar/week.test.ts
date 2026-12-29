import { mondayOf, weekDays, weeksBetween, weekTitle } from './week';

it('hafta pazartesi başlar; ay ve yıl sınırını geçer', () => {
  expect(mondayOf('2026-12-29')).toBe('2026-12-28'); // salı
  expect(mondayOf('2026-12-28')).toBe('2026-12-28');
  expect(mondayOf('2027-01-03')).toBe('2026-12-28'); // pazar önceki haftanın sonu
  expect(weekDays('2026-12-31')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  expect(weekTitle('2026-12-29')).toBe('28 Aralık - 3 Ocak');
  expect(weekTitle('2027-01-12')).toBe('11 - 17 Ocak');
  expect(weeksBetween('2026-12-29', '2027-01-03')).toBe(0);
  expect(weeksBetween('2027-01-03', '2027-01-04')).toBe(1);
  expect(weeksBetween('2027-01-04', '2026-12-27')).toBe(-2);
});
