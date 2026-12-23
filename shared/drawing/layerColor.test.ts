import type { SketchLayer, WindowSketch } from '../domain/document';
import { applyOptionsPatch } from '../domain/layerOptions';
import { createGuneslik, createMechanical, createMechanicalPair, createRustik, createTul, createWallpaper } from '../domain/product';
import {
  defaultOptions,
  mergeOptions,
  optionsSummary,
  type OptionedType,
  parseProductOptions,
  serializeProductOptions,
} from '../domain/productOptions';
import type { MechanicalLayer, PliseLayer, ProductLayer } from '../domain/types';
import { DOC_COLORS } from '../documents/documentColors';
import { windowSketchSvg } from '../documents/windowSketch';
import { layerToRow, rowToLayer } from '../persistence/rows';
import { mix } from './layerColors';
import { layerFillOverride, panelLabelNeedsBackdrop } from './layerDetails';
import { type BodyRect, productLayerPlacements } from './productLayerGeometry';

/** Perde rengi (Teslim Revize AQ): her kapsamdaki tipte okuma, saklama, çizim dolgusu ve metne girmeme. */

const SCOPE: readonly OptionedType[] = ['tul', 'guneslik', 'fon', 'stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama'];
const BODY: BodyRect = { left: 0, top: 0, right: 400, bottom: 200 };
const HEX = '#6D1F2F';

describe('AQ: seçenek okuma', () => {
  it('eski JSON (alan yok) null, dolu hex korunur, bozuk değer null', () => {
    for (const type of SCOPE) {
      const old = parseProductOptions(type, '{}') as { color: string | null };
      expect(old.color).toBeNull();
      expect((parseProductOptions(type, JSON.stringify({ color: HEX })) as { color: string | null }).color).toBe(HEX);
      expect((parseProductOptions(type, JSON.stringify({ color: 5 })) as { color: string | null }).color).toBeNull();
      expect((parseProductOptions(type, JSON.stringify({ color: '  ' })) as { color: string | null }).color).toBeNull();
      expect((defaultOptions(type) as { color: string | null }).color).toBeNull();
    }
  });

  it('mergeOptions rengi korur ve yazar', () => {
    for (const type of SCOPE) {
      const next = mergeOptions(type, defaultOptions(type), { color: HEX } as never) as { color: string | null };
      expect(next.color).toBe(HEX);
      expect((mergeOptions(type, next as never, { color: null } as never) as { color: string | null }).color).toBeNull();
    }
  });
});

describe('AQ: güneşlik saklama', () => {
  it('seçeneksiz eski satır (options NULL) okunur; renk yazılıp okunur; boşsa NULL saklanır', () => {
    const layer = createGuneslik();
    expect(layer.options).toEqual({ color: null });
    const emptyRow = layerToRow(layer, 'w1', 0, 'o1');
    expect(emptyRow.options).toBeNull();
    expect((rowToLayer({ ...emptyRow, options: null }) as typeof layer).options).toEqual({ color: null });

    const colored = { ...layer, options: { color: HEX } };
    const row = layerToRow(colored, 'w1', 0, 'o1');
    expect(row.options).toBe(JSON.stringify({ color: HEX }));
    expect((rowToLayer(row) as typeof layer).options).toEqual({ color: HEX });
    expect(serializeProductOptions('guneslik', { color: null })).toBeNull();
  });

  it('her tipin rengi satır gidiş-dönüşünde kalır', () => {
    const layers: ProductLayer[] = [
      { ...createTul(), options: { color: HEX, gather: null } },
      { ...(createMechanical('stor') as MechanicalLayer), options: { ...defaultOptions('stor'), color: HEX } } as MechanicalLayer,
      { ...(createMechanical('plise') as PliseLayer), options: { ...defaultOptions('plise'), color: HEX } },
    ];
    for (const layer of layers) {
      const back = rowToLayer(layerToRow(layer, 'w1', 0, 'o1')) as { options: { color: string | null } };
      expect(back.options.color).toBe(HEX);
    }
  });
});

describe('AQ: layerFillOverride', () => {
  it('kapsamdaki her tipte renk varsa hex, yoksa null; rustik ve duvar kağıdında hep null', () => {
    for (const type of SCOPE) {
      expect(layerFillOverride({ type, options: { ...(defaultOptions(type) as object), color: HEX } as never })).toBe(HEX);
      expect(layerFillOverride({ type, options: defaultOptions(type) as never })).toBeNull();
      expect(layerFillOverride({ type })).toBeNull();
    }
    expect(layerFillOverride({ type: 'rustik', options: { color: HEX } as never })).toBeNull();
    expect(layerFillOverride({ type: 'duvar_kagidi', options: { color: HEX } as never })).toBeNull();
    expect(layerFillOverride({ type: 'rustik' })).toBeNull();
  });
});

