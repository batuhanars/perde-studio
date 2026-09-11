import { heightPointLabel, reconcileHeightPoints } from './heightPoint';
import type { HeightPoint, WidthSegment } from './types';

function segment(id: string, sortIndex: number): WidthSegment {
  return { id, sortIndex, name: null, width: null };
}

function point(id: string, segmentId: string, height: number | null): HeightPoint {
  return { id, segmentId, height };
}

describe('reconcileHeightPoints', () => {
  it('her parçaya bir nokta üretir, hepsi null doğar (F0-6 — 0 değil)', () => {
    const segments = [segment('s1', 0), segment('s2', 1), segment('s3', 2)];

    const result = reconcileHeightPoints(segments, []);

    expect(result).toHaveLength(3);
    expect(result.map((p) => p.segmentId)).toEqual(['s1', 's2', 's3']);
    expect(result.every((p) => p.height === null)).toBe(true);
  });

  it('üretilen noktalar benzersiz id alır', () => {
    const segments = [segment('s1', 0), segment('s2', 1), segment('s3', 2)];

    const ids = reconcileHeightPoints(segments, []).map((p) => p.id);

    expect(new Set(ids).size).toBe(3);
  });

  it('mevcut noktanın girilmiş ölçüsü ve nesne kimliği korunur', () => {
    const segments = [segment('s1', 0), segment('s2', 1)];
    const existing = point('h1', 's1', 255);

    const result = reconcileHeightPoints(segments, [existing]);

    // Aynı NESNE dönmeli: yeniden üretilirse girilmiş ölçü kaybolur ve
    // React listeyi baştan render eder.
    expect(result[0]).toBe(existing);
    expect(result[0].height).toBe(255);
    expect(result[1].height).toBeNull();
  });

  it('parçası silinmiş nokta düşer — yetim nokta kalmaz', () => {
    const segments = [segment('s1', 0), segment('s3', 1)];
    const points = [point('h1', 's1', 255), point('h2', 's2', 258), point('h3', 's3', 257)];

    const result = reconcileHeightPoints(segments, points);

    expect(result.map((p) => p.segmentId)).toEqual(['s1', 's3']);
    expect(result.map((p) => p.height)).toEqual([255, 257]);
  });

  it('nokta sırası parça sırasını izler — parça sıralanınca ölçüler parçalarıyla gider', () => {
    const segments = [segment('s2', 0), segment('s1', 1)];
    const points = [point('h1', 's1', 96), point('h2', 's2', 180)];

    const result = reconcileHeightPoints(segments, points);

    expect(result.map((p) => p.segmentId)).toEqual(['s2', 's1']);
    expect(result.map((p) => p.height)).toEqual([180, 96]);
  });

  it('parçasız pencerede nokta da yoktur (blank şablonu)', () => {
    expect(reconcileHeightPoints([], [])).toEqual([]);
  });

  it('parça listesi boşalınca eldeki bütün noktalar düşer', () => {
    expect(reconcileHeightPoints([], [point('h1', 's1', 255)])).toEqual([]);
  });
});

describe('heightPointLabel', () => {
  it('1 tabanlı numaralandırır (tasarımın "Yükseklik 1/2" metni)', () => {
    expect(heightPointLabel(0)).toBe('Yükseklik 1');
    expect(heightPointLabel(1)).toBe('Yükseklik 2');
  });
});
