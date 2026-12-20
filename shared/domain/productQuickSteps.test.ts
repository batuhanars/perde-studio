import { backQuickStep, initialQuickStep, nextSizeAxis, otherLayerIds, sizeAxes } from './productQuickSteps';

describe('productQuickSteps (Teslim J7, D7g)', () => {
  it('açılış: hiç perde yoksa null; tek ya da çok perdede en üstteki perdenin menüsü', () => {
    expect(initialQuickStep([])).toBeNull();
    expect(initialQuickStep(['a'])).toEqual({ kind: 'menu', layerId: 'a' });
    expect(initialQuickStep(['a', 'b', 'c'])).toEqual({ kind: 'menu', layerId: 'a' });
  });

  it('geri: size, pricing ve options menüye döner; menüde geri yok', () => {
    expect(backQuickStep({ kind: 'size', layerId: 'a' })).toEqual({ kind: 'menu', layerId: 'a' });
    expect(backQuickStep({ kind: 'pricing', layerId: 'b' })).toEqual({ kind: 'menu', layerId: 'b' });
    expect(backQuickStep({ kind: 'options', layerId: 'a' })).toEqual({ kind: 'menu', layerId: 'a' });
    expect(backQuickStep({ kind: 'menu', layerId: 'a' })).toBeNull();
  });

  it('diğer perdeler: açık olan hariç, sıra korunur; tek perdede boş', () => {
    expect(otherLayerIds(['a'], 'a')).toEqual([]);
    expect(otherLayerIds(['a', 'b', 'c'], 'a')).toEqual(['b', 'c']);
    expect(otherLayerIds(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });

  it('ölçü eksenleri: Genişlik -> Yükseklik -> menü; rustikte Uzunluk tek eksen', () => {
    expect(sizeAxes(true)).toEqual(['width', 'height']);
    expect(sizeAxes(false)).toEqual(['width']);
    expect(nextSizeAxis('width', true)).toBe('height');
    expect(nextSizeAxis('height', true)).toBeNull();
    expect(nextSizeAxis('width', false)).toBeNull();
  });
});
