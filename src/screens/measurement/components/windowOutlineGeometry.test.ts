import { edgeStubWalls } from './windowOutlineGeometry';

// Contract §7l G9b-b'nin dört durumu.
describe('edgeStubWalls', () => {
  it('iç sınırda görünür boşluk (hat kalınlığı düşüldükten sonra) tam GAP kadar', () => {
    const stubs = edgeStubWalls([0, 100, 200], 2, 2);

    expect(stubs).toHaveLength(2);
    const [first, second] = stubs;
    // Görünür kenar = duvar merkezi ± hat kalınlığının yarısı.
    const firstVisibleRight = first.right + 1; // + STROKE/2
    const secondVisibleLeft = second.left - 1; // - STROKE/2
    expect(secondVisibleLeft - firstVisibleRight).toBe(2); // GAP
  });

  it('dış duvarlar gövde kenarına eşit (ilk sol, son sağ)', () => {
    const stubs = edgeStubWalls([0, 60, 140, 200], 2, 2);

    expect(stubs[0].left).toBe(0);
    expect(stubs[stubs.length - 1].right).toBe(200);
  });

  it('parçasız pencerede boş liste döner, üst kenar hiç çizilmez', () => {
    expect(edgeStubWalls([], 2, 2)).toEqual([]);
  });

  it('çok dar parçada ters aralık üretilmez — parça sonuçtan düşer', () => {
    // Ortadaki parça 48-50: pay (GAP/2+STROKE/2=2) iki yandan uygulanınca
    // sol duvar (50) sağ duvarı (48) geçiyor — çizilmemeli.
    const stubs = edgeStubWalls([0, 48, 50, 100], 2, 2);

    expect(stubs).toHaveLength(2);
    expect(stubs.some((stub) => stub.left >= 48 && stub.right <= 50)).toBe(false);
  });
});
