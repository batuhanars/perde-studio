import {
  hitTestWindow,
  pageToViewPoint,
  scrollToRevealWindow,
  segmentDrawWidths,
  windowsContentSize,
  windowWorldBox,
} from './windowLayoutGeometry';

const PADDING = { top: 10, right: 20, bottom: 15, left: 25 };
const BOX_WIDTH = 100;
const BOX_HEIGHT = 120; // harf şeridi dahil gerçek çerçeve yüksekliği (`windowFrameHeight`)

describe('windowsContentSize', () => {
  it('pencere yokken yalnız iç boşluk kadar', () => {
    expect(windowsContentSize([], BOX_WIDTH, BOX_HEIGHT, PADDING)).toEqual({
      width: PADDING.left + PADDING.right,
      height: PADDING.top + PADDING.bottom,
    });
  });

  it('tek pencere (0,0) — kutu + iç boşluk', () => {
    const windows = [{ id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1 }];

    expect(windowsContentSize(windows, BOX_WIDTH, BOX_HEIGHT, PADDING)).toEqual({
      width: PADDING.left + BOX_WIDTH + PADDING.right,
      height: PADDING.top + BOX_HEIGHT + PADDING.bottom,
    });
  });

  it('birden çok pencere — en sağdaki/en alttaki genişliği/yüksekliği belirler', () => {
    const windows = [
      { id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1 },
      { id: 'w2', canvasPosition: { x: 2, y: 1.5 }, widthUnits: 1 }, // en sağda VE en altta
      { id: 'w3', canvasPosition: { x: 1, y: 0.5 }, widthUnits: 1 },
    ];

    expect(windowsContentSize(windows, BOX_WIDTH, BOX_HEIGHT, PADDING)).toEqual({
      width: PADDING.left + 3 * BOX_WIDTH + PADDING.right, // w2: x=2 + kutu genişliği 1 = 3
      height: PADDING.top + 1.5 * BOX_WIDTH + BOX_HEIGHT + PADDING.bottom,
    });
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
  const windows = [{ id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1 }];
  const identityViewport = { scale: 1, x: 0, y: 0 };
  const padding = { top: PADDING.top, left: PADDING.left };

  it('kutunun içindeki nokta pencere id\'sini döner', () => {
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, BOX_HEIGHT, windows, null)).toBe('w1');
  });

  it('boş alandaki nokta null döner', () => {
    const outsidePoint = { x: PADDING.left + BOX_WIDTH + 500, y: PADDING.top + 10 };

    expect(hitTestWindow(outsidePoint, identityViewport, padding, BOX_WIDTH, BOX_HEIGHT, windows, null)).toBeNull();
  });

  it('zoom/kaydırma dönüşümü tersine çevrilerek doğru pencere bulunur', () => {
    // Tuval 2x yakınlaştırılmış ve (50, 30) kadar kaydırılmış — dünya
    // noktasını ekran noktasına çevirip sonra fonksiyona geri veriyoruz.
    const viewport = { scale: 2, x: 50, y: 30 };
    const worldPoint = { x: PADDING.left + 10, y: PADDING.top + 10 }; // pencerenin içinde
    const screenPoint = { x: viewport.x + viewport.scale * worldPoint.x, y: viewport.y + viewport.scale * worldPoint.y };

    expect(hitTestWindow(screenPoint, viewport, padding, BOX_WIDTH, BOX_HEIGHT, windows, null)).toBe('w1');
  });

  it('çakışan pencerelerde SEÇİLİ olan kazanır', () => {
    const overlapping = [
      { id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1 },
      { id: 'w2', canvasPosition: { x: 0, y: 0 }, widthUnits: 1 }, // aynı konumda, sürükleyip üst üste bindirilmiş
    ];
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, BOX_HEIGHT, overlapping, 'w2')).toBe(
      'w2'
    );
  });

  it('çakışma var ama seçili yoksa dizideki İLK eşleşen döner', () => {
    const overlapping = [
      { id: 'w1', canvasPosition: { x: 0, y: 0 }, widthUnits: 1 },
      { id: 'w2', canvasPosition: { x: 0, y: 0 }, widthUnits: 1 },
    ];
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, BOX_HEIGHT, overlapping, null)).toBe(
      'w1'
    );
  });

  it('pencere yokken her zaman null', () => {
    const insidePoint = { x: PADDING.left + 10, y: PADDING.top + 10 };

    expect(hitTestWindow(insidePoint, identityViewport, padding, BOX_WIDTH, BOX_HEIGHT, [], null)).toBeNull();
  });
});

