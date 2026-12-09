import { applyLayerComponent, componentDetailKind, componentTargets, componentUnavailableHint, componentUsesCatalog, LAYER_COMPONENTS, type LayerComponent } from '@shared/domain/layerComponents';
import { createFon, createGuneslik, createMechanical, createMechanicalPair, createRustik, createTul, createWallpaper } from '@shared/domain/product';
import type { FonLayer, JaluziLayer, ProductLayer, StorLayer, TulLayer } from '@shared/domain/types';

// Teslim Revize AH §3: saf bileşen kuralı.

const ids = (layers: readonly ProductLayer[]) => layers.map((layer) => layer.id);
const adetPick = { label: 'Pensli', unit: 'adet' as const, unitPrice: 120 };
const mtPick = { label: 'Kadife', unit: 'mt' as const, unitPrice: 45 };

describe('LAYER_COMPONENTS', () => {
  it('sıra: Toplama, Motor, Redüktör, Kurdele, Jumbo Kasa, Zıgıl (Bordür, Saçak, Bulyon hedef listesinde yok)', () => {
    expect(LAYER_COMPONENTS.map((entry) => entry.label)).toEqual(['Toplama', 'Motor', 'Redüktör', 'Kurdele', 'Jumbo Kasa', 'Zıgıl']);
  });
});

describe('componentTargets', () => {
  const tul = createTul();
  const fon = createFon('left');
  const stor = createMechanical('stor');
  const zebra = createMechanical('zebra');
  const jaluzi = createMechanical('jaluzi');
  const plise = createMechanical('plise');
  const [tulPart, storPart] = createMechanicalPair('tul_stor', null);
  const all: ProductLayer[] = [tul, fon, stor, zebra, jaluzi, plise, tulPart, storPart, createGuneslik(), createRustik([]), createWallpaper()];

  it('her bileşen için doğru hedefler, pencere sırasıyla', () => {
    const expected: Record<LayerComponent, string[]> = {
      gather: [tul.id, fon.id],
      motor: [stor.id, zebra.id, jaluzi.id, tulPart.id],
      reducer: [jaluzi.id],
      ribbon: [jaluzi.id],
      jumbo: [stor.id, zebra.id],
      zigil: [jaluzi.id],
    };
    for (const { component } of LAYER_COMPONENTS) expect(ids(componentTargets(all, component))).toEqual(expected[component]);
  });

  it('tül stor yalnız başlangıç bölmesi; plise, güneşlik, rustik, duvar kağıdı hiç yok', () => {
    for (const { component } of LAYER_COMPONENTS) {
      const targets = ids(componentTargets(all, component));
      expect(targets).not.toContain(storPart.id);
      expect(targets).not.toContain(plise.id);
    }
  });

  it('zaten sahip olan listelenmez', () => {
    const readyFon = { ...fon, options: { ...fon.options, gather: true, border: 'left' as const } } as FonLayer;
    const readyTul = { ...tul, options: { gather: 'left' as const } } as TulLayer;
    const motorStor = { ...stor, options: { ...(stor as StorLayer).options, drive: { kind: 'motor' as const, power: null, side: null }, jumboFrame: true } } as StorLayer;
    const set = [readyFon, readyTul, motorStor];
    expect(componentTargets(set, 'gather')).toEqual([]);
    expect(componentTargets(set, 'motor')).toEqual([]);
    expect(componentTargets(set, 'jumbo')).toEqual([]);
  });
});

describe('componentUnavailableHint', () => {
  it('eklenebiliyorsa null', () => {
    const layers = [createTul(), createMechanical('jaluzi'), createMechanical('stor')];
    for (const { component } of LAYER_COMPONENTS) expect(componentUnavailableHint(layers, component)).toBeNull();
  });

  it('hedef perde yoksa hangi perde gerektiğini söyler', () => {
    const layers: ProductLayer[] = [createMechanical('plise'), createGuneslik()];
    expect(componentUnavailableHint(layers, 'gather')).toBe('Tül ya da fon yok');
    expect(componentUnavailableHint(layers, 'motor')).toBe('Uygun mekanik yok');
    expect(componentUnavailableHint(layers, 'reducer')).toBe('Jaluzi yok');
    expect(componentUnavailableHint(layers, 'ribbon')).toBe('Jaluzi yok');
    expect(componentUnavailableHint(layers, 'zigil')).toBe('Jaluzi yok');
    expect(componentUnavailableHint(layers, 'jumbo')).toBe('Stor ya da zebra yok');
  });

  it('stor varken redüktör: stor redüktör almaz, jaluzi gerekir', () => {
    expect(componentUnavailableHint([createMechanical('stor')], 'reducer')).toBe('Jaluzi yok');
  });

  it('tül stor yalnız stor bölmesiyle motor hedefi sayılmaz', () => {
    const [, storPart] = createMechanicalPair('tul_stor', null);
    expect(componentUnavailableHint([storPart], 'motor')).toBe('Uygun mekanik yok');
  });

  it('uygun perdelerin hepsinde zaten varsa "Hepsinde ekli"', () => {
    const tul = createTul();
    const readyTul = { ...tul, options: { gather: 'left' as const } } as TulLayer;
    const stor = createMechanical('stor');
    const jumboStor = { ...stor, options: { ...(stor as StorLayer).options, jumboFrame: true } } as StorLayer;
    expect(componentUnavailableHint([readyTul], 'gather')).toBe('Hepsinde ekli');
    expect(componentUnavailableHint([jumboStor], 'jumbo')).toBe('Hepsinde ekli');
  });
});

