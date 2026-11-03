import { backQuickStep, initialQuickStep, nextSizeAxis, sizeAxes } from './quickModalSteps';

describe('quickModalSteps (Teslim J7)', () => {
  it('açılış: tek isabette menü, çokta liste, hiç yoksa null', () => {
    expect(initialQuickStep([])).toBeNull();
    expect(initialQuickStep(['a'])).toEqual({ kind: 'menu', layerId: 'a' });
    expect(initialQuickStep(['a', 'b'])).toEqual({ kind: 'list' });
  });

  it('geri: size ve pricing menüye döner; liste varsa menü listeye; liste yokken menüde geri yok', () => {
    expect(backQuickStep({ kind: 'size', layerId: 'a' }, ['a'])).toEqual({ kind: 'menu', layerId: 'a' });
    expect(backQuickStep({ kind: 'pricing', layerId: 'a' }, ['a', 'b'])).toEqual({ kind: 'menu', layerId: 'a' });
    // Seçenekler adımı (Teslim Revize L5): geri oku menüye döner.
    expect(backQuickStep({ kind: 'options', layerId: 'a' }, ['a'])).toEqual({ kind: 'menu', layerId: 'a' });
    expect(backQuickStep({ kind: 'options', layerId: 'a' }, ['a', 'b'])).toEqual({ kind: 'menu', layerId: 'a' });
    expect(backQuickStep({ kind: 'menu', layerId: 'a' }, ['a', 'b'])).toEqual({ kind: 'list' });
    expect(backQuickStep({ kind: 'menu', layerId: 'a' }, ['a'])).toBeNull();
    expect(backQuickStep({ kind: 'list' }, ['a', 'b'])).toBeNull();
  });

  it('ölçü eksenleri: Genişlik -> Yükseklik -> menü; rustikte Uzunluk tek eksen', () => {
    expect(sizeAxes(true)).toEqual(['width', 'height']);
    expect(sizeAxes(false)).toEqual(['width']);
    expect(nextSizeAxis('width', true)).toBe('height');
    expect(nextSizeAxis('height', true)).toBeNull();
    expect(nextSizeAxis('width', false)).toBeNull();
  });
});
