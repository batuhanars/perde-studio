import { logoTrimBounds } from './logoTrim';

type Pixel = [number, number, number, number];

const TRANSPARENT: Pixel = [0, 0, 0, 0];
const WHITE: Pixel = [255, 255, 255, 255];
const INK: Pixel = [20, 40, 80, 255];

/** `w x h` RGBA görsel; `fill`, boş zemin rengi; `rects` içindeki dikdörtgenler `INK` ile boyanır. */
function image(w: number, h: number, fill: Pixel, rects: { x: number; y: number; w: number; h: number }[]): Uint8Array {
  const pixels = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) pixels.set(fill, i * 4);
  for (const rect of rects) {
    for (let y = rect.y; y < rect.y + rect.h; y += 1) for (let x = rect.x; x < rect.x + rect.w; x += 1) pixels.set(INK, (y * w + x) * 4);
  }
  return pixels;
}

describe('logoTrimBounds', () => {
  it('saydam kenar: dolu kutu + uzun kenarın %2si', () => {
    // 200x100, dolu 60..139 x 30..69; pay = round(200*0.02) = 4
    const pixels = image(200, 100, TRANSPARENT, [{ x: 60, y: 30, w: 80, h: 40 }]);
    expect(logoTrimBounds(pixels, 200, 100)).toEqual({ originX: 56, originY: 26, width: 88, height: 48 });
  });

  it('beyaz kenar (opak) boş sayılır', () => {
    const pixels = image(200, 100, WHITE, [{ x: 60, y: 30, w: 80, h: 40 }]);
    expect(logoTrimBounds(pixels, 200, 100)).toEqual({ originX: 56, originY: 26, width: 88, height: 48 });
  });

  it('beyaza yakın (245 ve üstü) ve düşük alfalı (10 ve altı) piksel boş, 244 dolu', () => {
    const pixels = image(100, 100, [250, 250, 250, 255], [{ x: 40, y: 40, w: 20, h: 20 }]);
    pixels.set([244, 250, 250, 255], (10 * 100 + 10) * 4); // bir kanal 245in altında: dolu
    pixels.set([0, 0, 0, 10], (90 * 100 + 90) * 4); // alfa 10: boş
    const bounds = logoTrimBounds(pixels, 100, 100)!;
    expect(bounds.originX).toBeLessThanOrEqual(10 - 2);
    expect(bounds.originY).toBeLessThanOrEqual(10 - 2);
    expect(bounds.originX + bounds.width).toBeLessThan(100); // (90, 90) kutuya girmedi
  });

  it('kenarsız görsel null (dolu kutu görselin tamamı)', () => {
    expect(logoTrimBounds(image(100, 50, TRANSPARENT, [{ x: 0, y: 0, w: 100, h: 50 }]), 100, 50)).toBeNull();
  });

  it('koyu ya da renkli zeminli görselde kenar boş sayılmaz: null', () => {
    expect(logoTrimBounds(image(100, 50, [10, 10, 10, 255], []), 100, 50)).toBeNull();
  });

  it('tamamen boş görsel null', () => {
    expect(logoTrimBounds(image(100, 50, TRANSPARENT, []), 100, 50)).toBeNull();
    expect(logoTrimBounds(image(100, 50, WHITE, []), 100, 50)).toBeNull();
  });

  it('tek küçük kirlilik (iki kenarı da %5ten küçük) null', () => {
    expect(logoTrimBounds(image(200, 200, TRANSPARENT, [{ x: 100, y: 100, w: 4, h: 4 }]), 200, 200)).toBeNull();
  });

  it('ince ama uzun çizgi kirlilik değil (bir kenarı %5i aşıyor)', () => {
    const bounds = logoTrimBounds(image(200, 200, TRANSPARENT, [{ x: 20, y: 100, w: 160, h: 2 }]), 200, 200);
    expect(bounds).not.toBeNull();
  });

  it('asimetrik kenar: pay görsel sınırında kırpılır, taşmaz', () => {
    // 300x100, dolu 2..151 x 10..59; pay = round(300*0.02) = 6 -> sol 0'a kırpılır (2-6 < 0), üst 4, sağ 157, alt 65
    const pixels = image(300, 100, TRANSPARENT, [{ x: 2, y: 10, w: 150, h: 50 }]);
    expect(logoTrimBounds(pixels, 300, 100)).toEqual({ originX: 0, originY: 4, width: 158, height: 62 });
  });

  it('pay ile kutu görselin tamamına varırsa null', () => {
    // Dolu kutu görselin her kenarına pay içinde yakın: kırpılacak bir şey kalmaz.
    const pixels = image(100, 100, TRANSPARENT, [{ x: 1, y: 1, w: 98, h: 98 }]);
    expect(logoTrimBounds(pixels, 100, 100)).toBeNull();
  });

  it('geçersiz boyut ya da kısa tampon null', () => {
    expect(logoTrimBounds(new Uint8Array(0), 0, 0)).toBeNull();
    expect(logoTrimBounds(new Uint8Array(16), 10, 10)).toBeNull();
  });
});
