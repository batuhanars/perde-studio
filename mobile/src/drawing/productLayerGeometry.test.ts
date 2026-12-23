import { createMechanical, createMechanicalPair, createRustik, emptyPricing } from '@shared/domain/product';
import type { FonLayer, MechanicalLayer, ProductLayer, WidthSegment } from '@shared/domain/types';
import { bodyHeightFactor, mechanicalEndRatio } from '@shared/drawing/mechanicalRows';
import { baseBodyHeight, MECH_SLOT_DP } from '@shared/drawing/windowWidth';
import { layerLabelSvg } from '@shared/documents/sketchLayersSvg';
import { labelRegionPlacement } from '@shared/drawing/layerDetails';
import { RUSTIK_KNOB_RADIUS_DP, RUSTIK_RADIUS_DP, RUSTIK_ROD_WIDTH_DP } from '@shared/drawing/patternGeometry';
import { labelRect, markerRect, productNoteMarkerCenter, rectsOverlap } from '@shared/drawing/noteMarkerGeometry';
import {
  type BodyRect,
  equalSlice,
  fullWidthLabelLayout,
  LABEL_LINE_PITCH_RATIO,
  FON_TIED_BOTTOM_RATIO,
  FON_TIED_WAIST_RATIO,
  fonLabelSpan,
  fonOutline,
  FON_WIDTH_RATIO,
  GATHER_HEIGHT_RATIO,
  fonSpanAtY,
  TUL_TIED_BOTTOM_RATIO,
  TUL_TIED_WAIST_RATIO,
  tulGatherOutlines,
  LABEL_TOP_OFFSET,
  CANVAS_LABEL_SEPARATOR,
  LABEL_HEIGHT_DP,
  labelLength,
  labelFits,
  labelOrientation,
  MECHANICAL_BOTTOM_GAP_DP,
  MECHANICAL_PANE_GAP_DP,
  mechanicalBox,
  mechanicalExtent,
  MECHANICAL_MIN_HEIGHT_RATIO,
  PDF_MEASURE_SCALE,
  productCanvasLabel,
  productCanvasMeasure,
  productLayerPlacements,
  rustikCenters,
  rustikLine,
  rustikBandBottom,
  rustikRowPitch,
  rustikLabel,
  type SegmentRange,
  tulLabelTop,
} from '@shared/drawing/productLayerGeometry';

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

const NO_WIN = { widthSegments: [], leftHeight: null, rightHeight: null, productLayers: [] };

const SEGMENTS = [segment('a', 'wall'), segment('b', 'glass'), segment('c', 'glass'), segment('d', 'wall')];

const TUL: ProductLayer = { id: 'tul', type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, pricing: emptyPricing(), width: null, height: null, note: null };

function fon(id: string, side: FonLayer['side'], width: FonLayer['width'] = null): FonLayer {
  return { id, type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null }, pricing: emptyPricing(), side, width, height: null, note: null };
}

function mechanical(id: string, type: MechanicalLayer['type'], segmentId: string | null = null): MechanicalLayer {
  return { ...createMechanical(type, segmentId), id };
}

