import type { FonLayer, MechanicalLayer, ProductLayer, WidthSegment } from '../../../domain/types';
import {
  type BodyRect,
  equalSlice,
  fonPanelWidthRatio,
  mechanicalExtent,
  productLayerPlacements,
  type SegmentRange,
} from './productLayerGeometry';

const BODY: BodyRect = { left: 0, top: 100, right: 400, bottom: 300 };
// D · C · C · D, çizilen aralıklar: 0-50, 50-150, 150-350, 350-400.
const RANGES: SegmentRange[] = [
  { left: 0, width: 50 },
  { left: 50, width: 100 },
  { left: 150, width: 200 },
  { left: 350, width: 50 },
];

function segment(id: string, kind: WidthSegment['kind']): WidthSegment {
  return { id, sortIndex: 0, kind, width: 100 };
}

const SEGMENTS = [segment('a', 'wall'), segment('b', 'glass'), segment('c', 'glass'), segment('d', 'wall')];

const TUL: ProductLayer = { id: 'tul', type: 'tul' };

function fon(id: string, side: FonLayer['side'], width: FonLayer['width'] = null, hasRustik = false): FonLayer {
  return { id, type: 'fon', side, width, height: null, hasRustik };
}

function mechanical(id: string, type: MechanicalLayer['type']): MechanicalLayer {
  return { id, type, width: null, height: null };
}

describe('fonPanelWidthRatio (§3g)', () => {
  it('fon genişliği / toplam', () => {
    expect(fonPanelWidthRatio(60, 240)).toBeCloseTo(0.25);
    expect(fonPanelWidthRatio(96, 240)).toBeCloseTo(0.4);
  });

  it('0,5 ile sınırlı — iki fon üst üste binmesin', () => {
    expect(fonPanelWidthRatio(200, 240)).toBe(0.5);
  });

  it('fon genişliği ya da toplam bilinmiyorsa 0,25', () => {
    expect(fonPanelWidthRatio(null, 240)).toBe(0.25);
    expect(fonPanelWidthRatio(60, null)).toBe(0.25);
    expect(fonPanelWidthRatio(60, 0)).toBe(0.25);
  });
});

describe('mechanicalExtent', () => {
  it('ilk camın solundan son camın sağına', () => {
    expect(mechanicalExtent(SEGMENTS, RANGES, BODY)).toEqual({ left: 50, right: 350 });
  });

  it('hiç cam yoksa gövdenin tamamı', () => {
    expect(mechanicalExtent([segment('a', 'wall')], [{ left: 0, width: 400 }], BODY)).toEqual({ left: 0, right: 400 });
    expect(mechanicalExtent([], [], BODY)).toEqual({ left: 0, right: 400 });
  });

  it('tek cam: yalnız o camın aralığı', () => {
    const segments = [segment('a', 'wall'), segment('b', 'glass'), segment('c', 'wall')];
    const ranges = [
      { left: 0, width: 100 },
      { left: 100, width: 200 },
      { left: 300, width: 100 },
    ];
    expect(mechanicalExtent(segments, ranges, BODY)).toEqual({ left: 100, right: 300 });
  });
});

describe('equalSlice', () => {
  it('alanı eşit dilimlere böler', () => {
    const extent = { left: 50, right: 350 };
    expect(equalSlice(extent, 3, 0)).toEqual({ left: 50, width: 100 });
    expect(equalSlice(extent, 3, 2)).toEqual({ left: 250, width: 100 });
  });
});

describe('productLayerPlacements', () => {
  it('çizim sırası: tül → fon → mekanikler, listedeki sıradan bağımsız', () => {
    const result = productLayerPlacements(
      [mechanical('m', 'stor'), fon('f', 'left'), TUL],
      SEGMENTS,
      RANGES,
      BODY,
      240
    );

    expect(result.map((placement) => placement.id)).toEqual(['tul', 'f', 'm']);
  });

  it('tül gövdenin tam genişliği ve yüksekliği (duvarlar dahil)', () => {
    const [tul] = productLayerPlacements([TUL], SEGMENTS, RANGES, BODY, 240);

    expect(tul).toMatchObject({ shape: 'panel', x: 0, y: 100, width: 400, height: 200 });
  });

  it('sol fon sol kenara, sağ fon sağ kenara yaslı; genişlik oranı gövdeye uygulanır', () => {
    const [left, right] = productLayerPlacements(
      [fon('l', 'left', 60), fon('r', 'right', 96)],
      SEGMENTS,
      RANGES,
      BODY,
      240
    );

    expect(left).toMatchObject({ x: 0, width: 100, height: 200 }); // 60/240 = 0,25 × 400
    expect(right.x + right.width).toBe(400);
    expect(right.width).toBeCloseTo(160); // 96/240 = 0,4 × 400
  });

  it('bilinmeyen fon genişliği 0,25', () => {
    const [panel] = productLayerPlacements([fon('f', 'left')], SEGMENTS, RANGES, BODY, null);

    expect(panel.width).toBe(100);
  });

  it('rüstik bayrağı yerleşime taşınır', () => {
    const [panel] = productLayerPlacements([fon('f', 'left', null, true)], SEGMENTS, RANGES, BODY, 240);

    expect(panel.hasRustik).toBe(true);
  });

  it('mekanikler cam aralığında eşit dilimde, kutu oranlarıyla ortalı; soldan sağa sıra', () => {
    const result = productLayerPlacements(
      [mechanical('s1', 'stor'), mechanical('j1', 'jaluzi'), mechanical('s2', 'stor')],
      SEGMENTS,
      RANGES,
      BODY,
      240
    );

    // Alan 50..350, üç dilim 100'er dp.
    expect(result.map((placement) => placement.id)).toEqual(['s1', 'j1', 's2']);
    result.forEach((placement, index) => {
      const sliceLeft = 50 + index * 100;
      expect(placement.x + placement.width / 2).toBeCloseTo(sliceLeft + 50);
      expect(placement.width).toBeCloseTo(100 * (150 / 320));
      expect(placement.height).toBeCloseTo(200 * (96 / 250));
      expect(placement.y + placement.height / 2).toBeCloseTo(100 + 100); // gövdenin dikey ortası
    });
  });

  it('plise kendi kutu oranını kullanır; jaluzi stor ile aynı ölçüde', () => {
    const [plise, jaluzi] = productLayerPlacements(
      [mechanical('p', 'plise'), mechanical('j', 'jaluzi')],
      SEGMENTS,
      RANGES,
      BODY,
      240
    );

    expect(plise.width).toBeCloseTo(150 * (140 / 240));
    expect(plise.height).toBeCloseTo(200 * (112 / 214));
    expect(jaluzi.width).toBeCloseTo(150 * (150 / 320));
  });

  it('ürün ölçüsü çizim boyutunu değiştirmez (fon genişliği hariç)', () => {
    const [small] = productLayerPlacements([{ ...mechanical('m', 'stor'), width: 50, height: 50 }], SEGMENTS, RANGES, BODY, 240);
    const [big] = productLayerPlacements([{ ...mechanical('m', 'stor'), width: 500, height: 500 }], SEGMENTS, RANGES, BODY, 240);

    expect(small).toEqual(big);
  });

  it('gövde ölçülmemişse (sıfır boyut) boş döner', () => {
    expect(productLayerPlacements([TUL], SEGMENTS, RANGES, { left: 0, top: 0, right: 0, bottom: 0 }, 240)).toEqual([]);
  });
});
