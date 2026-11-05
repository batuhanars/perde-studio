import { fitTransform } from '../hooks/viewportMath';
import {
  hitTestWindow,
  pageToViewPoint,
  scrollToRevealWindow,
  windowsContentBounds,
  windowsContentSize,
  windowWorldBox,
} from './windowLayoutGeometry';

const PADDING = { top: 10, right: 20, bottom: 15, left: 25 };
const BOX_WIDTH = 100;
const BOX_HEIGHT = 120; // harf şeridi dahil gerçek çerçeve yüksekliği (`windowFrameHeight`)
const HEIGHT_UNITS = BOX_HEIGHT / BOX_WIDTH; // `PositionedWindow.heightUnits`

describe('windowsContentSize', () => {
  it('pencere yokken yalnız iç boşluk kadar', () => {
    expect(windowsContentSize([], BOX_WIDTH, PADDING)).toEqual({
      width: PADDING.left + PADDING.right,
      height: PADDING.top + PADDING.bottom,
    });
  });

  it('tek pencere (0,0) — kutu + iç boşluk', () => {
    const windows = [{ id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1, heightUnits: HEIGHT_UNITS }];

    expect(windowsContentSize(windows, BOX_WIDTH, PADDING)).toEqual({
      width: PADDING.left + BOX_WIDTH + PADDING.right,
      height: PADDING.top + BOX_HEIGHT + PADDING.bottom,
    });
  });

  it('birden çok pencere — en sağdaki/en alttaki genişliği/yüksekliği belirler', () => {
    const windows = [
      { id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1, heightUnits: HEIGHT_UNITS },
      { id: 'w2', canvasPosition: { x: 2, y: 1.5 }, widthUnits: 1, heightUnits: HEIGHT_UNITS }, // en sağda VE en altta
      { id: 'w3', canvasPosition: { x: 1, y: 0.5 }, widthUnits: 1, heightUnits: HEIGHT_UNITS },
    ];

    expect(windowsContentSize(windows, BOX_WIDTH, PADDING)).toEqual({
      width: PADDING.left + 3 * BOX_WIDTH + PADDING.right, // w2: x=2 + kutu genişliği 1 = 3
      height: PADDING.top + 1.5 * BOX_WIDTH + BOX_HEIGHT + PADDING.bottom,
    });
  });
});

describe('SIĞDIR sınır kutusu (Revize AF/4)', () => {
  const win = (id: string, x: number, y: number) => ({ id, canvasPosition: { x, y }, widthUnits: 1, heightUnits: HEIGHT_UNITS });
  const VIEW = { width: 400, height: 300 };

  it('(0,0) tek pencerede sınır kökten başlar ve sonuç eski formülle aynı', () => {
    const windows = [win('w1', 0, 0)];
    const bounds = windowsContentBounds(windows, BOX_WIDTH, PADDING);
    expect(bounds).toEqual({ left: 0, top: 0, width: PADDING.left + BOX_WIDTH + PADDING.right, height: PADDING.top + BOX_HEIGHT + PADDING.bottom });
    const old = { width: bounds.width, height: bounds.height };
    for (const view of [VIEW, { width: 100, height: 80 }]) {
      const scale = Math.min(1, view.width / old.width, view.height / old.height);
      const expected = { scale, x: (view.width - old.width * scale) / 2, y: (view.height - old.height * scale) / 2 };
      expect(fitTransform(bounds, view, 0.1, 3)).toEqual(expected);
    }
  });

  it('negatif y: sınır yukarı uzar, pencere sığdırınca tamamen görünür', () => {
    const windows = [win('w1', 0, -1)];
    const bounds = windowsContentBounds(windows, BOX_WIDTH, PADDING);
    expect(bounds.top).toBe(-BOX_WIDTH);
    expect(bounds.left).toBe(0);
    // Alt kenar: pencere y=-1 + yükseklik birimi (0,2) → pozitif; üst kenar -BOX_WIDTH.
    expect(bounds.height).toBeCloseTo(PADDING.top + (HEIGHT_UNITS - 1) * BOX_WIDTH + PADDING.bottom + BOX_WIDTH, 6);
    const fit = fitTransform(bounds, VIEW, 0.1, 3);
    const topOnScreen = fit.y + bounds.top * fit.scale;
    expect(topOnScreen).toBeGreaterThanOrEqual(-1e-6);
    expect(topOnScreen + bounds.height * fit.scale).toBeLessThanOrEqual(VIEW.height + 1e-6);
  });

  it('negatif x: sınır sola uzar, içerik görüntü alanına ortalanır', () => {
    const windows = [win('w1', -2, 0)];
    const bounds = windowsContentBounds(windows, BOX_WIDTH, PADDING);
    expect(bounds.left).toBe(-2 * BOX_WIDTH);
    expect(bounds.width).toBe(PADDING.left + 0 + PADDING.right - -2 * BOX_WIDTH);
    const fit = fitTransform(bounds, VIEW, 0.1, 3);
    const leftOnScreen = fit.x + bounds.left * fit.scale;
    const rightOnScreen = leftOnScreen + bounds.width * fit.scale;
    expect(leftOnScreen).toBeGreaterThanOrEqual(-1e-6);
    expect(rightOnScreen).toBeLessThanOrEqual(VIEW.width + 1e-6);
    expect(leftOnScreen).toBeCloseTo(VIEW.width - rightOnScreen, 6);
  });

  it('iki pencere: biri negatif, öbürü pozitif; en küçük ve en büyük uçlar sınırı verir', () => {
    const windows = [win('w1', -1, -0.5), win('w2', 2, 1)];
    const bounds = windowsContentBounds(windows, BOX_WIDTH, PADDING);
    expect(bounds.left).toBe(-BOX_WIDTH);
    expect(bounds.top).toBe(-0.5 * BOX_WIDTH);
    expect(bounds.width).toBe(PADDING.left + 3 * BOX_WIDTH + PADDING.right + BOX_WIDTH);
    expect(bounds.height).toBe(PADDING.top + (1 + HEIGHT_UNITS) * BOX_WIDTH + PADDING.bottom + 0.5 * BOX_WIDTH);
    const fit = fitTransform(bounds, { width: 200, height: 150 }, 0.1, 3);
    expect(fit.scale).toBeLessThan(1);
    expect(fit.x + bounds.left * fit.scale).toBeGreaterThanOrEqual(-1e-6);
    expect(fit.y + bounds.top * fit.scale).toBeGreaterThanOrEqual(-1e-6);
  });

  it('ölçek tabanı MIN_SCALE ile kırpılır', () => {
    const bounds = windowsContentBounds([win('w1', 0, 0)], BOX_WIDTH, PADDING);
    expect(fitTransform(bounds, { width: 10, height: 10 }, 0.5, 3).scale).toBe(0.5);
  });
});

