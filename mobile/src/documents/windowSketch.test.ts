import type { SketchLayer, WindowSketch } from '@shared/domain/document';
import { FON_EDGE_STROKE_DP, FON_FOLD_OPACITY, FON_OPACITY } from '@shared/drawing/patternGeometry';
import { SKIA_COLORS } from '../theme/skiaColors';
import { DOC_COLORS } from '@shared/documents/documentColors';
import { layerCanvasShortName } from '@shared/drawing/layerNames';
import { windowSketchSvg } from '@shared/documents/windowSketch';
import { mix } from '@shared/drawing/layerColors';

const ok = (text: string) => ({ text, missing: false });
const missing = { text: '?', missing: true };

const layer = (type: SketchLayer['type'], segmentId: string | null, included = true): SketchLayer => ({
  id: `${type}-${segmentId}`,
  type,
  segmentId,
  chainSide: null,
  included,
  width: null,
  name: type === 'stor' ? 'Stor' : type === 'plise' ? 'Plise' : 'Jaluzi',
  measure: null,
});

function sketch(overrides: Partial<WindowSketch> = {}): WindowSketch {
  return {
    pieces: [
      { id: 'a', kind: 'wall', width: ok('96'), weight: 96 },
      { id: 'b', kind: 'glass', width: ok('180'), weight: 180 },
      { id: 'c', kind: 'wall', width: ok('93'), weight: 93 },
    ],
    layers: [layer('stor', 'b'), layer('plise', 'b')],
    totalCm: 369,
    leftHeight: ok('255'),
    rightHeight: ok('258'),
    overall: ok('369'),
    ...overrides,
  };
}

describe('windowSketchSvg', () => {
  it('parça sayısı kadar ⊓ işareti, cam zemini, toplam', () => {
    const svg = windowSketchSvg(sketch());
    expect(svg.match(/data-piece=/g)).toHaveLength(3);
    expect(svg.match(/data-kind="glass"/g)).toHaveLength(1);
    expect(svg).toContain(DOC_COLORS.glassFill);
    expect(svg).toContain('Toplam 369 cm');
    expect(svg).not.toContain(DOC_COLORS.amberBg);
  });

  it('boş ölçüde ? ve kehribar renk (parça, yükseklik, toplam)', () => {
    const svg = windowSketchSvg(
      sketch({
        pieces: [{ id: 'a', kind: 'wall', width: missing, weight: 1 }],
        rightHeight: missing,
        overall: missing,
      })
    );
    expect(svg).toContain('>?</text>');
    expect(svg).toContain(DOC_COLORS.amberBg);
    expect(svg).toContain(DOC_COLORS.amberBorder);
    expect(svg).toContain(DOC_COLORS.amberText);
    expect(svg).not.toContain('Toplam ?');
  });

  it('mekanik etiketi bağlı olduğu camda, alt alta', () => {
    const svg = windowSketchSvg(sketch());
    expect(svg).toContain('>STOR</text>');
    expect(svg).toContain('>PLİSE</text>');
  });

  it('parçasız pencere patlamaz; camsız mekanik gövdeye yazılır', () => {
    const svg = windowSketchSvg(
      sketch({ pieces: [], layers: [layer('jaluzi', null)], leftHeight: missing, rightHeight: missing, overall: missing })
    );
    expect(svg).toContain('<svg');
    expect(svg.match(/data-piece=/g)).toBeNull();
    expect(svg).toContain('>JALUZİ</text>');
  });
});

/** viewBox içinde kalma kontrolü (Rozet Rail R2): rect (çizgi yarı kalınlığı dahil) ve metin (yaklaşık kutu). */
function overflows(svg: string): string[] {
  const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const vw = Number(vb?.[1]);
  const vh = Number(vb?.[2]);
  const eps = 0.001;
  const out: string[] = [];
  const check = (what: string, x0: number, y0: number, x1: number, y1: number) => {
    if (x0 < -eps || y0 < -eps || x1 > vw + eps || y1 > vh + eps) out.push(`${what} [${x0}, ${y0}, ${x1}, ${y1}] / ${vw}x${vh}`);
  };
  for (const m of svg.matchAll(/<rect ([^>]*)\/>/g)) {
    const a = (name: string) => Number(m[1].match(new RegExp(`${name}="([\\d.-]+)"`))?.[1] ?? 0);
    const half = a('stroke-width') / 2;
    check('rect', a('x') - half, a('y') - half, a('x') + a('width') + half, a('y') + a('height') + half);
  }
  for (const m of svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)) {
    const attrs = m[1];
    const num = (name: string) => Number(attrs.match(new RegExp(`${name}="([\\d.-]+)"`))?.[1] ?? 0);
    const size = num('font-size');
    const len = Array.from(m[2]).length * size * 0.6;
    const rot = attrs.match(/translate\(([\d.-]+) ([\d.-]+)\) rotate\(-90\)/);
    if (rot) {
      const tx = Number(rot[1]);
      const ty = Number(rot[2]);
      check(`text ${m[2]}`, tx - size * 0.8, ty - len / 2, tx + size * 0.25, ty + len / 2);
      continue;
    }
    const x = num('x');
    const y = num('y');
    const anchor = attrs.match(/text-anchor="(\w+)"/)?.[1] ?? 'start';
    const x0 = anchor === 'middle' ? x - len / 2 : anchor === 'end' ? x - len : x;
    check(`text ${m[2]}`, x0, y - size * 0.8, x0 + len, y + size * 0.25);
  }
  return out;
}

