import { createFon, createGuneslik, createMechanical, createRustik, createTul } from '@shared/domain/product';
import type { ProductLayer, WidthSegment } from '@shared/domain/types';
import { layersAtPoint, RUSTIK_HIT_PAD_DP } from './productLayerHit';
import { RUSTIK_KNOB_RADIUS_DP } from '@shared/drawing/patternGeometry';
import { type BodyRect, type LayerPlacement, productLayerPlacements, rustikCenters, rustikLabel, type SegmentRange, sortLayerIdsByHitPriority } from '@shared/drawing/productLayerGeometry';

const BODY: BodyRect = { left: 0, top: 100, right: 400, bottom: 300 };
// D · C · C · D
const RANGES: SegmentRange[] = [
  { left: 0, width: 50 },
  { left: 50, width: 100 },
  { left: 150, width: 200 },
  { left: 350, width: 50 },
];
const SEGMENTS: WidthSegment[] = [
  { id: 'a', sortIndex: 0, kind: 'wall', width: 100, note: null },
  { id: 'b', sortIndex: 1, kind: 'glass', width: 100, note: null },
  { id: 'c', sortIndex: 2, kind: 'glass', width: 100, note: null },
  { id: 'd', sortIndex: 3, kind: 'wall', width: 100, note: null },
];

function place(layers: ProductLayer[]): LayerPlacement[] {
  return productLayerPlacements(layers, SEGMENTS, RANGES, BODY, 400);
}

describe('layersAtPoint (Teslim J7)', () => {
  it('boş gövde ve gövde dışı: boş liste', () => {
    expect(layersAtPoint([], { x: 200, y: 200 })).toEqual([]);
    const tul = createTul();
    expect(layersAtPoint(place([tul]), { x: 200, y: 50 })).toEqual([]); // gövdenin üstü
    expect(layersAtPoint(place([tul]), { x: 450, y: 200 })).toEqual([]); // gövdenin sağı
  });

  it('tek perde: tül gövdenin her yerinde, güneşlik de', () => {
    const tul = createTul();
    expect(layersAtPoint(place([tul]), { x: 200, y: 200 })).toEqual([tul.id]);
    const guneslik = createGuneslik();
    expect(layersAtPoint(place([guneslik]), { x: 10, y: 299 })).toEqual([guneslik.id]);
  });

  it('kanatlı tül (2 tül): her nokta yalnız kendi diliminde', () => {
    const first = createTul();
    const second = createTul();
    const placements = place([first, second]);
    expect(layersAtPoint(placements, { x: 100, y: 200 })).toEqual([first.id]);
    expect(layersAtPoint(placements, { x: 300, y: 200 })).toEqual([second.id]);
  });

  it('üst üste perdeler üstten alta: rustik, fon, mekanik, tül, güneşlik', () => {
    const guneslik = createGuneslik();
    const tul = createTul();
    const stor = createMechanical('stor', 'b');
    const fon = createFon('left');
    const rustik = createRustik([fon.id]);
    const placements = place([guneslik, tul, stor, fon, rustik]);

    // Rustik çizgisi gövdenin üst kenarında (kat 0, y = top + yarıçap): oradaki nokta hepsini yakalar.
    expect(layersAtPoint(placements, { x: 10, y: 110 })).toEqual([rustik.id, fon.id, tul.id, guneslik.id]);

    const storPlacement = placements.find((p) => p.id === stor.id)!;
    // Fon artık alanı doldurur (düz iner, x 0-100): stor kutusunun fonun dışında kalan sağ ucundan bakılır.
    const center = { x: storPlacement.x + storPlacement.width - 2, y: storPlacement.y + storPlacement.height / 2 };
    const ids = layersAtPoint(placements, center);
    expect(ids[0]).toBe(stor.id);
    expect(ids.slice(-2)).toEqual([tul.id, guneslik.id]);
  });

  it('çizim sırası değişse de dokunma önceliği aynı: stor + tül + fon üst üste sıra fon, stor, tül (AY2)', () => {
    const tul = createTul();
    const stor = createMechanical('stor', 'b');
    const fon = createFon('left');
    const placements = place([tul, stor, fon]);
    const storPlacement = placements.find((p) => p.id === stor.id)!;
    const inFon = { x: storPlacement.x + 2, y: storPlacement.y + storPlacement.height / 2 };
    expect(layersAtPoint(placements, inFon)).toEqual([fon.id, stor.id, tul.id]);
    expect(layersAtPoint(placements, { x: 399, y: 105 })).toEqual([tul.id]);
  });

  it('rustik etiketi, çubuk ve başlık rustiği seçer; uzak nokta seçmez (AZ)', () => {
    const fon = createFon('left');
    const rustik = createRustik([fon.id]);
    const placements = place([fon, rustik]);
    const placed = placements.find((p) => p.id === rustik.id)!;
    const label = rustikLabel(placed, RUSTIK_KNOB_RADIUS_DP)!;
    const inLabel = { x: (label.left + label.right) / 2, y: (label.top + label.bottom) / 2 };
    expect(layersAtPoint(placements, inLabel)[0]).toBe(rustik.id);
    const [knob] = rustikCenters(placed, RUSTIK_KNOB_RADIUS_DP);
    expect(layersAtPoint(placements, knob)[0]).toBe(rustik.id);
    expect(layersAtPoint(placements, { x: knob.x, y: knob.y + RUSTIK_HIT_PAD_DP + 150 }).includes(rustik.id)).toBe(false);
  });

  it('sortLayerIdsByHitPriority: DOM sırası (çizim sırası, ters ya da karışık) önceliğe göre dizilir', () => {
    const tul = createTul();
    const guneslik = createGuneslik();
    const stor = createMechanical('stor', 'b');
    const fon = createFon('left');
    const rustik = createRustik([fon.id]);
    const layers = [guneslik, tul, stor, fon, rustik];
    const expected = [rustik.id, fon.id, stor.id, tul.id, guneslik.id];
    expect(sortLayerIdsByHitPriority([stor.id, tul.id, guneslik.id, fon.id, rustik.id], layers)).toEqual(expected);
    expect(sortLayerIdsByHitPriority([...expected].reverse(), layers)).toEqual(expected);
    expect(sortLayerIdsByHitPriority([tul.id, rustik.id, stor.id, guneslik.id, fon.id], place(layers))).toEqual(expected);
  });

  it('fon toplama kapalıyken alanı doldurur: altta da genişliğinin tamamı isabet verir', () => {
    const tul = createTul();
    const fon = createFon('left');
    const placements = place([tul, fon]);
    // Fon genişliği 100 (oran 0,25); düz iner.
    expect(layersAtPoint(placements, { x: 90, y: 110 })).toEqual([fon.id, tul.id]);
    expect(layersAtPoint(placements, { x: 90, y: 295 })).toEqual([fon.id, tul.id]);
  });

  it('bağlı fon yalnız gerçek şeklinin içinde: bağın boş tarafına dokunma fonu seçmez, fonun üstü seçer', () => {
    const tul = createTul();
    const plain = createFon('left');
    const fon = { ...plain, options: { ...plain.options, gather: true } };
    const placements = place([tul, fon]);
    // Fon genişliği 100: bağ hizası y = 100 + 200 × 0,62 = 224 genişlik 34; alt genişlik 72.
    expect(layersAtPoint(placements, { x: 90, y: 110 })).toEqual([fon.id, tul.id]);
    expect(layersAtPoint(placements, { x: 20, y: 224 })).toEqual([fon.id, tul.id]);
    expect(layersAtPoint(placements, { x: 90, y: 224 })).toEqual([tul.id]);
    expect(layersAtPoint(placements, { x: 90, y: 295 })).toEqual([tul.id]);
    expect(layersAtPoint(placements, { x: 60, y: 295 })).toEqual([fon.id, tul.id]);
  });

  it('sağ fon aynalanır', () => {
    const fon = createFon('right');
    const placements = place([fon]);
    expect(layersAtPoint(placements, { x: 390, y: 200 })).toEqual([fon.id]);
    expect(layersAtPoint(placements, { x: 10, y: 200 })).toEqual([]);
  });

  it('rustik: çizgi çevresinde pay, payın dışında isabet yok', () => {
    const tul = createTul();
    const rustik = createRustik([tul.id]);
    const placements = place([tul, rustik]);
    const rustikPlacement = placements.find((p) => p.id === rustik.id)!;
    const lineY = rustikCenters(rustikPlacement, RUSTIK_KNOB_RADIUS_DP)[0].y;

    expect(layersAtPoint(placements, { x: 100, y: lineY + RUSTIK_HIT_PAD_DP - 1 })[0]).toBe(rustik.id);
    expect(layersAtPoint(placements, { x: 100, y: lineY + RUSTIK_HIT_PAD_DP + 1 })).toEqual([tul.id]);
  });

  it('ataması boş rustik yalnız köşe noktalarının çevresinde', () => {
    const rustik = createRustik([]);
    const placements = place([rustik]);
    expect(layersAtPoint(placements, { x: 6, y: 106 + 10 })).toEqual([rustik.id]);
    expect(layersAtPoint(placements, { x: 394, y: 106 + 10 })).toEqual([rustik.id]);
    expect(layersAtPoint(placements, { x: 200, y: 106 })).toEqual([]);
  });
});