describe('AQ: çiftler', () => {
  it('tül storda tek renk başlangıç bölmesinde, stor bölmesi de aynı rengi okur', () => {
    const [tul, stor] = createMechanicalPair('tul_stor', null);
    const colored = { ...tul, options: { ...defaultOptions('tul_stor'), color: HEX } } as MechanicalLayer;
    const placements = productLayerPlacements([colored, stor], [], [], BODY, 300);
    expect(placements).toHaveLength(2);
    for (const placement of placements) expect(layerFillOverride(placement)).toBe(HEX);
    // Renksizde ikisi de null.
    for (const placement of productLayerPlacements([tul, stor], [], [], BODY, 300)) expect(layerFillOverride(placement)).toBeNull();
  });

  it('çiftli plisede renk iki bölmede ortak', () => {
    const original = createMechanical('plise') as PliseLayer;
    const doubled = applyOptionsPatch([original], original.id, { kind: 'double' });
    expect(doubled).toHaveLength(2);
    const colored = applyOptionsPatch(doubled, doubled[1].id, { color: HEX });
    expect((colored as PliseLayer[]).map((layer) => layer.options.color)).toEqual([HEX, HEX]);
    const placements = productLayerPlacements(colored, [], [], BODY, 300);
    for (const placement of placements) expect(layerFillOverride(placement)).toBe(HEX);
  });

  it('çoklu tül ve güneşlik: her katmanın kendi rengi', () => {
    const a = { ...createTul(), id: 'a', options: { color: '#111111', gather: null } };
    const b = { ...createTul(), id: 'b', options: { color: '#222222', gather: null } };
    const placements = productLayerPlacements([a, b], [], [], BODY, 300);
    expect(placements.map(layerFillOverride)).toEqual(['#111111', '#222222']);
    const g = { ...createGuneslik(), id: 'g', options: { color: '#333333' } };
    expect(layerFillOverride(productLayerPlacements([g], [], [], BODY, 300)[0])).toBe('#333333');
    expect(layerFillOverride(productLayerPlacements([createRustik([]), createWallpaper()], [], [], BODY, 300)[0])).toBeNull();
  });
});

describe('AQ: PDF çizimi', () => {
  const sketchOf = (layers: SketchLayer[]): WindowSketch => ({
    pieces: [
      { id: 'a', kind: 'wall', width: { text: '96', missing: false }, weight: 96 },
      { id: 'b', kind: 'glass', width: { text: '180', missing: false }, weight: 180 },
    ],
    layers,
    totalCm: 276,
    leftHeight: { text: '255', missing: false },
    rightHeight: { text: '255', missing: false },
    overall: { text: '276', missing: false },
  });
  const sketchLayer = (type: SketchLayer['type'], options: object | null, extra: Partial<SketchLayer> = {}): SketchLayer => ({
    id: `${type}-1`,
    type,
    segmentId: type === 'tul' || type === 'guneslik' ? null : 'b',
    chainSide: null,
    included: true,
    width: null,
    name: type,
    measure: null,
    ...(options === null ? {} : { options: options as never }),
    ...extra,
  });
  const groupOf = (svg: string, type: string) => (svg.split(`data-layer="${type}"`)[1] ?? '').split('data-label')[0];

  it('renkli stor ve renkli tülde fill hex; renksizde bugünkü token; tül dolgusu saydamlık grubunda', () => {
    const colorStor = groupOf(windowSketchSvg(sketchOf([sketchLayer('stor', { ...(defaultOptions('stor') as object), color: HEX })])), 'stor');
    expect(colorStor).toContain(`fill="${HEX}"`);
    expect(colorStor).not.toContain(`fill="${DOC_COLORS.storFill}"`);
    const plainStor = groupOf(windowSketchSvg(sketchOf([sketchLayer('stor', defaultOptions('stor'))])), 'stor');
    expect(plainStor).toContain(`fill="${DOC_COLORS.storFill}"`);

    // Kumaşta renk tonlanır (BN): kenar çizgisi rengin koyu tonu.
    const edge = (hex: string) => `stroke="${mix(hex, '#000000', 0.45)}"`;
    const colorTul = groupOf(windowSketchSvg(sketchOf([sketchLayer('tul', { ...(defaultOptions('tul') as object), color: HEX })])), 'tul');
    expect(colorTul).toContain('<g opacity="0.45">');
    expect(colorTul).toContain(edge(HEX));
    const plainTul = groupOf(windowSketchSvg(sketchOf([sketchLayer('tul', defaultOptions('tul'))])), 'tul');
    expect(plainTul).toContain(edge('#FFFFFF'));
  });

  it('güneşlik, toplamalı tül ve tül storun tül bölmesi rengi alır', () => {
    const edge = (hex: string) => `stroke="${mix(hex, '#000000', 0.45)}"`;
    const gun = groupOf(windowSketchSvg(sketchOf([sketchLayer('guneslik', { color: HEX })])), 'guneslik');
    expect(gun).toContain(edge(HEX));
    expect(groupOf(windowSketchSvg(sketchOf([sketchLayer('guneslik', null)])), 'guneslik')).toContain(edge(DOC_COLORS.guneslikFill));

    const gathered = groupOf(windowSketchSvg(sketchOf([sketchLayer('tul', { color: HEX, gather: 'both' })])), 'tul');
    expect(gathered).toContain('<g opacity="0.8">');
    expect(gathered).toContain(`fill="${HEX}"`);

    const tulPart = groupOf(
      windowSketchSvg(sketchOf([sketchLayer('tul_stor', { ...(defaultOptions('tul_stor') as object), color: HEX }, { pairId: 'p', pairPart: 'tul' })])),
      'tul_stor'
    );
    expect(tulPart).toContain(`fill="${HEX}" opacity="0.5"`);
  });
});

