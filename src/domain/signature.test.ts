import {
  createSignature,
  isSignatureValid,
  MIN_SIGNATURE_LENGTH_RATIO,
  parseSignature,
  signatureLength,
  signatureToSvgPath,
  type Signature,
} from './signature';

describe('createSignature', () => {
  it('koordinatları 1 ondalığa yuvarlar, nokta olmayan (1 sayılı) çizgiyi atar', () => {
    const sig = createSignature(400.04, 100.06, [[1.234, 2.345, 10.05, 20.99], [5]]);
    expect(sig).toEqual({ width: 400, height: 100.1, strokes: [[1.2, 2.3, 10.1, 21]] });
  });

  it('(S-b) yalnız width, height, strokes anahtarı var: zaman, hız, basınç yok', () => {
    const sig = createSignature(300, 100, [[0, 0, 50, 50]]);
    expect(Object.keys(sig).sort()).toEqual(['height', 'strokes', 'width']);
  });
});

describe('isSignatureValid', () => {
  const sig = (strokes: number[][]): Signature => ({ width: 1000, height: 400, strokes });

  it('boş imza geçersiz', () => {
    expect(isSignatureValid(sig([]))).toBe(false);
  });

  it('tek dokunuş (sıfır uzunluk) geçersiz', () => {
    expect(isSignatureValid(sig([[10, 10, 10, 10]]))).toBe(false);
  });

  it('toplam uzunluk genişliğin %10undan azsa geçersiz, eşikte ve üstünde geçerli', () => {
    const threshold = 1000 * MIN_SIGNATURE_LENGTH_RATIO;
    expect(isSignatureValid(sig([[0, 0, threshold - 1, 0]]))).toBe(false);
    expect(isSignatureValid(sig([[0, 0, threshold, 0]]))).toBe(true);
  });

  it('uzunluk çizgiler üzerinden toplanır', () => {
    const parts = sig([
      [0, 0, 60, 0],
      [0, 10, 60, 10],
    ]);
    expect(signatureLength(parts)).toBe(120);
    expect(isSignatureValid(parts)).toBe(true);
  });

  it('alan boyutu pozitif değilse geçersiz', () => {
    expect(isSignatureValid({ width: 0, height: 100, strokes: [[0, 0, 500, 0]] })).toBe(false);
  });
});

describe('signatureToSvgPath', () => {
  it('çizgi başına M, noktalar için L', () => {
    expect(
      signatureToSvgPath({
        strokes: [
          [1, 2, 3, 4, 5.5, 6],
          [10, 10, 20, 20],
        ],
      }),
    ).toBe('M1 2 L3 4 L5.5 6 M10 10 L20 20');
  });

  it('tek noktalı çizgi kendi üzerine çizgi olur (yuvarlak uçla nokta)', () => {
    expect(signatureToSvgPath({ strokes: [[7, 8]] })).toBe('M7 8 L7 8');
  });

  it('boş imza boş dizge', () => {
    expect(signatureToSvgPath({ strokes: [] })).toBe('');
  });
});

describe('parseSignature', () => {
  it('gidiş-dönüş; fazladan alan atılır', () => {
    const json = JSON.stringify({ width: 300, height: 100, strokes: [[1, 2, 3, 4]], pressure: [0.5] });
    expect(parseSignature(json)).toEqual({ width: 300, height: 100, strokes: [[1, 2, 3, 4]] });
  });

  it('bozuk JSON ya da şekil null', () => {
    expect(parseSignature('{')).toBeNull();
    expect(parseSignature('null')).toBeNull();
    expect(parseSignature('{"width":1,"height":1}')).toBeNull();
    expect(parseSignature('{"width":1,"height":1,"strokes":[["a"]]}')).toBeNull();
  });
});
