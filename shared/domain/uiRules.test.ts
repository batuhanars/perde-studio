import { catalogSectionTitle, fabricPriceUnitText, pricingCatalogScope, pricingStepTitles, pricingVariantChips } from './pricingPanel';
import { bulkSwitchState, fonChoices, isProductTypeDisabled } from './productPicker';
import { glassPositionText, panelUnits, sizeChipTone } from './productPanel';
import { componentTargetChoices, firstComponentStep, stepAfterComponentLayer } from './componentFlow';
import { pricingRowModel } from './pricingRowModel';
import { missingWidthCount, missingWidthText } from './panelSections';
import { createFon, createGuneslik, createMechanical, createMechanicalPair, createRustik, createTul } from './product';
import { createSegment, createWindow } from './window';
import type { ProductVariant } from './catalog';

// Web D4a2: tabletten shared'a taşınan arayüz kuralları.
function windowWith(kinds: ('wall' | 'glass')[]) {
  const win = createWindow([]);
  return { ...win, widthSegments: kinds.map((kind, index) => createSegment(kind, index)) };
}

describe('Ürün Ekle kuralları', () => {
  it('Orta seçenekleri iç duvarlardan: biri Orta, birden çoksa Orta 1, Orta 2', () => {
    expect(fonChoices(windowWith(['wall', 'glass', 'wall'])).map((c) => c.label)).toEqual(['Sol', 'Sağ', 'Sol + Sağ']);
    expect(fonChoices(windowWith(['wall', 'glass', 'wall', 'glass', 'wall'])).map((c) => c.label)).toEqual(['Sol', 'Sağ', 'Sol + Sağ', 'Orta']);
    expect(fonChoices(windowWith(['wall', 'glass', 'wall', 'glass', 'wall', 'glass', 'wall'])).map((c) => c.label)).toEqual(['Sol', 'Sağ', 'Sol + Sağ', 'Orta 1', 'Orta 2']);
    const middle = fonChoices(windowWith(['wall', 'glass', 'wall', 'glass', 'wall'])).find((c) => c.label === 'Orta');
    expect(middle).toMatchObject({ kind: 'pair' });
  });

  it('boş camların hepsine: yalnız 2+ camda görünür, boş cam yoksa pasif; tür pasifliği', () => {
    const one = { ...windowWith(['wall', 'glass', 'wall']), productLayers: [] };
    expect(bulkSwitchState(one, true)).toEqual({ show: false, available: true, on: false });
    const two = { ...windowWith(['wall', 'glass', 'wall', 'glass', 'wall']), productLayers: [] };
    expect(bulkSwitchState(two, true)).toEqual({ show: true, available: true, on: true });
    expect(bulkSwitchState(two, false).on).toBe(false);
    const glass = two.widthSegments.filter((s) => s.kind === 'glass');
    const full = { ...two, productLayers: glass.map((g) => createMechanical('stor', g.id)) };
    expect(isProductTypeDisabled(full, 'stor', true)).toBe(true);
    expect(isProductTypeDisabled(full, 'jaluzi', true)).toBe(false);
    expect(isProductTypeDisabled(full, 'stor', false)).toBe(false);
    expect(isProductTypeDisabled(full, 'tul', true)).toBe(false);
  });
});

describe('Ürünler bölümü kuralları', () => {
  it('çift tek karta birleşir, diğerleri tek; çip tonu', () => {
    const [a, b] = createMechanicalPair('plise', null);
    const layers = [createTul(), a, b, createFon('left')];
    const units = panelUnits(layers);
    expect(units.map((u) => u.length).sort()).toEqual([1, 1, 2]);
    expect(sizeChipTone(createTul())).toBe('neutral');
    expect(sizeChipTone(createRustik())).toBe('neutral');
    expect(sizeChipTone(createMechanical('stor', null))).toBe('amber');
  });

  it('cam konumu metni', () => {
    const win = windowWith(['wall', 'glass', 'wall', 'glass', 'wall']);
    const second = win.widthSegments.filter((s) => s.kind === 'glass')[1];
    expect(glassPositionText(win, second.id)).toBe('Cam 2');
    expect(glassPositionText(win, null)).toBe('');
  });

  it('eksik genişlik metni', () => {
    expect(missingWidthCount([{ width: null }, { width: 5 }])).toBe(1);
    expect(missingWidthText(0)).toBeNull();
    expect(missingWidthText(3)).toBe('3 eksik');
  });
});

describe('Kumaş ve Fiyat kuralları', () => {
  it('başlıklar ve kapsam', () => {
    expect(catalogSectionTitle('rustik', 'side_product')).toBe('1 · Rustik');
    expect(catalogSectionTitle('stor', 'mechanical')).toBe('1 · Mekanik Kataloğu');
    expect(catalogSectionTitle('tul', 'fabric')).toBe('1 · Kumaş Kataloğu');
    expect(pricingStepTitles(createGuneslik()).pleat).toBe('2 · Pile (isteğe bağlı)');
    expect(pricingStepTitles(createTul()).pleat).toBe('2 · Pile');
    expect(pricingCatalogScope(createRustik())).toMatchObject({ fabricUnits: ['mt'], newLabel: 'Yeni Rustik' });
    expect(pricingCatalogScope(createTul()).fabricUnits).toBeUndefined();
  });

  it('kaydın fiyatı ve birimi', () => {
    expect(fabricPriceUnitText({ unit: 'mt', unitPrice: null })).toBe('mt');
    expect(fabricPriceUnitText({ unit: 'mt', unitPrice: 670 })).toContain('/ mt');
  });

  it('tür çipleri yalnız tür adımı olan üründe; seçili arşivli tür başa gelir', () => {
    const variant = (id: string, archivedAt: string | null): ProductVariant => ({ id, productType: 'jaluzi', sortIndex: 0, name: id, unitPrice: 10, unit: 'm2', optionKey: null, archivedAt });
    const jaluzi = createMechanical('jaluzi', null);
    const variants = [variant('a', null), variant('b', '2026-01-01T00:00:00.000Z')];
    expect(pricingVariantChips(jaluzi, variants).map((v) => v.id)).toEqual(['a']);
    const picked = { ...jaluzi, pricing: { ...jaluzi.pricing, variantId: 'b' } };
    expect(pricingVariantChips(picked, variants).map((v) => v.id)).toEqual(['b', 'a']);
    expect(pricingVariantChips(createTul(), variants)).toEqual([]);
  });

  it('satır modeli kumaş adı yokken null, tutar satırı üretir', () => {
    const model = pricingRowModel(createTul(), [], [], []);
    expect(model.fabricName).toBeNull();
    expect(typeof model.amountLine).toBe('string');
  });
});

describe('Bileşen akışı adımları', () => {
  it('birden çok hedefte perde, tek hedefte detay ya da katalog', () => {
    const tuls = [createTul(), createTul()];
    expect(firstComponentStep(tuls, 'gatherSide', 'gather')).toBe('layer');
    expect(firstComponentStep([tuls[0]], 'gatherSide', 'gather')).toBe('detail');
    expect(stepAfterComponentLayer('none', 'motor')).toBe('catalog');
    expect(stepAfterComponentLayer('color', 'ribbon')).toBe('detail');
    expect(componentTargetChoices(tuls, 'gather').length).toBe(2);
  });
});
