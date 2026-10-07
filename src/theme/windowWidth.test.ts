import { HEIGHT_COLUMN_WIDTH, MIN_BOX_DP, SLOT_DP, windowWidthUnits } from './windowWidth';

describe('windowWidthUnits (§3e-2)', () => {
  it('formül: (2 × sütun + n × SLOT) / MIN_BOX', () => {
    expect(windowWidthUnits(5)).toBeCloseTo((2 * HEIGHT_COLUMN_WIDTH + 5 * SLOT_DP) / MIN_BOX_DP);
  });

  it('en az 1 — taban kutudan küçülmez', () => {
    expect(windowWidthUnits(0)).toBe(1);
    expect(windowWidthUnits(1)).toBe(1);
  });

  it('parça sayısıyla tekdüze artar', () => {
    expect(windowWidthUnits(5)).toBeGreaterThan(windowWidthUnits(3));
    expect(windowWidthUnits(23)).toBeGreaterThan(windowWidthUnits(5));
  });

  it('en dar ekranda her parçaya SLOT_DP kalır', () => {
    for (const count of [3, 5, 23]) {
      const drawWidthAtMinBox = windowWidthUnits(count) * MIN_BOX_DP - 2 * HEIGHT_COLUMN_WIDTH;
      expect(drawWidthAtMinBox / count).toBeGreaterThanOrEqual(SLOT_DP - 1e-9);
    }
  });

  it('negatif sayı güvenli', () => {
    expect(windowWidthUnits(-2)).toBe(1);
  });
});
