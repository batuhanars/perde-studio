import type { SketchLayer, WindowSketch } from '../domain/document';
import { windowSketchSvg } from './windowSketch';

/**
 * PDF çıktısının (variant 'document') değişmediğini bağlar (Web D5a): bu anlık görüntüler `variant` seçeneği
 * eklenmeden ÖNCE alındı. Çıktı bilerek değişirse anlık görüntü güncellenir ve PM'e söylenir.
 */
const ok = (text: string) => ({ text, missing: false });
const missing = { text: '?', missing: true };

const layer = (type: SketchLayer['type'], segmentId: string | null, extra: Partial<SketchLayer> = {}): SketchLayer => ({
  id: `${type}-${segmentId}`,
  type,
  segmentId,
  chainSide: null,
  included: true,
  width: null,
  name: type,
  measure: null,
  ...extra,
});

const base: WindowSketch = {
  pieces: [
    { id: 'a', kind: 'wall', width: ok('96'), weight: 96 },
    { id: 'b', kind: 'glass', width: ok('180'), weight: 180 },
    { id: 'c', kind: 'wall', width: ok('93'), weight: 93 },
  ],
  layers: [],
  totalCm: 369,
  leftHeight: ok('255'),
  rightHeight: ok('258'),
  leftHeightCm: 255,
  rightHeightCm: 258,
  overall: ok('369'),
};

describe('windowSketchSvg document çıktısı (anlık görüntü)', () => {
  it('katmansız', () => {
    expect(windowSketchSvg(base)).toMatchSnapshot();
  });

  it('boş ölçüler', () => {
    const svg = windowSketchSvg({
      ...base,
      pieces: [{ id: 'a', kind: 'glass', width: missing, weight: 1 }],
      leftHeight: missing,
      rightHeight: missing,
      leftHeightCm: null,
      rightHeightCm: null,
      totalCm: null,
      overall: missing,
    });
    expect(svg).toMatchSnapshot();
  });

  it('parçasız', () => {
    expect(windowSketchSvg({ ...base, pieces: [], totalCm: null, overall: missing })).toMatchSnapshot();
  });

  it('çok katmanlı', () => {
    const svg = windowSketchSvg({
      ...base,
      layers: [
        layer('tul', null, { name: 'Tül', width: 369, measure: '369' }),
        layer('fon', 'a', { side: 'left', name: 'Fon', width: 96, measure: '96' }),
        layer('stor', 'b', { name: 'Stor', height: 255, measure: '180x255' }),
        layer('plise', 'b', { name: 'Plise', height: 255 }),
        layer('jaluzi', 'b', { name: 'Jaluzi', height: 255, chainSide: 'right' }),
        layer('rustik', null, { name: 'Rustik', attachedLayerIds: ['tul-null'] }),
      ],
    });
    expect(svg).toMatchSnapshot();
  });
});