describe('toplamalı tül dokunma (Revize AC)', () => {
  const gathered = (gather: 'left' | 'right' | 'both' | null) => ({ ...createTul(), options: { gather } }) as ProductLayer;

  it('both: orta boşluk tülü vermez, kumaş verir; gather null orta verir', () => {
    const tul = gathered('both');
    const placements = place([tul]);
    // Bağ hizası: y = 100 + 200 * 0.62 = 224. Ortadaki boşluk x = 200, dış kenara yakın x = 5 kumaş.
    expect(layersAtPoint(placements, { x: 200, y: 224 })).toEqual([]);
    expect(layersAtPoint(placements, { x: 5, y: 224 })).toEqual([tul.id]);
    expect(layersAtPoint(placements, { x: 395, y: 224 })).toEqual([tul.id]);
    // Üstte parçalar ortada birleşir (bağa doğru ayrılırlar).
    expect(layersAtPoint(placements, { x: 195, y: 105 })).toEqual([tul.id]);
    expect(layersAtPoint(placements, { x: 205, y: 105 })).toEqual([tul.id]);
    const plain = gathered(null);
    expect(layersAtPoint(place([plain]), { x: 200, y: 224 })).toEqual([plain.id]);
  });

  it('left: bağdan sonraki boş taraf seçmez; fonla üst üsteyken sıra korunur', () => {
    const tul = gathered('left');
    const fon = createFon('left');
    const placements = place([tul, fon]);
    expect(layersAtPoint(placements, { x: 390, y: 224 })).toEqual([]);
    const overlap = layersAtPoint(placements, { x: 5, y: 224 });
    expect(overlap[overlap.length - 1]).toBe(tul.id);
    expect(overlap.indexOf(fon.id)).toBeLessThan(overlap.indexOf(tul.id));
  });
});
