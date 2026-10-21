import { createSegment, createWindow, nextWindowPosition, windowCountLabel } from './window';

describe('nextWindowPosition', () => {
  it('boş odada ilk pencere (0, 0) alır', () => {
    expect(nextWindowPosition([])).toEqual({ x: 0, y: 0 });
  });

  it('tek pencereden sonra en sağına, tasarımın aralığıyla yerleşir', () => {
    const existing = [{ canvasPosition: { x: 0, y: 0 }, widthUnits: 1 }];

    expect(nextWindowPosition(existing)).toEqual({ x: 1 + 96 / 390, y: 0 });
  });

  it('taşınmış pencereler arasında EN SAĞDAKİNİN sağına yerleşir, dizideki sıraya değil', () => {
    // İkinci eklenen pencere sürüklenip birincinin SOLUNA taşınmış olabilir
    // (G10f: sınır yok, çakışma engeli yok) — yeni pencere yine de en sağdaki
    // pencerenin sağına gitmeli, dizinin ikinci ögesinin değil.
    const existing = [
      { canvasPosition: { x: 3, y: 0.5 }, widthUnits: 1 }, // dizide ilk ama en sağda
      { canvasPosition: { x: -1, y: 2 }, widthUnits: 1 }, // dizide ikinci ama solda
    ];

    expect(nextWindowPosition(existing)).toEqual({ x: 3 + 1 + 96 / 390, y: 0 });
  });

  it('y her zaman 0 — otomatik yerleşim yalnız yatay', () => {
    const existing = [{ canvasPosition: { x: 5, y: 7.25 }, widthUnits: 1 }];

    expect(nextWindowPosition(existing).y).toBe(0);
  });
});

describe('nextWindowPosition — geniş pencere (§3e-2)', () => {
  it('en sağdaki pencerenin KENDİ genişliğinin sağına yerleşir', () => {
    const existing = [
      { canvasPosition: { x: 0, y: 0 }, widthUnits: 3.5 },
      { canvasPosition: { x: 1, y: 0 }, widthUnits: 1 },
    ];

    // sağ kenarlar: 3.5 ve 2 -> en sağı 3.5
    expect(nextWindowPosition(existing)).toEqual({ x: 3.5 + 96 / 390, y: 0 });
  });
});

describe('createWindow', () => {
  it('Duvar · Cam · Duvar doğar, genişlikler ve iki yükseklik null', () => {
    const win = createWindow([]);

    expect(win.widthSegments.map((segment) => segment.kind)).toEqual(['wall', 'glass', 'wall']);
    expect(win.widthSegments.map((segment) => segment.width)).toEqual([null, null, null]);
    expect(win.widthSegments.map((segment) => segment.sortIndex)).toEqual([0, 1, 2]);
    expect(win.leftHeight).toBeNull();
    expect(win.rightHeight).toBeNull();
  });

  it('ürünsüz doğar, tül varsayılan değil (§2a/1, Tur E0)', () => {
    const layers = createWindow([]).productLayers;

    expect(layers).toEqual([]);
  });

  it('sıra numarası mevcut pencere sayısından, konum nextWindowPosition ten gelir', () => {
    const existing = [{ canvasPosition: { x: 0, y: 0 }, widthUnits: 1 }];
    const win = createWindow(existing);

    expect(win.sortIndex).toBe(1);
    expect(win.canvasPosition).toEqual(nextWindowPosition(existing));
  });

  it('parça ve pencere kimlikleri benzersiz', () => {
    const win = createWindow([]);
    const ids = [win.id, ...win.widthSegments.map((segment) => segment.id)];

    expect(new Set(ids).size).toBe(4);
  });
});

describe('createSegment', () => {
  it('verilen tipte ve width null doğar', () => {
    expect(createSegment('glass', 3)).toMatchObject({ kind: 'glass', sortIndex: 3, width: null });
  });
});

describe('windowCountLabel', () => {
  it('0, 1 ve 2 pencere için aynı kalıp', () => {
    expect(windowCountLabel(0)).toBe('0 pencere');
    expect(windowCountLabel(1)).toBe('1 pencere');
    expect(windowCountLabel(2)).toBe('2 pencere');
  });
});
