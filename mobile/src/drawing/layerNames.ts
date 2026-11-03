import { productLayerLabels } from '../domain/product';
import { productTypeLabel } from '../domain/productTypes';
import type { ProductLayer } from '../domain/types';

/**
 * Tuvaldaki etiket adı, `layers` ile aynı sırada (Dahil değil eki YOK): tül, güneşlik ve
 * duvar kağıdında panelle AYNI numaralı etiket (`productLayerLabels`, Fiyat contract
 * §10 S2); diğerlerinde kısa tip adı (Fon, Stor, Rustik ...; sıra soldan sağa
 * panelle aynı olduğu için numara ve taraf gerekmez, §3g-3/1). Tuval ve PDF
 * çizimi aynı adı buradan alır, ikinci bir kural yazılmaz.
 */
export function layerCanvasNames(layers: readonly ProductLayer[]): string[] {
  const panelLabels = productLayerLabels(layers);
  return layers.map((layer, index) =>
    layer.type === 'tul' || layer.type === 'guneslik' || layer.type === 'duvar_kagidi' ? panelLabels[index] : productTypeLabel(layer.type)
  );
}
