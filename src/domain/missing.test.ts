import { missingSummaryText, roomMissing, windowMissing } from './missing';
import type { Room, Window } from './types';

function win(overrides: Partial<Window> = {}): Window {
  return {
    id: 'w1',
    sortIndex: 0,
    templateType: 'straight',
    widthSegments: [],
    heightPoints: [],
    marks: [],
    productLayers: [],
    canvasPosition: { x: 0, y: 0 },
    ...overrides,
  };
}

function room(windows: Window[]): Room {
  return { id: 'r1', sortIndex: 0, name: 'Oda 1', windows };
}

describe('windowMissing', () => {
  it('girilmemiş genişlik ve yükseklikleri birlikte sayar (F0-11)', () => {
    const result = windowMissing(
      win({
        widthSegments: [
          { id: 's1', sortIndex: 0, name: null, width: 96 },
          { id: 's2', sortIndex: 1, name: null, width: null },
        ],
        heightPoints: [
          { id: 'h1', segmentId: 's1', height: null },
          { id: 'h2', segmentId: 's2', height: null },
        ],
      })
    );

    expect(result.measurements).toBe(3);
  });

  it('`0` girilmiş bir ölçüdür, eksik sayılmaz (F0-6 semantiği)', () => {
    const result = windowMissing(
      win({ widthSegments: [{ id: 's1', sortIndex: 0, name: null, width: 0 }] })
    );

    expect(result.measurements).toBe(0);
  });

  it('konumu boşalmış ürün katmanı ölçü sayısına KATILMAZ, ayrı sayılır', () => {
    const result = windowMissing(
      win({
        widthSegments: [{ id: 's1', sortIndex: 0, name: null, width: 96 }],
        heightPoints: [{ id: 'h1', segmentId: 's1', height: 255 }],
        productLayers: [
          { id: 'l1', type: 'stor', position: null },
          { id: 'l2', type: 'fon', position: { kind: 'fullWidth' } },
        ],
      })
    );

    expect(result.measurements).toBe(0);
    expect(result.unplacedLayers).toBe(1);
  });
});

describe('roomMissing', () => {
  it('odadaki bütün pencerelerin eksiklerini toplar', () => {
    const result = roomMissing(
      room([
        win({ widthSegments: [{ id: 's1', sortIndex: 0, name: null, width: null }] }),
        win({
          id: 'w2',
          widthSegments: [{ id: 's2', sortIndex: 0, name: null, width: null }],
          heightPoints: [{ id: 'h2', segmentId: 's2', height: null }],
        }),
      ])
    );

    expect(result.measurements).toBe(3);
  });

  it('penceresiz oda için sıfır döner', () => {
    expect(roomMissing(room([]))).toEqual({ measurements: 0, unplacedLayers: 0 });
  });
});

describe('missingSummaryText', () => {
  it('yalnız ölçü eksikse tek cümle', () => {
    expect(missingSummaryText({ measurements: 4, unplacedLayers: 0 })).toBe('4 ölçü eksik');
  });

  it('ikisi birden varsa iki sayı ayrı ayrı — tek sayıya karıştırılmaz', () => {
    expect(missingSummaryText({ measurements: 2, unplacedLayers: 1 })).toBe(
      '2 ölçü eksik · 1 perdenin konumu yok'
    );
  });

  it('yalnız konumsuz katman varsa ölçüden söz etmez', () => {
    expect(missingSummaryText({ measurements: 0, unplacedLayers: 3 })).toBe('3 perdenin konumu yok');
  });

  it('eksik yoksa null — "0 ölçü eksik" rozeti gösterilmez', () => {
    expect(missingSummaryText({ measurements: 0, unplacedLayers: 0 })).toBeNull();
  });
});
