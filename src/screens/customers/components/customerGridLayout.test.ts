import { computeCardColumns, computeCardWidth } from './customerGridLayout';

describe('computeCardWidth', () => {
  const MIN = 320;
  const GAP = 12;

  it('geniş ekranda iki sütuna bölünmüş genişliği döner (tek kartken de aynı)', () => {
    // 1366 genişlikte rail ~240 düşünce kalan alan geniş: iki sütun sığar.
    const width = computeCardWidth(1000, MIN, GAP);
    expect(width).toBe((1000 - GAP) / 2);
    expect(width).toBeGreaterThanOrEqual(MIN);
  });

  it('dar ekranda (iki sütun sığmaz) kapsayıcının tam genişliğini döner', () => {
    const width = computeCardWidth(500, MIN, GAP);
    expect(width).toBe(500);
  });

  it('tam sınırda (iki sütun tam minCardWidth ise) iki sütuna bölünmüş genişliği döner', () => {
    const containerWidth = MIN * 2 + GAP;
    expect(computeCardWidth(containerWidth, MIN, GAP)).toBe(MIN);
  });

  it('ölçülmemiş kapsayıcıda (0) minCardWidth döner', () => {
    expect(computeCardWidth(0, MIN, GAP)).toBe(MIN);
  });

  it('negatif genişlikte (savunma) minCardWidth döner', () => {
    expect(computeCardWidth(-10, MIN, GAP)).toBe(MIN);
  });
});

describe('computeCardColumns', () => {
  it('geniş: 2, dar: 1, ölçülmemiş: 1, tam sınırda 2', () => {
    expect(computeCardColumns(1000, 320, 12)).toBe(2);
    expect(computeCardColumns(500, 320, 12)).toBe(1);
    expect(computeCardColumns(0, 320, 12)).toBe(1);
    expect(computeCardColumns(320 * 2 + 12, 320, 12)).toBe(2);
    expect(computeCardColumns(320 * 2 + 11, 320, 12)).toBe(1);
  });
});
