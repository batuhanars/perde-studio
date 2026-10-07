import type { ProductLayer, WidthSegment } from '../../../domain/types';
import { type BodyRect, productLayerPlacements, type SegmentRange } from './productLayerGeometry';

const BODY: BodyRect = { left: 0, top: 100, right: 300, bottom: 300 };
// 300 piksellik gövde, üç parça: 0-100, 100-200, 200-300.
const RANGES: SegmentRange[] = [
  { left: 0, width: 100 },
  { left: 100, width: 100 },
  { left: 200, width: 100 },
];

function segment(id: string, sortIndex: number): WidthSegment {
  return { id, sortIndex, kind: 'glass', width: 100 };
}

const SEGMENTS = [segment('s1', 0), segment('s2', 1), segment('s3', 2)];

function layer(id: string, type: ProductLayer['type'], position: ProductLayer['position']): ProductLayer {
  return { id, type, position };
}

describe('productLayerPlacements', () => {
  it('tam genişlik panel gövdeyi boydan boya kaplar', () => {
    const result = productLayerPlacements(
      [layer('l1', 'fon', { kind: 'fullWidth' })],
      SEGMENTS,
      RANGES,
      BODY
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ shape: 'panel', x: 0, y: 100, width: 300, height: 200 });
  });

  it('parçaya bağlı panel o parçanın aralığını kaplar (F0-9)', () => {
    const result = productLayerPlacements(
      [layer('l1', 'fon', { kind: 'segment', segmentId: 's2' })],
      SEGMENTS,
      RANGES,
      BODY
    );

    expect(result[0]).toMatchObject({ x: 100, width: 100 });
  });

  it('konumu null olan katman ÇİZİLMEZ — nereye çizileceği bilinmiyor', () => {
    expect(productLayerPlacements([layer('l1', 'stor', null)], SEGMENTS, RANGES, BODY)).toEqual([]);
  });

  it('parçası bulunamayan katman da çizilmez, çökmez', () => {
    const result = productLayerPlacements(
      [layer('l1', 'stor', { kind: 'segment', segmentId: 'yok' })],
      SEGMENTS,
      RANGES,
      BODY
    );

    expect(result).toEqual([]);
  });

  it('stor kutusu kendi aralığının ortasına, tasarımın kendi oranıyla yerleşir', () => {
    const result = productLayerPlacements(
      [layer('l1', 'stor', { kind: 'segment', segmentId: 's2' })],
      SEGMENTS,
      RANGES,
      BODY
    );

    const expectedWidth = 100 * (150 / 320);
    const expectedHeight = 200 * (96 / 250);
    expect(result[0].shape).toBe('box');
    expect(result[0].width).toBeCloseTo(expectedWidth);
    expect(result[0].height).toBeCloseTo(expectedHeight);
    // Aralığın (100..200) ortasında
    expect(result[0].x + result[0].width / 2).toBeCloseTo(150);
    expect(result[0].y + result[0].height / 2).toBeCloseTo(200);
  });

  it('plise kendi oranını kullanır, storunkini değil', () => {
    const [stor] = productLayerPlacements(
      [layer('l1', 'stor', { kind: 'fullWidth' })],
      SEGMENTS,
      RANGES,
      BODY
    );
    const [plise] = productLayerPlacements(
      [layer('l2', 'plise', { kind: 'fullWidth' })],
      SEGMENTS,
      RANGES,
      BODY
    );

    expect(plise.width).not.toBeCloseTo(stor.width);
    expect(plise.width).toBeCloseTo(300 * (140 / 240));
  });

  it('korniş üstte bir çizgidir — yüksekliği yok (F0-8)', () => {
    const result = productLayerPlacements(
      [layer('l1', 'kornis', { kind: 'fullWidth' })],
      SEGMENTS,
      RANGES,
      BODY
    );

    expect(result[0].shape).toBe('rail');
    expect(result[0].height).toBe(0);
    expect(result[0].y).toBeGreaterThan(BODY.top);
    expect(result[0].y).toBeLessThan(BODY.bottom);
  });

  it('tül ve toplama panel geometrisini dokusuz paylaşır (contract §7i açık sorusu)', () => {
    const result = productLayerPlacements(
      [layer('l1', 'tul', { kind: 'fullWidth' }), layer('l2', 'toplama', { kind: 'fullWidth' })],
      SEGMENTS,
      RANGES,
      BODY
    );

    expect(result.map((placement) => placement.shape)).toEqual(['panel', 'panel']);
  });

  it('gövde henüz ölçülmemişse hiçbir şey çizilmez (ilk kare)', () => {
    const unmeasured: BodyRect = { left: 0, top: 0, right: 0, bottom: 0 };

    expect(
      productLayerPlacements([layer('l1', 'stor', { kind: 'fullWidth' })], SEGMENTS, RANGES, unmeasured)
    ).toEqual([]);
  });

  it('katman sırası korunur — sonra eklenen üste çizilir', () => {
    const result = productLayerPlacements(
      [layer('l1', 'tul', { kind: 'fullWidth' }), layer('l2', 'fon', { kind: 'fullWidth' })],
      SEGMENTS,
      RANGES,
      BODY
    );

    expect(result.map((placement) => placement.id)).toEqual(['l1', 'l2']);
  });
});
