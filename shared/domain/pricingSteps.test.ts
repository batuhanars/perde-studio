import { createMechanical, createRustik } from './product';
import { hasPleatStep, initialOpenStep, pricingStepsOf, secondStepOf, stepAfterSelect } from './pricingSteps';
import type { ProductLayer } from './types';

// Teslim Revize AO2: fiyat penceresi adım mantığı.

function withPricing(layer: ProductLayer, patch: Partial<ProductLayer['pricing']>): ProductLayer {
  return { ...layer, pricing: { ...layer.pricing, ...patch } } as ProductLayer;
}
function fabricLayer(type: 'tul' | 'fon' | 'guneslik'): ProductLayer {
  const base = createMechanical('stor', null);
  return {
    ...base,
    type,
    options: type === 'tul' ? { gather: null } : undefined,
  } as unknown as ProductLayer;
}

describe('pricingSteps: adımlar', () => {
  it('jaluzi: Katalog + Tür', () => {
    const layer = createMechanical('jaluzi', null);
    expect(pricingStepsOf(layer)).toEqual(['catalog', 'variant']);
    expect(secondStepOf(layer)).toBe('variant');
  });
  it('tül, fon, güneşlik: Katalog + Pile', () => {
    for (const type of ['tul', 'fon', 'guneslik'] as const) expect(pricingStepsOf(fabricLayer(type))).toEqual(['catalog', 'pleat']);
  });
  it('varsayılan dışı birimde pile adımı yok', () => {
    expect(hasPleatStep(withPricing(fabricLayer('tul'), { unit: 'adet' }))).toBe(false);
    expect(pricingStepsOf(withPricing(fabricLayer('tul'), { unit: 'adet' }))).toEqual(['catalog']);
  });
  it('rustik, stor: yalnız Katalog', () => {
    expect(pricingStepsOf(createRustik())).toEqual(['catalog']);
    expect(pricingStepsOf(createMechanical('stor', null))).toEqual(['catalog']);
  });
});

describe('initialOpenStep (madde 10)', () => {
  it('kayıt seçilmemiş: Katalog (her ürün)', () => {
    expect(initialOpenStep(createMechanical('jaluzi', null))).toBe('catalog');
    expect(initialOpenStep(fabricLayer('tul'))).toBe('catalog');
    expect(initialOpenStep(createRustik())).toBe('catalog');
  });
  it('kayıt seçili, tül, pile yok: Pile', () => {
    expect(initialOpenStep(withPricing(fabricLayer('tul'), { fabricId: 'f1' }))).toBe('pleat');
    expect(initialOpenStep(withPricing(fabricLayer('fon'), { fabricId: 'f1' }))).toBe('pleat');
  });
  it('kayıt seçili, pile seçili: hepsi katlı', () => {
    expect(initialOpenStep(withPricing(fabricLayer('tul'), { fabricId: 'f1', pleatTypeId: 'p1' }))).toBeNull();
  });
  it('güneşlik: pile isteğe bağlı, açtırmaz', () => {
    expect(initialOpenStep(withPricing(fabricLayer('guneslik'), { fabricId: 'f1' }))).toBeNull();
  });
  it('jaluzi: kayıt seçili, tür yok: hepsi katlı (tür isteğe bağlı)', () => {
    expect(initialOpenStep(withPricing(createMechanical('jaluzi', null), { fabricId: 'f1' }))).toBeNull();
  });
  it('rustik, stor: kayıt seçili: hepsi katlı', () => {
    expect(initialOpenStep(withPricing(createRustik(), { fabricId: 'f1' }))).toBeNull();
    expect(initialOpenStep(withPricing(createMechanical('stor', null), { fabricId: 'f1' }))).toBeNull();
  });
  it('salt okunur siparişte de aynı kural (readOnly adım mantığını değiştirmez)', () => {
    expect(initialOpenStep(withPricing(fabricLayer('tul'), { fabricId: 'f1', pleatTypeId: 'p1' }))).toBeNull();
  });
});

describe('stepAfterSelect (madde 11)', () => {
  it('Katalogda kayıt seçilince ikinci adım açılır, yoksa hepsi katlı', () => {
    expect(stepAfterSelect('catalog', createMechanical('jaluzi', null))).toBe('variant');
    expect(stepAfterSelect('catalog', fabricLayer('tul'))).toBe('pleat');
    expect(stepAfterSelect('catalog', fabricLayer('guneslik'))).toBe('pleat');
    expect(stepAfterSelect('catalog', createRustik())).toBeNull();
    expect(stepAfterSelect('catalog', createMechanical('stor', null))).toBeNull();
  });
  it('ikinci adımda seçim: hepsi katlı', () => {
    expect(stepAfterSelect('variant', createMechanical('jaluzi', null))).toBeNull();
    expect(stepAfterSelect('pleat', fabricLayer('tul'))).toBeNull();
  });
});
