import type { Window } from '../domain/types';
import { REFERENCE_WINDOW_BOX_DP } from './windowBox';
import { windowScreenSvg } from './windowScreenSvg';
import { windowFrameHeight, windowWidthUnits } from './windowWidth';

function win(widths: Array<number | null>, extra: Partial<Window> = {}): Window {
  return {
    id: 'w1',
    sortIndex: 0,
    widthSegments: widths.map((width, index) => ({ id: `s${index}`, kind: index % 2 === 0 ? 'wall' : 'glass', width, note: null })),
    leftHeight: 250,
    rightHeight: null,
    productLayers: [],
    canvasPosition: { x: 0, y: 0 },
    note: null,
    ...extra,
  } as unknown as Window;
}

const OPTIONS = { baseBoxDp: REFERENCE_WINDOW_BOX_DP, ribbonSpacingCm: null };

describe('windowScreenSvg', () => {
  it('boyutu tablet çerçevesiyle aynı (roomCanvasLayout girdisi)', () => {
    const w = win([25, 140.5, 25]);
    const sketch = windowScreenSvg(w, OPTIONS);
    expect(sketch.width).toBe(REFERENCE_WINDOW_BOX_DP * windowWidthUnits(w, REFERENCE_WINDOW_BOX_DP));
    expect(sketch.height).toBe(windowFrameHeight(w, REFERENCE_WINDOW_BOX_DP));
    expect(sketch.svg).toContain(`viewBox="0 0 ${sketch.width} ${sketch.height}"`);
  });

  it('toplam parantez içinde, eksik parçada (?)', () => {
    expect(windowScreenSvg(win([25, 140.5, 25]), OPTIONS).svg).toContain('(190,5)');
    expect(windowScreenSvg(win([25, null, 25]), OPTIONS).svg).toContain('(?)');
  });

  it('her parça için D/C harfi ve kimlikli ölçü kutusu; yüksekliklerde sol/sağ', () => {
    const { svg } = windowScreenSvg(win([25, 140, 25]), OPTIONS);
    for (const id of ['s0', 's1', 's2']) expect(svg).toContain(`<g data-segment-id="${id}" data-bubble="width">`);
    expect(svg).toContain('<g data-height="left" data-bubble="height">');
    expect(svg).toContain('<g data-height="right" data-bubble="height">');
    expect(svg.match(/>D<\/text>/g)).toHaveLength(2);
    expect(svg.match(/>C<\/text>/g)).toHaveLength(1);
  });

  it('boş ölçü kehribar ? kutusu, dolu ölçü beyaz kutu', () => {
    const { svg } = windowScreenSvg(win([25, null]), OPTIONS);
    expect(svg).toContain('fill="#FDF0DA"');
    expect(svg).toContain('>?</text>');
    expect(svg).toContain('>25</text>');
  });

  it('duvar parçaları dolu, cam boş', () => {
    const { svg } = windowScreenSvg(win([25, 140, 25]), OPTIONS);
    expect(svg.match(/data-kind="wall"/g)).toHaveLength(2);
    expect(svg).not.toContain('data-kind="glass"');
  });

  it('seçili ölçü kutusu halka alır', () => {
    const plain = windowScreenSvg(win([25, 140]), OPTIONS).svg;
    const picked = windowScreenSvg(win([25, 140]), { ...OPTIONS, selected: { kind: 'width', segmentId: 's1' } }).svg;
    expect(picked.length).toBeGreaterThan(plain.length);
    expect(picked).toContain('stroke="#16304E" stroke-width="2"');
  });

  it('notlu parça, pencere ve ürün için "!" işareti', () => {
    const w = win([25, 140], { note: 'x' });
    w.widthSegments[0] = { ...w.widthSegments[0], note: 'y' };
    const { svg } = windowScreenSvg(w, OPTIONS);
    expect(svg).toContain('data-note="segment" data-segment-id="s0"');
    expect(svg).toContain('data-note="window"');
    expect(svg).not.toContain('data-note="product"');
  });

  it('parçasız pencere patlamaz', () => {
    expect(() => windowScreenSvg(win([]), OPTIONS)).not.toThrow();
  });
});
