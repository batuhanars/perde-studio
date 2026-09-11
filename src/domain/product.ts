import { preserveIdentity } from '../lib/arrays';
import { newId } from '../lib/id';
import { formatMeasurement, segmentLabel } from './measurement';
import type { ProductLayer, ProductPosition, ProductType, WidthSegment } from './types';

/**
 * Ürün tipi tanımı — değer ve kullanıcıya görünen etiket **tek yerde**
 * (contract §7i). Sıra tasarımın kendi sırası (`Perde Olcu Ekrani.dc.html`
 * satır 779).
 *
 * `type` değerleri Türkçe ASCII kalır (CLAUDE.md §2b: ustanın esnaf terimi,
 * çevrilmez). `label` kullanıcıya görünen metin, Türkçe karakterli.
 *
 * **Altıncı tip "Toplama", "Aksesuar" değil.** Tasarım `Aksesuar` yazıyor ama
 * isterler F0-8 altı tipi "tül, fon, stor, plise, korniş, **toplama**" diye
 * sayıyor ve CLAUDE.md §2b `ProductType`u böyle kilitliyor. Çelişkide isterler
 * kazanır.
 */
export interface ProductTypeDefinition {
  type: ProductType;
  label: string;
}

export const PRODUCT_TYPES: readonly ProductTypeDefinition[] = [
  { type: 'tul', label: 'Tül' },
  { type: 'fon', label: 'Fon' },
  { type: 'stor', label: 'Stor' },
  { type: 'plise', label: 'Plise' },
  { type: 'kornis', label: 'Korniş' },
  { type: 'toplama', label: 'Toplama' },
];

/** Ürün tipinin kullanıcıya görünen adı. Bilinmeyen tip gelirse (olmamalı) değerin kendisi. */
export function productTypeLabel(type: ProductType): string {
  return PRODUCT_TYPES.find((definition) => definition.type === type)?.label ?? type;
}

/**
 * Konumun kullanıcıya görünen adı (F0-9).
 *
 * Jenerik "sol kanat / sağ kanat" **kullanılmaz** — bölge gerçek veriyle
 * etiketlenir: `Parça 2 · 180`. Ölçü girilmemişse `Parça 2 · ?` (F0-6).
 *
 * `null` konum = referansı kaybolmuş katman (parçası silindi, contract §7i).
 * Cevap tahmin değil `?`'dir.
 */
export function positionLabel(
  position: ProductPosition | null,
  segments: readonly WidthSegment[]
): string {
  if (position === null) return '?';
  if (position.kind === 'fullWidth') return 'Tam genişlik';

  const index = segments.findIndex((segment) => segment.id === position.segmentId);
  if (index === -1) return '?'; // reconcile henüz çalışmadıysa; yine tahmin yok
  return `${segmentLabel(segments[index], index)} · ${formatMeasurement(segments[index].width)}`;
}

/** Yeni ürün katmanı üretir. Faz 0'da kumaş, miktar, birim ve fiyat YOK (contract §7i). */
export function createProductLayer(type: ProductType, position: ProductPosition): ProductLayer {
  return { id: newId(), type, position };
}

/**
 * Ürün katmanlarını genişlik parçalarıyla **eşitler** — `reconcileHeightPoints`in
 * konum tarafındaki ikizi, aynı sınırda (store'un `updateWindowSegments`i) çalışır.
 *
 * Kural: bir katman artık var olmayan bir parçaya bağlıysa **konumu `null`
 * olur**; katmanın kendisi SİLİNMEZ.
 *
 * Gerekçe (contract §7i): katmanı silmek ustanın gerçekten satacağı ürünü bir
 * ölçü düzeltmesi yüzünden yok eder (veri kaybı); konumu sessizce "tam
 * genişlik"e çevirmek ise konumu YANLIŞ söyler. İsterler §5'in kendi kuralı
 * `NULL = "?"`; referansın karşılığı kaybolduğunda doğru cevap "bilmiyorum".
 *
 * `fullWidth` konumlu katmanlar parça listesinden etkilenmez — pencere
 * parçasız kalsa bile "tam genişlik" anlamını korur.
 */
export function reconcileProductLayers(
  segments: readonly WidthSegment[],
  layers: readonly ProductLayer[]
): ProductLayer[] {
  const segmentIds = new Set(segments.map((segment) => segment.id));

  const next = layers.map((layer) => {
    if (layer.position === null) return layer;
    if (layer.position.kind === 'fullWidth') return layer;
    if (segmentIds.has(layer.position.segmentId)) return layer;
    return { ...layer, position: null };
  });

  return preserveIdentity(layers, next);
}
