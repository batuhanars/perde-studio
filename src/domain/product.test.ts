import { PRODUCT_TYPES, positionLabel, productTypeLabel, reconcileProductLayers } from './product';
import type { ProductLayer, WidthSegment } from './types';

function segment(id: string, sortIndex: number, width: number | null): WidthSegment {
  return { id, sortIndex, name: null, width };
}

function layer(id: string, segmentId: string | null): ProductLayer {
  return {
    id,
    type: 'stor',
    position: segmentId === null ? { kind: 'fullWidth' } : { kind: 'segment', segmentId },
  };
}

describe('PRODUCT_TYPES', () => {
  it('altı tip var ve altıncısı "Toplama" — tasarımın "Aksesuar"ı değil (F0-8)', () => {
    expect(PRODUCT_TYPES).toHaveLength(6);
    expect(PRODUCT_TYPES.map((definition) => definition.type)).toEqual([
      'tul',
      'fon',
      'stor',
      'plise',
      'kornis',
      'toplama',
    ]);
    expect(productTypeLabel('toplama')).toBe('Toplama');
  });

  it('değerler ASCII, etiketler Türkçe karakterli (CLAUDE.md §2b)', () => {
    for (const definition of PRODUCT_TYPES) {
      expect(definition.type).toMatch(/^[a-z]+$/);
    }
    expect(productTypeLabel('kornis')).toBe('Korniş');
    expect(productTypeLabel('tul')).toBe('Tül');
  });
});

describe('positionLabel', () => {
  const segments = [segment('s1', 0, 96), segment('s2', 1, null)];

  it('tam genişlik', () => {
    expect(positionLabel({ kind: 'fullWidth' }, segments)).toBe('Tam genişlik');
  });

  it('parça gerçek veriyle etiketlenir — jenerik "sol kanat" yok (F0-9)', () => {
    expect(positionLabel({ kind: 'segment', segmentId: 's1' }, segments)).toBe('Parça 1 · 96');
  });

  it('ölçüsü girilmemiş parça `?` ile etiketlenir (F0-6)', () => {
    expect(positionLabel({ kind: 'segment', segmentId: 's2' }, segments)).toBe('Parça 2 · ?');
  });

  it('konum null ise `?` — tahmin edilmez', () => {
    expect(positionLabel(null, segments)).toBe('?');
  });

  it('parçası bulunamayan referans da `?` döner, çökmez', () => {
    expect(positionLabel({ kind: 'segment', segmentId: 'yok' }, segments)).toBe('?');
  });
});

describe('reconcileProductLayers', () => {
  it('parçası silinen katmanın konumu null olur — katman SİLİNMEZ', () => {
    const segments = [segment('s2', 0, 180)];
    const layers = [layer('l1', 's1'), layer('l2', 's2')];

    const result = reconcileProductLayers(segments, layers);

    expect(result).toHaveLength(2);
    expect(result[0].position).toBeNull();
    expect(result[0].id).toBe('l1');
    expect(result[1].position).toEqual({ kind: 'segment', segmentId: 's2' });
  });

  it('geçerli konumlu katmanın nesne kimliği korunur', () => {
    const segments = [segment('s1', 0, 96)];
    const existing = layer('l1', 's1');

    expect(reconcileProductLayers(segments, [existing])[0]).toBe(existing);
  });

  it('tam genişlik katmanı parça listesinden etkilenmez — parçasız pencerede bile', () => {
    const existing = layer('l1', null);

    expect(reconcileProductLayers([], [existing])[0]).toBe(existing);
    expect(reconcileProductLayers([], [existing])[0].position).toEqual({ kind: 'fullWidth' });
  });

  it('zaten null konumlu katman olduğu gibi kalır (tekrar tekrar kopyalanmaz)', () => {
    const unplaced: ProductLayer = { id: 'l1', type: 'fon', position: null };

    expect(reconcileProductLayers([segment('s1', 0, 96)], [unplaced])[0]).toBe(unplaced);
  });
});