describe('windowSketchSvg viewBox (Rozet Rail R2)', () => {
  it('boş ölçülü pencere: hiçbir kutu ya da yazı kırpılmaz', () => {
    const svg = windowSketchSvg(
      sketch({
        pieces: [
          { id: 'a', kind: 'wall', width: missing, weight: 1 },
          { id: 'b', kind: 'glass', width: missing, weight: 1 },
          { id: 'c', kind: 'wall', width: missing, weight: 1 },
        ],
        layers: [layer('stor', 'b')],
        leftHeight: missing,
        rightHeight: missing,
        overall: missing,
      })
    );
    expect(overflows(svg)).toEqual([]);
  });

  it('dar çiftli plise (Revize V4): "PLİSE ÜST/ALT" sığmıyorsa "ÜST/ALT"; ölçü iki satır kuralı aynı; geniş kutuda tam ad', () => {
    const part = (extra: Partial<SketchLayer>): SketchLayer => ({ ...layer('plise', 'b'), pairId: 'p1', ...extra });
    const pair = (glassWeight: number): WindowSketch =>
      sketch({
        pieces: [
          { id: 'a', kind: 'wall', width: ok('96'), weight: 150 },
          { id: 'b', kind: 'glass', width: ok('180'), weight: glassWeight },
          { id: 'c', kind: 'wall', width: ok('93'), weight: 150 },
        ],
        layers: [
          part({ id: 'pu', name: 'Plise Üst', pairPart: 'upper', measure: '100 × 90' }),
          part({ id: 'pl', name: 'Plise Alt', pairPart: 'lower', measure: '100 × 60' }),
        ],
      });
    const labelTexts = (svg: string) => [...svg.matchAll(/data-label="plise"[^>]*>([^<]*)</g)].map((match) => match[1]);

    // PDF'te etiket yalnız ad (AZ3, ölçü tabloda). Geniş: tam ad.
    expect(labelTexts(windowSketchSvg(pair(180)))).toEqual(['PLİSE ÜST', 'PLİSE ALT']);
    // Orta: tam ad sığmaz, kısa ad (V4 kuralı aynı).
    expect(labelTexts(windowSketchSvg(pair(120)))).toEqual(['ÜST', 'ALT']);
    // Dar: yalnız kısa ad.
    const narrow = windowSketchSvg(pair(60));
    expect(labelTexts(narrow)).toEqual(['ÜST', 'ALT']);
    expect(narrow).not.toContain('PLİSE');
    // Çift olmayan plise ve başka tür kısa ada düşmez.
    expect(layerCanvasShortName({ type: 'plise', pairPart: null })).toBeNull();
    expect(layerCanvasShortName({ type: 'tul_stor', pairPart: 'tul' })).toBeNull();
    expect(layerCanvasShortName({ type: 'plise', pairPart: 'upper' })).toBe('Üst');
    expect(layerCanvasShortName({ type: 'plise', pairPart: 'lower' })).toBe('Alt');
  });

  it('dolu ölçülü pencere kırpılmaz', () => {
    expect(overflows(windowSketchSvg(sketch()))).toEqual([]);
  });

  it('parçasız pencere kırpılmaz', () => {
    const svg = windowSketchSvg(
      sketch({ pieces: [], layers: [layer('jaluzi', null)], leftHeight: missing, rightHeight: missing, overall: missing })
    );
    expect(overflows(svg)).toEqual([]);
  });

  it('denetim gerçekten kırpmayı yakalar (eski sabit bölüm yüksekliği)', () => {
    const svg = windowSketchSvg(sketch({ overall: missing })).replace(/viewBox="0 0 (\S+) (\S+)"/, (_m, w, h) => `viewBox="0 0 ${w} ${Number(h) - 2}"`);
    expect(overflows(svg).length).toBeGreaterThan(0);
  });
});

