import { barPercent, monthLabel, monthTitle } from './monthlyChartLabels';

describe('aylık grafik', () => {
  it('ay adı kısa ve uzun', () => {
    expect(monthLabel('2026-08')).toBe('Ağu');
    expect(monthTitle('2026-12')).toBe('Aralık 2026');
  });

  it('çubuk en yükseğe oranlanır; tutar yoksa 0, çok küçük tutar yine görünür', () => {
    expect(barPercent(50, 200)).toBe(25);
    expect(barPercent(200, 200)).toBe(100);
    expect(barPercent(0, 200)).toBe(0);
    expect(barPercent(0, 0)).toBe(0);
    expect(barPercent(1, 100_000)).toBe(2);
  });
});
