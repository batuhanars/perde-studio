import { applyOptionsPatch } from '../domain/layerOptions';
import { createMechanical, createMechanicalPair, drawnChainSide, optionsOwner } from '../domain/product';
import {
  defaultOptions,
  driveChoices,
  layerDrive,
  normalizeOptions,
  optionsSummary,
  parseProductOptions,
  serializeProductOptions,
  type TulStorOptions,
} from '../domain/productOptions';
import type { MechanicalLayer, ProductLayer } from '../domain/types';
import { layerChainSvg } from '../documents/sketchLayersSvg';
import { layerToRow, rowToLayer } from '../persistence/rows';
import { chainObstacles, panelLabelSpot } from './labelPlacement';
import { layerDetailOps } from './layerDetails';
import { CHAIN_DOT_RADIUS_DP, CHAIN_INSET_DP, CHAIN_LENGTH_RATIO, chainShape, TUL_STOR_CHAIN_GAP_DP } from './patternGeometry';
import { type BodyRect, pairFullBox, productLayerPlacements } from './productLayerGeometry';

/** Revize AE: tül stor tek çalışma şekli / yön ayarı, çift zincir, tek silindir. */

const BODY: BodyRect = { left: 0, top: 0, right: 400, bottom: 200 };
const motorRight: TulStorOptions = { color: null, drive: { kind: 'motor', power: 'rechargeable', side: 'right' } };

function pair(options: TulStorOptions | null, chainSide: 'left' | 'right' | null): [ProductLayer, ProductLayer] {
  const [tul, stor] = createMechanicalPair('tul_stor', null) as [MechanicalLayer, MechanicalLayer];
  return [
    { ...tul, id: 'tul', chainSide, ...(options === null ? {} : { options }) } as ProductLayer,
    // Stor bölmesindeki eski yön okunmaz.
    { ...stor, id: 'stor', chainSide: chainSide === 'left' ? 'right' : 'left' } as ProductLayer,
  ];
}

describe('AE: seçenek', () => {
  it('eski kayıt boş okunur; varsayılan NULL saklanır', () => {
    expect(parseProductOptions('tul_stor', null)).toEqual({ color: null, drive: { kind: null, power: null, side: null } });
    expect(parseProductOptions('tul_stor', '{"bozuk":1}')).toEqual(defaultOptions('tul_stor'));
    expect(serializeProductOptions('tul_stor', defaultOptions('tul_stor'))).toBeNull();
  });

  it('driveChoices manuel + motor; normalize geçersiz çalışma şeklini ve güç/yönü temizler', () => {
    expect(driveChoices(createMechanical('tul_stor'))).toEqual(['manual', 'motor']);
    const bad = normalizeOptions('tul_stor', { color: null, drive: { kind: 'reducer', power: 'electric', side: 'left' } });
    expect(bad.drive).toEqual({ kind: null, power: null, side: null });
    const manual = normalizeOptions('tul_stor', { color: null, drive: { kind: 'manual', power: 'electric', side: 'left' } });
    expect(manual.drive).toEqual({ kind: 'manual', power: null, side: null });
  });

  it('serialize-parse döngüsü ve rows döngüsü; eski kayıt (options NULL) okunuyor', () => {
    const text = serializeProductOptions('tul_stor', motorRight);
    expect(text).not.toBeNull();
    expect(parseProductOptions('tul_stor', text)).toEqual(motorRight);

    const [tul] = pair(motorRight, null);
    const row = layerToRow(tul, 'w', 0, 'o');
    expect(row.options).toBe(text);
    const back = rowToLayer(row) as MechanicalLayer & { options: TulStorOptions };
    expect(back.type).toBe('tul_stor');
    expect(back.options).toEqual(motorRight);
    const old = rowToLayer({ ...row, options: null }) as MechanicalLayer & { options: TulStorOptions };
    expect(old.type).toBe('tul_stor');
    expect(old.options).toEqual(defaultOptions('tul_stor'));
  });

  it('stor bölmesi çalışma şeklini okumaz; özet yalnız başlangıç bölmesinde', () => {
    const [tul, stor] = pair({ color: null, drive: { kind: 'manual', power: null, side: null } }, 'left');
    expect(optionsSummary(tul)).toBe('Zincir Sol');
    expect(optionsSummary(stor)).toBeNull();
    expect(layerDrive(stor)).toBeNull();
    const [motorTul] = pair(motorRight, null);
    expect(optionsSummary(motorTul)).toBe('Motor · Şarjlı · Sağ');
  });

  it('motor ek kalemi tek ve başlangıç bölmesinde; manuele dönünce siliniyor', () => {
    const [tul, stor] = pair(null, null);
    let layers: ProductLayer[] = applyOptionsPatch([tul, stor], 'tul', { drive: { kind: 'motor', power: 'rechargeable' } });
    const drives = (layer: ProductLayer) => layer.addons.filter((addon) => addon.source === 'drive');
    expect(drives(layers[0])).toHaveLength(1);
    expect(drives(layers[0])[0].name).toBe('Motor · Şarjlı');
    expect(drives(layers[1])).toHaveLength(0);
    layers = applyOptionsPatch(layers, 'tul', { drive: { kind: 'manual' } });
    expect(drives(layers[0])).toHaveLength(0);
  });

  it('hızlı menü: stor bölmesinden seçenek hedefi başlangıç bölmesi (saf yardımcı)', () => {
    const [tul, stor] = pair(null, null);
    expect(optionsOwner([tul, stor], stor).id).toBe('tul');
    expect(optionsOwner([tul, stor], tul).id).toBe('tul');
    const single = { ...createMechanical('stor'), id: 's' } as ProductLayer;
    expect(optionsOwner([single], single)).toBe(single);
  });
});

