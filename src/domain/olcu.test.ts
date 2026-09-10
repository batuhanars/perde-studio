import { hesaplaTusGirisi, parseNum, toplamGenislik } from './olcu';
import type { GenislikParcasi } from './types';

/** Test kısalsın diye: sıra ve id testin konusu değil. */
function parca(genislik: GenislikParcasi['genislik'], sira = 0): GenislikParcasi {
  return { id: `p${sira}`, sira, ad: null, genislik };
}

describe('parseNum', () => {
  it('düz tam sayıyı çevirir', () => {
    expect(parseNum('180')).toBe(180);
    expect(parseNum('0')).toBe(0);
  });

  it('virgüllü ondalığı çevirir — isterler §7.4 kırmızı çizgisi', () => {
    expect(parseNum('5,60')).toBeCloseTo(5.6);
    expect(parseNum('0,5')).toBeCloseTo(0.5);
  });

  it('noktalı ondalığı da kabul eder', () => {
    expect(parseNum('5.60')).toBeCloseTo(5.6);
  });

  it('boş girdiyi null yapar, 0 değil', () => {
    expect(parseNum('')).toBeNull();
    expect(parseNum('   ')).toBeNull();
    expect(parseNum(',')).toBeNull();
  });

  it('baştaki ve sondaki boşluğu yok sayar', () => {
    expect(parseNum(' 180 ')).toBe(180);
  });

  it('tuş takımının "00" tuşunu doğru okur', () => {
    expect(parseNum('100')).toBe(100);
    expect(parseNum('00')).toBe(0);
  });

  it('asla NaN döndürmez — ayrıştırılamayan her girdi null', () => {
    for (const girdi of ['abc', '1,5,5', '12a', '-', '.']) {
      const sonuc = parseNum(girdi);
      expect(sonuc).toBeNull();
      expect(Number.isNaN(sonuc as number)).toBe(false);
    }
  });

  it('negatif ölçüyü reddeder', () => {
    expect(parseNum('-5')).toBeNull();
  });

  it('Number() ile sessizce sayıya dönen girdileri reddeder', () => {
    // Number('1e3') === 1000, Number('0x1f') === 31, Number('Infinity') === Infinity
    expect(parseNum('1e3')).toBeNull();
    expect(parseNum('0x1f')).toBeNull();
    expect(parseNum('Infinity')).toBeNull();
  });
});

describe('toplamGenislik', () => {
  it("ustanın kağıdındaki gerçek pencereleri toplar", () => {
    // design/dc/BULGULAR.md'den doğrulanmış üç pencere
    expect(toplamGenislik([parca(96, 0), parca(180, 1), parca(93, 2)])).toBe(369);
    expect(toplamGenislik([parca(60, 0), parca(244, 1), parca(60, 2)])).toBe(364);
    expect(toplamGenislik([parca(206, 0), parca(206, 1)])).toBe(412);
  });

  it('tek parça eksikse toplam null — kısmi toplam basmaz', () => {
    expect(toplamGenislik([parca(96, 0), parca(null, 1), parca(93, 2)])).toBeNull();
  });

  it('boş parça listesinde null döner, 0 değil', () => {
    expect(toplamGenislik([])).toBeNull();
  });

  it('ondalık parçaları toplar', () => {
    expect(toplamGenislik([parca(96.5, 0), parca(93.5, 1)])).toBeCloseTo(190);
  });
});

describe('hesaplaTusGirisi', () => {
  it('satır içi toplamayı hesaplar — "180 artı 5 pay"', () => {
    expect(hesaplaTusGirisi({ a: '180', op: '+', b: '5' })).toBe(185);
  });

  it('işlem yoksa birinci terimi döndürür', () => {
    expect(hesaplaTusGirisi({ a: '180', op: null, b: '' })).toBe(180);
  });

  it('"180+" yarım kaldıysa 180 döndürür, ölçüyü düşürmez', () => {
    expect(hesaplaTusGirisi({ a: '180', op: '+', b: '' })).toBe(180);
  });

  it('virgüllü terimleri toplar', () => {
    expect(hesaplaTusGirisi({ a: '180,5', op: '+', b: '5' })).toBeCloseTo(185.5);
  });

  it('terimlerden biri ayrıştırılamazsa null döner', () => {
    expect(hesaplaTusGirisi({ a: '', op: '+', b: '5' })).toBeNull();
    expect(hesaplaTusGirisi({ a: '180', op: '+', b: 'abc' })).toBeNull();
  });

  it('boş girişte null döner', () => {
    expect(hesaplaTusGirisi({ a: '', op: null, b: '' })).toBeNull();
  });
});
