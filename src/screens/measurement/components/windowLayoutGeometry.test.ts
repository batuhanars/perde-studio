import { hitTestWindow, windowsContentSize } from './windowLayoutGeometry';

const PADDING = { top: 10, right: 20, bottom: 15, left: 25 };
const BOX_WIDTH = 100;
const ASPECT_RATIO = 390 / 340; // gerçek LAYOUT.WINDOW_BOX_ASPECT_RATIO ile aynı oran

describe('windowsContentSize', () => {
  it('pencere yokken yalnız iç boşluk kadar', () => {
    expect(windowsContentSize([], BOX_WIDTH, ASPECT_RATIO, PADDING)).toEqual({
      width: PADDING.left + PADDING.right,
      height: PADDING.top + PADDING.bottom,
    });
  });

  it('tek pencere (0,0) — kutu + iç boşluk', () => {
    const windows = [{ id: 'w1', canvasPosition: { x: 0, y: 0 } }];
    const boxHeight = BOX_WIDTH / ASPECT_RATIO;

    expect(windowsContentSize(windows, BOX_WIDTH, ASPECT_RATIO, PADDING)).toEqual({
      width: PADDING.left + BOX_WIDTH + PADDING.right,
      height: PADDING.top + boxHeight + PADDING.bottom,
    });
  });

  it('birden çok pencere — en sağdaki/en alttaki genişliği/yüksekliği belirler', () => {
    const windows = [
      { id: 'w1', canvasPosition: { x: 0, y: 0 } },
      { id: 'w2', canvasPosition: { x: 2, y: 1.5 } }, // en sağda VE en altta
      { id: 'w3', canvasPosition: { x: 1, y: 0.5 } },
    ];
    const boxHeight = BOX_WIDTH / ASPECT_RATIO;

    expect(windowsContentSize(windows, BOX_WIDTH, ASPECT_RATIO, PADDING)).toEqual({
      width: PADDING.left + 3 * BOX_WIDTH + PADDING.right, // w2: x=2 + kutu genişliği 1 = 3
      height: PADDING.top + 1.5 * BOX_WIDTH + boxHeight + PADDING.bottom,
    });
  });
});

describe('hitTestWindow', () => {
  const windows = [{ id: 'w1', canvasPosition: { x: 0, y: 0 } }];
  const identityViewport = { scale: 1, x: 0, y: 0 };
  const padding = { top: PADDING.top, left: PADDING.left };

  it('kutunun içindeki nokta pencere id\'sini döner', () => {
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, ASPECT_RATIO, windows, null)).toBe('w1');
  });

  it('boş alandaki nokta null döner', () => {
    const outsidePoint = { x: PADDING.left + BOX_WIDTH + 500, y: PADDING.top + 10 };

    expect(hitTestWindow(outsidePoint, identityViewport, padding, BOX_WIDTH, ASPECT_RATIO, windows, null)).toBeNull();
  });

  it('zoom/kaydırma dönüşümü tersine çevrilerek doğru pencere bulunur', () => {
    // Tuval 2x yakınlaştırılmış ve (50, 30) kadar kaydırılmış — dünya
    // noktasını ekran noktasına çevirip sonra fonksiyona geri veriyoruz.
    const viewport = { scale: 2, x: 50, y: 30 };
    const worldPoint = { x: PADDING.left + 10, y: PADDING.top + 10 }; // pencerenin içinde
    const screenPoint = { x: viewport.x + viewport.scale * worldPoint.x, y: viewport.y + viewport.scale * worldPoint.y };

    expect(hitTestWindow(screenPoint, viewport, padding, BOX_WIDTH, ASPECT_RATIO, windows, null)).toBe('w1');
  });

  it('çakışan pencerelerde SEÇİLİ olan kazanır', () => {
    const overlapping = [
      { id: 'w1', canvasPosition: { x: 0, y: 0 } },
      { id: 'w2', canvasPosition: { x: 0, y: 0 } }, // aynı konumda, sürükleyip üst üste bindirilmiş
    ];
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, ASPECT_RATIO, overlapping, 'w2')).toBe(
      'w2'
    );
  });

  it('çakışma var ama seçili yoksa dizideki İLK eşleşen döner', () => {
    const overlapping = [
      { id: 'w1', canvasPosition: { x: 0, y: 0 } },
      { id: 'w2', canvasPosition: { x: 0, y: 0 } },
    ];
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, ASPECT_RATIO, overlapping, null)).toBe(
      'w1'
    );
  });

  it('pencere yokken her zaman null', () => {
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, ASPECT_RATIO, [], null)).toBeNull();
  });
});
