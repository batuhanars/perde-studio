import { computeGridLinePositions } from './canvasGridGeometry';

describe('computeGridLinePositions (G10j-2, contract §7m — ızgara tuvalle hareket eder ve ölçeklenir)', () => {
  it('öteleme yokken, ölçek 1: aralığın tam katlarında çizgi üretir', () => {
    expect(computeGridLinePositions(100, 0, 1, 20)).toEqual([0, 20, 40, 60, 80, 100]);
  });

  it('pozitif öteleme: başlangıç ofseti ötelemenin aralığa göre kalanı', () => {
    // translate=5, interval=20 → ilk çizgi 5'te, sonra 25, 45...
    expect(computeGridLinePositions(50, 5, 1, 20)).toEqual([5, 25, 45]);
  });

  it('negatif öteleme: JS % negatif kalan döndürse de sonuç [0, aralık) aralığına normalize edilir', () => {
    // translate=-5, interval=20 → dünya çizgileri ...-25,-5,15,35... görüntüde ilk görünen 15.
    expect(computeGridLinePositions(50, -5, 1, 20)).toEqual([15, 35]);
  });

  it('negatif öteleme tam katsa (translate=-20) ilk çizgi 0', () => {
    expect(computeGridLinePositions(40, -20, 1, 20)).toEqual([0, 20, 40]);
  });

  it('ölçek 0.5: aralık küçülür (contract "ince aralık 10…60dp" alt sınırı)', () => {
    expect(computeGridLinePositions(30, 0, 0.5, 20)).toEqual([0, 10, 20, 30]);
  });

  it('ölçek 3: aralık büyür (contract "ince aralık 10…60dp" üst sınırı)', () => {
    expect(computeGridLinePositions(180, 0, 3, 20)).toEqual([0, 60, 120, 180]);
  });

  it('ölçek 3 + negatif öteleme birlikte', () => {
    // scaledInterval=60, translate=-10 → rawOffset=-10, offset=50 → 50,110,170
    expect(computeGridLinePositions(200, -10, 3, 20)).toEqual([50, 110, 170]);
  });

  it('kalın ızgara (interval=100) aynı formülle, minor ile hizalı kalır', () => {
    // translate=25, scale=1 → minor (20) offset=5 (5,25,45,...), major (100) offset=25 (25,125,...)
    // major noktası (25) minor dizisinde de var mı? 5 + k*20 = 25 → k=1 ✓ (hizalı).
    expect(computeGridLinePositions(50, 25, 1, 20)).toEqual([5, 25, 45]);
    expect(computeGridLinePositions(250, 25, 1, 100)).toEqual([25, 125, 225]);
  });

  it('viewportLength sıfır/negatifse boş dizi döner', () => {
    expect(computeGridLinePositions(0, 0, 1, 20)).toEqual([]);
    expect(computeGridLinePositions(-10, 0, 1, 20)).toEqual([]);
  });

  it('scale ya da interval sıfır/negatifse boş dizi döner (savunma amaçlı)', () => {
    expect(computeGridLinePositions(100, 0, 0, 20)).toEqual([]);
    expect(computeGridLinePositions(100, 0, -1, 20)).toEqual([]);
    expect(computeGridLinePositions(100, 0, 1, 0)).toEqual([]);
  });
});
