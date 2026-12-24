import { createFon, createMechanical, createMechanicalPair } from '../domain/product';
import type { ProductLayer, Window } from '../domain/types';
import { layerPreview } from './layerPreview';

const AREA = { width: 300, height: 400 };
const win = (productLayers: ProductLayer[]) =>
  ({ productLayers, widthSegments: [{ id: 's', kind: 'glass', width: 200 }], leftHeight: 250, rightHeight: null }) as unknown as Window;

describe('layerPreview', () => {
  it('mekanik: yalnız seçilen katman, kendi oranında alana sığar ve ortalanır', () => {
    const stor = { ...createMechanical('stor', 's'), width: 160, height: 200 } as ProductLayer;
    const other = createMechanical('zebra', 's');
    const preview = layerPreview(win([stor, other]), stor, AREA)!;
    expect(preview.placements.map((p) => p.id)).toEqual([stor.id]);
    const [box] = preview.placements;
    expect(box.width / box.height).toBeCloseTo(0.8);
    expect(box.x).toBeGreaterThan(0);
    expect(box.x + box.width / 2).toBeCloseTo(150);
    expect(box.y + box.height).toBeLessThan(AREA.height);
  });

  it('çift: iki bölme birlikte, üst üste tek kutu', () => {
    const pair = createMechanicalPair('tul_stor', 's');
    const preview = layerPreview(win([...pair]), pair[1], AREA)!;
    expect(preview.placements).toHaveLength(2);
    const [top, bottom] = preview.placements;
    expect(bottom.y).toBeCloseTo(top.y + top.height);
    expect(bottom.width).toBeCloseTo(top.width);
  });

  it('ölçüsüz mekanik de çizilir', () => {
    const stor = createMechanical('stor', null);
    const [box] = layerPreview(win([stor]), stor, AREA)!.placements;
    expect(box.width).toBeCloseTo(box.height);
  });

  it('fon pencerede kendi yanında durur', () => {
    const right = createFon('right');
    const { placements, body } = layerPreview(win([right]), right, AREA)!;
    expect(placements[0].x + placements[0].width).toBeCloseTo(body.right);
    expect(placements[0].width).toBeCloseTo((body.right - body.left) / 2);
  });

  it('alan ölçülmeden çizim yok', () => {
    const stor = createMechanical('stor', null);
    expect(layerPreview(win([stor]), stor, { width: 0, height: 0 })).toBeNull();
  });
});
