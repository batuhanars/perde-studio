import { rowToLayer, layerToRow } from '../persistence/rows';
import { drawnChainSide } from './product';
import { categoryForProduct } from './catalog';
import { componentTargets } from './layerComponents';
import { applyOptionsPatch } from './layerOptions';
import { optionsFormRows } from './optionsForm';
import {
  quantityFormula,
  quantityUnit,
  recomputeAutoQuantities,
  suggestedQuantity,
  suggestedQuantityMissing,
} from './pricing';
import { canHaveChain, createMechanical, hasChain, isMechanicalLayer, productLayerLabels } from './product';
import { driveChoices, hasOptions, layerDrive, optionsSummary, parseProductOptions, serializeProductOptions } from './productOptions';
import { MECHANICAL_TYPES, PRODUCT_TYPES, productTypeLabel } from './productTypes';
import type { KatlamaLayer, ProductLayer, Window } from './types';

/** Teslim Revize BM-1: `katlama` mekanik türü (tip, seçenek, fiyat, satır eşlemesi). */

const make = (patch: Partial<KatlamaLayer> = {}): KatlamaLayer => ({ ...(createMechanical('katlama') as KatlamaLayer), ...patch });
const winOf = (...productLayers: ProductLayer[]): Window => ({ widthSegments: [], productLayers }) as unknown as Window;
const settings = (patch: Record<string, unknown> = {}) =>
  ({ fabricAllowanceCm: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null, ...patch }) as never;

describe('katlama: tür', () => {
  it('plise ile duvar kağıdı arasında, mekanik grupta, adı "Katlama"', () => {
    const types = PRODUCT_TYPES.map((definition) => definition.type as string);
    expect(types.indexOf('katlama')).toBe(types.indexOf('plise') + 1);
    expect(MECHANICAL_TYPES).toContain('katlama');
    expect(productTypeLabel('katlama')).toBe('Katlama');
  });

  it('yeni katman: ölçüsüz, çiftsiz, zinciri olan mekanik', () => {
    const layer = make();
    expect(layer).toMatchObject({ type: 'katlama', width: null, height: null, pairId: null, pairPart: null, chainSide: null });
    expect(layer.options).toEqual({ color: null, drive: { kind: null, power: null, side: null } });
    expect(isMechanicalLayer(layer)).toBe(true);
    expect(hasChain('katlama')).toBe(true);
    expect(productLayerLabels([layer, make()])).toEqual(['Katlama 1', 'Katlama 2']);
  });
});

describe('katlama: seçenekler', () => {
  it('yalnız renk, çalışma şekli (manuel, motor) ve yön', () => {
    expect(hasOptions('katlama')).toBe(true);
    expect(driveChoices(make())).toEqual(['manual', 'motor']);
    const rows = optionsFormRows(winOf(make()), make()).map((row) => ('title' in row ? row.title : row.kind));
    expect(rows).toEqual(['Renk', 'Çalışma Şekli', 'Zincir Yönü']);
  });

  it('motor: zincir okunmaz, güç ve yön saklanır, özet yazılır', () => {
    const manual = make({ chainSide: 'right' });
    expect(canHaveChain(manual)).toBe(true);
    expect(drawnChainSide(manual)).toBe('right');
    expect(optionsSummary(manual)).toBe('Zincir Sağ');

    const [motor] = applyOptionsPatch([manual], manual.id, { drive: { kind: 'motor', power: 'electric', side: 'left' } });
    expect(layerDrive(motor)).toEqual({ kind: 'motor', power: 'electric', side: 'left' });
    expect(drawnChainSide(motor)).toBeNull();
    expect(optionsSummary(motor)).toBe('Motor · Elektrikli · Sol');
    expect(motor.addons.map((addon) => addon.name)).toEqual(['Motor · Elektrikli']);
  });

  it('saklama: varsayılan NULL, dolu seçenek gidiş-dönüşte aynı', () => {
    expect(serializeProductOptions('katlama', make().options)).toBeNull();
    const options = { color: '#3A3F45', drive: { kind: 'motor' as const, power: null, side: 'right' as const } };
    expect(parseProductOptions('katlama', serializeProductOptions('katlama', options))).toEqual(options);
  });

  it('motor ve jumbo: motor hedefi olur, jumbo/kurdele olmaz', () => {
    const layer = make();
    expect(componentTargets([layer], 'motor')).toHaveLength(1);
    for (const component of ['jumbo', 'ribbon', 'zigil', 'reducer', 'gather'] as const) expect(componentTargets([layer], component)).toEqual([]);
  });
});

describe('katlama: fiyat', () => {
  const sized = make({ width: 50, height: 100 });

  it('Mekanik kataloğu, m², öneri en × boy', () => {
    expect(categoryForProduct('katlama')).toBe('mechanical');
    expect(quantityUnit('katlama')).toBe('m2');
    expect(suggestedQuantity(sized, winOf(sized), [], settings())).toBe(0.5);
    expect(quantityFormula(sized, winOf(sized), [], settings())).toBe('50 × 100 cm = 0,50 m²');
  });

  it('en az mekanik m² uygulanmaz (stor yükseltilir), yuvarlama uygulanır', () => {
    const rules = settings({ minMechanicalM2: 1, minPliseM2: 1 });
    expect(suggestedQuantity(sized, winOf(sized), [], rules)).toBe(0.5);
    const stor = { ...createMechanical('stor'), width: 50, height: 100 } as ProductLayer;
    expect(suggestedQuantity(stor, winOf(stor), [], rules)).toBe(1);
    const odd = make({ width: 55, height: 100 });
    expect(suggestedQuantity(odd, winOf(odd), [], settings({ quantityRoundStep: 0.1 }))).toBe(0.6);
  });

  it('eksik ölçü adı; ölçü değişince otomatik miktar yenilenir', () => {
    expect(suggestedQuantityMissing(make(), winOf(make()), [], settings())).toBe('width');
    expect(suggestedQuantityMissing(make({ width: 50 }), winOf(make()), [], settings())).toBe('height');
    const before = make({ width: 50, height: 100 });
    const after = { ...before, width: 100 };
    expect(recomputeAutoQuantities(winOf(before), winOf(after), [], settings()).productLayers[0].pricing.quantity).toBe(1);
  });
});

describe('katlama: satır eşlemesi', () => {
  it('katlama satırı katlama okunur (tül stora düşmez)', () => {
    const layer = make({ segmentId: 's1', chainSide: 'left', width: 80, height: 120 });
    const row = layerToRow(layer, 'w1', 0, 'o1');
    expect(row).toMatchObject({ type: 'katlama', segment_id: 's1', chain_side: 'left', pair_id: null, pair_part: null, options: null });
    expect(rowToLayer(row)).toEqual(layer);
  });
});
