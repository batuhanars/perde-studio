import { WINDOW_BOX_ASPECT_RATIO } from './layout';
import type { MechanicalSlotNeeds } from './mechanicalRows';
import type { SegmentKind, WidthSegment } from '../domain/types';
import {
  baseBodyHeight,
  CHIP_MIN_WIDTH,
  chipMinWidth,
  HEIGHT_COLUMN_WIDTH,
  LETTER_ROW_HEIGHT,
  MECH_SLOT_DP,
  requiredDrawWidth,
  segmentDrawWeights,
  cappedWeights,
  MAX_SEGMENT_RATIO,
  segmentDrawWidths,
  SLOT_DP,
  windowFrameHeight,
  windowWidthUnits,
} from './windowWidth';

const BASE = 412; // SM-X210 taban kutusu

/** Tek camda (varsayılan `s1`) en kalabalık satır `slots` mekanik ihtiyacı (§3j/5). */
const onGlass = (slots: number, id = 's1'): MechanicalSlotNeeds => ({ perGlass: { [id]: slots }, all: 0 });

function segs(kinds: SegmentKind[], width: number | null = 100): WidthSegment[] {
  return kinds.map((kind, index) => ({ id: `s${index}`, sortIndex: index, kind, width, note: null }));
}
const DCD = segs(['wall', 'glass', 'wall']);
const mech = (count: number) => Array.from({ length: count }, () => ({ type: 'stor', segmentId: 's1' }));
const oneEach = [
  { type: 'stor', segmentId: 's1' },
  { type: 'jaluzi', segmentId: 's1' },
  { type: 'plise', segmentId: 's1' },
];

describe('windowWidthUnits (§3e-2 düzeltmesi: gerçek taban kutuya göre)', () => {
  it('mekanik yokken formül: (2 × sütun + n × SLOT) / taban', () => {
    const five = segs(['wall', 'glass', 'wall', 'glass', 'wall']);
    expect(windowWidthUnits({ widthSegments: five, productLayers: [] }, BASE)).toBeCloseTo(
      (2 * HEIGHT_COLUMN_WIDTH + 5 * SLOT_DP) / BASE
    );
  });

  it('en az 1 — taban kutudan küçülmez', () => {
    expect(windowWidthUnits({ widthSegments: [], productLayers: [] }, BASE)).toBe(1);
    expect(windowWidthUnits({ widthSegments: segs(['glass']), productLayers: [] }, BASE)).toBe(1);
  });

  it('parça sayısıyla tekdüze artar', () => {
    const units = (n: number) =>
      windowWidthUnits({ widthSegments: segs(Array(n).fill('glass')), productLayers: [] }, BASE);
    expect(units(5)).toBeGreaterThan(units(3));
    expect(units(23)).toBeGreaterThan(units(5));
  });

  it('dar tabanda daha çok büyür', () => {
    const win = { widthSegments: DCD, productLayers: [] };
    expect(windowWidthUnits(win, 270)).toBeGreaterThan(windowWidthUnits(win, BASE));
  });

  it('negatif/ölçülmemiş taban güvenli', () => {
    expect(windowWidthUnits({ widthSegments: DCD, productLayers: [] }, 0)).toBe(1);
  });

  it('mekanikler pencereyi genişletir (§3g-4/2), tül ve fon etkilemez', () => {
    const none = windowWidthUnits({ widthSegments: DCD, productLayers: [] }, BASE);
    const withFon = windowWidthUnits({ widthSegments: DCD, productLayers: [{ type: 'fon' }, { type: 'tul' }] }, BASE);
    const three = windowWidthUnits({ widthSegments: DCD, productLayers: mech(3) }, BASE);

    expect(withFon).toBe(none);
    expect(three).toBeGreaterThan(none);
  });
});

describe('windowWidthUnits — en kalabalık satıra göre (§3g-5/3)', () => {
  it('Stor+Jaluzi+Plise (her satırda 1) tek mekanikle aynı genişlik', () => {
    const one = windowWidthUnits({ widthSegments: DCD, productLayers: mech(1) }, BASE);
    const three = windowWidthUnits({ widthSegments: DCD, productLayers: oneEach }, BASE);
    expect(three).toBe(one);
  });

  it('Stor+Jaluzi+Stor: en kalabalık satır 2, iki storla aynı genişlik', () => {
    const mixed = windowWidthUnits({ widthSegments: DCD, productLayers: [{ type: 'stor', segmentId: 's1' }, { type: 'jaluzi', segmentId: 's1' }, { type: 'stor', segmentId: 's1' }] }, BASE);
    expect(mixed).toBe(windowWidthUnits({ widthSegments: DCD, productLayers: mech(2) }, BASE));
  });
});