describe('detay türü ve katalog', () => {
  it('tül toplaması taraf, fon toplaması adımsız, yönlü bileşenler yön, kurdele renk', () => {
    expect(componentDetailKind('gather', createTul())).toBe('gatherSide');
    expect(componentDetailKind('gather', createFon('left'))).toBe('none');
    for (const component of ['motor', 'reducer'] as const) expect(componentDetailKind(component, createFon('left'))).toBe('side');
    expect(componentDetailKind('ribbon', createMechanical('jaluzi'))).toBe('color');
    expect(componentDetailKind('jumbo', createMechanical('stor'))).toBe('none');
    expect(componentDetailKind('zigil', createMechanical('jaluzi'))).toBe('none');
  });

  it('Kurdele hariç hepsi katalog kullanır', () => {
    expect(LAYER_COMPONENTS.filter((entry) => !componentUsesCatalog(entry.component)).map((entry) => entry.component)).toEqual(['ribbon']);
  });
});

describe('applyLayerComponent', () => {
  it('fon toplaması: seçimli adet kalemi (katalog fiyatı kopya), seçimsiz otomatik fiyatsız kalem', () => {
    const fon = createFon('left');
    const picked = applyLayerComponent([fon], fon.id, 'gather', null, adetPick)[0] as FonLayer;
    expect(picked.options.gather).toBe(true);
    expect(picked.addons.map((a) => [a.name, a.unit, a.quantity, a.unitPrice, a.source])).toEqual([['Toplama · Pensli', 'adet', 1, 120, 'option']]);
    const plain = applyLayerComponent([fon], fon.id, 'gather', null, null)[0];
    expect(plain.addons.map((a) => [a.name, a.quantity, a.unitPrice])).toEqual([['Toplama', 1, null]]);
  });

  it('tül sol + sağ 2 adet, sol 1 adet; detay yoksa aynı dizi', () => {
    const tul = createTul();
    const both = applyLayerComponent([tul], tul.id, 'gather', 'both', adetPick)[0] as TulLayer;
    expect(both.options.gather).toBe('both');
    expect(both.addons.map((a) => a.quantity)).toEqual([2]);
    expect(applyLayerComponent([tul], tul.id, 'gather', 'left', adetPick)[0].addons.map((a) => a.quantity)).toEqual([1]);
    const layers = [tul];
    expect(applyLayerComponent(layers, tul.id, 'gather', null, adetPick)).toBe(layers);
  });

  it('metre birimli katalog kaydı miktarı boş bırakır; fiyatı boş katalog fiyatı null', () => {
    const zebra = createMechanical('zebra');
    const jumbo = applyLayerComponent([zebra], zebra.id, 'jumbo', null, mtPick)[0];
    expect(jumbo.addons.map((a) => [a.name, a.unit, a.quantity, a.unitPrice])).toEqual([['Jumbo Kasa · Kadife', 'mt', null, 45]]);
    const jaluzi = createMechanical('jaluzi');
    const free = applyLayerComponent([jaluzi], jaluzi.id, 'zigil', null, { label: 'Özel', unit: 'm2', unitPrice: null })[0];
    expect(free.addons.map((a) => [a.unit, a.quantity, a.unitPrice])).toEqual([['m2', null, null]]);
  });

  it('motor: otomatik kalem güncellenir, çift kalem yok; yön yazılır', () => {
    const stor = createMechanical('stor');
    const motor = applyLayerComponent([stor], stor.id, 'motor', 'left', { label: 'Somfy', unit: 'adet', unitPrice: 1500 })[0] as StorLayer;
    expect(motor.options.drive).toEqual({ kind: 'motor', power: null, side: 'left' });
    expect(motor.addons.map((a) => [a.name, a.quantity, a.unitPrice, a.source])).toEqual([['Motor · Somfy', 1, 1500, 'drive']]);
    const noPick = applyLayerComponent([stor], stor.id, 'motor', 'right', null)[0];
    expect(noPick.addons.map((a) => [a.name, a.source])).toEqual([['Motor', 'drive']]);
  });

  it('Yönsüz Devam düğmesi akış kaynağından kalktı; yön adımı yalnız Sol, Sağ', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const source = (require('node:fs') as typeof import('node:fs')).readFileSync(`${__dirname}/../screens/measurement/components/ComponentAddFlow.tsx`, 'utf8');
    expect(source).not.toContain('Yönsüz');
    expect(source).toContain("const SIDES: readonly CurtainSide[] = ['left', 'right'];");
  });

  it('yönsüz motor ve redüktör yazılmaz: aynı dizi döner', () => {
    const stor = createMechanical('stor');
    const jaluzi = createMechanical('jaluzi');
    const storLayers = [stor];
    const jaluziLayers = [jaluzi];
    expect(applyLayerComponent(storLayers, stor.id, 'motor', null, null)).toBe(storLayers);
    expect(applyLayerComponent(storLayers, stor.id, 'motor', null, adetPick)).toBe(storLayers);
    expect(applyLayerComponent(jaluziLayers, jaluzi.id, 'reducer', null, null)).toBe(jaluziLayers);
    expect(applyLayerComponent(jaluziLayers, jaluzi.id, 'reducer', null, adetPick)).toBe(jaluziLayers);
  });

  it('redüktör kendiliğinden kalem açmaz, seçimle drive kalemi kurar', () => {
    const jaluzi = createMechanical('jaluzi');
    expect(applyLayerComponent([jaluzi], jaluzi.id, 'reducer', 'right', null)[0].addons).toEqual([]);
    const picked = applyLayerComponent([jaluzi], jaluzi.id, 'reducer', 'right', adetPick)[0] as JaluziLayer;
    expect(picked.options.drive).toEqual({ kind: 'reducer', power: null, side: 'right' });
    expect(picked.addons.map((a) => [a.name, a.source, a.quantity])).toEqual([['Redüktör · Pensli', 'drive', 1]]);
  });

  it('jumbo ve zıgıl: katalogsuz kalem yok, katalogdan kalem var', () => {
    const stor = createMechanical('stor');
    const bare = applyLayerComponent([stor], stor.id, 'jumbo', null, null)[0] as StorLayer;
    expect(bare.options.jumboFrame).toBe(true);
    expect(bare.addons).toEqual([]);
    const picked = applyLayerComponent([stor], stor.id, 'jumbo', null, adetPick)[0];
    expect(picked.addons.map((a) => [a.name, a.quantity])).toEqual([['Jumbo Kasa · Pensli', 1]]);
    const jaluzi = createMechanical('jaluzi');
    const zigil = applyLayerComponent([jaluzi], jaluzi.id, 'zigil', null, null)[0] as JaluziLayer;
    expect(zigil.options.zigil).toBe(true);
    expect(zigil.addons).toEqual([]);
  });

  it('kurdele: renkli ve renksiz, kalem yok', () => {
    const jaluzi = createMechanical('jaluzi');
    const colored = applyLayerComponent([jaluzi], jaluzi.id, 'ribbon', '#AA3300', null)[0] as JaluziLayer;
    expect(colored.options.ribbon).toBe(true);
    expect(colored.options.ribbonColor).toBe('#AA3300');
    expect(colored.addons).toEqual([]);
    const plain = applyLayerComponent([jaluzi], jaluzi.id, 'ribbon', null, adetPick)[0] as JaluziLayer;
    expect(plain.options.ribbon).toBe(true);
    expect(plain.options.ribbonColor).toBeNull();
    expect(plain.addons).toEqual([]);
  });

  it('uygunsuz hedef aynı diziyi döner: ikinci ekleme, yanlış tip, bilinmeyen id', () => {
    const fon = createFon('left');
    const once = applyLayerComponent([fon], fon.id, 'gather', null, adetPick);
    expect(applyLayerComponent(once, fon.id, 'gather', null, adetPick)).toBe(once);
    const stor = createMechanical('stor');
    const layers = [stor];
    expect(applyLayerComponent(layers, stor.id, 'ribbon', null, null)).toBe(layers);
    expect(applyLayerComponent(layers, 'yok', 'jumbo', null, null)).toBe(layers);
    const tulLayers = [createTul()];
    expect(applyLayerComponent(tulLayers, tulLayers[0].id, 'gather', null, null)).toBe(tulLayers); // taraf seçilmeden tül toplaması olmaz
  });

  it('tül stor: başlangıç bölmesine motor yazılır, stor bölmesi uygunsuz', () => {
    const pair = createMechanicalPair('tul_stor', null);
    const layers: ProductLayer[] = [...pair];
    const done = applyLayerComponent(layers, pair[0].id, 'motor', 'left', null);
    expect(done[0].addons.map((a) => a.name)).toEqual(['Motor']);
    expect(applyLayerComponent(layers, pair[1].id, 'motor', 'left', null)).toBe(layers);
  });
});
