import type { Order } from './order';
import { recentColors } from './recentColors';
import type { ProductLayer, Room } from './types';

function layer(id: string, type: string, options?: Record<string, unknown>): ProductLayer {
  return { id, type, width: null, height: null, note: null, included: true, ...(options === undefined ? {} : { options }) } as unknown as ProductLayer;
}

function room(layers: ProductLayer[]): Room {
  const win = {
    id: 'w',
    sortIndex: 0,
    widthSegments: [],
    leftHeight: null,
    rightHeight: null,
    productLayers: layers,
    canvasPosition: { x: 0, y: 0 },
    note: null,
  };
  return { id: 'r', sortIndex: 0, name: 'S1', windows: [win] };
}

function order(number: number, orderDate: string, layers: ProductLayer[]): Order {
  return { id: `o${number}`, number, orderDate, rooms: [room(layers)] } as unknown as Order;
}

describe('recentColors', () => {
  it('boş listede boş döner', () => {
    expect(recentColors([])).toEqual([]);
    expect(recentColors([order(1, '2026-01-01', [])])).toEqual([]);
  });

  it('perde rengi ve kurdele rengini toplar, büyük harfe normalize eder', () => {
    const orders = [order(1, '2026-01-01', [layer('a', 'jaluzi', { color: '#aabbcc', ribbonColor: '#112233' })])];
    expect(recentColors(orders)).toEqual(['#AABBCC', '#112233']);
  });

  it("'Diğer' çıta rengi listeye girer, eski yazılı ad girmez", () => {
    const orders = [order(1, '2026-01-01', [layer('a', 'stor', { slatColorOther: '#7b4a2d' }), layer('b', 'stor', { slatColorOther: 'Ceviz' })])];
    expect(recentColors(orders)).toEqual(['#7B4A2D']);
  });

  it('geçersiz değerleri (katalog adı, kısa hex, null) ve seçeneksiz katmanı atlar', () => {
    const orders = [
      order(1, '2026-01-01', [
        layer('a', 'stor', { color: 'Beyaz', ribbonColor: null }),
        layer('b', 'fon', { color: '#abc' }),
        layer('c', 'rustik'),
        layer('d', 'zebra', { color: '#FFFFFF' }),
      ]),
    ];
    expect(recentColors(orders)).toEqual(['#FFFFFF']);
  });

  it('tekilleştirir (büyük/küçük harf aynı renk sayılır)', () => {
    const orders = [order(1, '2026-01-01', [layer('a', 'stor', { color: '#aabbcc' }), layer('b', 'zebra', { color: '#AABBCC' })])];
    expect(recentColors(orders)).toEqual(['#AABBCC']);
  });

  it('en yeni iş üstte: iş tarihi, eşitse iş numarası', () => {
    const orders = [
      order(1, '2026-01-01', [layer('a', 'stor', { color: '#111111' })]),
      order(3, '2026-02-01', [layer('b', 'stor', { color: '#333333' })]),
      order(2, '2026-02-01', [layer('c', 'stor', { color: '#222222' })]),
    ];
    expect(recentColors(orders)).toEqual(['#333333', '#222222', '#111111']);
  });

  it('limit uygular (varsayılan 10)', () => {
    const layers = Array.from({ length: 12 }, (_, i) => layer(`l${i}`, 'stor', { color: `#0000${(16 + i).toString(16)}` }));
    expect(recentColors([order(1, '2026-01-01', layers)])).toHaveLength(10);
    expect(recentColors([order(1, '2026-01-01', layers)], 3)).toHaveLength(3);
  });
});