describe('requiredDrawWidth (§3g-4/2)', () => {
  const ranges = (segments: WidthSegment[], draw: number) => segmentDrawWidths(segmentDrawWeights(segments), draw, SLOT_DP);
  const glassExtent = (segments: WidthSegment[], draw: number) => {
    const widths = ranges(segments, draw);
    const kinds = segments.map((segment) => segment.kind);
    const first = kinds.indexOf('glass');
    const last = kinds.lastIndexOf('glass');
    return widths.slice(first, last + 1).reduce((a, b) => a + b, 0);
  };

  it('0 mekanikte sonuç değişmez: parça sayısı × SLOT_DP', () => {
    expect(requiredDrawWidth(DCD, onGlass(0))).toBe(3 * SLOT_DP);
  });

  it('2 ve 3 mekanikte cam aralığı ≥ m × MECH_SLOT_DP', () => {
    for (const m of [2, 3]) {
      const draw = requiredDrawWidth(DCD, onGlass(m));
      expect(glassExtent(DCD, draw)).toBeGreaterThanOrEqual(m * MECH_SLOT_DP - 1e-6);
    }
  });

  it('mekanik az ise (cam zaten yetiyorsa) genişlik değişmez', () => {
    const wide = segs(['wall', 'glass', 'glass', 'glass', 'wall']);
    expect(requiredDrawWidth(wide, onGlass(1))).toBe(5 * SLOT_DP);
  });

  it('gerçek orantılı genişlikle: 40·100·40, 3 mekanik', () => {
    const real = [
      { id: 'a', sortIndex: 0, kind: 'wall' as const, width: 40, note: null },
      { id: 'b', sortIndex: 1, kind: 'glass' as const, width: 100, note: null },
      { id: 'c', sortIndex: 2, kind: 'wall' as const, width: 40, note: null },
    ];
    const draw = requiredDrawWidth(real, onGlass(3, 'b'));

    expect(glassExtent(real, draw)).toBeGreaterThanOrEqual(3 * MECH_SLOT_DP - 1e-6);
    expect(draw).toBeLessThanOrEqual(6 * Math.max(3 * SLOT_DP, 3 * MECH_SLOT_DP));
  });

  it('cam yoksa tüm genişlik cam aralığıdır', () => {
    const walls = segs(['wall']);
    expect(requiredDrawWidth(walls, { perGlass: {}, all: 3 })).toBeGreaterThanOrEqual(3 * MECH_SLOT_DP);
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

describe('windowFrameHeight (§3g-5/4: pencere başına)', () => {
  const win = (types: string[]) => ({ widthSegments: DCD, productLayers: types.map((type) => ({ type })) });
  const nominal = (base: number) => base / WINDOW_BOX_ASPECT_RATIO + LETTER_ROW_HEIGHT;

  it('0 ve 1 satırda taban kutu oranı + harf şeridi; parça sayısına bağlı değil', () => {
    expect(windowFrameHeight(win([]), 390)).toBeCloseTo(nominal(390));
    expect(windowFrameHeight(win(['stor', 'stor', 'stor']), 390)).toBeCloseTo(nominal(390));
    expect(windowFrameHeight(win(['tul', 'fon', 'jaluzi']), 390)).toBeCloseTo(nominal(390));
  });

  it('2 satırda gövde 1,16 H0, 3 satırda 1,56 H0 büyür', () => {
    const h0 = baseBodyHeight(412);
    expect(windowFrameHeight(win(['stor', 'jaluzi']), 412)).toBeCloseTo(nominal(412) + 0.16 * h0);
    expect(windowFrameHeight(win(['stor', 'jaluzi', 'plise']), 412)).toBeCloseTo(nominal(412) + 0.56 * h0);
  });

  it('satır sayısı türe göre: aynı türden çok mekanik yüksekliği artırmaz', () => {
    expect(windowFrameHeight(win(['stor', 'jaluzi', 'stor']), 412)).toBeCloseTo(windowFrameHeight(win(['stor', 'jaluzi']), 412));
  });

  it('jaluzi silinince (iki satır → bir satır) bugünkü yüksekliğe döner', () => {
    expect(windowFrameHeight(win(['stor', 'stor']), 412)).toBeCloseTo(nominal(412));
  });

  it('H0 pozitif (en dar ekran dahil)', () => {
    expect(baseBodyHeight(270)).toBeGreaterThan(0);
  });
});

describe('cappedWeights (§3i-E1)', () => {
  it('eşit ağırlık değişmez', () => {
    expect(cappedWeights([5, 5, 5], 3)).toEqual([5, 5, 5]);
  });
  it('tavan: en küçüğün maxRatio katını aşmaz', () => {
    expect(cappedWeights([10, 300, 10], 3)).toEqual([10, 30, 10]);
  });
  it('0 ağırlık en küçük pozitife çekilir', () => {
    expect(cappedWeights([0, 100], 3)).toEqual([100, 100]);
  });
  it('hepsi 0 ise hepsi eşit', () => {
    expect(cappedWeights([0, 0, 0], 3)).toEqual([1, 1, 1]);
    expect(cappedWeights([], 3)).toEqual([]);
  });
});

describe('requiredDrawWidth orantılı taban (§3i-E1)', () => {
  const mk = (...widths: Array<number | null>): WidthSegment[] =>
    widths.map((width, i) => ({ id: `s${i}`, sortIndex: i, kind: i % 2 === 0 ? ('wall' as const) : ('glass' as const), width, note: null }));

  it('40·100·40·50 → 5,75 × SLOT_DP', () => {
    expect(requiredDrawWidth(mk(40, 100, 40, 50), onGlass(0))).toBeCloseTo(5.75 * SLOT_DP, 6);
  });
  it('10·300·10 → tavan, 5 × SLOT_DP', () => {
    expect(requiredDrawWidth(mk(10, 300, 10), onGlass(0))).toBeCloseTo(5 * SLOT_DP, 6);
  });
  it('ölçüsüz 3 parça → 285', () => {
    expect(requiredDrawWidth(mk(null, null, null), onGlass(0))).toBe(285);
  });
  it('0·100 → eşit; hepsi 0 → eşit', () => {
    expect(requiredDrawWidth(mk(0, 100), onGlass(0))).toBeCloseTo(2 * SLOT_DP, 6);
    expect(requiredDrawWidth(mk(0, 0, 0), onGlass(0))).toBeCloseTo(3 * SLOT_DP, 6);
  });
  it('çizilen genişlikler orantılı: cam duvarın 2,5 katı', () => {
    const segments = mk(40, 100, 40, 50);
    const widths = segmentDrawWidths(segmentDrawWeights(segments), requiredDrawWidth(segments, onGlass(0)), SLOT_DP);
    expect(widths[1] / widths[0]).toBeCloseTo(2.5, 6);
    expect(widths[0]).toBeCloseTo(SLOT_DP, 6);
  });
  it('MAX_SEGMENT_RATIO 3', () => {
    expect(MAX_SEGMENT_RATIO).toBe(3);
  });
});

describe('requiredDrawWidth — cam başına ihtiyaç (§3i-E2/4)', () => {
  // D · C · D · C, hepsi 100 cm
  const DCDC = segs(['wall', 'glass', 'wall', 'glass']);
  const widthsAt = (segments: WidthSegment[], draw: number) => segmentDrawWidths(segmentDrawWeights(segments), draw, SLOT_DP);

  it('ihtiyaç yoksa taban; cam yokken `all` gövdeyi (çizim genişliğinin tamamı) büyütür', () => {
    expect(requiredDrawWidth(DCDC, { perGlass: {}, all: 0 })).toBe(4 * SLOT_DP);
    const walls = segs(['wall', 'wall']);
    expect(requiredDrawWidth(walls, { perGlass: {}, all: 5 })).toBeGreaterThanOrEqual(5 * MECH_SLOT_DP);
  });

  it('bir camda 2 mekanik: o camın çizilen genişliği ≥ 2 × MECH_SLOT_DP', () => {
    const draw = requiredDrawWidth(DCDC, { perGlass: { s3: 2 }, all: 0 });
    expect(widthsAt(DCDC, draw)[3]).toBeGreaterThanOrEqual(2 * MECH_SLOT_DP - 1e-6);
  });

  it('cam başına ihtiyaç zaten karşılanıyorsa taban değişmez', () => {
    expect(requiredDrawWidth(DCDC, { perGlass: { s1: 1, s3: 1 }, all: 0 })).toBe(4 * SLOT_DP);
  });

  it('iki camın ikisi de kalabalıksa ikisi de sağlanır', () => {
    const draw = requiredDrawWidth(DCDC, { perGlass: { s1: 2, s3: 3 }, all: 0 });
    const widths = widthsAt(DCDC, draw);
    expect(widths[1]).toBeGreaterThanOrEqual(2 * MECH_SLOT_DP - 1e-6);
    expect(widths[3]).toBeGreaterThanOrEqual(3 * MECH_SLOT_DP - 1e-6);
  });

  it('pencerede olmayan ya da duvar olan id ihtiyaç yaratmaz', () => {
    expect(requiredDrawWidth(DCDC, { perGlass: { ghost: 5, s0: 5 }, all: 0 })).toBe(4 * SLOT_DP);
  });
});

describe('chipMinWidth (Teslim J1)', () => {
  it('kısa metinde taban genişlik kalır', () => {
    expect(chipMinWidth('?', 'lg')).toBe(CHIP_MIN_WIDTH);
    expect(chipMinWidth('?', 'md')).toBe(CHIP_MIN_WIDTH);
  });

  it('metin uzadıkça karakter × dp + 18 olur', () => {
    expect(chipMinWidth('183', 'lg')).toBe(3 * 14 + 18);
    expect(chipMinWidth('888,5', 'lg')).toBe(5 * 14 + 18);
    expect(chipMinWidth('888,5', 'md')).toBe(5 * 11 + 18);
  });

  it('md boyutu lg boyutundan dar ya da eşit', () => {
    expect(chipMinWidth('183', 'md')).toBeLessThanOrEqual(chipMinWidth('183', 'lg'));
  });
});
