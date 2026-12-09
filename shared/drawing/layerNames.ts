import { isPaired, PAIR_PART_LABELS, productLayerLabels } from '../domain/product';
import { productTypeLabel } from '../domain/productTypes';
import type { PairPart, ProductLayer, ProductType } from '../domain/types';

/**
 * Tuvaldaki etiket adı, `layers` ile aynı sırada (Dahil değil eki YOK): tül, güneşlik ve
 * duvar kağıdında panelle AYNI numaralı etiket (`productLayerLabels`, Fiyat contract
 * §10 S2); diğerlerinde kısa tip adı (Fon, Stor, Rustik ...; sıra soldan sağa
 * panelle aynı olduğu için numara ve taraf gerekmez, §3g-3/1). Tuval ve PDF
 * çizimi aynı adı buradan alır, ikinci bir kural yazılmaz.
 */
/**
 * Dar kutuda ad yerine yazılan kısa ad (Revize V4): çiftli plisenin bölmesi için "Üst" / "Alt" ("Plise Üst" sığmıyorsa);
 * başka katmanda `null` (tül stor "Tül" / "Stor" zaten kısa). Tuval ve PDF aynı kuralı `productCanvasLabel`e `shortName`
 * olarak verir. PDF çizim modeli (`SketchLayer`) da `type` ve `pairPart` taşıdığı için ikisi aynı girdiyle çalışır.
 */
export function layerCanvasShortName(layer: { type: ProductType; pairPart?: PairPart | null }): string | null {
  return layer.type === 'plise' && layer.pairPart != null ? PAIR_PART_LABELS[layer.pairPart] : null;
}

export function layerCanvasNames(layers: readonly ProductLayer[]): string[] {
  const panelLabels = productLayerLabels(layers);
  return layers.map((layer, index) => {
    if (layer.type === 'tul' || layer.type === 'guneslik' || layer.type === 'duvar_kagidi') return panelLabels[index];
    // Bitişik bölme çiftinde her bölmenin kendi başlığı (Revize T3): tül stor "Tül" / "Stor", çiftli plise "Plise Üst" / "Plise Alt".
    if (isPaired(layer)) return layer.type === 'tul_stor' ? PAIR_PART_LABELS[layer.pairPart] : `${productTypeLabel(layer.type)} ${PAIR_PART_LABELS[layer.pairPart]}`;
    return productTypeLabel(layer.type);
  });
}