describe('fon sabit model (Revize AP)', () => {
  const widthOf = (fonWidth: FonLayer['width'], total: number | null) => {
    const placements = productLayerPlacements([fon('f', 'left', fonWidth)], SEGMENTS, RANGES, BODY, total);
    return placements.find((placement) => placement.type === 'fon')!.width;
  };

  it('genişlik gövdenin yüzde 25 kadarıdır', () => {
    expect(FON_WIDTH_RATIO).toBe(0.25);
    expect(widthOf(80, 245)).toBeCloseTo(400 * 0.25);
  });

  it('aynı fon genişliği iki farklı pencere toplamında aynı panel genişliğini verir', () => {
    expect(widthOf(80, 245)).toBe(widthOf(80, 427));
  });

  it('ölçüsüz, 60 ve 300 cm fon aynı genişliği verir; toplam bilinmese de değişmez', () => {
    const expected = 400 * FON_WIDTH_RATIO;
    expect(widthOf(null, 240)).toBeCloseTo(expected);
    expect(widthOf(60, 240)).toBeCloseTo(expected);
    expect(widthOf(300, 240)).toBeCloseTo(expected);
    expect(widthOf(60, null)).toBeCloseTo(expected);
    expect(widthOf(60, 0)).toBeCloseTo(expected);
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
  it('çizim sırası: tül → mekanikler → fon, listedeki sıradan bağımsız (§3i-E3/1)', () => {
    const result = productLayerPlacements(
      [mechanical('m', 'stor'), fon('f', 'left'), TUL],
      SEGMENTS,
      RANGES,
      BODY,
      240
    );

    expect(result.map((placement) => placement.id)).toEqual(['tul', 'm', 'f']);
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

    expect(left).toMatchObject({ x: 0, width: 100, height: 200 }); // sabit 0,25 × 400
    expect(right.x + right.width).toBe(400);
    expect(right.width).toBeCloseTo(100); // 96 cm girilse de sabit: 0,25 × 400 (Revize AP)
  });

  it('bilinmeyen fon genişliği de 0,25 (sabit model)', () => {
    const [panel] = productLayerPlacements([fon('f', 'left')], SEGMENTS, RANGES, BODY, null);

    expect(panel.width).toBe(100);
  });

  it('rustik ürünü: şekil çizmez, gövdenin tamamı kutusunda en üstte (noktalar pencere üst köşelerinde, B-d); etiket gizli', () => {
    const placements = productLayerPlacements([createRustik(), fon('f', 'left', 60)], SEGMENTS, RANGES, BODY, 240);
    const rustik = placements.find((placement) => placement.type === 'rustik')!;

    expect(placements[placements.length - 1]).toBe(rustik); // fonun ÜSTÜNE çizilir
    expect(rustik).toMatchObject({ x: BODY.left, y: BODY.top, width: BODY.right - BODY.left, labelWidth: 0 });
    const [leftDot, rightDot] = rustikCenters(rustik, 6);
    expect(leftDot.x).toBe(BODY.left + 6);
    expect(rightDot.x).toBe(BODY.right - 6);
  });

  it('mekanikler cam aralığında eşit dilimde; %6 yan boşluk, %6 üst, %60 yükseklik (§3g-3); soldan sağa sıra', () => {
    const result = productLayerPlacements(
      [mechanical('s1', 'stor'), mechanical('s2', 'stor'), mechanical('s3', 'stor')],
      SEGMENTS,
      RANGES,
      BODY,
      240
    );

    // Aynı tür = tek satır (§3g-5): alan 50..350, üç dilim 100'er dp; gövde yüksekliği 200.
    expect(result.map((placement) => placement.id)).toEqual(['s1', 's2', 's3']);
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

describe('productLayerPlacements — tür başına satır (§3g-5)', () => {
  // r ≥ 2 satırda gövde H0 × bodyHeightFactor(r): H0 = 200 için gövde yüksekliği verilir.
  const H0 = 200;
  const bodyFor = (rows: number): BodyRect => ({ left: 0, top: 100, right: 400, bottom: 100 + H0 * bodyHeightFactor(rows) });

  it('Stor, Jaluzi, Stor: üstte iki stor yan yana (yarım alan), altta jaluzi tam cam aralığında', () => {
    const body = bodyFor(2);
    const result = productLayerPlacements(
      [mechanical('s1', 'stor'), mechanical('j', 'jaluzi'), mechanical('s2', 'stor')],
      SEGMENTS,
      RANGES,
      body,
      240
    );
    const byId = Object.fromEntries(result.map((placement) => [placement.id, placement]));

    // Alan 50..350 (300): iki stor 150'şer dilim, jaluzi 300'lük tek dilim; yan boşluk %6.
    expect(byId.s1.x).toBeCloseTo(50 + 9);
    expect(byId.s1.width).toBeCloseTo(150 - 18);
    expect(byId.s2.x).toBeCloseTo(200 + 9);
    expect(byId.j.x).toBeCloseTo(50 + 18);
    expect(byId.j.width).toBeCloseTo(300 - 36);

    // Dikey: üst %6 H0, satır %36 H0, aralık %4 H0.
    expect(byId.s1.y).toBeCloseTo(100 + 0.06 * H0);
    expect(byId.s1.y).toBe(byId.s2.y);
    expect(byId.s1.height).toBeCloseTo(0.36 * H0);
    expect(byId.j.y).toBeCloseTo(100 + (0.06 + 0.4) * H0);
    expect(byId.j.height).toBeCloseTo(0.36 * H0);
    // Satırlar çakışmaz.
    expect(byId.j.y).toBeGreaterThanOrEqual(byId.s1.y + byId.s1.height);
  });

  it('üç tür: üç satır, hiçbiri gövdeden taşmaz, altta tül şeridi kalır', () => {
    const body = bodyFor(3);
    const result = productLayerPlacements(
      [mechanical('s', 'stor'), mechanical('j', 'jaluzi'), mechanical('p', 'plise')],
      SEGMENTS,
      RANGES,
      body,
      240
    );

    expect(result.map((placement) => placement.y)).toEqual([...result.map((placement) => placement.y)].sort((a, b) => a - b));
    const last = result[2];
    expect(body.bottom - (last.y + last.height)).toBeCloseTo(0.34 * H0);
  });

  it('tül etiketi son satırın altındaki şeridin ortasında', () => {
    const body = bodyFor(2);
    const [tul, , lastRow] = productLayerPlacements(
      [TUL, mechanical('s', 'stor'), mechanical('j', 'jaluzi')],
      SEGMENTS,
      RANGES,
      body,
      240
    ).sort((a, b) => (a.type === 'tul' ? -1 : b.type === 'tul' ? 1 : a.y - b.y));

    const stripTop = lastRow.y + lastRow.height;
    expect(tul.labelTop).toBeCloseTo((stripTop + body.bottom) / 2 - LABEL_HEIGHT_DP / 2);
    expect(tul.labelTop).toBeGreaterThanOrEqual(stripTop);
    expect(tul.labelTop + LABEL_HEIGHT_DP).toBeLessThanOrEqual(body.bottom);
  });

  it('tül ve fon uzayan gövdenin tamamını kaplar', () => {
    const body = bodyFor(2);
    const result = productLayerPlacements(
      [TUL, fon('f', 'left'), mechanical('s', 'stor'), mechanical('j', 'jaluzi')],
      SEGMENTS,
      RANGES,
      body,
      240
    );

    for (const placement of result.filter((item) => item.shape === 'panel')) {
      expect(placement.y).toBe(body.top);
      expect(placement.height).toBe(body.bottom - body.top);
    }
  });

  it('tek satırda (mekanik ya da tek tür) bugünkü yerleşim: %6 üst, %60 yükseklik', () => {
    const [box] = productLayerPlacements([mechanical('s', 'stor')], SEGMENTS, RANGES, BODY, 240);

    expect(box.y).toBeCloseTo(100 + 0.06 * 200);
    expect(box.height).toBeCloseTo(0.6 * 200);
  });
});

describe('en dar ekranda satır kutusu (§3g-5/5)', () => {
  // `windowBox.min` = 270: H0 o taban kutudan türer; cam aralığı en az MECH_SLOT_DP (60) × satırdaki sayı.
  const H0_MIN = baseBodyHeight(270);
  const body: BodyRect = { left: 0, top: 0, right: 3 * MECH_SLOT_DP, bottom: H0_MIN * bodyHeightFactor(2) };
  const segments: WidthSegment[] = [{ id: 'g', sortIndex: 0, kind: 'glass', width: 100, note: null }];
  const ranges: SegmentRange[] = [{ left: 0, width: 3 * MECH_SLOT_DP }];

  it('iki satır: yatay "Jaluzi" ve not işareti her satır kutusuna sığar, etiketle çakışmaz', () => {
    // 3 stor (en kalabalık satır, dilim = MECH_SLOT_DP) + 1 jaluzi (tek dilim).
    const result = productLayerPlacements(
      [mechanical('a', 'stor'), mechanical('b', 'stor'), mechanical('c', 'stor'), mechanical('j', 'jaluzi')],
      segments,
      ranges,
      body,
      240
    );

    for (const box of result) {
      expect(labelOrientation('Jaluzi', box.width, box.height)).toBe('horizontal');
      const label = labelRect(box, 'Jaluzi');
      expect(label).not.toBeNull();
      const marker = markerRect(productNoteMarkerCenter(box, 'Jaluzi'));
      expect(rectsOverlap(marker, label!)).toBe(false);
      expect(marker.top).toBeGreaterThanOrEqual(box.y);
      expect(marker.bottom).toBeLessThanOrEqual(box.y + box.height);
      expect(marker.left).toBeGreaterThanOrEqual(box.x);
      expect(marker.right).toBeLessThanOrEqual(box.x + box.width);
    }
  });
});

describe('fonOutline (Revize AA)', () => {
  const panel = { x: 0, y: 100, width: 100, height: 200 };
  const tiedOptions = { color: null, gather: true, border: null, fringe: null, pompom: null };

  it('toplama kapalı sol fon: üst ve alt genişlik eşit, iç kenar tek parça ve düz', () => {
    const outline = fonOutline({ ...panel, side: 'left' });

    expect(outline.topOuter).toEqual({ x: 0, y: 100 });
    expect(outline.topInner).toEqual({ x: 100, y: 100 });
    expect(outline.bottomOuter).toEqual({ x: 0, y: 300 }); // dış kenar düz iner
    expect(outline.bottomInner).toEqual({ x: 100, y: 300 }); // alt genişlik = üst genişlik
    expect(outline.inner).toHaveLength(1);
    expect(outline.inner[0].control).toEqual({ x: 100, y: 200 });
    for (const y of [100, 150, 200, 250, 300]) expect(fonSpanAtY(outline, y).width).toBeCloseTo(100);
  });

  it('toplama kapalı sağ fon sol fonun aynası (panelin ortasına göre)', () => {
    const left = fonOutline({ ...panel, side: 'left' });
    const right = fonOutline({ ...panel, side: 'right' });
    const mirrorX = (x: number) => panel.x + (panel.x + panel.width) - x;

    expect(right.topOuter).toEqual({ x: mirrorX(left.topOuter.x), y: left.topOuter.y });
    expect(right.bottomInner).toEqual({ x: mirrorX(left.bottomInner.x), y: left.bottomInner.y });
    expect(right.inner[0].control).toEqual({ x: mirrorX(left.inner[0].control.x), y: left.inner[0].control.y });
    expect(right.bottomOuter.x).toBe(100); // dış kenar sağda, düz
  });

  it('toplama açık: iki parça; bağda üst x 0,34, altta 0,72; kontrol noktaları sözleşmedeki yerde', () => {
    const outline = fonOutline({ ...panel, side: 'left', options: tiedOptions });

    expect(outline.inner).toHaveLength(2);
    const [upper, lower] = outline.inner;
    expect(upper.from).toEqual({ x: 100, y: 100 });
    expect(upper.control.x).toBeCloseTo(100);
    expect(upper.control.y).toBeCloseTo(100 + 200 * 0.35);
    expect(upper.to.x).toBeCloseTo(100 * FON_TIED_WAIST_RATIO);
    expect(upper.to.y).toBeCloseTo(100 + 200 * GATHER_HEIGHT_RATIO);
    expect(lower.from).toEqual(upper.to);
    expect(lower.control.x).toBeCloseTo(upper.to.x); // bağ noktasının dikey altında
    expect(lower.control.y).toBeCloseTo(100 + 200 * 0.8);
    expect(lower.to.x).toBeCloseTo(100 * FON_TIED_BOTTOM_RATIO);
    expect(lower.to.y).toBeCloseTo(300);
    expect(outline.bottomInner).toEqual(lower.to);
  });

  it('toplama açık: bağ hizasında genişlik en dar, altta 0,72, dışa taşma yok', () => {
    const outline = fonOutline({ ...panel, side: 'left', options: tiedOptions });
    const waistY = 100 + 200 * GATHER_HEIGHT_RATIO;
    expect(fonSpanAtY(outline, waistY).width).toBeCloseTo(34);
    expect(fonSpanAtY(outline, 300).width).toBeCloseTo(72);
    expect(fonSpanAtY(outline, 100).width).toBeCloseTo(100);
    let narrowest = Infinity;
    for (let y = 100; y <= 300; y += 2) {
      const span = fonSpanAtY(outline, y);
      expect(span.left).toBeGreaterThanOrEqual(0 - 1e-9);
      expect(span.left + span.width).toBeLessThanOrEqual(100 + 1e-9);
      narrowest = Math.min(narrowest, span.width);
    }
    expect(narrowest).toBeGreaterThanOrEqual(34 - 1e-6);
    expect(fonSpanAtY(outline, waistY).width).toBeLessThanOrEqual(narrowest + 1e-6);
  });

  it('toplama açık sağ fon aynalı', () => {
    const left = fonOutline({ ...panel, side: 'left', options: tiedOptions });
    const right = fonOutline({ ...panel, side: 'right', options: tiedOptions });
    const mirrorX = (x: number) => 100 - x;
    left.inner.forEach((piece, index) => {
      expect(right.inner[index].to.x).toBeCloseTo(mirrorX(piece.to.x));
      expect(right.inner[index].control.x).toBeCloseTo(mirrorX(piece.control.x));
      expect(right.inner[index].to.y).toBeCloseTo(piece.to.y);
    });
  });
});

describe('rustik başlık, çubuk ve etiket (Teslim AZ)', () => {
  const K = RUSTIK_KNOB_RADIUS_DP;
  const lined = (width: number, rustikLength?: string) => ({ x: 0, y: 100, width, rustikRow: 0, rustikLined: true, ...(rustikLength === undefined ? {} : { rustikLength }) });

  it('çubuk uçları başlık merkezleri; başlık gövde kenarında kesilmez (merkez kenardan ≥ yarıçap)', () => {
    const rod = rustikLine(lined(400), K)!;
    const [a, b] = rustikCenters(lined(400), K);
    expect(rod).toEqual({ p1: a, p2: b });
    expect(a.x).toBeGreaterThanOrEqual(K);
    expect(400 - b.x).toBeGreaterThanOrEqual(K);
    expect(a.y - 100).toBeGreaterThanOrEqual(K);
  });

  it('sabitler: çubuk 1,2 × yarıçap, başlık 1,5 × yarıçap', () => {
    expect(RUSTIK_ROD_WIDTH_DP).toBeCloseTo(RUSTIK_RADIUS_DP * 1.2);
    expect(K).toBeCloseTo(RUSTIK_RADIUS_DP * 1.5);
  });

  it('etiket metni: 240 -> "RUSTİK 240"; boş -> "RUSTİK ?"; dar çubuk -> "RUSTİK"; çok dar -> yok; atanmamışta yok', () => {
    expect(rustikLabel(lined(400, '240'), K)!.text).toBe('RUSTİK 240');
    expect(rustikLabel(lined(400, '?'), K)!.text).toBe('RUSTİK ?');
    const narrowFull = labelLength('RUSTİK 240') - 1 + 2 * K;
    expect(rustikLabel(lined(narrowFull, '240'), K)!.text).toBe('RUSTİK');
    expect(rustikLabel(lined(2 * K + 10, '240'), K)).toBeNull();
    expect(rustikLabel({ x: 0, y: 100, width: 400, rustikRow: 0, rustikLined: false, rustikLength: '240' }, K)).toBeNull();
  });

  it('etiket çubuğun hemen altında, sola hizalı (AZ2); alt kat başlığı üst katın etiketine binmez', () => {
    const upper = rustikLabel(lined(400, '240'), K)!;
    expect(upper.left).toBe(0); // placement.x = sol başlığın sol kenarı
    expect(upper.right).toBeCloseTo(labelLength('RUSTİK 240'));
    expect(upper.top).toBe(100 + K + K);
    const [lowerKnob] = rustikCenters({ x: 0, y: 100, width: 400, rustikRow: 1 }, K);
    expect(lowerKnob.y - K).toBeGreaterThanOrEqual(upper.bottom);
  });

  it('productLayerPlacements rustik uzunluğunu taşır: ölçü yoksa "?"', () => {
    const placements = productLayerPlacements([createRustik()], SEGMENTS, RANGES, BODY, 240);
    expect(placements[0].rustikLength).toBe('?');
    const measured = productLayerPlacements([{ ...createRustik(), width: 240 }], SEGMENTS, RANGES, BODY, 240);
    expect(measured[0].rustikLength).toBe('240');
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
    expect(tulLabelTop(BODY, 1)).toBeCloseTo(266 - 8);
  });

  it('iki satırda son satırın altındaki şeritte (§3g-5/4)', () => {
    const body = { left: 0, top: 100, right: 400, bottom: 100 + 200 * bodyHeightFactor(2) };
    // H0 = 200: son satır bitişi 100 + 200 × (0,06 + 0,40 + 0,36) = 264; şerit 264..332, orta 298.
    expect(tulLabelTop(body, 2)).toBeCloseTo(298 - 8);
  });

  it('tül ve fon etiketi aynı dikey hizada: ikisi de tül şeridinde (§3i-E3/3)', () => {
    const [tul, fon] = productLayerPlacements([TUL, { ...mechanicalFon() }], SEGMENTS, RANGES, BODY, 240);

    expect(tul.labelTop).toBe(tulLabelTop(BODY));
    expect(fon.labelTop).toBe(tulLabelTop(BODY));
  });
});

function mechanicalFon() {
  return fon('f', 'left');
}

describe('productLayerPlacements — mekanik cama bağlı (§3i-E2)', () => {
  // SEGMENTS: a(duvar 0-50) · b(cam 50-150) · c(cam 150-350) · d(duvar 350-400)
  const place = (layers: MechanicalLayer[]) => productLayerPlacements(layers, SEGMENTS, RANGES, BODY, 240);
  const within = (box: { x: number; width: number }, left: number, right: number) => {
    expect(box.x).toBeGreaterThanOrEqual(left);
    expect(box.x + box.width).toBeLessThanOrEqual(right);
  };

  it('farklı camlardaki aynı tür mekanikler tek satırda, her biri kendi camında', () => {
    const [m1, m2] = place([mechanical('m1', 'stor', 'b'), mechanical('m2', 'stor', 'c')]);
    expect(m1.y).toBe(m2.y);
    expect(m1.height).toBe(m2.height);
    within(m1, 50, 150);
    within(m2, 150, 350);
  });

  it('aynı camdaki mekanikler o camı eşit böler', () => {
    const [m1, m2] = place([mechanical('m1', 'stor', 'c'), mechanical('m2', 'stor', 'c')]);
    within(m1, 150, 250);
    within(m2, 250, 350);
    expect(m1.width).toBeCloseTo(m2.width);
  });

  it('D·C·D·C örneği: Stor→Cam 1, Jaluzi→Cam 2, Stor→Cam 2', () => {
    const [s1, j1, s2] = place([mechanical('s1', 'stor', 'b'), mechanical('j1', 'jaluzi', 'c'), mechanical('s2', 'stor', 'c')]);
    // 1. satır (stor, cam): Stor 1 Cam 1'de, Stor 2 Cam 2'de; 2. satır (jaluzi, cam): Jaluzi Cam 2'de.
    expect(s1.y).toBe(s2.y);
    expect(j1.y).toBeGreaterThan(s1.y);
    within(s1, 50, 150);
    within(s2, 150, 350);
    within(j1, 150, 350);
  });

  it('cam yokken (null) mekanikler gövdeyi eşit böler', () => {
    const [a, b] = productLayerPlacements([mechanical('a', 'stor'), mechanical('b', 'stor')], [], [], BODY, 100);
    within(a, BODY.left, (BODY.left + BODY.right) / 2);
    within(b, (BODY.left + BODY.right) / 2, BODY.right);
    expect(a.width).toBeCloseTo(b.width);
  });
});

describe('fon etiketi yerleşimi (§3i-E3/3)', () => {
  const edge = (outline: ReturnType<typeof fonOutline>) => outline;

  it('fonSpanAtY: toplama kapalıyken her hizada tam genişlik; açıkken bağda daralıp altta genişler', () => {
    const flat = edge(fonOutline({ x: 0, y: 100, width: 100, height: 200, side: 'left' }));
    for (let y = 100; y <= 300; y += 25) expect(fonSpanAtY(flat, y).width).toBeCloseTo(100);
    const tied = fonOutline({ x: 0, y: 100, width: 100, height: 200, side: 'left', options: { color: null, gather: true, border: null, fringe: null, pompom: null } });
    expect(fonSpanAtY(tied, 100).width).toBeCloseTo(100);
    expect(fonSpanAtY(tied, 224).width).toBeCloseTo(34);
    expect(fonSpanAtY(tied, 300).width).toBeCloseTo(72);
  });

  it('fonSpanAtY: sağ fon aynalı, aralık gövdenin sağ kenarında biter', () => {
    const outline = fonOutline({ x: 300, y: 100, width: 100, height: 200, side: 'right', options: { color: null, gather: true, border: null, fringe: null, pompom: null } });
    const span = fonSpanAtY(outline, 224);
    expect(span.left + span.width).toBeCloseTo(400);
    expect(span.left).toBeGreaterThan(300);
  });

  it('etiket fonun etiket hizasındaki genişliğin ortasında; yolun kendi geometrisinden', () => {
    const [fonPlacement] = productLayerPlacements([fon('f', 'left', 100)], SEGMENTS, RANGES, BODY, 200);
    const span = fonSpanAtY(fonOutline(fonPlacement), fonPlacement.labelTop + LABEL_HEIGHT_DP);
    expect(fonPlacement.labelX).toBeCloseTo(span.left);
    expect(fonPlacement.labelWidth).toBeCloseTo(span.width);
    // Toplama kapalı fon düz iner: etiket hizasında tam genişlik.
    expect(fonPlacement.labelWidth).toBeCloseTo(fonPlacement.width);
  });

  it('bağlı fonda etiket alanı gerçek şekilden (options geçer): düz fondan dar olabilir, fonun içinde kalır', () => {
    const tied: FonLayer = { ...fon('f', 'left', 100), options: { color: null, gather: true, border: null, fringe: null, pompom: null } };
    const [placement] = productLayerPlacements([TUL, tied], SEGMENTS, RANGES, BODY, 200).filter((p) => p.type === 'fon');
    const outline = fonOutline(placement);
    const span = fonLabelSpan(placement, placement.labelTop);
    expect(placement.labelX).toBeCloseTo(span.left);
    expect(placement.labelWidth).toBeCloseTo(span.width);
    expect(placement.labelX).toBeGreaterThanOrEqual(outline.topOuter.x - 1e-9);
    expect(placement.labelX + placement.labelWidth).toBeLessThanOrEqual(outline.topInner.x + 1e-9);
  });

  it('fon etiketi gövde altından taşmaz: taşacaksa gizlenir (tül yokken dar şerit)', () => {
    const ownedFon: FonLayer = fon('f', 'left', 100);
    const jaluzi = { ...mechanical('j', 'jaluzi'), height: 200 };
    const win = { leftHeight: 200, rightHeight: 200 };
    for (const layers of [[jaluzi, ownedFon], [TUL, jaluzi, ownedFon], [ownedFon]]) {
      const placement = productLayerPlacements(layers, SEGMENTS, RANGES, BODY, 200, win).find((p) => p.type === 'fon')!;
      if (placement.labelHidden !== true) expect(placement.labelTop + LABEL_HEIGHT_DP).toBeLessThanOrEqual(BODY.bottom + 1e-9);
    }
    // Tülsüz, ölçülü jaluzi kutusu gövde altına 8 dp kalana kadar iner: etiket sığmaz.
    const noTul = productLayerPlacements([jaluzi, ownedFon], SEGMENTS, RANGES, BODY, 200, win).find((p) => p.type === 'fon')!;
    expect(noTul.labelHidden).toBe(true);
  });

  it('sağ fon etiketi fonun içinde (sağ kenara yaslı)', () => {
    const [fonPlacement] = productLayerPlacements([fon('f', 'right', 100)], SEGMENTS, RANGES, BODY, 200);
    expect(fonPlacement.labelX).toBeGreaterThanOrEqual(fonPlacement.x);
    expect(fonPlacement.labelX + fonPlacement.labelWidth).toBeCloseTo(fonPlacement.x + fonPlacement.width);
  });

  it('dar fonda etiket sığmaz → labelFits false (gizli)', () => {
    const narrow = { left: 0, top: 100, right: 100, bottom: 300 };
    const [fonPlacement] = productLayerPlacements([fon('f', 'left', 5)], SEGMENTS, RANGES, narrow, 400);
    expect(labelFits('Fon', fonPlacement.labelWidth)).toBe(false);
  });

  it('en dar ekran (windowBox.min 270) ve fon oranı 0,5: iki fon ve tül etiketi birbirine değmez', () => {
    for (const width of [150, 200, 270, 400, 510]) {
      const body = { left: 0, top: 100, right: width, bottom: 300 };
      const placements = productLayerPlacements(
        [TUL, fon('fl', 'left', 1000), fon('fr', 'right', 1000)],
        SEGMENTS,
        [{ left: 0, width: width / 3 }, { left: width / 3, width: width / 3 }, { left: (2 * width) / 3, width: width / 3 }],
        body,
        100
      );
      const names: Record<string, string> = { tul: 'Tül', fl: 'Fon', fr: 'Fon' };
      const rects = placements
        .map((placement) => ({ id: placement.id, rect: labelRect(placement, names[placement.id]) }))
        .filter((entry) => entry.rect !== null);
      for (let a = 0; a < rects.length; a += 1) {
        for (let b = a + 1; b < rects.length; b += 1) {
          expect(rectsOverlap(rects[a].rect!, rects[b].rect!)).toBe(false);
        }
      }
      // Tül etiketi her genişlikte görünür (sınama boş geçmesin).
      expect(rects.some((entry) => entry.id === 'tul')).toBe(true);
    }
  });

  it('270 genişlikte iki fon etiketi de görünür', () => {
    const body = { left: 0, top: 100, right: 270, bottom: 300 };
    const placements = productLayerPlacements([TUL, fon('fl', 'left', 1000), fon('fr', 'right', 1000)], SEGMENTS, RANGES, body, 100);
    for (const id of ['fl', 'fr']) {
      const placement = placements.find((candidate) => candidate.id === id)!;
      expect(labelFits('Fon', placement.labelWidth)).toBe(true);
    }
  });
});

describe('tek camlı pencerede mekanik yerleşimi (§3j/5)', () => {
  it('tek camda iki stor: tek satır, camı iki eşit dilim, eklenme sırasıyla', () => {
    const result = productLayerPlacements(
      [mechanical('a', 'stor', 'g1'), mechanical('b', 'stor', 'g1')],
      [{ id: 'g1', sortIndex: 0, kind: 'glass', width: 100, note: null }],
      [{ left: 0, width: 400 }],
      BODY,
      100
    );
    const [first, second] = result;
    expect(first.y).toBeCloseTo(second.y);
    expect(first.height).toBeCloseTo(120); // tek satır: H0 × 0,6
    expect(second.x).toBeGreaterThan(first.x + first.width - 1);
    expect(first.width).toBeCloseTo(second.width);
    expect(second.x + second.width).toBeLessThanOrEqual(BODY.right);
  });
});

describe('tam genişlikli etiket sütunu (Fiyat contract §10 S2)', () => {
  const guneslik = (id: string): ProductLayer => ({ id, type: 'guneslik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null }, pricing: emptyPricing(), width: null, height: null, note: null });
  const place = (layers: ProductLayer[], body: BodyRect = BODY) =>
    productLayerPlacements(layers, SEGMENTS, RANGES, body, 400);

  it('tek tül ve tek güneşlik bugünkü yerinde (regresyon yok)', () => {
    expect(place([TUL])[0].labelTop).toBe(tulLabelTop(BODY, 0));
    expect(place([guneslik('g1')])[0].labelTop).toBe(tulLabelTop(BODY, 0));
    expect(fullWidthLabelLayout(BODY, 0, 1).tops).toEqual([tulLabelTop(BODY, 0)]);
  });

  it('tül + 2 güneşlik: üç ayrı, üst üste binmeyen satır; tül önce, sütun bugünkü satırın etrafında', () => {
    const placements = place([guneslik('g1'), TUL, guneslik('g2')]);
    const byId = (id: string) => placements.find((p) => p.id === id)!;
    const tops = [byId('tul'), byId('g1'), byId('g2')].map((p) => p.labelTop);
    expect(new Set(tops).size).toBe(3);
    expect(tops[1] - tops[0]).toBeCloseTo(LABEL_HEIGHT_DP * LABEL_LINE_PITCH_RATIO);
    expect(tops[2] - tops[1]).toBeGreaterThanOrEqual(LABEL_HEIGHT_DP);
    // Sütunun ortası tek etiketin bugünkü satır ortası
    const centre = (tops[0] + tops[2] + LABEL_HEIGHT_DP) / 2;
    expect(centre).toBeCloseTo(tulLabelTop(BODY, 0) + LABEL_HEIGHT_DP / 2);
  });

  it('etiket kutuları çakışmaz, işaretler ayrı noktalarda ve etiket metnine binmez', () => {
    const all = place([TUL, guneslik('g1'), guneslik('g2')]);
    const placements = ['tul', 'g1', 'g2'].map((id) => all.find((p) => p.id === id)!);
    const labels = ['Tül', 'Güneşlik 1', 'Güneşlik 2'];
    const rects = placements.map((p, i) => labelRect(p, labels[i])!);
    const markers = placements.map((p, i) => markerRect(productNoteMarkerCenter(p, labels[i])));
    for (let i = 0; i < 3; i += 1) {
      for (let j = i + 1; j < 3; j += 1) {
        expect(rectsOverlap(rects[i], rects[j])).toBe(false);
        expect(rectsOverlap(markers[i], markers[j])).toBe(false);
      }
      for (let j = 0; j < 3; j += 1) expect(rectsOverlap(markers[i], rects[j])).toBe(false);
    }
  });

  const stripOf = (body: BodyRect, rows: number) =>
    ({ top: body.top + ((body.bottom - body.top) / bodyHeightFactor(rows)) * mechanicalEndRatio(rows), bottom: body.bottom });

  it('sütun yalnız mekanik bitiş hizası ile gövde altı arasına girer (C4-d)', () => {
    for (const rows of [0, 1, 2, 3]) {
      const body: BodyRect = { left: 0, top: 0, right: 400, bottom: 300 * bodyHeightFactor(rows) };
      const strip = stripOf(body, rows);
      for (const count of [1, 2, 3, 4]) {
        const layout = fullWidthLabelLayout(body, rows, count);
        for (let i = 0; i < layout.visibleCount; i += 1) {
          expect(layout.tops[i]).toBeGreaterThanOrEqual(strip.top - 1e-9);
          expect(layout.tops[i] + LABEL_HEIGHT_DP).toBeLessThanOrEqual(strip.bottom + 1e-9);
        }
      }
    }
  });

  it('1 mekanik satırlı pencerede 4 etiket: hiçbiri mekanik kutunun alt kenarının üstüne çıkmaz', () => {
    const rows = 1;
    const jaluzi = mechanical('j', 'jaluzi');
    const placements = productLayerPlacements([TUL, guneslik('g1'), guneslik('g2'), guneslik('g3'), jaluzi], SEGMENTS, RANGES, BODY, 400);
    const box = placements.find((p) => p.id === 'j')!;
    for (const p of placements.filter((q) => q.shape === 'panel' && !q.labelHidden)) {
      expect(p.labelTop).toBeGreaterThanOrEqual(box.y + box.height - 1e-9);
    }
    expect(rows).toBe(1);
  });

  it('şerit dar: önce ölçü düşer (yalnız ad, sıkı aralık), sonra sığmayan satırlar gizlenir', () => {
    // Şerit yüksekliği ~ 2 satır (ölçülü aralıkla 1 satır).
    const body: BodyRect = { left: 0, top: 0, right: 400, bottom: LABEL_HEIGHT_DP * 2 / 0.34 };
    const two = fullWidthLabelLayout(body, 0, 2);
    expect(two.nameOnly).toBe(true);
    expect(two.visibleCount).toBe(2);
    const four = fullWidthLabelLayout(body, 0, 4);
    expect(four.nameOnly).toBe(true);
    expect(four.visibleCount).toBe(2);
    const placements = productLayerPlacements([TUL, guneslik('g1'), guneslik('g2'), guneslik('g3')], SEGMENTS, RANGES, body, 400);
    const hidden = placements.filter((p) => p.labelHidden).map((p) => p.id);
    expect(hidden).toEqual(['g2', 'g3']);
    expect(productCanvasLabel(placements.find((p) => p.id === 'g3')!, 'Güneşlik 3', '1 × 1').text).toBe('');
    expect(productCanvasLabel(placements.find((p) => p.id === 'tul')!, 'Tül', '1 × 1').measure).toBeNull();
  });
});

describe('tuvalde perde ölçüsü (Küçük Tur T1)', () => {
  const sized = (layer: ProductLayer, width: number | null, height: number | null): ProductLayer =>
    ({ ...layer, width, height }) as ProductLayer;
  const guneslik: ProductLayer = { id: 'g', type: 'guneslik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null }, pricing: emptyPricing(), width: null, height: null, note: null };

  it('productCanvasMeasure: dört ürün tipi, null kombinasyonları, virgül', () => {
    expect(productCanvasMeasure(sized(mechanical('s', 'stor'), 120, 150), NO_WIN)).toBe('120 × 150');
    expect(productCanvasMeasure(sized(TUL, 300, null), NO_WIN)).toBe('300 × ?');
    expect(productCanvasMeasure(sized(guneslik, null, 95), NO_WIN)).toBe('? × 95');
    expect(productCanvasMeasure(sized(fon('f', 'left'), 140.5, 260), NO_WIN)).toBe('140,5 × 260');
    expect(productCanvasMeasure(sized(mechanical('j', 'jaluzi'), null, null), NO_WIN)).toBeNull();
    expect(productCanvasMeasure(createRustik(), { ...NO_WIN, widthSegments: [{ ...segment('a', 'wall'), width: 100 }] })).toBeNull(); // rustik tuvalde yazısız
  });

  it('tülde geçerli ölçü yazılır (B-c): genişlik pencere toplamı, yükseklik yalnız sol = sağ iken', () => {
    const win = { widthSegments: [{ ...segment('a', 'wall'), width: 100 }, { ...segment('b', 'glass'), width: 264 }], leftHeight: 250, rightHeight: 250, productLayers: [] };
    expect(productCanvasMeasure(TUL, NO_WIN)).toBeNull();
    expect(productCanvasMeasure(sized(TUL, null, 240), NO_WIN)).toBe('? × 240');
    expect(productCanvasMeasure(TUL, win)).toBe('364 × 250');
    expect(productCanvasMeasure(TUL, { ...win, rightHeight: 251 })).toBe('364 × ?');
    expect(productCanvasMeasure(sized(TUL, 300, 245), win)).toBe('300 × 245');
  });

  it('panelde sığıyorsa ad + ölçü, sığmıyorsa yalnız ad', () => {
    const [tul] = productLayerPlacements([TUL], SEGMENTS, RANGES, BODY, 400);
    const full = productCanvasLabel(tul, 'Tül', '300 × ?');
    expect(full).toEqual({ name: 'Tül', measure: '300 × ?', text: 'Tül · 300 × ?' });
    expect(labelFits(full.text, tul.labelWidth)).toBe(true);

    // Tek satıra sığmıyor ama iki satıra sığıyorsa ve alt yer varsa iki satır (Revize T4).
    const stacked = productCanvasLabel({ ...tul, labelWidth: 60, labelRoom: 40 }, 'Tül', '300 × ?');
    expect(stacked).toEqual({ name: 'Tül', measure: '300 × ?', text: '300 × ?', stacked: true });
    // Alt yer iki satıra yetmezse ya da ölçü genişliğe sığmazsa yalnız ad.
    expect(productCanvasLabel({ ...tul, labelWidth: 60, labelRoom: 20 }, 'Tül', '300 × ?')).toEqual({ name: 'Tül', measure: null, text: 'Tül' });
    expect(productCanvasLabel({ ...tul, labelWidth: 30, labelRoom: 40 }, 'Tül', '300 × ?')).toEqual({ name: 'Tül', measure: null, text: 'Tül' });
  });

  it('kutuda etiket kararı (Revize T4): tek satır, iki satır, dikey, yalnız ad; kısmi ölçü `120 × ?`; boş ölçü', () => {
    const [box] = productLayerPlacements([mechanical('s', 'stor')], SEGMENTS, RANGES, BODY, 400);
    const at = (width: number, height: number) => ({ ...box, width, height });
    // Geniş kutu: tek satır.
    expect(productCanvasLabel(at(300, 80), 'Stor', '120 × 200')).toEqual({ name: 'Stor', measure: '120 × 200', text: 'Stor · 120 × 200' });
    // Tek satıra sığmaz, iki satıra sığar (genişlik 80, yükseklik >= 6 + 32): iki satır, dikeyden önce.
    const two = productCanvasLabel(at(80, 80), 'Stor', '120 × 200');
    expect(two).toEqual({ name: 'Stor', measure: '120 × 200', text: '120 × 200', stacked: true });
    // Dar ve uzun: iki satır da sığmaz (genişlik 40), dikey tek satır.
    const vertical = productCanvasLabel(at(40, 200), 'Stor', '120 × 200');
    expect(vertical).toEqual({ name: 'Stor', measure: '120 × 200', text: 'Stor · 120 × 200' });
    expect(labelOrientation(vertical.text, 40, 200)).toBe('vertical');
    // Çok küçük kutu: ölçü düşer.
    expect(productCanvasLabel(at(40, 30), 'Stor', '120 × 200')).toEqual({ name: 'Stor', measure: null, text: 'Stor' });
    // Kısmi ölçü aynen taşınır, ölçü yoksa yalnız ad.
    expect(productCanvasLabel(at(80, 80), 'Stor', '120 × ?').measure).toBe('120 × ?');
    expect(productCanvasLabel(at(80, 80), 'Stor', null)).toEqual({ name: 'Stor', measure: null, text: 'Stor' });
  });

  it('PDF seçeneği (Revize U3): normal boyda sığmayan iki satır küçültülmüş ölçüyle sığar; tuval aynı kutuda yalnız ad', () => {
    const [box] = productLayerPlacements([mechanical('s', 'stor')], SEGMENTS, RANGES, BODY, 400);
    const at = (width: number, height: number) => ({ ...box, width, height });
    const options = { shrunkMeasureScale: PDF_MEASURE_SCALE };
    // 65 dp, 60 yükseklik (dikey de sığmaz): normal iki satır 76 ister (sığmaz), küçültülmüş 58 ister (sığar).
    expect(productCanvasLabel(at(65, 60), 'Stor', '100 × 200')).toEqual({ name: 'Stor', measure: null, text: 'Stor' });
    expect(productCanvasLabel(at(65, 60), 'Stor', '100 × 200', options)).toMatchObject({ measure: '100 × 200', stacked: true, measureScale: PDF_MEASURE_SCALE });
    // Normal boyda sığan etiket küçültülmez; küçültülmüş de sığmıyorsa ölçü düşer.
    expect(productCanvasLabel(at(80, 80), 'Stor', '100 × 200', options).measureScale).toBeUndefined();
    expect(productCanvasLabel(at(40, 30), 'Stor', '100 × 200', options).measure).toBeNull();
  });

  it('iki satır dikey (Revize AV1): tek satır dikey sığmayan dar kutuda ölçü düşmez; sığan tek satır dikey aynen kalır', () => {
    const [box] = productLayerPlacements([mechanical('s', 'plise')], SEGMENTS, RANGES, BODY, 400);
    const at = (width: number, height: number) => ({ ...box, width, height });
    const measure = '49,5 × 83,5';
    const single = labelLength(`Plise${CANVAS_LABEL_SEPARATOR}${measure}`);
    const widest = labelLength(measure);
    // Eski kod: yükseklik tek satır dikeye yetmiyor (< single) ve iki satır yatay genişlik yetmiyor -> yalnız ad.
    const height = Math.floor((single + widest) / 2);
    expect(height).toBeLessThan(single);
    expect(height).toBeGreaterThanOrEqual(widest);
    const narrow = productCanvasLabel(at(2 * LABEL_HEIGHT_DP, height), 'Plise', measure);
    expect(narrow).toEqual({ name: 'Plise', measure, text: measure, stacked: true, vertical: true });
    // Tek satır dikey sığıyorsa görünüm aynen: tek satır, `vertical`/`stacked` yok.
    const keep = productCanvasLabel(at(2 * LABEL_HEIGHT_DP, single), 'Plise', measure);
    expect(keep).toEqual({ name: 'Plise', measure, text: `Plise${CANVAS_LABEL_SEPARATOR}${measure}` });
    // İki satır dikey de sığmıyor: kalınlık (genişlik < 2 satır) ya da uzun satır (yükseklik < ölçü) -> yalnız ad.
    expect(productCanvasLabel(at(2 * LABEL_HEIGHT_DP - 1, height), 'Plise', measure)).toEqual({ name: 'Plise', measure: null, text: 'Plise' });
    expect(productCanvasLabel(at(2 * LABEL_HEIGHT_DP, widest - 1), 'Plise', measure).measure).toBeNull();
    // PDF: normal boyda uzun satır sığmaz, küçültülmüş ölçüyle iki satır dikey sığar; tuval aynı kutuda yalnız ad.
    const options = { shrunkMeasureScale: PDF_MEASURE_SCALE };
    const tight = widest - 4;
    expect(productCanvasLabel(at(2 * LABEL_HEIGHT_DP, tight), 'Plise', measure).measure).toBeNull();
    expect(productCanvasLabel(at(2 * LABEL_HEIGHT_DP, tight), 'Plise', measure, options)).toMatchObject({ stacked: true, vertical: true, measureScale: PDF_MEASURE_SCALE });
    // Not işareti ve etiket dikdörtgeni yeni kutuyu kullanır: 2 satır kalınlığında dikey dikdörtgen, işaret ona binmez.
    const rect = labelRect(at(2 * LABEL_HEIGHT_DP, height), narrow.text, undefined, 2, true)!;
    expect(rect.right - rect.left).toBe(2 * LABEL_HEIGHT_DP);
    expect(rect.bottom - rect.top).toBe(widest);
    const center = productNoteMarkerCenter(at(2 * LABEL_HEIGHT_DP, height), narrow.text, undefined, 2, true);
    expect(rectsOverlap(markerRect(center), rect)).toBe(false);
  });

  it('iki satır dikey PDF çizimi (Revize AV1): iki `text`, ikisi de −90° dönmüş', () => {
    const [box] = productLayerPlacements([mechanical('s', 'plise')], SEGMENTS, RANGES, BODY, 400);
    const placement = { ...box, width: 2 * LABEL_HEIGHT_DP, height: 100 };
    const label = productCanvasLabel(placement, 'Plise', '49,5 × 83,5');
    expect(label.vertical).toBe(true);
    const svg = layerLabelSvg(placement, label, { originX: 0, originY: 0, scale: 1, bodyBottom: 400, body: BODY, fontFamily: 'Barlow' });
    expect(svg.match(/<text /g)).toHaveLength(2);
    expect(svg.match(/rotate\(-90\)/g)).toHaveLength(2);
    expect(svg).toContain('>PLİSE<');
    expect(svg).toContain('>49,5 × 83,5<');
    expect(svg).toContain('data-label-part="measure"');
  });

  it('kısa ad (Revize V4): tam ad yatay sığmazsa kısa adla karar verilir; sığıyorsa tam ad; kısa ad verilmezse eski davranış', () => {
    const [box] = productLayerPlacements([mechanical('s', 'plise')], SEGMENTS, RANGES, BODY, 400);
    const at = (width: number, height: number) => ({ ...box, width, height });
    const options = { shortName: 'Üst' };
    // 'Plise Üst' 76 dp: 90 dp kutuda sığar, tam ad kalır.
    expect(productCanvasLabel(at(90, 80), 'Plise Üst', '1 × 2', options)).toEqual({ name: 'Plise Üst', measure: '1 × 2', text: 'Plise Üst', stacked: true });
    // 70 dp: sığmaz -> 'Üst'; ölçü iki satır kuralı aynı (kısa ölçü iki satıra sığar).
    expect(productCanvasLabel(at(70, 80), 'Plise Üst', '1 × 2', options)).toEqual({ name: 'Üst', measure: '1 × 2', text: '1 × 2', stacked: true });
    // Uzun ölçü iki satıra da sığmaz: yalnız kısa ad, yatay.
    const nameOnly = productCanvasLabel(at(70, 60), 'Plise Üst', '100 × 200', options);
    expect(nameOnly).toEqual({ name: 'Üst', measure: null, text: 'Üst' });
    expect(labelOrientation(nameOnly.text, 70, 60)).toBe('horizontal');
    // Kısa ad verilmezse eski davranış (tam ad, ölçü düşer).
    expect(productCanvasLabel(at(70, 60), 'Plise Üst', '100 × 200')).toEqual({ name: 'Plise Üst', measure: null, text: 'Plise Üst' });
    // 'Dahil değil' eki tam adın parçası: kısa ad da eki taşır.
    expect(productCanvasLabel(at(90, 80), 'Plise Üst · Dahil değil', null, { shortName: 'Üst · Dahil değil' })).toEqual({ name: 'Üst · Dahil değil', measure: null, text: 'Üst · Dahil değil' });
  });

  it('ölçü yoksa yalnız ad', () => {
    const [tul] = productLayerPlacements([TUL], SEGMENTS, RANGES, BODY, 400);
    expect(productCanvasLabel(tul, 'Tül', null).text).toBe('Tül');
  });

  it('kutuda tam metin yatay sığmazsa dikey, o da olmazsa ad', () => {
    const [box] = productLayerPlacements([mechanical('s', 'stor')], SEGMENTS, RANGES, BODY, 400);
    const placement = { ...box, width: 40, height: 200 };
    const vertical = productCanvasLabel(placement, 'Stor', '120 × 150');
    expect(vertical.measure).toBe('120 × 150');
    expect(labelOrientation(vertical.text, placement.width, placement.height)).toBe('vertical');

    const short = productCanvasLabel({ ...box, width: 40, height: 60 }, 'Stor', '120 × 150');
    expect(short).toEqual({ name: 'Stor', measure: null, text: 'Stor' });
  });

  it('not işareti etiket dikdörtgeni ile aynı metni kullanır', () => {
    const [tul] = productLayerPlacements([TUL], SEGMENTS, RANGES, BODY, 400);
    const label = productCanvasLabel(tul, 'Tül', '300 × ?');
    const rect = labelRect(tul, label.text)!;
    expect(rect.right - rect.left).toBeCloseTo(label.text.length * 8 + 4);
    const marker = markerRect(productNoteMarkerCenter(tul, label.text));
    expect(rectsOverlap(marker, rect)).toBe(false);
  });
});

describe('rustik yerleşimi: atandığı perdenin üstünde (Teslim H7)', () => {
  const GUN: ProductLayer = { id: 'gun', type: 'guneslik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null }, pricing: emptyPricing(), width: null, height: null, note: null };
  const R = 6;
  const place = (layers: ProductLayer[]) => productLayerPlacements(layers, SEGMENTS, RANGES, BODY, 240);
  const rustikOf = (placements: ReturnType<typeof place>, id: string) => placements.find((placement) => placement.id === id)!;
  const rustik = (id: string, ids: string[], extra: Partial<ProductLayer> = {}): ProductLayer =>
    ({ ...createRustik(ids), id, ...extra }) as ProductLayer;

  it('iki fon: dış köşeler (sol fonun sol kenarı - sağ fonun sağ kenarı), gövdenin üst kenarında, çizgili', () => {
    const placements = place([fon('l', 'left', 60), fon('r', 'right', 60), rustik('ru', ['l', 'r'])]);
    const ru = rustikOf(placements, 'ru');
    expect(ru).toMatchObject({ x: 0, width: 400, rustikRow: 0, rustikLined: true });
    const [a, b] = rustikCenters(ru, R);
    expect([a.x, a.y, b.x, b.y]).toEqual([R, BODY.top + R, 400 - R, BODY.top + R]);
    expect(rustikLine(ru, R)).toEqual({ p1: a, p2: b });
  });

  it('tek fon: yalnız o fonun çizilen alanı (sol fon 0-100)', () => {
    const ru = rustikOf(place([fon('l', 'left', 60), fon('r', 'right', 60), rustik('ru', ['l'])]), 'ru');
    expect(ru).toMatchObject({ x: 0, width: 100, rustikRow: 0 });
  });

  it('yalnız tül: tülün kenarları, bir kat aşağı (kat aralığı = başlık çapı + etiket yüksekliği + etiket payı, AZ)', () => {
    const ru = rustikOf(place([TUL, rustik('ru', ['tul'])]), 'ru');
    expect(ru).toMatchObject({ x: BODY.left, width: 400, rustikRow: 1, rustikLined: true });
    const [a] = rustikCenters(ru, R);
    expect(a.y).toBe(BODY.top + R + 2 * R + LABEL_HEIGHT_DP + LABEL_TOP_OFFSET);
    expect(rustikRowPitch(R)).toBe(2 * R + LABEL_HEIGHT_DP + LABEL_TOP_OFFSET);
  });

  it('güneşlik de tül gibi bir kat aşağı; fon içeren karışık rustik üst katta', () => {
    expect(rustikOf(place([GUN, rustik('ru', ['gun'])]), 'ru')).toMatchObject({ rustikRow: 1, width: 400 });
    const mixed = rustikOf(place([TUL, fon('l', 'left', 60), rustik('ru', ['tul', 'l'])]), 'ru');
    expect(mixed.rustikRow).toBe(0);
  });

  it('ataması boş rustik: bugünkü köşe noktaları, çizgisiz, kat 0', () => {
    const ru = rustikOf(place([TUL, rustik('ru', [])]), 'ru');
    expect(ru).toMatchObject({ x: BODY.left, width: 400, rustikRow: 0, rustikLined: false });
    expect(rustikLine(ru, R)).toBeNull();
    expect(rustikCenters(ru, R)[0]).toEqual({ x: R, y: BODY.top + R });
  });

  it('aynı katta çakışan iki rustik: sonra eklenen bir kat aşağı; çakışmayan aynı katta kalır', () => {
    const both = place([fon('l', 'left', 60), fon('r', 'right', 60), rustik('a', ['l', 'r']), rustik('b', ['l'])]);
    expect(rustikOf(both, 'a').rustikRow).toBe(0);
    expect(rustikOf(both, 'b').rustikRow).toBe(1);

    const apart = place([fon('l', 'left', 60), fon('r', 'right', 60), rustik('a', ['l']), rustik('b', ['r'])]);
    expect(rustikOf(apart, 'a').rustikRow).toBe(0);
    expect(rustikOf(apart, 'b').rustikRow).toBe(0);

    const three = place([TUL, rustik('a', ['tul']), rustik('b', ['tul']), rustik('c', ['tul'])]);
    expect(['a', 'b', 'c'].map((id) => rustikOf(three, id).rustikRow)).toEqual([1, 2, 3]);
  });

  it('dahil olmayan rustik yerleşimde aynı kalır, included false (soluk çizim)', () => {
    const ru = rustikOf(place([fon('l', 'left', 60), rustik('ru', ['l'], { included: false })]), 'ru');
    expect(ru).toMatchObject({ included: false, rustikLined: true });
  });

  it('boş atamalı rustik çakışmaya katılmaz', () => {
    const placements = place([fon('l', 'left', 60), rustik('empty', []), rustik('ru', ['l'])]);
    expect(rustikOf(placements, 'ru').rustikRow).toBe(0);
  });
});

describe('zincir yerleşimi (Teslim J2)', () => {
  it('plisede chainSide dolu olsa da yerleşimde null, storda kalır', () => {
    const plise = { ...mechanical('p', 'plise', 'b'), chainSide: 'right' as const };
    const stor = { ...mechanical('s', 'stor', 'c'), chainSide: 'left' as const };
    const result = productLayerPlacements([plise, stor], SEGMENTS, RANGES, BODY, 240);
    expect(result.find((p) => p.id === 'p')!.chainSide).toBeNull();
    expect(result.find((p) => p.id === 's')!.chainSide).toBe('left');
  });
});

describe('Teslim Z: tek satırda orantılı kutu boyu', () => {
  const body: BodyRect = { left: 0, top: 0, right: 400, bottom: 200 };
  const sized = (id: string, type: MechanicalLayer['type'], height: number | null): MechanicalLayer => ({ ...mechanical(id, type), height });
  const win = (leftHeight: number | null, rightHeight: number | null = leftHeight) => ({ leftHeight, rightHeight });
  const place = (layers: ProductLayer[], heights?: { leftHeight: number | null; rightHeight: number | null }) =>
    productLayerPlacements(layers, [], [], body, 200, heights);
  const top = 200 * 0.06;
  const limit = 200 - MECHANICAL_BOTTOM_GAP_DP;

  it('ölçü pencereye eşitse kutu pencerenin altına (8 dp yukarısına) iner', () => {
    const [box] = place([sized('j', 'jaluzi', 260)], win(260));
    expect(box.y).toBeCloseTo(top);
    expect(box.y + box.height).toBeCloseTo(limit);
  });

  it('yarı ölçü yarı boy', () => {
    const [box] = place([sized('j', 'jaluzi', 130)], win(260));
    expect(box.height).toBeCloseTo((limit - top) * 0.5);
  });

  it('0,3 alt sınırı; ölçü pencereden büyükse 1e sıkışır', () => {
    const [small] = place([sized('j', 'jaluzi', 10)], win(260));
    expect(small.height).toBeCloseTo((limit - top) * MECHANICAL_MIN_HEIGHT_RATIO);
    const [big] = place([sized('j', 'jaluzi', 400)], win(260));
    expect(big.y + big.height).toBeCloseTo(limit);
  });

  it('ölçü yok ya da pencere yüksekliği yok: bugünkü 0,6 oranı', () => {
    const [noMeasure] = place([sized('j', 'jaluzi', null)], win(260));
    expect(noMeasure.height).toBeCloseTo(200 * 0.6);
    const [noWindow] = place([sized('j', 'jaluzi', 100)], win(null));
    expect(noWindow.height).toBeCloseTo(200 * 0.6);
    const [noArg] = place([sized('j', 'jaluzi', 100)]);
    expect(noArg.height).toBeCloseTo(200 * 0.6);
  });

  it('eğimli pencere: max(sol, sağ); tek dolu yükseklik de yeter', () => {
    const [slanted] = place([sized('j', 'jaluzi', 130)], win(130, 260));
    expect(slanted.height).toBeCloseTo((limit - top) * 0.5);
    const [single] = place([sized('j', 'jaluzi', 130)], win(null, 260));
    expect(single.height).toBeCloseTo((limit - top) * 0.5);
  });

  it('iki satırda kutular değişmez', () => {
    const layers = [sized('j', 'jaluzi', 100), sized('s', 'stor', 260)];
    const withHeights = productLayerPlacements(layers, [], [], body, 200, win(260));
    const without = productLayerPlacements(layers, [], [], body, 200);
    expect(withHeights).toEqual(without);
  });

  it('çift: iki yarı başlangıç bölmesinin boyunu paylaşır', () => {
    const [upper, lower] = createMechanicalPair('plise', null);
    const [pu, pl] = place([{ ...upper, height: 130 }, { ...lower, height: 50 }], win(260));
    expect(pu.height + pl.height).toBeCloseTo((limit - top) * 0.5);
    expect(pu.height).toBeCloseTo(pl.height);
  });

  it('tül etiketi: kutu uzayınca kutunun altında, gövde içinde; kutu altı body.bottom - 2 × etiket yüksekliğini aşmaz', () => {
    const [tul, box] = place([TUL, sized('j', 'jaluzi', 260)], win(260));
    expect(box.y + box.height).toBeLessThanOrEqual(200 - 2 * LABEL_HEIGHT_DP + 1e-9);
    expect(tul.labelTop).toBeGreaterThanOrEqual(box.y + box.height - 1e-9);
    expect(tul.labelTop + LABEL_HEIGHT_DP).toBeLessThanOrEqual(200 + 1e-9);
  });

  it('kısa kutuda tül etiketi gerçek bitiş hizasına göre yukarı çıkar', () => {
    const [tul, box] = place([TUL, sized('j', 'jaluzi', 60)], win(260));
    expect(tul.labelTop).toBeCloseTo(tulLabelTop(body, 1, box.y + box.height));
    expect(tul.labelTop).toBeLessThan(tulLabelTop(body, 1));
  });
});

describe('Revize AB: üst / alt cam plise yerleşimi', () => {
  const body: BodyRect = { left: 0, top: 0, right: 400, bottom: 200 };
  const top = 200 * 0.06;
  const limit = 200 - MECHANICAL_BOTTOM_GAP_DP;
  const pane = (id: string, p: 'upper' | 'lower' | null, height: number | null = null, segmentId: string | null = null): MechanicalLayer =>
    ({ ...mechanical(id, 'plise', segmentId), height, options: { color: null, kind: null, frameColor: null, pane: p } }) as MechanicalLayer;
  const win = (h: number) => ({ leftHeight: h, rightHeight: h });
  const place = (layers: ProductLayer[], heights?: { leftHeight: number | null; rightHeight: number | null }) =>
    productLayerPlacements(layers, [], [], body, 200, heights);
  const byId = (placements: ReturnType<typeof place>, id: string) => placements.find((p) => p.id === id)!;

  it('tek satır: üst kutu üstte, alt kutunun altı kullanılabilir boyun altında, aynı dilim, çakışmaz', () => {
    const result = place([pane('u', 'upper', 100), pane('l', 'lower', 100)], win(260));
    const u = byId(result, 'u');
    const l = byId(result, 'l');
    expect(u.x).toBeCloseTo(l.x);
    expect(u.width).toBeCloseTo(l.width);
    expect(u.y).toBeCloseTo(top);
    expect(l.y + l.height).toBeCloseTo(limit);
    expect(u.y + u.height).toBeLessThanOrEqual(l.y + 1e-9);
  });

  it('oranlar toplamı 1i geçerse orantılı küçülür, araya 4 dp boşluk konur', () => {
    const result = place([pane('u', 'upper', 260), pane('l', 'lower', 130)], win(260));
    const u = byId(result, 'u');
    const l = byId(result, 'l');
    expect(l.y - (u.y + u.height)).toBeCloseTo(MECHANICAL_PANE_GAP_DP);
    expect(u.height / l.height).toBeCloseTo(2);
    expect(l.y + l.height).toBeCloseTo(limit);
  });

  it('ölçüsüz: bugünkü 0,6 oranı, iki kutu çakışmaz', () => {
    const result = place([pane('u', 'upper'), pane('l', 'lower')]);
    const u = byId(result, 'u');
    const l = byId(result, 'l');
    expect(u.y + u.height + MECHANICAL_PANE_GAP_DP).toBeLessThanOrEqual(l.y + 1e-9);
    expect(u.height).toBeCloseTo(l.height);
  });

  it('eşsiz alt cam tek başına alta oturur; eşsiz üst bugünkü yerinde', () => {
    const lower = byId(place([pane('l', 'lower', 100)], win(260)), 'l');
    expect(lower.y + lower.height).toBeCloseTo(limit);
    const upper = byId(place([pane('u', 'upper', 100)], win(260)), 'u');
    expect(upper.y).toBeCloseTo(top);
  });

  it('iki satırda eşli kutular bandı ikiye böler, eşsiz tam bant kalır', () => {
    const jaluzi = mechanical('j', 'jaluzi');
    const both = place([pane('u', 'upper'), pane('l', 'lower'), jaluzi]);
    const u = byId(both, 'u');
    const l = byId(both, 'l');
    const alone = byId(place([pane('u', 'upper'), jaluzi]), 'u');
    expect(u.y).toBeCloseTo(alone.y);
    expect(u.height).toBeCloseTo(alone.height / 2);
    expect(l.y).toBeCloseTo(u.y + u.height);
    expect(l.height).toBeCloseTo(u.height);
    expect(byId(both, 'j').y).toBeGreaterThan(l.y + l.height);
  });

  it('Tam plise (pane null) değişmez; farklı camdaki üst ve alt dilim paylaşmaz', () => {
    const segments = [segment('a', 'wall'), segment('b', 'glass'), segment('c', 'glass'), segment('d', 'wall')];
    const full = place([pane('p', null, 100)], win(260));
    const plain = place([{ ...mechanical('p', 'plise'), height: 100 }], win(260));
    expect(full).toEqual(plain);
    const result = productLayerPlacements([pane('u', 'upper', 100, 'b'), pane('l', 'lower', 100, 'c')], segments, RANGES, BODY, 240);
    expect(result.find((p) => p.id === 'u')!.x).toBeLessThan(150);
    expect(result.find((p) => p.id === 'l')!.x).toBeGreaterThanOrEqual(150);
  });

  it('tül etiketi: alt cam kutusu gövde altına indiğinde etiket kutuya binmez', () => {
    const result = place([TUL, pane('l', 'lower', 260)], win(260));
    const tul = byId(result, 'tul');
    const lower = byId(result, 'l');
    expect(tul.labelTop).toBeGreaterThanOrEqual(lower.y + lower.height - 1e-9);
  });
});

describe('tulGatherOutlines (Revize AC)', () => {
  const panel = { x: 10, y: 20, width: 200, height: 100 };
  const outlines = (gather: 'left' | 'right' | 'both' | null, rect = panel) => tulGatherOutlines({ ...rect, options: { color: null, gather } });
  const waistY = panel.y + panel.height * GATHER_HEIGHT_RATIO;
  const allPoints = (outline: ReturnType<typeof fonOutline>) => [
    outline.topOuter,
    outline.topInner,
    outline.bottomInner,
    outline.bottomOuter,
    ...outline.inner.flatMap((piece) => [piece.from, piece.control, piece.to]),
  ];

  it('toplama yok: boş dizi', () => {
    expect(outlines(null)).toEqual([]);
    expect(tulGatherOutlines({ ...panel })).toEqual([]);
  });

  it('sol: tek parça; üst kenar panelin tamamı, dış kenar solda; bağ %30, alt %42', () => {
    const [o, ...rest] = outlines('left');
    expect(rest).toHaveLength(0);
    expect([o.topOuter.x, o.topInner.x]).toEqual([10, 210]);
    expect(fonSpanAtY(o, waistY).width).toBeCloseTo(200 * TUL_TIED_WAIST_RATIO, 4);
    expect(o.bottomInner.x - o.bottomOuter.x).toBeCloseTo(200 * TUL_TIED_BOTTOM_RATIO, 6);
    expect(o.inner).toHaveLength(2);
  });

  it('sağ: sol parçanın panel ortasına göre aynası', () => {
    const [l] = outlines('left');
    const [r] = outlines('right');
    const mirror = (x: number) => 2 * 10 + 200 - x;
    expect(r.topOuter.x).toBeCloseTo(mirror(l.topOuter.x), 6);
    expect(r.topInner.x).toBeCloseTo(mirror(l.topInner.x), 6);
    expect(r.bottomInner.x).toBeCloseTo(mirror(l.bottomInner.x), 6);
    expect(r.inner[0].to.x).toBeCloseTo(mirror(l.inner[0].to.x), 6);
    expect(r.inner[0].to.y).toBeCloseTo(l.inner[0].to.y, 6);
  });

  it('ikisi: iki parça; üstte ortada birleşir, sağ parça sol parçanın aynası, genişlikler panele göre aynı', () => {
    const [l, r] = outlines('both');
    expect(l.topInner.x).toBeCloseTo(110, 6);
    expect(r.topInner.x).toBeCloseTo(110, 6);
    expect([l.topOuter.x, r.topOuter.x]).toEqual([10, 210]);
    for (const o of [l, r]) {
      expect(fonSpanAtY(o, waistY).width).toBeCloseTo(200 * TUL_TIED_WAIST_RATIO, 4);
      expect(Math.abs(o.bottomInner.x - o.bottomOuter.x)).toBeCloseTo(200 * TUL_TIED_BOTTOM_RATIO, 6);
    }
    expect(r.bottomInner.x).toBeCloseTo(2 * 10 + 200 - l.bottomInner.x, 6);
  });

  it('bütün noktalar panelin içinde (üç değer, kanatlı dilim dahil)', () => {
    for (const rect of [panel, { x: 100, y: 0, width: 80, height: 50 }]) {
      for (const gather of ['left', 'right', 'both'] as const) {
        for (const o of outlines(gather, rect)) {
          for (const p of allPoints(o)) {
            expect(p.x).toBeGreaterThanOrEqual(rect.x - 1e-6);
            expect(p.x).toBeLessThanOrEqual(rect.x + rect.width + 1e-6);
            expect(p.y).toBeGreaterThanOrEqual(rect.y - 1e-6);
            expect(p.y).toBeLessThanOrEqual(rect.y + rect.height + 1e-6);
          }
        }
      }
    }
  });

  it('kanatlı tülde genişlikler kanat dilimine göre', () => {
    const wing = { x: 300, y: 0, width: 120, height: 100 };
    const [o] = outlines('left', wing);
    expect(fonSpanAtY(o, 62).width).toBeCloseTo(120 * TUL_TIED_WAIST_RATIO, 4);
    expect(o.bottomInner.x - o.bottomOuter.x).toBeCloseTo(120 * TUL_TIED_BOTTOM_RATIO, 6);
  });

  it('fon aynı ortak yardımcıdan: bağlı fonun yolu eski oranlarla (0,34 / 0,72) çıkar', () => {
    const o = fonOutline({ x: 0, y: 0, width: 100, height: 100, side: 'left', options: { color: null, gather: true, border: null, fringe: null, pompom: null } });
    expect(o.bottomInner.x).toBeCloseTo(100 * FON_TIED_BOTTOM_RATIO, 6);
    expect(o.inner[0].to.x).toBeCloseTo(100 * FON_TIED_WAIST_RATIO, 6);
  });
});

describe('mekanik etiketi Rustik bandının altında (Teslim AZ3)', () => {
  const R = RUSTIK_KNOB_RADIUS_DP;
  const place = (layers: ProductLayer[]) => productLayerPlacements(layers, SEGMENTS, RANGES, BODY, 240);
  const rustikAt = (ids: string[], id = 'ru') => ({ ...createRustik(ids), id }) as ProductLayer;
  const one = (placements: ReturnType<typeof place>, id: string) => placements.find((placement) => placement.id === id)!;

  it('bant yok: atanmış Rustik yoksa null, mekanikte labelDrop yok, etiket bölgesi aynen döner', () => {
    expect(rustikBandBottom(place([TUL]))).toBeNull();
    const placements = place([mechanical('m', 'stor'), createRustik()]);
    expect(rustikBandBottom(placements)).toBeNull(); // atamasız Rustik köşede çizgisiz
    const stor = one(placements, 'm');
    expect(stor.labelDrop).toBeUndefined();
    expect(labelRegionPlacement(stor)).toBe(stor);
  });

  it('bir sıra: bant altı = etiketin alt kenarı; etiket gizliyse başlığın alt kenarı', () => {
    const placements = place([fon('l', 'left', 60), rustikAt(['l'])]);
    const ru = one(placements, 'ru');
    const label = rustikLabel(ru, R)!;
    expect(rustikBandBottom(placements)).toBe(label.bottom);
    const hidden = { ...ru, width: 2 * R + 10 }; // çok dar: etiket yok
    expect(rustikLabel(hidden, R)).toBeNull();
    expect(rustikBandBottom([hidden])).toBe(rustikCenters(hidden, R)[0].y + R);
  });

  it('iki sıra: bant en alttaki sıranın etiketinin altı', () => {
    const placements = place([fon('l', 'left', 60), TUL, rustikAt(['l'], 'r0'), rustikAt(['tul'], 'r1')]);
    expect(one(placements, 'r1').rustikRow).toBe(1);
    expect(rustikBandBottom(placements)).toBe(rustikLabel(one(placements, 'r1'), R)!.bottom);
  });

  it('mekanik kutu bandın üstündeyse etiket bandın altından başlar; kutu aynı kalır, kalan yükseklik küçülür', () => {
    const plain = one(place([mechanical('m', 'stor')]), 'm');
    const placements = place([mechanical('m', 'stor'), fon('l', 'left', 60), rustikAt(['l'])]);
    const stor = one(placements, 'm');
    const band = rustikBandBottom(placements)!;
    expect(stor).toMatchObject({ x: plain.x, y: plain.y, width: plain.width, height: plain.height }); // kutu değişmez
    expect(stor.y).toBeLessThan(band);
    const region = labelRegionPlacement(stor);
    expect(region.y + LABEL_TOP_OFFSET).toBe(band + LABEL_TOP_OFFSET);
    expect(region.height).toBeCloseTo(stor.height - (band - stor.y));
  });

  it('kalan yükseklik kısa: iki satır yerine yalnız ad; hiç sığmazsa gizli', () => {
    const base = one(place([mechanical('m', 'stor')]), 'm');
    const shortBox = (height: number, drop: number) => labelRegionPlacement({ ...base, height, labelDrop: drop, width: 70 });
    const tall = productCanvasLabel(shortBox(100, 0), 'Stor', '100 × 250');
    expect(tall.measure).not.toBeNull();
    const dropped = productCanvasLabel(shortBox(100, 90), 'Stor', '100 × 250');
    expect(dropped.stacked).not.toBe(true); // 10 dp kaldı: iki satır sığmaz
    expect(dropped.measure).toBeNull(); // yalnız ad
    const narrowDropped = shortBox(100, 90);
    expect(labelOrientation('Stor', 20, narrowDropped.height)).toBe('hidden'); // dar ve kısa: etiket yok
  });

  it('tül etiketi bandtan etkilenmez; kutu zaten bandın altındaysa etiket yerinde kalır', () => {
    const withBand = place([TUL, fon('l', 'left', 60), rustikAt(['l'])]);
    const without = place([TUL, fon('l', 'left', 60)]);
    expect(one(withBand, 'tul').labelTop).toBe(one(without, 'tul').labelTop);
    const below = { ...one(place([mechanical('m', 'stor')]), 'm'), y: 500 };
    expect(labelRegionPlacement(below)).toBe(below);
  });
});