describe('pageToViewPoint', () => {
  it('görüntü alanı köken (0,0)dayken sayfa noktası değişmeden döner', () => {
    expect(pageToViewPoint({ x: 120, y: 80 }, { x: 0, y: 0 })).toEqual({ x: 120, y: 80 });
  });

  it('görüntü alanı köken kaymışsa fark alınır', () => {
    // Sol panel açıkken görüntü alanı ekranın (240, 68)'inde başlıyor gibi.
    expect(pageToViewPoint({ x: 300, y: 150 }, { x: 240, y: 68 })).toEqual({ x: 60, y: 82 });
  });

  it('sayfa noktası kökenin solunda/üstündeyse negatif döner', () => {
    expect(pageToViewPoint({ x: 10, y: 10 }, { x: 240, y: 68 })).toEqual({ x: -230, y: -58 });
  });
});

describe('hitTestWindow', () => {
  const windows = [{ id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1, heightUnits: HEIGHT_UNITS }];
  const identityViewport = { scale: 1, x: 0, y: 0 };
  const padding = { top: PADDING.top, left: PADDING.left };

  it('kutunun içindeki nokta pencere id\'sini döner', () => {
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, windows, null)).toBe('w1');
  });

  it('boş alandaki nokta null döner', () => {
    const outsidePoint = { x: PADDING.left + BOX_WIDTH + 500, y: PADDING.top + 10 };

    expect(hitTestWindow(outsidePoint, identityViewport, padding, BOX_WIDTH, windows, null)).toBeNull();
  });

  it('zoom/kaydırma dönüşümü tersine çevrilerek doğru pencere bulunur', () => {
    // Tuval 2x yakınlaştırılmış ve (50, 30) kadar kaydırılmış — dünya
    // noktasını ekran noktasına çevirip sonra fonksiyona geri veriyoruz.
    const viewport = { scale: 2, x: 50, y: 30 };
    const worldPoint = { x: PADDING.left + 10, y: PADDING.top + 10 }; // pencerenin içinde
    const screenPoint = { x: viewport.x + viewport.scale * worldPoint.x, y: viewport.y + viewport.scale * worldPoint.y };

    expect(hitTestWindow(screenPoint, viewport, padding, BOX_WIDTH, windows, null)).toBe('w1');
  });

  it('çakışan pencerelerde SEÇİLİ olan kazanır', () => {
    const overlapping = [
      { id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1, heightUnits: HEIGHT_UNITS },
      { id: 'w2', canvasPosition: { x: 0, y: 0 }, widthUnits: 1, heightUnits: HEIGHT_UNITS }, // aynı konumda, sürükleyip üst üste bindirilmiş
    ];
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, overlapping, 'w2')).toBe(
      'w2'
    );
  });

  it('çakışma var ama seçili yoksa dizideki İLK eşleşen döner', () => {
    const overlapping = [
      { id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1, heightUnits: HEIGHT_UNITS },
      { id: 'w2', canvasPosition: { x: 0, y: 0 }, widthUnits: 1, heightUnits: HEIGHT_UNITS },
    ];
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, overlapping, null)).toBe(
      'w1'
    );
  });

  it('pencere yokken her zaman null', () => {
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, [], null)).toBeNull();
  });
});

