import { nextWindowPosition } from './window';

describe('nextWindowPosition', () => {
  it('boş odada ilk pencere (0, 0) alır', () => {
    expect(nextWindowPosition([])).toEqual({ x: 0, y: 0 });
  });

  it('tek pencereden sonra en sağına, tasarımın aralığıyla yerleşir', () => {
    const existing = [{ canvasPosition: { x: 0, y: 0 } }];

    expect(nextWindowPosition(existing)).toEqual({ x: 1 + 96 / 390, y: 0 });
  });

  it('taşınmış pencereler arasında EN SAĞDAKİNİN sağına yerleşir, dizideki sıraya değil', () => {
    // İkinci eklenen pencere sürüklenip birincinin SOLUNA taşınmış olabilir
    // (G10f: sınır yok, çakışma engeli yok) — yeni pencere yine de en sağdaki
    // pencerenin sağına gitmeli, dizinin ikinci ögesinin değil.
    const existing = [
      { canvasPosition: { x: 3, y: 0.5 } }, // dizide ilk ama en sağda
      { canvasPosition: { x: -1, y: 2 } }, // dizide ikinci ama solda
    ];

    expect(nextWindowPosition(existing)).toEqual({ x: 3 + 1 + 96 / 390, y: 0 });
  });

  it('y her zaman 0 — otomatik yerleşim yalnız yatay', () => {
    const existing = [{ canvasPosition: { x: 5, y: 7.25 } }];

    expect(nextWindowPosition(existing).y).toBe(0);
  });
});
