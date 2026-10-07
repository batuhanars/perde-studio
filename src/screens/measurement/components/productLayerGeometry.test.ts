import type { FonLayer, MechanicalLayer, ProductLayer, WidthSegment } from '../../../domain/types';
import {
  type BodyRect,
  equalSlice,
  fonOutline,
  fonPanelWidthRatio,
  LABEL_TOP_OFFSET,
  labelFits,
  labelOrientation,
  mechanicalBox,
  mechanicalExtent,
  productLayerPlacements,
  rustikCenters,
  type SegmentRange,
  tulLabelTop,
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
  return { id, sortIndex: 0, kind, width: 100, note: null };
}

const SEGMENTS = [segment('a', 'wall'), segment('b', 'glass'), segment('c', 'glass'), segment('d', 'wall')];

const TUL: ProductLayer = { id: 'tul', type: 'tul', width: null, height: null, note: null };

function fon(id: string, side: FonLayer['side'], width: FonLayer['width'] = null, hasRustik = false): FonLayer {
  return { id, type: 'fon', side, width, height: null, hasRustik, note: null };
}

function mechanical(id: string, type: MechanicalLayer['type']): MechanicalLayer {
  return { id, type, width: null, height: null, note: null };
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

  it('mekanikler cam aralığında eşit dilimde; %6 yan boşluk, %6 üst, %60 yükseklik (§3g-3); soldan sağa sıra', () => {
    const result = productLayerPlacements(
      [mechanical('s1', 'stor'), mechanical('j1', 'jaluzi'), mechanical('p1', 'plise')],
      SEGMENTS,
      RANGES,
      BODY,
      240
    );

    // Alan 50..350, üç dilim 100'er dp; gövde yüksekliği 200.
    expect(result.map((placement) => placement.id)).toEqual(['s1', 'j1', 'p1']);
    result.forEach((placement, index) => {
      expect(placement.x).toBeCloseTo(50 + index * 100 + 6); // %6 × 100
      expect(placement.width).toBeCloseTo(100 - 12);
      expect(placement.y).toBeCloseTo(100 + 12); // gövde üstü + %6 × 200
      expect(placement.height).toBeCloseTo(120); // %60 × 200
    });
  });

  it('tüm mekanik tipleri aynı kutuyu kullanır (doku farklı, boyut aynı)', () => {
    const [stor, jaluzi, plise] = productLayerPlacements(
      [mechanical('a', 'stor'), mechanical('b', 'jaluzi'), mechanical('c', 'plise')],
      SEGMENTS,
      RANGES,
      BODY,
      240
    );

    expect(stor.height).toBe(jaluzi.height);
    expect(jaluzi.height).toBe(plise.height);
    expect(stor.width).toBeCloseTo(plise.width);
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

describe('fonOutline (§3g-2/2)', () => {
  const panel = { x: 0, y: 100, width: 100, height: 200 };

  it('sol fon: üst kenar tam genişlik, dış kenar düz, alt genişlik = üst × 0,5', () => {
    const outline = fonOutline({ ...panel, side: 'left' });

    expect(outline.topOuter).toEqual({ x: 0, y: 100 });
    expect(outline.topInner).toEqual({ x: 100, y: 100 });
    expect(outline.bottomOuter).toEqual({ x: 0, y: 300 }); // dış kenar düz iner
    expect(outline.bottomInner).toEqual({ x: 50, y: 300 }); // alt genişlik yarı
  });

  it('iç kenar Bézier kontrol noktası üst iç köşenin hizasında, panel ortasında', () => {
    const outline = fonOutline({ ...panel, side: 'left' });

    expect(outline.control).toEqual({ x: 100, y: 200 });
  });

  it('sağ fon sol fonun aynası (panelin ortasına göre)', () => {
    const left = fonOutline({ ...panel, side: 'left' });
    const right = fonOutline({ ...panel, side: 'right' });
    const mirrorX = (x: number) => panel.x + (panel.x + panel.width) - x;

    expect(right.topOuter).toEqual({ x: mirrorX(left.topOuter.x), y: left.topOuter.y });
    expect(right.bottomInner).toEqual({ x: mirrorX(left.bottomInner.x), y: left.bottomInner.y });
    expect(right.control).toEqual({ x: mirrorX(left.control.x), y: left.control.y });
    expect(right.bottomOuter.x).toBe(100); // dış kenar sağda, düz
  });
});

describe('rustikCenters (§3g-2/5)', () => {
  it('fonun üst kenarının iki ucunda, köşeden yarıçap kadar içeride', () => {
    expect(rustikCenters({ x: 10, y: 100, width: 80 }, 6)).toEqual([
      { x: 16, y: 106 },
      { x: 84, y: 106 },
    ]);
  });
});

describe('labelFits (§3g-2 şekil etiketi)', () => {
  it('sığıyorsa true, sığmıyorsa false — kesik metin yok', () => {
    expect(labelFits('Sol Fon', 100)).toBe(true);
    expect(labelFits('Jaluzi 2', 60)).toBe(false);
  });

  it('daha uzun etiket daha geniş alan ister', () => {
    expect(labelFits('Stor 1', 70)).toBe(true);
    expect(labelFits('Jaluzi 12', 70)).toBe(false);
  });
});

describe('mechanicalBox yan boşluk', () => {
  it('çok dar dilimde yan boşluk en az 4dp', () => {
    const box = mechanicalBox({ left: 0, width: 40 }, BODY);

    expect(box.x).toBe(4); // %6 × 40 = 2,4 < 4
    expect(box.width).toBe(32);
  });
});

describe('labelOrientation (§3g-3 düzeltmesi)', () => {
  it('kutu genişliğine sığıyorsa yatay', () => {
    expect(labelOrientation('Stor', 80, 120)).toBe('horizontal');
  });

  it('yatay sığmıyor, yükseklik yetiyorsa dikey', () => {
    expect(labelOrientation('Jaluzi', 30, 120)).toBe('vertical');
  });

  it('dikeyde de sığmıyorsa gizli', () => {
    expect(labelOrientation('Jaluzi', 30, 40)).toBe('hidden');
  });

  it('kutu etiket satırından dar ise (okunmaz) gizli', () => {
    expect(labelOrientation('Stor', 10, 200)).toBe('hidden');
  });
});

describe('tulLabelTop', () => {
  it('mekaniklerin bittiği hizanın altındaki boş şeridin ortası', () => {
    // Gövde 100..300 (200 yüksek): mekanik bitişi 100 + 200 × 0,66 = 232; şerit 232..300, orta 266.
    expect(tulLabelTop(BODY)).toBeCloseTo(266 - 8);
  });

  it('tül yerleşiminin etiket konumu bu değer, fon üst kenarın altında', () => {
    const [tul, fon] = productLayerPlacements([TUL, { ...mechanicalFon() }], SEGMENTS, RANGES, BODY, 240);

    expect(tul.labelTop).toBe(tulLabelTop(BODY));
    expect(fon.labelTop).toBe(BODY.top + LABEL_TOP_OFFSET);
  });
});

function mechanicalFon() {
  return fon('f', 'left');
}