describe('windowWorldBox', () => {
  const padding = { top: PADDING.top, left: PADDING.left };
  const inset = { top: 40, right: 20, bottom: 30, left: 20 };

  it('seçim payını dört yöne de ekler', () => {
    const win = { id: 'w1', canvasPosition: { x: 1, y: 2 }, widthUnits: 1, heightUnits: HEIGHT_UNITS };

    expect(windowWorldBox(win, BOX_WIDTH, padding, inset)).toEqual({
      left: padding.left + BOX_WIDTH - inset.left,
      top: padding.top + 2 * BOX_WIDTH - inset.top,
      right: padding.left + BOX_WIDTH + BOX_WIDTH + inset.right,
      bottom: padding.top + 2 * BOX_WIDTH + BOX_HEIGHT + inset.bottom,
    });
  });
});

describe('scrollToRevealWindow', () => {
  const VIEW = { width: 800, height: 600 };
  const identityViewport = { scale: 1, x: 0, y: 0 };

  it('kutu zaten tamamen görünüyorsa kaydırma yok', () => {
    const box = { left: 50, top: 50, right: 200, bottom: 200 };

    expect(scrollToRevealWindow(box, identityViewport, VIEW)).toEqual(identityViewport);
  });

  it('sağda taşıyorsa EN KÜÇÜK kaydırmayla sola çeker', () => {
    // Kutu sağdan 100px taşıyor (right=900 > view.width=800), sol kenar
    // (700) hâlâ görüntüde — minimum kaydırma yalnız taşan kadar olmalı.
    const box = { left: 700, top: 50, right: 900, bottom: 200 };

    const result = scrollToRevealWindow(box, identityViewport, VIEW);

    expect(result).toEqual({ scale: 1, x: -100, y: 0 });
    // Doğrulama: kaydırma sonrası kutunun sağ kenarı tam görüntü sınırında.
    expect(box.right + result.x).toBe(VIEW.width);
  });

  it('altta taşıyorsa EN KÜÇÜK kaydırmayla yukarı çeker', () => {
    const box = { left: 50, top: 500, right: 200, bottom: 700 };

    const result = scrollToRevealWindow(box, identityViewport, VIEW);

    expect(result).toEqual({ scale: 1, x: 0, y: -100 });
  });

  it('soldan/üstten taşıyorsa (negatif viewport) sağa/aşağı kaydırır', () => {
    const viewport = { scale: 1, x: -30, y: -10 };
    const box = { left: 0, top: 0, right: 100, bottom: 100 }; // ekranda (-30,-10)-(70,90)

    const result = scrollToRevealWindow(box, viewport, VIEW);

    expect(result).toEqual({ scale: 1, x: 0, y: 0 });
  });

  it('kutu görüntü alanından büyükse (hiç sığmıyor) sol üst köşeye hizalar', () => {
    const box = { left: 100, top: 100, right: 1200, bottom: 900 }; // 1100x800, VIEW'dan büyük
    const viewport = { scale: 1, x: 500, y: 500 };

    const result = scrollToRevealWindow(box, viewport, VIEW);

    expect(result).toEqual({ scale: 1, x: -box.left, y: -box.top });
    // Doğrulama: kutunun sol üst köşesi artık ekranın (0,0) noktasında.
    expect(box.left + result.x).toBe(0);
    expect(box.top + result.y).toBe(0);
  });

  it('zoom altında dünya koordinatı ölçekle çarpılarak kaydırılır', () => {
    const viewport = { scale: 2, x: 0, y: 0 };
    // Dünyada 500 genişlik, 2x zoom'da ekranda 1000px — görüntü genişliği
    // 800'den büyük, sığmıyor.
    const box = { left: 0, top: 0, right: 500, bottom: 100 };

    const result = scrollToRevealWindow(box, viewport, VIEW);

    // `toBe`/`toEqual` `Object.is` kullanır ve `-0`'ı `0`'dan ayırır; `===`
    // ayırmıyor — sol kenar zaten (0,0)'da, işaretli sıfır önemsiz.
    expect(result.x === 0).toBe(true);
    expect(result.y === 0).toBe(true);
    expect(result.scale).toBe(2);
  });

  it('ölçek değişmez, yalnız x/y kaydırılır', () => {
    const viewport = { scale: 1.5, x: 0, y: 0 };
    const box = { left: 700, top: 50, right: 900, bottom: 200 };

    const result = scrollToRevealWindow(box, viewport, VIEW);

    expect(result.scale).toBe(1.5);
  });
});