describe('AE: çizim geometrisi', () => {
  const win = (layers: ProductLayer[]) => productLayerPlacements(layers, [], [], BODY, 300);
  const by = (placements: ReturnType<typeof win>, id: string) => placements.find((p) => p.id === id)!;
  const frame = { originX: 0, originY: 0, scale: 1, bodyBottom: BODY.bottom, body: BODY, fontFamily: 'x' };

  it('pairFullBox, pairPartBox in tersi', () => {
    const full = { x: 10, y: 20, width: 100, height: 60 };
    expect(pairFullBox({ ...full, height: 30 }, 'tul')).toEqual(full);
    expect(pairFullBox({ x: 10, y: 50, width: 100, height: 30 }, 'stor')).toEqual(full);
    expect(pairFullBox(full, null)).toEqual(full);
  });

  it('çift zincir: twinX, kutu tepesinden y1, stor altından sarkma, gövde sınırı; sol ve sağ aynası', () => {
    for (const side of ['left', 'right'] as const) {
      const placements = win([...pair(null, side)]);
      const t = by(placements, 'tul');
      const s = by(placements, 'stor');
      const full = pairFullBox(t, 'tul');
      const chain = chainShape(t, BODY)!;
      const bottom = s.y + s.height;
      expect(bottom).toBeCloseTo(full.y + full.height, 6);
      const x = side === 'right' ? full.x + full.width - CHAIN_INSET_DP : full.x + CHAIN_INSET_DP;
      expect(chain.x).toBeCloseTo(x, 6);
      expect(chain.twinX).toBeCloseTo(side === 'right' ? x - TUL_STOR_CHAIN_GAP_DP : x + TUL_STOR_CHAIN_GAP_DP, 6);
      expect(chain.y1).toBeCloseTo(full.y, 6);
      const expected = Math.min(bottom + full.height * CHAIN_LENGTH_RATIO, BODY.bottom - CHAIN_DOT_RADIUS_DP);
      expect(chain.y2).toBeCloseTo(Math.max(bottom, expected), 6);
      expect(chain.y2).toBeGreaterThan(bottom - 1e-9);
      expect(chain.y2).toBeLessThanOrEqual(BODY.bottom - CHAIN_DOT_RADIUS_DP + 1e-9);
      expect(chain.x).toBeGreaterThanOrEqual(full.x);
      expect(chain.x).toBeLessThanOrEqual(full.x + full.width);
      expect(chainShape(s, BODY)).toBeNull(); // stor bölmesi kendi zincirini çizmez
    }
  });

  it('motor seçiliyken zincir çizilmez; yön yoksa da çizilmez', () => {
    const placements = win([...pair(motorRight, 'left')]);
    expect(by(placements, 'tul').chainSide).toBeNull();
    expect(chainShape(by(placements, 'tul'), BODY)).toBeNull();
    expect(chainShape(by(win([...pair(null, null)]), 'tul'), BODY)).toBeNull();
  });

  it('diğer tiplerde twinX yok; tepeden başlar (§E), x ve sarkma eski değerde', () => {
    for (const type of ['stor', 'dikey_stor', 'zebra', 'jaluzi'] as const) {
      const layer = { ...createMechanical(type), id: 's', chainSide: 'right' } as ProductLayer;
      const p = by(win([layer]), 's');
      const chain = chainShape(p, BODY)!;
      const bottom = p.y + p.height;
      expect(chain.twinX).toBeUndefined();
      expect(chain.x).toBeCloseTo(p.x + p.width - CHAIN_INSET_DP, 6);
      expect(chain.y1).toBeCloseTo(p.y, 6); // kutunun tepesi
      expect(chain.y2).toBeCloseTo(Math.max(bottom, Math.min(bottom + p.height * CHAIN_LENGTH_RATIO, BODY.bottom - CHAIN_DOT_RADIUS_DP)), 6);
      expect(chain.dot).toEqual({ x: chain.x, y: chain.y2 });
    }
  });

  it('plise ve motorlu kutuda zincir yok (§E)', () => {
    const plise = { ...createMechanical('plise'), id: 'p', chainSide: 'right' } as ProductLayer;
    expect(chainShape(by(win([plise]), 'p'), BODY)).toBeNull();
    const motor = {
      ...createMechanical('zebra'),
      id: 'z',
      chainSide: 'right',
      options: { drive: { kind: 'motor', power: null, side: 'left' }, jumboFrame: null },
    } as ProductLayer;
    expect(chainShape(by(win([motor]), 'z'), BODY)).toBeNull();
  });

  it('silindir yalnız başlangıç bölmesinde, kutunun tepesinde', () => {
    const placements = win([...pair(motorRight, null)]);
    const t = by(placements, 'tul');
    const s = by(placements, 'stor');
    const tulOps = layerDetailOps(t, BODY).filter((op) => op.op === 'rect');
    expect(tulOps).toHaveLength(1);
    const cylinder = tulOps[0] as { y: number; height: number };
    expect(cylinder.y + cylinder.height).toBeLessThanOrEqual(t.y + 1e-9);
    expect(layerDetailOps(s, BODY).filter((op) => op.op === 'rect')).toHaveLength(0);
  });

  it('drawnChainSide: stor bölmesi null', () => {
    const [tul, stor] = pair(null, 'left');
    expect(drawnChainSide(tul)).toBe('left');
    expect(drawnChainSide(stor)).toBeNull();
  });

  it('chainObstacles çift çizgiyi de görür: etiket iki çizgiyle çakışmaz', () => {
    const placements = win([...pair(null, 'left')]);
    const obstacles = chainObstacles(placements, BODY);
    expect(obstacles).toHaveLength(1);
    expect(obstacles[0].twinX).toBeDefined();
    const panel = { ...by(placements, 'tul'), shape: 'panel' as const, type: 'tul' as const, labelX: 0, labelWidth: 400, labelTop: 0 };
    const spot = panelLabelSpot(panel, 40, obstacles, BODY);
    const chain = obstacles[0];
    const low = Math.min(chain.x, chain.twinX!);
    const high = Math.max(chain.x, chain.twinX!);
    expect(spot.cx - 20 >= high || spot.cx + 20 <= low || spot.top > chain.y2).toBe(true);
  });

  it('SVG: iki çizgi ve iki nokta; tek zincirde bir çizgi', () => {
    const t = by(win([...pair(null, 'right')]), 'tul');
    const svg = layerChainSvg(t, frame);
    expect(svg.match(/<line /g)).toHaveLength(2);
    expect(svg.match(/<circle /g)).toHaveLength(2);
    const stor = by(win([{ ...createMechanical('stor'), id: 's', chainSide: 'left' } as ProductLayer]), 's');
    expect(layerChainSvg(stor, frame).match(/<line /g)).toHaveLength(1);
  });
});
