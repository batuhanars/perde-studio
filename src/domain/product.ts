import { newId } from '../lib/id';
import { formatMeasurement, totalWidth } from './measurement';
import type {
  CurtainSide,
  FonLayer,
  MechanicalLayer,
  Measurement,
  MechanicalProductType,
  ProductLayer,
  ProductType,
  TulLayer,
} from './types';

/**
 * Ürün tipi tanımı — değer ve kullanıcıya görünen etiket **tek yerde**
 * (contract §7i). Sıra "Ürün Ekle" seçicisinin sırası (Ölçü Modeli v2 §3f):
 * Tül · Fon · Stor · Jaluzi · Plise.
 *
 * `type` değerleri Türkçe ASCII kalır (CLAUDE.md §2b: ustanın esnaf terimi,
 * çevrilmez). `label` kullanıcıya görünen metin, Türkçe karakterli.
 */
export interface ProductTypeDefinition {
  type: ProductType;
  label: string;
}

export const PRODUCT_TYPES: readonly ProductTypeDefinition[] = [
  { type: 'tul', label: 'Tül' },
  { type: 'fon', label: 'Fon' },
  { type: 'stor', label: 'Stor' },
  { type: 'jaluzi', label: 'Jaluzi' },
  { type: 'plise', label: 'Plise' },
];

/** Ürün tipinin kullanıcıya görünen adı. Bilinmeyen tip gelirse (olmamalı) değerin kendisi. */
export function productTypeLabel(type: ProductType): string {
  return PRODUCT_TYPES.find((definition) => definition.type === type)?.label ?? type;
}

/** Ölçüsü eksik ölçü sayımına (§2b) giren katman: fon ve mekanikler. Tülün ölçüsü isteğe bağlı, sayıma girmez. */
export function isMeasuredProduct(layer: ProductLayer): layer is FonLayer | MechanicalLayer {
  return layer.type !== 'tul';
}

/** Pencerede tül var mı — en fazla bir tül olabilir (§2a/2). */
export function hasTul(layers: readonly ProductLayer[]): boolean {
  return layers.some((layer) => layer.type === 'tul');
}

/**
 * Henüz fon eklenmemiş taraflar (§2a/3): pencere başına her taraftan en fazla
 * bir fon. Boş dizi dönerse seçicide "Fon" pasif olur.
 */
export function availableFonSides(layers: readonly ProductLayer[]): CurtainSide[] {
  const taken = new Set(layers.filter((layer): layer is FonLayer => layer.type === 'fon').map((layer) => layer.side));
  return (['left', 'right'] as const).filter((side) => !taken.has(side));
}

/** Yeni tül — ölçüler `null` (isteğe bağlı, §3g-4/1). */
export function createTul(): TulLayer {
  return { id: newId(), type: 'tul', width: null, height: null, note: null };
}

/**
 * Tülün geçerli genişliği (§3g-4/1, §2a/6): elle girilmişse o, değilse
 * pencerenin toplam genişliği (`totalWidth`). Toplam da bilinmiyorsa `null`.
 * İleride fiyat bunu okuyacak.
 */
export function tulEffectiveWidth(tul: TulLayer, segments: readonly { width: Measurement }[]): Measurement {
  return tul.width ?? totalWidth(segments);
}

/** Yeni fon: ölçüleri `null` (F0-6), rüstik kapalı. */
export function createFon(side: CurtainSide): FonLayer {
  return { id: newId(), type: 'fon', side, width: null, height: null, hasRustik: false, note: null };
}

/** Yeni stor / jaluzi / plise: ölçüleri `null`. */
export function createMechanical(type: MechanicalProductType): MechanicalLayer {
  return { id: newId(), type, width: null, height: null, note: null };
}

/**
 * Katmanların panel etiketleri, `layers` ile aynı sırada (§3f): "Tül",
 * "Sol Fon" / "Sağ Fon", "Stor 1", "Jaluzi 1", "Plise 1". Mekanik
 * numaralar aynı tipin KENDİ içindeki sırasıdır (`Stor 1, Jaluzi 1, Stor 2`).
 */
export function productLayerLabels(layers: readonly ProductLayer[]): string[] {
  const counts: Record<string, number> = {};
  return layers.map((layer) => {
    if (layer.type === 'tul') return 'Tül';
    if (layer.type === 'fon') return layer.side === 'left' ? 'Sol Fon' : 'Sağ Fon';
    counts[layer.type] = (counts[layer.type] ?? 0) + 1;
    return `${productTypeLabel(layer.type)} ${counts[layer.type]}`;
  });
}

/** Panel satırındaki salt okunur ölçü: "G × Y"; boş ölçü `?`. Tülün ölçüsü yok, `null`. */
export function productSizeText(layer: ProductLayer): string | null {
  if (!isMeasuredProduct(layer)) return null;
  return `${formatMeasurement(layer.width)} × ${formatMeasurement(layer.height)}`;
}
