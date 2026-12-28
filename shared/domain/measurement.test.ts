import {
  computeKeypadDisplay,
  computeUnitlessKeypadDisplay,
  evaluateKeypadInput,
  evaluateKeypadInputInUnit,
  formatMeasurement,
  isEmptyKeypadInput,
  parseNum,
  segmentDisplayWeights,
  segmentLabel,
  segmentLetter,
  totalWidth,
} from './measurement';
import type { WidthSegment } from './types';

/** Test kısalsın diye: sıra ve id testin konusu değil. */
function segment(width: WidthSegment['width'], sortIndex = 0, kind: WidthSegment['kind'] = 'glass'): WidthSegment {
  return { id: `p${sortIndex}`, sortIndex, kind, width, note: null };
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
    for (const input of ['abc', '1,5,5', '12a', '-', '.']) {
      const result = parseNum(input);
      expect(result).toBeNull();
      expect(Number.isNaN(result as number)).toBe(false);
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

describe('totalWidth', () => {
  it("ustanın kağıdındaki gerçek pencereleri toplar", () => {
    // design/dc/BULGULAR.md'den doğrulanmış üç pencere
    expect(totalWidth([segment(96, 0), segment(180, 1), segment(93, 2)])).toBe(369);
    expect(totalWidth([segment(60, 0), segment(244, 1), segment(60, 2)])).toBe(364);
    expect(totalWidth([segment(206, 0), segment(206, 1)])).toBe(412);
  });

  it('tek parça eksikse toplam null — kısmi toplam basmaz', () => {
    expect(totalWidth([segment(96, 0), segment(null, 1), segment(93, 2)])).toBeNull();
  });

  it('boş parça listesinde null döner, 0 değil', () => {
    expect(totalWidth([])).toBeNull();
  });

  it('ondalık parçaları toplar', () => {
    expect(totalWidth([segment(96.5, 0), segment(93.5, 1)])).toBeCloseTo(190);
  });
});

describe('evaluateKeypadInput', () => {
  it('satır içi toplamayı hesaplar — "180 artı 5 pay"', () => {
    expect(evaluateKeypadInput({ a: '180', op: '+', b: '5' })).toBe(185);
  });

  it('işlem yoksa birinci terimi döndürür', () => {
    expect(evaluateKeypadInput({ a: '180', op: null, b: '' })).toBe(180);
  });

  it('"180+" yarım kaldıysa 180 döndürür, ölçüyü düşürmez', () => {
    expect(evaluateKeypadInput({ a: '180', op: '+', b: '' })).toBe(180);
  });

  it('virgüllü terimleri toplar', () => {
    expect(evaluateKeypadInput({ a: '180,5', op: '+', b: '5' })).toBeCloseTo(185.5);
  });

  it('terimlerden biri ayrıştırılamazsa null döner', () => {
    expect(evaluateKeypadInput({ a: '', op: '+', b: '5' })).toBeNull();
    expect(evaluateKeypadInput({ a: '180', op: '+', b: 'abc' })).toBeNull();
  });

  it('boş girişte null döner', () => {
    expect(evaluateKeypadInput({ a: '', op: null, b: '' })).toBeNull();
  });
});

describe('segmentDisplayWeights (F0-5, contract §7e — gösterim sezgisi)', () => {
  it('hepsi boş ise eşit ağırlık alır', () => {
    const weights = segmentDisplayWeights([segment(null, 0), segment(null, 1), segment(null, 2)]);
    expect(weights).toHaveLength(3);
    expect(weights[0]).toBe(weights[1]);
    expect(weights[1]).toBe(weights[2]);
    expect(weights[0]).toBeGreaterThan(0);
  });

  it('boş dizide boş dizi döner', () => {
    expect(segmentDisplayWeights([])).toEqual([]);
  });

  it('bazısı doluysa boş parça dolu olanların ORTALAMASI kadar ağırlık alır', () => {
    // 96 ve 180 dolu, ortadaki boş → ortalama (96+180)/2 = 138.
    const weights = segmentDisplayWeights([segment(96, 0), segment(null, 1), segment(180, 2)]);
    expect(weights).toEqual([96, 138, 180]);
  });

  it('hepsi doluysa gerçek orana geçer — 96/180/93 senaryosu', () => {
    const weights = segmentDisplayWeights([segment(96, 0), segment(180, 1), segment(93, 2)]);
    expect(weights).toEqual([96, 180, 93]);
  });

  it('tek dolu parça varken boş parçalar onun değerini alır (ortalaması kendisi)', () => {
    const weights = segmentDisplayWeights([segment(200, 0), segment(null, 1)]);
    expect(weights).toEqual([200, 200]);
  });
});

describe('evaluateKeypadInputInUnit (F0-7, contract §7f — cm/mt sırası)', () => {
  it('cm biriminde ek dönüşüm yapmaz', () => {
    expect(evaluateKeypadInputInUnit({ a: '180', op: '+', b: '5' }, 'cm')).toBe(185);
  });

  it('metre biriminde ÖNCE hesaplar SONRA ×100 yapar — 1,80 + 0,05 mt → 185 cm', () => {
    // Ters sıra (önce ×100 sonra topla) 1.80*100=180, 0.05*100=5, 180+5=185
    // ile aynı sonucu verirdi BU ÖRNEKTE — sıranın gerçekten önemli olduğunu
    // göstermek için virgülün toplama sonrası taşıması gereken bir örnek de
    // ayrıca test ediliyor (aşağıdaki "tek terim" testi).
    expect(evaluateKeypadInputInUnit({ a: '1,80', op: '+', b: '0,05' }, 'm')).toBeCloseTo(185);
  });

  it('metre biriminde tek terimi de ×100 yapar', () => {
    expect(evaluateKeypadInputInUnit({ a: '1,8', op: null, b: '' }, 'm')).toBeCloseTo(180);
  });

  it('sonuç null ise birim dönüşümü uygulanmaz — null null kalır', () => {
    expect(evaluateKeypadInputInUnit({ a: '', op: null, b: '' }, 'm')).toBeNull();
    expect(evaluateKeypadInputInUnit({ a: 'abc', op: null, b: '' }, 'm')).toBeNull();
  });

  it('metre biriminde de virgüllü ondalık doğru ayrıştırılır — NaN riski yok', () => {
    // Tasarımın kendi Tamam kodu Number(st.a)+Number(st.b) yazıyordu;
    // Number("5,60") NaN döner. Burada parseNum üzerinden gittiği için
    // NaN hiç üretilmiyor.
    const result = evaluateKeypadInputInUnit({ a: '5,60', op: null, b: '' }, 'm');
    expect(result).not.toBeNull();
    expect(Number.isNaN(result)).toBe(false);
    expect(result).toBeCloseTo(560);
  });
});

describe('isEmptyKeypadInput (F0-7, contract §7f — G4b: boş girişte Tamam saklı değeri korur)', () => {
  it('hiçbir şey yazılmamışsa true döner', () => {
    expect(isEmptyKeypadInput({ a: '', op: null, b: '' })).toBe(true);
  });

  it('birinci terime bir şey yazılmışsa false döner', () => {
    expect(isEmptyKeypadInput({ a: '9', op: null, b: '' })).toBe(false);
  });

  it('satır içi toplama başlamışsa (op ayarlı) false döner — a boş olsa da', () => {
    expect(isEmptyKeypadInput({ a: '', op: '+', b: '' })).toBe(false);
  });
});

describe('segmentLabel', () => {
  it('duvar parçası "Duvar" döner', () => {
    expect(segmentLabel(segment(96, 0, 'wall'))).toBe('Duvar');
  });

  it('cam parçası "Cam" döner — numara yok', () => {
    expect(segmentLabel(segment(96, 0, 'glass'))).toBe('Cam');
    expect(segmentLabel(segment(180, 2, 'glass'))).toBe('Cam');
  });
});

describe('segmentLetter (§3g-2/3)', () => {
  it('duvar "D", cam "C"', () => {
    expect(segmentLetter(segment(100, 0, 'wall'))).toBe('D');
    expect(segmentLetter(segment(100, 0, 'glass'))).toBe('C');
  });
});

describe('computeKeypadDisplay (F0-7, contract §7m G10j-1 — "Sil" sonrası tuş takımı boş durumu)', () => {
  it('dolu alan + boş giriş: saklı değeri soluk gösterir, ipucu "korunur" der', () => {
    const result = computeKeypadDisplay({ a: '', op: null, b: '' }, 20);
    expect(result.text).toBe('20');
    expect(result.isReference).toBe(true);
    expect(result.isMissing).toBe(false);
    expect(result.hint).toContain('korunur');
  });

  it('"Sil" sonrası (referans null) + boş giriş: kehribar "?" ve boş ipucu — kök neden düzeltmesi', () => {
    // G10j-1: "Sil" öncesi referans 20 olsa da, "Sil" referansı null'a düşürür
    // (NumericKeypad bunu kendi state'inde tutar) — bu fonksiyon her zaman
    // GÜNCEL referansı alır, açılış anındaki değeri değil.
    const result = computeKeypadDisplay({ a: '', op: null, b: '' }, null);
    expect(result.text).toBe('?');
    expect(result.isReference).toBe(true);
    expect(result.isMissing).toBe(true);
    expect(result.hint).toBe('Boş bırakılan ölçüler soru işareti olarak işaretlenir, sonra doldurabilirsin.');
  });

  it('yazılmış giriş: referans değerden bağımsız, girişin kendisini gösterir', () => {
    const result = computeKeypadDisplay({ a: '18', op: null, b: '' }, 20);
    expect(result.text).toBe('18');
    expect(result.isReference).toBe(false);
    expect(result.isMissing).toBe(false);
  });

  it('yazılmış giriş referans null iken de aynı şekilde davranır ("Sil" sonrası yazmaya başlamak)', () => {
    const result = computeKeypadDisplay({ a: '5', op: null, b: '' }, null);
    expect(result.text).toBe('5');
    expect(result.isReference).toBe(false);
  });

  it('satır içi toplama sırasında canlı toplamı gösterir', () => {
    const result = computeKeypadDisplay({ a: '180', op: '+', b: '5' }, 20);
    expect(result.text).toBe('180 + 5 = 185');
    expect(result.isReference).toBe(false);
    expect(result.hint).toContain('Toplama işlemi');
  });

  it('"180+" yarım kaldıysa (b boş) toplamı henüz göstermez', () => {
    const result = computeKeypadDisplay({ a: '180', op: '+', b: '' }, 20);
    expect(result.text).toBe('180 + ');
  });
});

describe('formatMeasurement', () => {
  it('null için "?" döner (F0-6)', () => {
    expect(formatMeasurement(null)).toBe('?');
  });

  it('tam sayıyı olduğu gibi döner', () => {
    expect(formatMeasurement(96)).toBe('96');
  });

  it('ondalığı virgülle gösterir — parseNum ile ters işlem', () => {
    expect(formatMeasurement(96.5)).toBe('96,5');
    expect(parseNum(formatMeasurement(96.5))).toBe(96.5);
  });

  it('panelde ölçü kutusunun yanındaki "pencereden" ipucu da virgüllü (140.5 → 140,5)', () => {
    expect(formatMeasurement(140.5)).toBe('140,5');
    expect(formatMeasurement(0.25)).toBe('0,25');
  });
});

describe('computeUnitlessKeypadDisplay (birimsiz tuş takımı kipi)', () => {
  it('boş alan "?" değil boş gösterilir, ölçü ipucu çıkmaz', () => {
    const state = computeUnitlessKeypadDisplay({ a: '', op: null, b: '' }, null);
    expect(state).toEqual({ text: '', isReference: true, isMissing: false, hint: '' });
  });

  it('dolu alan + boş giriş: değer virgüllü referans olarak, korunur ipucuyla', () => {
    const state = computeUnitlessKeypadDisplay({ a: '', op: null, b: '' }, 9.7);
    expect(state.text).toBe('9,7');
    expect(state.isReference).toBe(true);
    expect(state.isMissing).toBe(false);
  });

  it('yazılmış giriş gösterilir, "ölçü" ifadesi geçmez', () => {
    expect(computeUnitlessKeypadDisplay({ a: '670', op: null, b: '' }, null).hint).toBe('');
    expect(computeUnitlessKeypadDisplay({ a: '9', op: '+', b: '1' }, null).text).toBe('9 + 1 = 10');
  });
});

describe('tuş takımı canlı toplamı Türkçe ondalık yazar', () => {
  it('sonuçta nokta değil virgül görünür', () => {
    expect(computeKeypadDisplay({ a: '1234,5', op: '+', b: '100,25' }, null).text).toBe('1234,5 + 100,25 = 1334,75');
    expect(computeUnitlessKeypadDisplay({ a: '1,5', op: '+', b: '2,25' }, null).text).toBe('1,5 + 2,25 = 3,75');
  });
});
