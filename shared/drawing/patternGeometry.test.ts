import {
  CHAIN_DOT_RADIUS_DP,
  CHAIN_INSET_DP,
  chainShape,
  layerDrawList,
  wingDivider,
} from './patternGeometry';
import { fonOutline } from './productLayerGeometry';
describe('chainShape', () => {
  const box = { shape: 'box' as const, x: 100, y: 20, width: 80, height: 100 };

  it('sağ: çizgi kutunun tepesinden başlar, sağ kenardan 4 dp içeride, altından %35 sarkar, uçta nokta (Revize AE §E)', () => {
    const chain = chainShape({ ...box, chainSide: 'right' }, { bottom: 400 });
    expect(chain).toMatchObject({ x: 180 - CHAIN_INSET_DP, y1: 20, y2: 155, radius: CHAIN_DOT_RADIUS_DP });
    expect(chain?.dot).toEqual({ x: 176, y: 155 });
  });

  it('sol: sol alt köşeden 4 dp içeride', () => {
    expect(chainShape({ ...box, chainSide: 'left' }, { bottom: 400 })?.x).toBe(104);
  });

  it('yön yok ya da kutu değilse çizgi yok', () => {
    expect(chainShape({ ...box, chainSide: null }, { bottom: 400 })).toBeNull();
    expect(chainShape({ ...box }, { bottom: 400 })).toBeNull();
    expect(chainShape({ ...box, shape: 'panel', chainSide: 'right' }, { bottom: 400 })).toBeNull();
  });

  it('gövde altına sığmıyorsa kısalır (nokta dahil gövdeyi geçmez)', () => {
    const chain = chainShape({ ...box, chainSide: 'right' }, { bottom: 130 });
    expect(chain?.y2).toBe(130 - CHAIN_DOT_RADIUS_DP);
    expect((chain?.y2 ?? 0) + CHAIN_DOT_RADIUS_DP).toBeLessThanOrEqual(130);
  });

  it('kutu gövde altına dayalıysa sarkma sıfıra iner (çizgi kutu altında biter), negatif olmaz', () => {
    const chain = chainShape({ ...box, chainSide: 'right' }, { bottom: 121 });
    expect(chain?.y2).toBe(box.y + box.height);
  });
});

describe('yerleşim -> desen alanları', () => {
  it('productLayerPlacements included ve chainSide taşır', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { productLayerPlacements } = require('./productLayerGeometry') as typeof import('./productLayerGeometry');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createMechanical, createTul } = require('../domain/product') as typeof import('../domain/product');
    const stor = { ...createMechanical('stor', null), chainSide: 'right', included: false, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null } as ReturnType<typeof createMechanical>;
    const placements = productLayerPlacements([createTul(), stor], [], [], { left: 0, top: 0, right: 400, bottom: 300 }, null);
    expect(placements.map((p) => [p.type, p.included])).toEqual([['tul', true], ['stor', false]]);
    expect(placements[1].chainSide).toBe('right');
  });
});

describe('tül kanatları, çizim sırası (Teslim C4)', () => {
  const { productLayerPlacements } = require('./productLayerGeometry') as typeof import('./productLayerGeometry');
  const { createMechanical, createTul, emptyPricing } = require('../domain/product') as typeof import('../domain/product');
  type PL = import('../domain/types').ProductLayer;
  const body = { left: 0, top: 0, right: 400, bottom: 300 };
  const guneslik = (id: string) =>
    ({ id, type: 'guneslik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null }, pricing: emptyPricing(), width: null, height: null, note: null }) as PL;
  const tul = (id: string) => ({ ...createTul(), id });
  const place = (layers: PL[]) => productLayerPlacements(layers, [], [], body, 400);

  it('iki tül: iki eşit dilim, soldan sağa saklanan sırayla; üç tülde üç dilim', () => {
    const two = place([tul('t1'), tul('t2')]);
    expect(two.map((p) => [p.id, p.x, p.width, p.wing])).toEqual([
      ['t1', 0, 200, { index: 0, count: 2 }],
      ['t2', 200, 200, { index: 1, count: 2 }],
    ]);
    const three = place([tul('a'), tul('b'), tul('c')]);
    expect(three.map((p) => p.width)).toEqual([400 / 3, 400 / 3, 400 / 3]);
    expect(three.map((p) => p.x)).toEqual([0, 400 / 3, 800 / 3]);
  });

  it('etiket kendi diliminde; kanatlar aynı satırda', () => {
    const [first, second] = place([tul('t1'), tul('t2')]);
    expect([first.labelX, first.labelWidth]).toEqual([0, 200]);
    expect([second.labelX, second.labelWidth]).toEqual([200, 200]);
    expect(first.labelTop).toBe(second.labelTop);
  });

  it('ayraç yalnız ikinci ve sonraki kanatta', () => {
    const [a, b] = place([tul('t1'), tul('t2')]);
    expect(wingDivider(a)).toBeNull();
    expect(wingDivider(b)).toEqual({ x: 200, y1: 0, y2: 300 });
    expect(wingDivider(place([tul('solo')])[0])).toBeNull();
  });

  it('toplamalı kanatta ayraç çizilmez (Revize AC)', () => {
    const [, b] = place([tul('t1'), tul('t2')]);
    expect(wingDivider({ ...b, options: { color: null, gather: 'left' } })).toBeNull();
    expect(wingDivider({ ...b, options: { color: null, gather: null } })).toEqual({ x: 200, y1: 0, y2: 300 });
  });

  it('güneşlik tülden ÖNCE; tek tül tam genişlik', () => {
    const placements = place([tul('t'), guneslik('g')]);
    expect(placements.map((p) => p.id)).toEqual(['g', 't']);
    expect(placements[1].width).toBe(400);
    expect(placements[1].wing).toBeUndefined();
  });

  it('iki tül + güneşlik: kanat etiketleri tek satırda, güneşlik altında ayrı satır', () => {
    const placements = place([tul('t1'), tul('t2'), guneslik('g')]);
    const byId = (id: string) => placements.find((p) => p.id === id)!;
    expect(byId('t1').labelLine).toBe(0);
    expect(byId('g').labelLine).toBe(1);
    expect(byId('g').labelTop).toBeGreaterThan(byId('t1').labelTop);
  });

  it('çizim listesi (AY2): güneşlik, mekanik kutular, tül, fon, zincirler (bütün kutulardan sonra), rustik', () => {
    const stor = (id: string) => ({ ...createMechanical('stor', null), id, chainSide: 'right' as const });
    const jaluzi = (id: string) => ({ ...createMechanical('jaluzi', null), id, chainSide: 'left' as const });
    const rustik = { id: 'r', type: 'rustik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], width: null, attachedLayerIds: [], pricing: emptyPricing(), note: null } as PL;
    const fon = { id: 'f', type: 'fon', side: 'left', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, width: null, height: null, pricing: emptyPricing(), note: null } as PL;
    const placements = place([rustik, fon, stor('s'), jaluzi('j'), tul('t'), guneslik('g')]);
    const list = layerDrawList(placements, body).map((item) => item.kind + ':' + item.placement.id);
    expect(list).toEqual(['shape:g', 'shape:s', 'shape:j', 'shape:t', 'shape:f', 'chain:s', 'chain:j', 'rustik:r']);
  });
});