describe('windowSketchSvg katmanları (Teslim C3)', () => {
  const full = (type: SketchLayer['type'], segmentId: string | null, extra: Partial<SketchLayer> = {}): SketchLayer => ({
    ...layer('stor', segmentId),
    id: `${type}-${segmentId}-${extra.chainSide ?? ''}`,
    type,
    name: type,
    ...extra,
  });
  const allLayers: SketchLayer[] = [
    full('tul', null),
    full('guneslik', null),
    full('stor', 'b', { chainSide: 'right' }),
    full('plise', 'b'),
    full('jaluzi', 'b'),
    full('fon', null, { side: 'left', width: 80 }),
    full('rustik', null),
  ];

  it('her şeklin data-layer işareti var, çizim sırası güneşlik -> mekanikler -> tül -> fon -> rustik (AY2b)', () => {
    const svg = windowSketchSvg(sketch({ layers: allLayers }));
    const order = [...svg.matchAll(/data-layer="([a-z]+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['guneslik', 'stor', 'plise', 'jaluzi', 'tul', 'fon', 'rustik']);
  });

  it('stor zincirli: zincir çizgisi ve noktası var; zincirsiz stor için yok', () => {
    const withChain = windowSketchSvg(sketch({ layers: [full('stor', 'b', { chainSide: 'right' })] }));
    const without = windowSketchSvg(sketch({ layers: [full('stor', 'b')] }));
    expect(withChain.match(/<circle/g)).toHaveLength(1);
    expect(without.match(/<circle/g)).toBeNull();
  });

  it('tül deseni, güneşlik düz dolgu, fon kıvrımı, plise taraması, jaluzi çizgileri', () => {
    const svg = windowSketchSvg(sketch({ layers: allLayers }));
    expect(svg).toContain(DOC_COLORS.tulLine);
    expect(svg).toContain(DOC_COLORS.guneslikFill);
    expect(svg).toContain(DOC_COLORS.fonEdge);
    expect(svg).toContain('clip-path=');
    const rustik = svg.split('data-layer="rustik"')[1] ?? '';
    expect(rustik.match(/<circle/g)).toHaveLength(4); // iki başlık, her biri dış + iç halka (AZ)
  });

  it('dahil olmayan katman soluk ve kesikli; dahil olan değil', () => {
    const out = windowSketchSvg(sketch({ layers: [full('jaluzi', 'b', { included: false })] }));
    const group = out.split('data-layer="jaluzi"')[1] ?? '';
    expect(group).toContain('opacity="0.35"');
    expect(group).toContain('stroke-dasharray');
    const inc = windowSketchSvg(sketch({ layers: [full('jaluzi', 'b')] }));
    expect(inc).not.toContain('stroke-dasharray');
    expect(inc).not.toContain('opacity="0.35"');
  });

  it('dahil olmayan tül/fon/rustik de soluk, tül kenarı kesikli', () => {
    const svg = windowSketchSvg(
      sketch({ layers: [full('tul', null, { included: false }), full('fon', null, { side: 'right', included: false }), full('rustik', null, { included: false })] })
    );
    expect(svg.match(/data-layer="[a-z]+" opacity="0.35"/g)).toHaveLength(3);
    expect(svg.match(/stroke-dasharray/g)!.length).toBeGreaterThanOrEqual(2);
  });

  it('PDF şekil etiketi yalnız ad (Teslim AZ3, ölçüsüz); sığmazsa ad da yok', () => {
    const wide = windowSketchSvg(sketch({ layers: [full('tul', null, { name: 'Tül', measure: '100 × 250' })] }));
    expect(wide).toContain('TÜL');
    expect(wide).not.toContain('100 × 250');
    const narrow = windowSketchSvg(
      sketch({
        pieces: [
          { id: 'x', kind: 'wall', width: ok('500'), weight: 100 },
          { id: 'a', kind: 'glass', width: ok('5'), weight: 3 },
          { id: 'y', kind: 'wall', width: ok('500'), weight: 100 },
        ],
        layers: [full('stor', 'a', { name: 'Stor', measure: '100 × 150' })],
      })
    );
    expect(narrow).not.toContain('100 × 150');
    expect(narrow).not.toContain('STOR');
  });

  it('PDF etiketlerinde ölçü yok, hiçbir kutu genişliğinde iki satır / küçük ölçü satırı çıkmaz (Teslim AZ3)', () => {
    const results = [3, 6, 10, 20, 40].map((glass) =>
      windowSketchSvg(
        sketch({
          pieces: [
            { id: 'x', kind: 'wall', width: ok('50'), weight: 20 },
            { id: 'a', kind: 'glass', width: ok(String(glass)), weight: glass },
            { id: 'y', kind: 'wall', width: ok('50'), weight: 20 },
          ],
          layers: [full('jaluzi', 'a', { name: 'Jaluzi', measure: '100 × 200' })],
        })
      )
    );
    for (const svg of results) {
      expect(svg).not.toContain('data-label-part="measure"');
      expect(svg).not.toContain('100 × 200');
      expect(svg).toContain('Toplam'); // pencere ölçüleri PDF'te duruyor
    }
  });

  it('kutu etiketinde beyaz kontur (paint-order), panel etiketinde yok; ölçü rengi muted değil (Teslim Z)', () => {
    const svg = windowSketchSvg(
      sketch({
        layers: [full('jaluzi', 'b', { name: 'Jaluzi', measure: '100 × 200' }), full('tul', null, { name: 'Tül', measure: '369 × 255' })],
      })
    );
    const labels = [...svg.matchAll(/<text data-label="([a-z_]+)"[^>]*>/g)];
    const box = labels.filter((match) => match[1] === 'jaluzi');
    expect(box.length).toBeGreaterThan(0);
    for (const match of box) {
      expect(match[0]).toContain('paint-order="stroke"');
      expect(match[0]).toContain(`stroke="${DOC_COLORS.labelHalo}"`);
    }
    for (const match of labels.filter((m) => m[1] === 'tul')) expect(match[0]).not.toContain('paint-order');
    // Ölçü kısmı (tspan ya da ikinci satır) ana yazı renginde.
    expect(svg).not.toContain(`<tspan fill="${DOC_COLORS.muted}"`);
    expect(svg).not.toMatch(new RegExp(`data-label-part="measure"[^>]*fill="${DOC_COLORS.muted}"`));
  });

  it('kutu boyu ölçüden gelir: eşit ölçülü jaluzi, ölçüsüzden daha uzun (Teslim Z)', () => {
    const rectHeight = (svg: string) => Number(svg.split('data-layer="jaluzi"')[1].match(/<rect [^>]*height="([0-9.]+)"/)?.[1]);
    const unmeasured = windowSketchSvg(sketch({ layers: [full('jaluzi', 'b')], leftHeightCm: 255, rightHeightCm: 258 }));
    const measured = windowSketchSvg(sketch({ layers: [full('jaluzi', 'b', { height: 258 })], leftHeightCm: 255, rightHeightCm: 258 }));
    expect(rectHeight(measured)).toBeGreaterThan(rectHeight(unmeasured));
  });

  it('duvar kağıdı düz panel, duvar dolgusu, mekaniklerden ve tülden önce (en altta); yeni mekanikler stor kutusu gibi (L2)', () => {
    const svg = windowSketchSvg(
      sketch({
        layers: [full('tul', null), full('guneslik', null), full('duvar_kagidi', null, { name: 'Duvar Kağıdı' }), full('dikey_stor', 'b'), full('zebra', 'b'), full('tul_stor', 'b')],
      })
    );
    const order = [...svg.matchAll(/data-layer="([a-z_]+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['duvar_kagidi', 'guneslik', 'dikey_stor', 'zebra', 'tul_stor', 'tul']);
    const wallpaper = svg.split('data-layer="duvar_kagidi"')[1].split('</g>')[0];
    expect(wallpaper).toContain(DOC_COLORS.wallFill);
    expect(wallpaper).not.toContain('opacity');
    expect(svg.split('data-layer="zebra"')[1].split('</g>')[0]).toContain(mix(DOC_COLORS.storFill, '#FFFFFF', 0.72));
  });

  it('bitişik bölme çifti (L3): çiftli plise iki yarı kutu, tül stor üst tül + alt stor kutu; her bölmenin kendi etiketi ve ölçüsü (Revize T3)', () => {
    const pliseUpper = full('plise', 'b', { id: 'pu', name: 'Plise Üst', pairId: 'p1', pairPart: 'upper', measure: '100 × 90' });
    const pliseLower = full('plise', 'b', { id: 'pl', name: 'Plise Alt', pairId: 'p1', pairPart: 'lower', measure: '100 × 60' });
    const svg = windowSketchSvg(sketch({ layers: [pliseUpper, pliseLower] }));
    expect(svg.match(/data-layer="plise"/g)).toHaveLength(2);
    expect(svg).toContain('PLİSE ÜST');
    expect(svg).toContain('PLİSE ALT');
    expect(svg).not.toContain('100 × 90'); // PDF'te ölçüsüz etiket (AZ3)
    expect(svg).not.toContain('100 × 60');

    const tul = full('tul_stor', 'b', { id: 'ts1', name: 'Tül', pairId: 't1', pairPart: 'tul', measure: '100 × 120' });
    const stor = full('tul_stor', 'b', { id: 'ts2', name: 'Stor', pairId: 't1', pairPart: 'stor', measure: '100 × 80' });
    const tulStorSvg = windowSketchSvg(sketch({ layers: [tul, stor] }));
    expect(tulStorSvg.match(/data-layer="tul_stor"/g)).toHaveLength(2);
    expect(tulStorSvg).toContain('>TÜL<');
    expect(tulStorSvg).toContain('>STOR<');
    expect(tulStorSvg).not.toContain('100 × 120');
    expect(tulStorSvg).not.toContain('100 × 80');
    // Çift tek dilim: çiftsiz tek tül stor ile aynı yükseklik (iki satır olsa gövde uzardı).
    const viewBox = (svg: string) => svg.match(/viewBox="([^"]+)"/)![1];
    const single = windowSketchSvg(sketch({ layers: [full('tul_stor', 'b', { id: 'ts3', name: 'Tül Stor' })] }));
    expect(viewBox(tulStorSvg)).toBe(viewBox(single));
  });

  it('güneşlik düz opak dolgu, desensiz, tülden önce, en arkada (AY2b); iki tül kanat', () => {
    const svg = windowSketchSvg(
      sketch({ layers: [full('tul', null, { id: 't1' }), full('tul', null, { id: 't2' }), full('guneslik', null)] })
    );
    expect(svg.indexOf('data-layer="guneslik"')).toBeLessThan(svg.indexOf('data-layer="tul"'));
    const guneslik = svg.split('data-layer="guneslik"')[1].split('</g>')[0];
    expect(guneslik).toContain(DOC_COLORS.guneslikFill);
    expect(guneslik).not.toContain('<path');
    expect(guneslik).not.toContain('opacity');
    expect(svg.match(/data-layer="tul"/g)).toHaveLength(2);
    expect(svg.match(/>TUL</g)).toHaveLength(2);
  });

  it('zincirler bütün kutulardan ve fondan sonra, rustikten önce', () => {
    const svg = windowSketchSvg(
      sketch({
        layers: [
          full('stor', 'b', { chainSide: 'right' }),
          full('jaluzi', 'b', { chainSide: 'left' }),
          full('fon', null, { side: 'left' }),
          full('rustik', null),
        ],
      })
    );
    const fon = svg.indexOf('data-layer="fon"');
    expect(fon).toBeGreaterThan(svg.indexOf('data-layer="jaluzi"'));
    expect(svg.indexOf('data-chain=')).toBeGreaterThan(fon);
    expect(svg.match(/data-chain=/g)).toHaveLength(2);
    expect(svg.indexOf('data-layer="rustik"')).toBeGreaterThan(svg.lastIndexOf('data-chain='));
  });

  it('rustik atandığı perdenin üstünde: iki nokta + aralarında çizgi; ataması boşsa yalnız köşe noktaları (H7)', () => {
    const rustikSvg = (attached: string[], extra: Partial<SketchLayer> = {}) => {
      const svg = windowSketchSvg(
        sketch({ layers: [full('tul', null, { id: 'tul-1' }), full('rustik', null, { id: 'ru-1', attachedLayerIds: attached, ...extra })] })
      );
      const start = svg.indexOf('data-layer="rustik"');
      return svg.slice(start, svg.indexOf('</g>', start));
    };

    const attached = rustikSvg(['tul-1']);
    expect(attached.match(/<circle/g)).toHaveLength(4); // iki başlık, her biri dış + iç halka (AZ)
    expect(attached).toContain('>RUSTİK<'); // PDF'te yalnız ad (AZ3)
    expect(attached).not.toContain('RUSTİK ?');
    expect(attached.match(/<line/g)).toHaveLength(1);
    // çizgi noktalardan önce, noktaların altında kalır
    expect(attached.indexOf('<line')).toBeLessThan(attached.indexOf('<circle'));

    const empty = rustikSvg([]);
    expect(empty.match(/<circle/g)).toHaveLength(4);
    expect(empty).not.toContain('<line');
    expect(empty).not.toContain('RUSTİK'); // atanmamışta etiket yok (AZ)

    // Tül rustiği fon rustiğinden bir kat aşağıda (daha büyük cy)
    const cy = (markup: string) => Number(markup.match(/cy="([0-9.]+)"/)?.[1]);
    const fonSvg = windowSketchSvg(sketch({ layers: [full('fon', null, { id: 'fon-1', side: 'left' }), full('rustik', null, { id: 'ru-2', attachedLayerIds: ['fon-1'] })] }));
    const fonRustik = fonSvg.slice(fonSvg.indexOf('data-layer="rustik"'));
    expect(cy(attached)).toBeGreaterThan(cy(fonRustik));

    expect(rustikSvg(['tul-1'], { included: false })).toContain('<line');
  });

  it('gövde mekanik satır sayısıyla uzar (viewBox yüksekliği türer)', () => {
    const h = (svg: string) => Number(svg.match(/viewBox="0 0 [0-9.]+ ([0-9.]+)"/)?.[1]);
    const one = windowSketchSvg(sketch({ layers: [full('stor', 'b')] }));
    const three = windowSketchSvg(sketch({ layers: [full('stor', 'b'), full('plise', 'b'), full('jaluzi', 'b')] }));
    expect(h(three)).toBeGreaterThan(h(one));
    expect(overflows(three)).toEqual([]);
  });

  it('parçasız pencerede katmanlar yine çizilir, patlamaz', () => {
    const svg = windowSketchSvg(sketch({ pieces: [], totalCm: null, layers: allLayers }));
    expect(svg.match(/data-layer=/g)!.length).toBe(7);
    expect(overflows(svg)).toEqual([]);
  });

  it('tüm katmanlı pencere viewBox dışına taşmaz', () => {
    expect(overflows(windowSketchSvg(sketch({ layers: allLayers })))).toEqual([]);
  });
});

describe('fon rozet renkleriyle (Teslim F1)', () => {
  const fonLayer: SketchLayer = { ...layer('stor', null), id: 'fon-1', type: 'fon', name: 'Fon', side: 'left', width: 80 };
  const tulLayer: SketchLayer = { ...layer('stor', null), id: 'tul-1', type: 'tul', name: 'Tül' };

  it('fon grubu fon.bg dolgu, fon.fg kenar ve FON_OPACITY taşır', () => {
    const svg = windowSketchSvg(sketch({ layers: [fonLayer] }));
    const group = svg.split('data-layer="fon"')[1] ?? '';
    expect(group).toContain(`<g opacity="${FON_OPACITY}">`);
    expect(group).toContain(`fill="${DOC_COLORS.fonFill}"`);
    expect(group).toContain(`stroke="${DOC_COLORS.fonEdge}"`);
    expect(group).toContain(`stroke-opacity="${FON_FOLD_OPACITY}"`);
    expect(FON_EDGE_STROKE_DP).toBe(1.5);
  });

  it('tül değişmedi: CURTAIN_OPACITY 0.5, fon rengi yok', () => {
    const svg = windowSketchSvg(sketch({ layers: [tulLayer] }));
    const group = svg.split('data-layer="tul"')[1] ?? '';
    expect(group).toContain('<g opacity="0.5">');
    expect(group).not.toContain(DOC_COLORS.fonFill);
  });
});

describe('fon renkleri tailwind token bagli (Teslim F1)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const tailwind = require('../../tailwind.config.js') as { theme: { extend: { colors: { fon: { bg: string; fg: string } } } } };
  const fon = tailwind.theme.extend.colors.fon;

  it('DOC_COLORS ve SKIA_COLORS fon.bg / fon.fg ile aynı', () => {
    expect(DOC_COLORS.fonFill.toLowerCase()).toBe(fon.bg.toLowerCase());
    expect(DOC_COLORS.fonEdge.toLowerCase()).toBe(fon.fg.toLowerCase());
    expect(SKIA_COLORS.rustik).toBe(DOC_COLORS.rustik); // rustik (AZ)
    expect(SKIA_COLORS.rustikInner).toBe(DOC_COLORS.rustikInner);
    expect(SKIA_COLORS.wallFill).toBe(DOC_COLORS.wallFill); // duvar kağıdı (L2): duvar dolgusu, yeni renk yok
    expect(SKIA_COLORS.fonFill).toBe(DOC_COLORS.fonFill);
    expect(SKIA_COLORS.fonEdge).toBe(DOC_COLORS.fonEdge);
  });

  it('toplamalı tül kenar ve kıvrım renkleri iki tabloda bire bir (Revize AF/2)', () => {
    expect(SKIA_COLORS.tulGatherEdge).toBe('#7C8B8D');
    expect(SKIA_COLORS.tulGatherFold).toBe('#A9B4B6');
    expect(DOC_COLORS.tulGatherEdge).toBe(SKIA_COLORS.tulGatherEdge);
    expect(DOC_COLORS.tulGatherFold).toBe(SKIA_COLORS.tulGatherFold);
  });
});

describe('PDF çizimi katman detayları (Teslim Revize M)', () => {
  const sketchWith = (layers: SketchLayer[]) => windowSketchSvg(sketch({ layers }));
  const detailLayer = (type: SketchLayer['type'], segmentId: string | null, extra: Partial<SketchLayer> = {}): SketchLayer => ({
    ...layer(type === 'tul_stor' ? 'stor' : (type as 'stor'), segmentId),
    id: `${type}-${segmentId}-${extra.pairPart ?? ''}`,
    type,
    ...extra,
  });

  it('toplamalı tül: her parça yol dolgusu + kıvrım + kenar, dikdörtgen dolgu yok; toplamasız tül dikdörtgen kalır (Revize AC)', () => {
    const tulGroup = (gather: 'left' | 'both' | null) =>
      (sketchWith([detailLayer('tul', null, { options: { color: null, gather } })]).split('data-layer="tul"')[1] ?? '').split('data-label')[0];
    const left = tulGroup('left');
    expect(left).not.toContain('<rect');
    expect((left.match(/Q/g) ?? []).length).toBeGreaterThan(2);
    expect(left).toContain(DOC_COLORS.tulGatherFold);
    expect(left).toContain(DOC_COLORS.tulGatherEdge);
    expect(tulGroup(null)).toContain('<rect');
  });

  it('toplamalı tül SVG: dolgulu path yok, kenar ve kıvrım tam opak (opaklık grubu yok); toplamasız tül aynı (Revize AF/2-3)', () => {
    const gathered = (sketchWith([detailLayer('tul', null, { options: { color: null, gather: 'both' } })]).split('data-layer="tul"')[1] ?? '').split('data-label')[0];
    expect(gathered).not.toContain(`fill="${DOC_COLORS.plainFill}"`);
    expect(gathered).not.toContain('opacity="0.5"');
    expect((gathered.match(/<path [^>]*fill="(?!none)[^"]*"/g) ?? [])).toEqual([]);
    expect(gathered).toContain(`stroke="${DOC_COLORS.tulGatherFold}"`);
    expect(gathered).toContain(`stroke="${DOC_COLORS.tulGatherEdge}"`);
    // Toplamasız tül: dolgu ve çizgiler tek opaklık grubunda, eski renkler.
    const plain = (sketchWith([detailLayer('tul', null)]).split('data-layer="tul"')[1] ?? '').split('data-label')[0];
    expect(plain).toContain('<g opacity="0.5"><rect');
    expect(plain).not.toContain(DOC_COLORS.tulGatherEdge);
    expect(plain).not.toContain(DOC_COLORS.tulGatherFold);
  });

  it('dikey stor lazeri yatay: dikey lazer çizgisi yok, iki yatay çizgi var (Revize AC)', () => {
    const svg = sketchWith([
      detailLayer('dikey_stor', 'b', { options: { color: null, opening: null, drive: { kind: 'manual', power: null, side: null }, laser: true } }),
    ]);
    const group = svg.split('data-layer="dikey_stor"')[1] ?? '';
    const laserPath = new RegExp(`<path d="([^"]+)" fill="none" stroke="${DOC_COLORS.laser}"`).exec(group);
    const segments = [...(laserPath?.[1] ?? '').matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g)];
    const horizontal = segments.filter((m) => m[2] === m[4] && m[1] !== m[3]);
    expect(horizontal.length).toBeGreaterThanOrEqual(2);
    expect(segments.some((m) => m[1] === m[3] && m[2] !== m[4])).toBe(false);
  });

  it('stor: çıta, lazer ve motor tuvaldeki renklerle', () => {
    const svg = sketchWith([
      detailLayer('stor', 'b', { options: { color: null, drive: { kind: 'motor', power: null, side: 'left' }, jumboFrame: null, slatCount: 3, slatColor: null, slatColorOther: null, laser: true } }),
    ]);
    const group = svg.split('data-layer="stor"')[1] ?? '';
    expect(group).toContain(`stroke="${DOC_COLORS.slat}"`);
    expect(group).toContain(`stroke="${DOC_COLORS.laser}"`);
    expect(group).toContain(`fill="${DOC_COLORS.motor}"`);
  });

  it('zincir: redüktör seçili jaluzide zincir yok, kendi kutusu ve halkası var (Revize T5); motorda ikisi de yok', () => {
    const jaluzi = (kind: 'reducer' | 'motor') =>
      detailLayer('jaluzi', 'b', { options: { color: null, material: 'wood', variant: null, drive: { kind, power: null, side: 'right' }, ribbon: true, ribbonColor: null, zigil: null } });
    expect(sketchWith([jaluzi('reducer')])).not.toContain('data-chain=');
    expect(sketchWith([jaluzi('reducer')])).toContain(`stroke="${DOC_COLORS.motor}"`);
    expect(sketchWith([jaluzi('reducer')])).toContain('<circle');
    expect(sketchWith([jaluzi('motor')])).not.toContain('data-chain=');
    expect(sketchWith([jaluzi('reducer')])).toContain(`stroke="${DOC_COLORS.ribbon}"`);
  });

  it('tül stor: tül bölmesi ağ, stor bölmesi stor zemini (BN), stor bölmesi stor dolgusu; iki ayrı dikdörtgen (N1)', () => {
    const svg = sketchWith([
      detailLayer('tul_stor', 'b', { pairId: 'p', pairPart: 'tul' }),
      detailLayer('tul_stor', 'b', { pairId: 'p', pairPart: 'stor' }),
    ]);
    const groups = svg.split('data-layer="tul_stor"').slice(1);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toContain('stroke="#8FA0A3"'); // tül ağı (BN)
    expect(groups[1]).not.toContain('stroke="#8FA0A3"');
    expect(groups[1]).toContain(`fill="${DOC_COLORS.storFill}"`);
    const rect = (group: string) => {
      const match = group.match(/<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/)!;
      return { y: Number(match[2]), height: Number(match[4]) };
    };
    const upper = rect(groups[0]);
    const lower = rect(groups[1]);
    expect(upper.y + upper.height).toBeCloseTo(lower.y, 1);
  });

  it('fon: seçilen renk dolguda, saçak trim renginde; orta fon gövdeye kırpılır', () => {
    const svg = sketchWith([
      detailLayer('fon', 'c', { side: 'right', options: { color: '#6D1F2F', gather: true, border: null, fringe: 'left', pompom: null } }),
    ]);
    const group = svg.split('data-layer="fon"')[1] ?? '';
    expect(group).toContain('fill="#6D1F2F"');
    expect(group).toContain(`stroke="${DOC_COLORS.trim}"`);
    expect(group).toContain('<ellipse');
    expect(group).toContain('clip-path="url(#clip-fon-');
  });

  it('fon yolu iç kenarın parça sayısı kadar eğri: toplama kapalı 1 (düz), açık 2 (bağlı); kıvrımlar da parça başına', () => {
    const fonSvg = (gather: boolean) =>
      (sketchWith([detailLayer('fon', null, { side: 'left', options: { color: null, gather, border: null, fringe: null, pompom: null } })]).split('data-layer="fon"')[1] ?? '');
    const paths = (group: string) => [...group.matchAll(/<path d="([^"]+)"/g)].map((match) => match[1]);
    const [flatOutline, flatFolds] = paths(fonSvg(false));
    const [tiedOutline, tiedFolds] = paths(fonSvg(true));
    expect(flatOutline.match(/Q/g)).toHaveLength(1);
    expect(tiedOutline.match(/Q/g)).toHaveLength(2);
    const foldCount = flatFolds.match(/M/g)!.length;
    expect(flatFolds.match(/Q/g)).toHaveLength(foldCount);
    expect(tiedFolds.match(/M/g)).toHaveLength(foldCount);
    expect(tiedFolds.match(/Q/g)).toHaveLength(2 * foldCount);
  });

  it('PDF: cam kutusunun alt çizgisi tül etiketinin içinden geçmez (jaluzi + tül, farklı kutu boyları) (Revize AA/9)', () => {
    for (const height of [100, 150, 200, 230, null]) {
      const svg = windowSketchSvg(
        sketch({
          leftHeightCm: 255,
          rightHeightCm: 258,
          layers: [detailLayer('jaluzi', 'b', { height, chainSide: 'right' }), { ...layer('stor', null), id: 'tul-1', type: 'tul', name: 'Tül' }],
        })
      );
      const glass = svg.match(/<rect data-kind="glass" x="[^"]+" y="([^"]+)" width="[^"]+" height="([^"]+)"/)!;
      const glassBottom = Number(glass[1]) + Number(glass[2]);
      const label = svg.match(/<text data-label="tul"[^>]*y="([^"]+)"/)!;
      const baseline = Number(label[1]);
      // Yazı: taban çizgisinin üstünde büyük harf boyu (~0,72 × 12 dp), altında küçük pay.
      expect(glassBottom < baseline - 9 * 0.55 || glassBottom > baseline + 3 * 0.55).toBe(true);
    }
  });

  it('PDF: etiketle çakışmayan durumda cam kutusu bugünkü boyunda (gövde − 24)', () => {
    const svg = windowSketchSvg(sketch({ layers: [] }));
    const glass = svg.match(/<rect data-kind="glass" x="[^"]+" y="([^"]+)" width="[^"]+" height="([^"]+)"/)!;
    expect(Number(glass[2])).toBeCloseTo(120 - 24, 1);
  });

  it('duvar kağıdı noktaları pattern renginde', () => {
    const svg = sketchWith([detailLayer('duvar_kagidi', null)]);
    expect(svg.split('data-layer="duvar_kagidi"')[1]).toContain(`fill="${DOC_COLORS.pattern}"`);
  });
});

describe('windowSketchSvg measureLabels (Teslim BA, panel salt okunur çizim)', () => {
  const full = (type: SketchLayer['type'], segmentId: string | null, extra: Partial<SketchLayer> = {}): SketchLayer => ({
    ...layer(type as 'stor', segmentId ?? 'b'),
    type,
    segmentId,
    name: type,
    ...extra,
  });
  const measured = (layers: SketchLayer[]) => windowSketchSvg(sketch({ layers }), { measureLabels: true });

  it('varsayılan çıktı değişmez: seçenek yok = false', () => {
    const layers = [full('jaluzi', 'b', { name: 'Jaluzi', measure: '200 × 100' })];
    expect(windowSketchSvg(sketch({ layers }))).toBe(windowSketchSvg(sketch({ layers }), { measureLabels: false }));
    expect(windowSketchSvg(sketch({ layers }))).not.toContain('200 × 100');
  });

  it('true: ürün etiketi ölçülü; pencere ölçüleri duruyor', () => {
    const svg = measured([full('jaluzi', 'b', { name: 'Jaluzi', measure: '200 × 100' })]);
    expect(svg).toContain('JALUZİ');
    expect(svg).toContain('200 × 100');
    expect(svg).toContain('Toplam 369 cm');
  });

  it('true: dar kutuda ölçü iki satıra iner (productCanvasLabel sırası)', () => {
    const results = [4, 6, 8, 10, 12, 16, 20, 30, 40].map((glass) =>
      windowSketchSvg(
        sketch({
          pieces: [
            { id: 'x', kind: 'wall', width: ok('50'), weight: 20 },
            { id: 'a', kind: 'glass', width: ok(String(glass)), weight: glass },
            { id: 'y', kind: 'wall', width: ok('50'), weight: 20 },
          ],
          layers: [full('stor', 'a', { name: 'Stor', measure: '100 × 150' })],
        }),
        { measureLabels: true }
      )
    );
    expect(results.some((svg) => svg.includes('data-label-part="measure"'))).toBe(true);
  });

  it('true: Rustik "RUSTİK <cm>", ölçü boşsa "RUSTİK ?"', () => {
    const svgFor = (extra: Partial<SketchLayer>) =>
      measured([full('tul', null, { id: 'tul-1' }), full('rustik', null, { id: 'ru-1', attachedLayerIds: ['tul-1'], ...extra })]);
    expect(svgFor({ width: 260 })).toContain('RUSTİK 260');
    expect(svgFor({})).toContain('RUSTİK ?');
  });

  it('true: Rustik bandı altında mekanik etiketi (AZ3 bandı iki modda geçerli)', () => {
    const svg = measured([
      full('jaluzi', 'b', { id: 'j', name: 'Jaluzi', measure: '200 × 100' }),
      full('tul', null, { id: 'f' }),
      full('rustik', null, { id: 'ru-1', attachedLayerIds: ['f'], width: 260 }),
    ]);
    const rustik = svg.slice(svg.indexOf('data-layer="rustik"'));
    const rect = rustik.match(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/);
    if (rect === null) throw new Error('rustik etiket kutusu yok');
    const bandBottom = Number(rect[1]) + Number(rect[2]);
    const label = svg.match(/<text data-label="jaluzi"[^>]* y="([\d.]+)"/);
    expect(label).not.toBeNull();
    expect(Number(label![1])).toBeGreaterThan(bandBottom);
  });
});
