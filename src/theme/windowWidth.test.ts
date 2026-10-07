import { WINDOW_BOX_ASPECT_RATIO } from './layout';
import { HEIGHT_COLUMN_WIDTH, LETTER_ROW_HEIGHT, SLOT_DP, windowFrameHeight, windowWidthUnits } from './windowWidth';

const BASE = 412; // SM-X210 taban kutusu

describe('windowWidthUnits (§3e-2 düzeltmesi: gerçek taban kutuya göre)', () => {
  it('formül: (2 × sütun + n × SLOT) / taban', () => {
    expect(windowWidthUnits(5, BASE)).toBeCloseTo((2 * HEIGHT_COLUMN_WIDTH + 5 * SLOT_DP) / BASE);
  });

  it('412dp tabanda 3 parça ~1,07 (neredeyse taban boy), 5 parça ~1,53', () => {
    // 3 parça: (2×78 + 3×95) / 412 = 441 / 412 — taban kutuya 29dp yetmiyor.
    expect(windowWidthUnits(3, BASE)).toBeCloseTo(1.07, 2);
    expect(windowWidthUnits(5, BASE)).toBeCloseTo(1.53, 2);
  });

  it('en az 1 — taban kutudan küçülmez', () => {
    expect(windowWidthUnits(0, BASE)).toBe(1);
    expect(windowWidthUnits(1, BASE)).toBe(1);
  });

  it('parça sayısıyla tekdüze artar', () => {
    expect(windowWidthUnits(5, BASE)).toBeGreaterThan(windowWidthUnits(3, BASE));
    expect(windowWidthUnits(23, BASE)).toBeGreaterThan(windowWidthUnits(5, BASE));
  });

  it('dar tabanda daha çok büyür', () => {
    expect(windowWidthUnits(3, 270)).toBeGreaterThan(windowWidthUnits(3, BASE));
  });

  it('her parçaya taban ne olursa olsun en az SLOT_DP kalır', () => {
    for (const base of [270, 365, 412, 510]) {
      for (const count of [3, 5, 23]) {
        const drawWidth = windowWidthUnits(count, base) * base - 2 * HEIGHT_COLUMN_WIDTH;
        expect(drawWidth / count).toBeGreaterThanOrEqual(SLOT_DP - 1e-9);
      }
    }
  });

  it('negatif sayı ve ölçülmemiş (0) taban güvenli', () => {
    expect(windowWidthUnits(-2, BASE)).toBe(1);
    expect(windowWidthUnits(5, 0)).toBe(1);
  });
});

describe('windowFrameHeight', () => {
  it('taban kutu oranı + harf şeridi; parça sayısına bağlı değil', () => {
    expect(windowFrameHeight(390)).toBeCloseTo(390 / WINDOW_BOX_ASPECT_RATIO + LETTER_ROW_HEIGHT);
  });
});