describe('windowWorldBox', () => {
  const padding = { top: PADDING.top, left: PADDING.left };
  const inset = { top: 40, right: 20, bottom: 30, left: 20 };

  it('seçim payını dört yöne de ekler', () => {
    const win = { id: 'w1', canvasPosition: { x: 1, y: 2 }, widthUnits: 1 };

    expect(windowWorldBox(win, BOX_WIDTH, BOX_HEIGHT, padding, inset)).toEqual({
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
  const wide = { id: 'w', canvasPosition: { x: 1, y: 0 }, widthUnits: 3 };

  it('windowsContentSize en sağ kenarı pencerenin kendi genişliğiyle hesaplar, yükseklik taban kutunun', () => {
    const size = windowsContentSize([wide], BOX_WIDTH, BOX_HEIGHT, PADDING);

    expect(size.width).toBe(PADDING.left + 4 * BOX_WIDTH + PADDING.right);
    expect(size.height).toBe(PADDING.top + BOX_HEIGHT + PADDING.bottom);
  });

  it('hitTestWindow kutunun geniş kısmında da isabet eder, ötesinde etmez', () => {
    const viewport = { scale: 1, x: 0, y: 0 };
    const at = (unitX: number) => ({ x: PADDING.left + unitX * BOX_WIDTH, y: PADDING.top + 10 });

    expect(hitTestWindow(at(3.9), viewport, PADDING, BOX_WIDTH, BOX_HEIGHT, [wide], null)).toBe('w');
    expect(hitTestWindow(at(4.1), viewport, PADDING, BOX_WIDTH, BOX_HEIGHT, [wide], null)).toBeNull();
  });

  it('windowWorldBox sağ kenarı pencerenin genişliğiyle verir', () => {
    const box = windowWorldBox(wide, BOX_WIDTH, BOX_HEIGHT, PADDING, { top: 0, right: 5, bottom: 0, left: 0 });

    expect(box.left).toBe(PADDING.left + BOX_WIDTH);
    expect(box.right).toBe(PADDING.left + BOX_WIDTH + 3 * BOX_WIDTH + 5);
  });
});

describe('pencerenin gerçek yüksekliği (harf şeridi dahil)', () => {
  it('hitTestWindow alt kenardan 8dp içerideki noktada pencereyi bulur, alt kenarın dışında bulmaz', () => {
    const viewport = { scale: 1, x: 0, y: 0 };
    const win = [{ id: 'w', canvasPosition: { x: 0, y: 0 }, widthUnits: 1 }];
    const x = PADDING.left + 10;

    expect(hitTestWindow({ x, y: PADDING.top + BOX_HEIGHT - 8 }, viewport, PADDING, BOX_WIDTH, BOX_HEIGHT, win, null)).toBe('w');
    expect(hitTestWindow({ x, y: PADDING.top + BOX_HEIGHT + 8 }, viewport, PADDING, BOX_WIDTH, BOX_HEIGHT, win, null)).toBeNull();
  });
});

describe('segmentDrawWidths', () => {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

  it('en küçük genişlik sorun değilse orantılı dağıtır', () => {
    expect(segmentDrawWidths([40, 100, 40], 360, 10)).toEqual([80, 200, 80]);
  });

  it('en küçük genişliğin altındaki parçayı çeker, kalanı yine orantılı dağıtır', () => {
    const widths = segmentDrawWidths([10, 100, 100], 300, 50);

    expect(widths[0]).toBe(50);
    expect(widths[1]).toBeCloseTo(125);
    expect(widths[2]).toBeCloseTo(125);
    expect(sum(widths)).toBeCloseTo(300);
  });

  it('çekme zinciri: yeniden dağıtım başka bir parçayı da altına düşürürse onu da çeker', () => {
    const widths = segmentDrawWidths([1, 6, 100], 200, 60);

    expect(widths[0]).toBe(60);
    expect(widths[1]).toBe(60);
    expect(widths[2]).toBeCloseTo(80);
    expect(sum(widths)).toBeCloseTo(200);
  });

  it('toplam her zaman drawWidth', () => {
    const widths = segmentDrawWidths([1, 2, 3, 50, 4, 5, 6], 700, 95);

    expect(sum(widths)).toBeCloseTo(700);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(95 - 1e-9);
  });

  it('en küçük genişlik sağlanamıyorsa eşit böler', () => {
    expect(segmentDrawWidths([1, 10, 100], 90, 50)).toEqual([30, 30, 30]);
  });

  it('boş liste ve sıfır genişlik güvenli', () => {
    expect(segmentDrawWidths([], 100, 10)).toEqual([]);
    expect(segmentDrawWidths([1, 2], 0, 10)).toEqual([0, 0]);
  });

  it('tüm ağırlıklar 0 ise eşit böler', () => {
    expect(segmentDrawWidths([0, 0], 100, 10)).toEqual([50, 50]);
  });
});