describe('geniş pencere (§3e-2) — kutu genişliği pencereye göre', () => {
  const wide = { id: 'w', canvasPosition: { x: 1, y: 0 }, widthUnits: 3, heightUnits: HEIGHT_UNITS };

  it('windowsContentSize en sağ kenarı pencerenin kendi genişliğiyle hesaplar, yükseklik taban kutunun', () => {
    const size = windowsContentSize([wide], BOX_WIDTH, PADDING);

    expect(size.width).toBe(PADDING.left + 4 * BOX_WIDTH + PADDING.right);
    expect(size.height).toBe(PADDING.top + BOX_HEIGHT + PADDING.bottom);
  });

  it('hitTestWindow kutunun geniş kısmında da isabet eder, ötesinde etmez', () => {
    const viewport = { scale: 1, x: 0, y: 0 };
    const at = (unitX: number) => ({ x: PADDING.left + unitX * BOX_WIDTH, y: PADDING.top + 10 });

    expect(hitTestWindow(at(3.9), viewport, PADDING, BOX_WIDTH, [wide], null)).toBe('w');
    expect(hitTestWindow(at(4.1), viewport, PADDING, BOX_WIDTH, [wide], null)).toBeNull();
  });

  it('windowWorldBox sağ kenarı pencerenin genişliğiyle verir', () => {
    const box = windowWorldBox(wide, BOX_WIDTH, PADDING, { top: 0, right: 5, bottom: 0, left: 0 });

    expect(box.left).toBe(PADDING.left + BOX_WIDTH);
    expect(box.right).toBe(PADDING.left + BOX_WIDTH + 3 * BOX_WIDTH + 5);
  });
});

describe('pencerenin gerçek yüksekliği (harf şeridi dahil)', () => {
  it('hitTestWindow alt kenardan 8dp içerideki noktada pencereyi bulur, alt kenarın dışında bulmaz', () => {
    const viewport = { scale: 1, x: 0, y: 0 };
    const win = [{ id: 'w', canvasPosition: { x: 0, y: 0 }, widthUnits: 1, heightUnits: HEIGHT_UNITS }];
    const x = PADDING.left + 10;

    expect(hitTestWindow({ x, y: PADDING.top + BOX_HEIGHT - 8 }, viewport, PADDING, BOX_WIDTH, win, null)).toBe('w');
    expect(hitTestWindow({ x, y: PADDING.top + BOX_HEIGHT + 8 }, viewport, PADDING, BOX_WIDTH, win, null)).toBeNull();
  });
});

describe('pencere başına yükseklik (§3g-5/4)', () => {
  const short = { id: 'short', canvasPosition: { x: 0, y: 0 }, widthUnits: 1, heightUnits: 1.2 };
  const tall = { id: 'tall', canvasPosition: { x: 2, y: 0 }, widthUnits: 1, heightUnits: 1.8 };
  const viewport = { scale: 1, x: 0, y: 0 };

  it('hitTestWindow uzun pencerenin alt kısmında o pencereyi bulur, kısa olanın altında bulmaz', () => {
    const lowY = PADDING.top + 1.5 * BOX_WIDTH; // kısa pencerenin (1,2) altında, uzunun (1,8) içinde
    expect(hitTestWindow({ x: PADDING.left + 2.5 * BOX_WIDTH, y: lowY }, viewport, PADDING, BOX_WIDTH, [short, tall], null)).toBe('tall');
    expect(hitTestWindow({ x: PADDING.left + 0.5 * BOX_WIDTH, y: lowY }, viewport, PADDING, BOX_WIDTH, [short, tall], null)).toBeNull();
  });

  it('windowsContentSize en alttaki kenarı pencerenin kendi yüksekliğiyle hesaplar', () => {
    const size = windowsContentSize([short, tall], BOX_WIDTH, PADDING);
    expect(size.height).toBeCloseTo(PADDING.top + 1.8 * BOX_WIDTH + PADDING.bottom);
  });

  it('windowWorldBox alt kenarı pencerenin kendi yüksekliğiyle verir', () => {
    const box = windowWorldBox(tall, BOX_WIDTH, PADDING, { top: 0, right: 0, bottom: 7, left: 0 });
    expect(box.bottom).toBeCloseTo(PADDING.top + 1.8 * BOX_WIDTH + 7);
  });
});
