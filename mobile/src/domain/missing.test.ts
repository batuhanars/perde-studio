import { missingSummaryText, roomMissing, windowMissing } from './missing';
import type { Room, Window } from './types';
import { createFon, createMechanical, createRustik, createTul } from './product';
import { createWindow } from './window';

function win(overrides: Partial<Window> = {}): Window {
  return {
    id: 'w1',
    sortIndex: 0,
    widthSegments: [],
    leftHeight: 255,
    rightHeight: 255,
    productLayers: [],
    canvasPosition: { x: 0, y: 0 },
    note: null,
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
          { id: 's1', sortIndex: 0, kind: 'glass', width: 96, note: null },
          { id: 's2', sortIndex: 1, kind: 'glass', width: null, note: null },
        ],
        leftHeight: null,
        rightHeight: null,
      })
    );

    expect(result.measurements).toBe(3);
  });

  it('sol ve sağ yükseklik ayrı ayrı sayılır, eşit olsalar da', () => {
    expect(windowMissing(win({ leftHeight: null, rightHeight: 260 })).measurements).toBe(1);
    expect(windowMissing(win({ leftHeight: null, rightHeight: null })).measurements).toBe(2);
  });

  it('yeni D·C·D pencere 5 ölçü eksik (3 genişlik + 2 yükseklik)', () => {
    expect(windowMissing(createWindow([])).measurements).toBe(5);
  });

  it('`0` girilmiş bir ölçüdür, eksik sayılmaz (F0-6 semantiği)', () => {
    const result = windowMissing(
      win({ widthSegments: [{ id: 's1', sortIndex: 0, kind: 'glass', width: 0, note: null }] })
    );

    expect(result.measurements).toBe(0);
  });

  it('tül sayılmaz; yeni pencere (D·C·D + tül) hâlâ 5 eksik', () => {
    expect(windowMissing(win({ productLayers: [createTul()] })).measurements).toBe(0);
  });

  it('tülün ölçüsü boş ya da dolu olsun eksik sayımına girmez (§3g-4/1)', () => {
    expect(windowMissing(win({ productLayers: [{ ...createTul(), width: 250 }] })).measurements).toBe(0);
    expect(windowMissing(win({ productLayers: [createTul()] })).measurements).toBe(0);
  });

  it('fon ve mekaniğin genişliği ve yüksekliği ayrı ayrı sayılır (§2b)', () => {
    const result = windowMissing(
      win({
        productLayers: [
          createTul(),
          { ...createFon('left'), width: 60 }, // yükseklik eksik: 1
          createMechanical('stor'), // iki ölçü eksik: 2
          { ...createMechanical('jaluzi'), width: 50, height: 120 }, // tam: 0
        ],
      })
    );

    expect(result.measurements).toBe(3);
  });

  it('not eksik ölçü sayımına girmez (§3h)', () => {
    const base = windowMissing(win({ widthSegments: [{ id: 's1', sortIndex: 0, kind: 'glass', width: 96, note: 'x' }] }));

    expect(base.measurements).toBe(0);
    expect(windowMissing(win({ note: 'pencere notu' })).measurements).toBe(0);
  });

  it('rustik ölçü değildir, sayıma girmez', () => {
    // Rustik artık ayrı ürün (B-d): ölçüsü (uzunluk) boş olsa da sayıma girmez.
    expect(windowMissing(win({ productLayers: [createRustik()] })).measurements).toBe(0);
  });
});

describe('roomMissing', () => {
  it('odadaki bütün pencerelerin eksiklerini toplar', () => {
    const result = roomMissing(
      room([
        win({ widthSegments: [{ id: 's1', sortIndex: 0, kind: 'glass', width: null, note: null }] }),
        win({
          id: 'w2',
          widthSegments: [{ id: 's2', sortIndex: 0, kind: 'glass', width: null, note: null }],
          leftHeight: null,
        }),
      ])
    );

    expect(result.measurements).toBe(3);
  });

  it('penceresiz oda için sıfır döner', () => {
    expect(roomMissing(room([]))).toEqual({ measurements: 0 });
  });
});

describe('missingSummaryText', () => {
  it('eksik varsa tek cümle', () => {
    expect(missingSummaryText({ measurements: 4 })).toBe('4 ölçü eksik');
  });

  it('eksik yoksa null — "0 ölçü eksik" rozeti gösterilmez', () => {
    expect(missingSummaryText({ measurements: 0 })).toBeNull();
  });
});