describe('AQ: metne girmez', () => {
  it('seçenek özeti ve belge satırlarında renk adı/hex yok', () => {
    const layers: ProductLayer[] = [
      { ...createTul(), options: { color: HEX, gather: null } },
      { ...createGuneslik(), options: { color: HEX } },
      { ...(createMechanical('stor') as MechanicalLayer), options: { ...defaultOptions('stor'), color: HEX } } as MechanicalLayer,
      { ...(createMechanical('plise') as PliseLayer), options: { ...defaultOptions('plise'), color: HEX } },
    ];
    for (const layer of layers) {
      const summary = optionsSummary(layer);
      expect(summary === null || !summary.includes(HEX)).toBe(true);
      expect(summary).toBeNull();
    }
  });
});

describe('AS: panel etiketi zemini', () => {
  it('tül ve fonda her zaman, güneşlikte yalnız renkliyken true (BN); diğer tiplerde false', () => {
    for (const type of ['tul', 'guneslik', 'fon'] as const) {
      expect(panelLabelNeedsBackdrop({ type, options: { ...(defaultOptions(type) as object), color: HEX } as never })).toBe(true);
      expect(panelLabelNeedsBackdrop({ type, options: defaultOptions(type) as never })).toBe(type !== 'guneslik');
      expect(panelLabelNeedsBackdrop({ type })).toBe(type !== 'guneslik');
    }
    expect(panelLabelNeedsBackdrop({ type: 'stor', options: { color: HEX } as never })).toBe(false);
  });

  it('PDF: fon etiketinde renkli de renksiz de beyaz kontur var (kapalı fon, BN)', () => {
    const sketch: WindowSketch = {
      pieces: [
        { id: 'a', kind: 'wall', width: { text: '96', missing: false }, weight: 96 },
        { id: 'b', kind: 'glass', width: { text: '180', missing: false }, weight: 180 },
      ],
      layers: [],
      totalCm: 276,
      leftHeight: { text: '255', missing: false },
      rightHeight: { text: '255', missing: false },
      overall: { text: '276', missing: false },
    };
    const fon = (options: object): SketchLayer => ({
      id: 'fon-1', type: 'fon', segmentId: 'b', chainSide: null, included: true, width: null, name: 'Fon', measure: null, options: options as never,
    });
    const labelOf = (layer: SketchLayer) => windowSketchSvg({ ...sketch, layers: [layer] }).match(/<text data-label="fon"[^>]*>/)?.[0] ?? '';
    const colored = labelOf(fon({ ...(defaultOptions('fon') as object), color: HEX }));
    expect(colored).toContain(`stroke="${DOC_COLORS.labelHalo}"`);
    const plain = labelOf(fon(defaultOptions('fon') as object));
    expect(plain).toContain('data-label="fon"');
    expect(plain).toContain(`stroke="${DOC_COLORS.labelHalo}"`);
  });
});
