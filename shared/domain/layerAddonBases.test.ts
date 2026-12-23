import { applyOptionsPatch } from './layerOptions';
import { syncDriveAddon } from './layerAddons';
import { createFon, createMechanical, createTul } from './product';
import type { FonLayer, JaluziLayer, LayerAddon, ProductLayer, StorLayer, TulLayer } from './types';

// Teslim Revize AH §2: ek kalem tabanları, toplama miktarı, motor adı.

const patch = (layer: ProductLayer, next: Parameters<typeof applyOptionsPatch>[2]): ProductLayer => applyOptionsPatch([layer], layer.id, next)[0];
const optionAddons = (layer: ProductLayer): LayerAddon[] => layer.addons.filter((addon) => addon.source === 'option');
const addon = (name: string, over: Partial<LayerAddon> = {}): LayerAddon => ({ id: `a-${name}`, name, unit: 'adet', quantity: 1, unitPrice: null, source: 'option', supplyStatus: 'not_ordered', supplyOrderedAt: null, ...over });

describe('toplama kalemi', () => {
  it('fon toplaması 1 adet kalem açar, kapanınca siler', () => {
    const fon = createFon('left') as FonLayer;
    const on = patch(fon, { gather: true });
    expect(optionAddons(on).map((a) => [a.name, a.unit, a.quantity, a.unitPrice])).toEqual([['Toplama', 'adet', 1, null]]);
    expect(patch(on, { gather: false }).addons).toEqual([]);
  });

  it('tül sol 1, sol + sağ 2 adet; taraf değişimi eski adede eşit miktarı günceller', () => {
    const tul = createTul() as TulLayer;
    const left = patch(tul, { gather: 'left' });
    expect(optionAddons(left).map((a) => a.quantity)).toEqual([1]);
    const both = patch(left, { gather: 'both' });
    expect(optionAddons(both).map((a) => a.quantity)).toEqual([2]);
    expect(optionAddons(patch(both, { gather: 'right' })).map((a) => a.quantity)).toEqual([1]);
    expect(patch(both, { gather: null }).addons).toEqual([]);
    expect(optionAddons(patch(tul, { gather: 'both' })).map((a) => a.quantity)).toEqual([2]);
  });

  it('elle değiştirilmiş miktar ya da birim taraf değişiminde korunur', () => {
    const tul = createTul() as TulLayer;
    const both = patch(tul, { gather: 'both' });
    const edited: ProductLayer = { ...both, addons: both.addons.map((a) => ({ ...a, quantity: 5 })) } as ProductLayer;
    expect(optionAddons(patch(edited, { gather: 'left' })).map((a) => a.quantity)).toEqual([5]);
    const meters: ProductLayer = { ...both, addons: both.addons.map((a) => ({ ...a, unit: 'mt' as const, quantity: 2 })) } as ProductLayer;
    expect(optionAddons(patch(meters, { gather: 'left' })).map((a) => [a.unit, a.quantity])).toEqual([['mt', 2]]);
  });

  it('kapanınca "Taban · etiket" kalemi de silinir; elle eklenen kalem kalır', () => {
    const fon = createFon('left') as FonLayer;
    const with2: ProductLayer = {
      ...fon,
      options: { ...fon.options, border: 'left' as const },
      addons: [addon('Bordür · Kadife', { unitPrice: 9 }), addon('Bordür', { source: 'manual' })],
    } as ProductLayer;
    expect(patch(with2, { border: null }).addons.map((a) => a.name)).toEqual(['Bordür']);
  });

  it('seçeneği zaten açık eski katmana geriye dönük kalem açılmaz', () => {
    const fon = createFon('left') as FonLayer;
    const old: ProductLayer = { ...fon, options: { ...fon.options, gather: true } } as ProductLayer;
    expect(patch(old, { color: '#AABBCC' }).addons).toEqual([]);
  });

  it('aynı tabanın kalemi (Taban · etiket) varsa ikincisi açılmaz', () => {
    const fon = createFon('left') as FonLayer;
    const layer: ProductLayer = { ...fon, addons: [addon('Toplama · Pensli')] } as ProductLayer;
    expect(patch(layer, { gather: true }).addons.map((a) => a.name)).toEqual(['Toplama · Pensli']);
  });
});

describe('Zıgıl ve Jumbo Kasa', () => {
  it('kendiliğinden kalem açmaz; kapanınca tabanın kalemi silinir', () => {
    const jaluzi = createMechanical('jaluzi') as JaluziLayer;
    const on = patch(jaluzi, { zigil: true });
    expect(on.addons).toEqual([]);
    const withAddon: ProductLayer = { ...on, addons: [addon('Zıgıl · Düz', { unitPrice: 4 })] } as ProductLayer;
    expect(patch(withAddon, { zigil: null }).addons).toEqual([]);

    const stor = createMechanical('stor') as StorLayer;
    const jumbo = patch(stor, { jumboFrame: true });
    expect(jumbo.addons).toEqual([]);
    const stored: ProductLayer = { ...jumbo, addons: [addon('Jumbo Kasa')] } as ProductLayer;
    expect(patch(stored, { jumboFrame: null }).addons).toEqual([]);
    expect(patch({ ...stored, options: { ...(stored as StorLayer).options, jumboFrame: false } } as ProductLayer, { slatCount: 2 }).addons.map((a) => a.name)).toEqual(['Jumbo Kasa']);
  });
});

describe('motor kalemi adı', () => {
  const motorStor = (): ProductLayer => patch(createMechanical('stor'), { drive: { kind: 'motor', power: 'rechargeable' } });

  it('otomatik ad motor tipiyle güncellenir, fiyat kalır', () => {
    const priced: ProductLayer = { ...motorStor(), addons: motorStor().addons.map((a) => ({ ...a, unitPrice: 800 })) } as ProductLayer;
    const next = patch(priced, { drive: { power: 'electric' } });
    expect(next.addons.map((a) => [a.name, a.unitPrice])).toEqual([['Motor · Elektrikli', 800]]);
  });

  it('katalogdan gelmiş ada dokunulmaz, fiyat kalır', () => {
    const base = motorStor();
    const renamed: ProductLayer = { ...base, addons: base.addons.map((a) => ({ ...a, name: 'Motor · Somfy', unitPrice: 1200 })) } as ProductLayer;
    const next = patch(renamed, { drive: { power: 'electric' } });
    expect(next.addons.map((a) => [a.name, a.unitPrice])).toEqual([['Motor · Somfy', 1200]]);
  });

  it('kind değişince drive kalemi silinir; redüktör kendiliğinden kalem açmaz', () => {
    const jaluzi = patch(createMechanical('jaluzi'), { drive: { kind: 'motor' } });
    expect(jaluzi.addons.map((a) => a.name)).toEqual(['Motor']);
    const reducer = patch(jaluzi, { drive: { kind: 'reducer' } });
    expect(reducer.addons).toEqual([]);
    expect(syncDriveAddon(reducer, reducer)).toBe(reducer);
  });
});
