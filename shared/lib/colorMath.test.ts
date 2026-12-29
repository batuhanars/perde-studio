import { hexToHsv, hsvToHex } from './colorMath';

describe('colorMath: hsvToHex', () => {
  it('sınırlar: siyah, beyaz, ana renkler', () => {
    expect(hsvToHex(0, 0, 0)).toBe('#000000');
    expect(hsvToHex(0, 0, 1)).toBe('#FFFFFF');
    expect(hsvToHex(0, 1, 1)).toBe('#FF0000');
    expect(hsvToHex(120, 1, 1)).toBe('#00FF00');
    expect(hsvToHex(240, 1, 1)).toBe('#0000FF');
    expect(hsvToHex(60, 1, 1)).toBe('#FFFF00');
    expect(hsvToHex(180, 1, 1)).toBe('#00FFFF');
    expect(hsvToHex(300, 1, 1)).toBe('#FF00FF');
  });

  it('h = 360 kırmızıya sarılır; aralık dışı değer sınıra çekilir', () => {
    expect(hsvToHex(360, 1, 1)).toBe('#FF0000');
    expect(hsvToHex(-120, 1, 1)).toBe('#0000FF');
    expect(hsvToHex(0, 2, 2)).toBe('#FF0000');
    expect(hsvToHex(0, -1, -1)).toBe('#000000');
  });

  it('gri tonlar: s = 0 iken kanallar eşit, büyük harf', () => {
    expect(hsvToHex(200, 0, 0.5)).toBe('#808080');
    expect(hsvToHex(0, 0, 0.2)).toMatch(/^#[0-9A-F]{6}$/);
  });
});

describe('colorMath: hexToHsv', () => {
  it('siyah, beyaz, ana renkler', () => {
    expect(hexToHsv('#000000')).toEqual({ h: 0, s: 0, v: 0 });
    expect(hexToHsv('#FFFFFF')).toEqual({ h: 0, s: 0, v: 1 });
    expect(hexToHsv('#FF0000')).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv('#00ff00')).toEqual({ h: 120, s: 1, v: 1 });
    expect(hexToHsv('#0000FF')).toEqual({ h: 240, s: 1, v: 1 });
  });

  it('bozuk biçim null', () => {
    for (const bad of ['', '#FFF', 'FF0000', '#GG0000', '#FF00000', 'kırmızı']) expect(hexToHsv(bad)).toBeNull();
  });
});

describe('colorMath: gidiş-dönüş', () => {
  it('bütün griler birebir döner', () => {
    for (let level = 0; level <= 255; level += 1) {
      const hex = `#${level.toString(16).padStart(2, '0').toUpperCase().repeat(3)}`;
      const hsv = hexToHsv(hex)!;
      expect(hsv.s).toBe(0);
      expect(hsvToHex(hsv.h, hsv.s, hsv.v)).toBe(hex);
    }
  });

  it('ızgara örnekleri birebir döner (hex -> hsv -> hex)', () => {
    const step = 17;
    for (let r = 0; r <= 255; r += step) {
      for (let g = 0; g <= 255; g += step) {
        for (let b = 0; b <= 255; b += step) {
          const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0').toUpperCase()).join('')}`;
          const hsv = hexToHsv(hex)!;
          expect(hsvToHex(hsv.h, hsv.s, hsv.v)).toBe(hex);
        }
      }
    }
  });

  it('palet renkleri (küçük harf girdi) büyük harfle döner', () => {
    const hsv = hexTohsvOrFail('#6d1f2f');
    expect(hsvToHex(hsv.h, hsv.s, hsv.v)).toBe('#6D1F2F');
  });
});

function hexTohsvOrFail(hex: string) {
  const hsv = hexToHsv(hex);
  if (hsv === null) throw new Error('hex geçersiz');
  return hsv;
}
