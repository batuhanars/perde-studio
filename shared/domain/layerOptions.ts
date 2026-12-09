import { newId } from '../lib/id';
import type { ProductVariant } from './catalog';
import { syncDriveAddon, syncOptionAddons, syncVariantAddon } from './layerAddons';
import { createMechanical, isPaired, pairedLayer } from './product';
import {
  hasOptions,
  layerOptions,
  mergeOptions,
  type OptionedType,
  type OptionsPatch,
  type PliseOptions,
  type ProductOptions,
  sameOptions,
} from './productOptions';
import type { MechanicalLayer, PliseLayer, ProductLayer } from './types';

/**
 * Katman listesine seçenek yaması uygulayan SAF kurallar (Teslim Revize L3/L4): store yalnız bunu çağırır,
 * kural burada tek yerde durur. RN/Skia import etmez.
 */

/**
 * Katmanda ustanın girdiği veri var mı: ölçü, kumaş, birim fiyat, elle miktar, not, ek kalem. Otomatik miktar
 * sayılmaz (kendiliğinden türer). Çiftli pliseden alt bölme kalkarken onay sorusunun koşulu ("Alt bölme silinsin mi?").
 */
export function layerHasEnteredData(layer: ProductLayer): boolean {
  if (layer.width !== null) return true;
  if ('height' in layer && layer.height !== null) return true;
  if (layer.pricing.fabricId !== null || layer.pricing.unitPrice !== null || layer.pricing.quantityManual) return true;
  return layer.note !== null || layer.addons.length > 0;
}

/** Çiftli plisenin alt bölmesi (`lower`), `layerId` çiftin bir bölmesiyse. */
function lowerOf(layers: readonly ProductLayer[], layer: ProductLayer): MechanicalLayer | null {
  if (layer.type !== 'plise' || !isPaired(layer)) return null;
  if (layer.pairPart === 'lower') return layer;
  const partner = pairedLayer(layers, layer);
  return partner !== null && partner.pairPart === 'lower' ? partner : null;
}

/**
 * Yama uygulanınca çiftli plisenin alt bölmesi silinecek mi: yamanın türü "Çiftli Sistem" dışına çeviriyorsa
 * alt bölmeyi döner (arayüz girilmiş veri varsa önce onay sorar), değilse `null`.
 */
export function pliseLowerRemovedBy(layers: readonly ProductLayer[], layerId: string, patch: OptionsPatch): MechanicalLayer | null {
  const layer = layers.find((candidate) => candidate.id === layerId);
  if (layer === undefined || layer.type !== 'plise') return null;
  const lower = lowerOf(layers, layer);
  if (lower === null) return null;
  const kind = (patch as Partial<PliseOptions>).kind;
  return kind !== undefined && kind !== 'double' ? lower : null;
}

function withPliseOptions(layer: PliseLayer, options: PliseOptions): PliseLayer {
  return { ...layer, options };
}

/**
 * `layerId` katmanının seçeneklerine `patch`i uygular (`mergeOptions` kurallarıyla). Hiçbir şey değişmediyse AYNI
 * dizi döner (geçmişe boş adım yazılmasın).
 *
 * Plise (L3): tür "Çiftli Sistem" olunca tek plise `upper` olur ve hemen arkasına yeni `lower` bölmesi doğar
 * (aynı cam); tür başka olunca `lower` silinir, kalan bölme çiftsiz plise olur. Tür ve kasa rengi çiftte ORTAKTIR:
 * birine yazılan ikisine yazılır.
 *
 * Plise türü değişince tür farkı kalemi açılır/değişir/silinir (Revize AN); `variants` tür fiyatlarını verir.
 */
export function applyOptionsPatch(
  layers: readonly ProductLayer[],
  layerId: string,
  patch: OptionsPatch,
  variants: readonly ProductVariant[] = []
): ProductLayer[] {
  const index = layers.findIndex((candidate) => candidate.id === layerId);
  if (index === -1) return layers as ProductLayer[];
  const layer = layers[index];
  const current = layerOptions(layer);
  if (current === null || !hasOptions(layer.type)) return layers as ProductLayer[];

  const type: OptionedType = layer.type;
  const next: ProductOptions = mergeOptions(type, current, patch);

  if (layer.type === 'plise') {
    return applyPlisePatch(layers, index, layer, next as PliseOptions, variants);
  }

  if (sameOptions(type, current, next)) return layers as ProductLayer[];
  const result = layers.slice();
  // Motor/otomasyon seçimi ek kalem satırı kurar, başka çalışma şekli onu siler (L6/3). Süs seçenekleri
  // (Bordür, Saçak, Bulyon, Kurdele) açılınca/kapanınca kendi kalemini açar/siler (Revize V3).
  result[index] = syncOptionAddons(layer, syncDriveAddon(layer, { ...layer, options: next } as ProductLayer));
  return result;
}

function applyPlisePatch(
  layers: readonly ProductLayer[],
  index: number,
  layer: PliseLayer,
  next: PliseOptions,
  variants: readonly ProductVariant[]
): ProductLayer[] {
  const partner = pairedLayer(layers, layer);
  const result = layers.slice();

  if (next.kind === 'double') {
    if (partner !== null) {
      // Çift zaten var: tür ve kasa rengi iki bölmede ortak.
      const changed = !sameOptions('plise', layer.options, next) || !sameOptions('plise', (partner as PliseLayer).options, next);
      if (!changed) return layers as ProductLayer[];
      const partnerIndex = result.findIndex((candidate) => candidate.id === partner.id);
      result[index] = withPliseOptions(layer, next);
      result[partnerIndex] = withPliseOptions(partner as PliseLayer, next);
      return result;
    }
    // Tek plise çiftli sisteme geçiyor: kendisi üst bölme, arkasına alt bölme.
    const pairId = newId();
    const upper = syncVariantAddon(layer, { ...withPliseOptions(layer, next), pairId, pairPart: 'upper' }, variants) as PliseLayer;
    const lower = createMechanical('plise', layer.segmentId, { pairId, pairPart: 'lower' }) as PliseLayer;
    result[index] = upper;
    result.splice(index + 1, 0, withPliseOptions(lower, next));
    return result;
  }

  if (partner !== null) {
    // Çiftten çıkış: alt bölme (ek kalemiyle) silinir, kalan bölme çiftsiz plise olur.
    const lower = lowerOf(layers, layer)!;
    const keeper = (lower.id === layer.id ? partner : layer) as PliseLayer;
    const keeperOptions = lower.id === layer.id ? { ...keeper.options, ...next } : next;
    const keeperIndex = result.findIndex((candidate) => candidate.id === keeper.id);
    const single: PliseLayer = { ...withPliseOptions(keeper, keeperOptions as PliseOptions), pairId: null, pairPart: null };
    result[keeperIndex] = syncVariantAddon(keeper, single, variants) as PliseLayer;
    return result.filter((candidate) => candidate.id !== lower.id);
  }

  if (sameOptions('plise', layer.options, next)) return layers as ProductLayer[];
  result[index] = syncVariantAddon(layer, withPliseOptions(layer, next), variants) as PliseLayer;
  return result;
}
