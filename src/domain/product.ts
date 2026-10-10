import { newId } from '../lib/id';
import { formatMeasurement, totalWidth } from './measurement';
import type {
  CurtainSide,
  FonLayer,
  GuneslikLayer,
  MechanicalLayer,
  Measurement,
  MechanicalProductType,
  Pricing,
  ProductLayer,
  ProductType,
  TulLayer,
  WidthSegment,
} from './types';

/**
 * Ürün tipi tanımı — değer ve kullanıcıya görünen etiket **tek yerde**
 * (contract §7i). Sıra "Ürün Ekle" seçicisinin sırası (Ölçü Modeli v2 §3f):
 * Tül · Fon · Güneşlik · Stor · Jaluzi · Plise (Fiyat contract F8).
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
  { type: 'guneslik', label: 'Güneşlik' },
  { type: 'stor', label: 'Stor' },
  { type: 'jaluzi', label: 'Jaluzi' },
  { type: 'plise', label: 'Plise' },
];

/** Ürün tipinin kullanıcıya görünen adı. Bilinmeyen tip gelirse (olmamalı) değerin kendisi. */
export function productTypeLabel(type: ProductType): string {
  return PRODUCT_TYPES.find((definition) => definition.type === type)?.label ?? type;
}

/** Fiyat alanları boş doğan katman: kumaş yok, miktar yok, otomatik mod (Fiyat contract §4a). */
export function emptyPricing(): Pricing {
  return { fabricId: null, pleatTypeId: null, quantity: null, quantityManual: false, unitPrice: null };
}

/**
 * Ölçüsü eksik ölçü sayımına (§2b) giren katman: fon ve mekanikler. Tülün ve
 * güneşliğin ölçüsü isteğe bağlı, sayıma girmez (Fiyat contract F8).
 */
export function isMeasuredProduct(layer: ProductLayer): layer is FonLayer | MechanicalLayer {
  return layer.type !== 'tul' && layer.type !== 'guneslik';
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
  return { id: newId(), type: 'tul', width: null, height: null, pricing: emptyPricing(), note: null };
}

/**
 * Tülün ve güneşliğin geçerli genişliği (§3g-4/1, §2a/6, Fiyat contract F2):
 * elle girilmişse o, değilse pencerenin toplam genişliği (`totalWidth`).
 * Toplam da bilinmiyorsa `null`. Önerilen miktar bunu okur.
 */
export function effectiveWidth(
  layer: TulLayer | GuneslikLayer,
  segments: readonly { width: Measurement }[]
): Measurement {
  return layer.width ?? totalWidth(segments);
}

/** Yeni fon: ölçüleri `null` (F0-6), rüstik kapalı. */
export function createFon(side: CurtainSide): FonLayer {
  return {
    id: newId(),
    type: 'fon',
    side,
    width: null,
    height: null,
    hasRustik: false,
    pricing: emptyPricing(),
    note: null,
  };
}

/** Yeni güneşlik — tül gibi ölçüler `null` (isteğe bağlı), pencere başına sınır yok (F8). */
export function createGuneslik(): GuneslikLayer {
  return { id: newId(), type: 'guneslik', width: null, height: null, pricing: emptyPricing(), note: null };
}

/** Yeni stor / jaluzi / plise: ölçüleri `null`, `segmentId` verilmezse camsız (`null`, §3j/1). */
export function createMechanical(type: MechanicalProductType, segmentId: string | null = null): MechanicalLayer {
  return { id: newId(), type, width: null, height: null, pricing: emptyPricing(), note: null, segmentId };
}

/** Pencerede 2'den az cam varsa cam seçimi gürültüdür: konum metni ve "Camı Değiştir" gösterilmez (§3i-E2). */
export function hasMultipleGlasses(segments: readonly WidthSegment[]): boolean {
  return segments.filter((segment) => segment.kind === 'glass').length >= 2;
}

/**
 * Yeni mekaniğin takılacağı cam (§3i-E2): cam yoksa `null`; varsa AYNI TÜRDEN
 * bağlı mekaniği en az olan cam, eşitlikte en soldaki. Soru sorulmaz; tahmin yanlışsa
 * ustanın "Camı Değiştir"i var.
 */
export function nextMechanicalSegmentId(
  segments: readonly WidthSegment[],
  layers: readonly ProductLayer[],
  type: MechanicalProductType
): string | null {
  let best: string | null = null;
  let bestCount = Infinity;
  for (const segment of segments) {
    if (segment.kind !== 'glass') continue;
    const count = layers.filter((layer) => isMechanicalLayer(layer) && layer.type === type && layer.segmentId === segment.id).length;
    if (count < bestCount) {
      best = segment.id;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Camın "Cam N" numarası (§3i-E2): yalnız camlar arasında soldan sağa, 1'den.
 * `segmentId` bu pencerede bir cam değilse `null`. Parça satırında numara
 * yoktur (§3c); numara yalnız "Camı Değiştir"de ve ürün satırındaki konum
 * metninde görünür.
 */
export function glassOrdinal(segments: readonly WidthSegment[], segmentId: string): number | null {
  const glasses = segments.filter((segment) => segment.kind === 'glass');
  const index = glasses.findIndex((segment) => segment.id === segmentId);
  return index === -1 ? null : index + 1;
}

/** Pencerede en az bir `glass` parça var mı (§3j/1). */
export function hasGlass(segments: readonly WidthSegment[]): boolean {
  return segments.some((segment) => segment.kind === 'glass');
}

/**
 * Değişmez kural (§3j/1, §2a/9): `segmentId === null` ⇔ pencerede cam yok.
 * Cam varken her mekaniğin `segmentId`si bu penceredeki bir `glass` parçanın
 * idsi; cam yokken hepsi `null`. Mekanik olmayan katman denetime girmez.
 */
export function mechanicalBindingsValid(segments: readonly WidthSegment[], layers: readonly ProductLayer[]): boolean {
  const glassIds = new Set(segments.filter((segment) => segment.kind === 'glass').map((segment) => segment.id));
  return layers.every((layer) => {
    if (!isMechanicalLayer(layer)) return true;
    return glassIds.size === 0 ? layer.segmentId === null : layer.segmentId !== null && glassIds.has(layer.segmentId);
  });
}

/**
 * Pencereye ilk cam geldiğinde (§3j/1: `addSegment(glass)` ya da
 * `setSegmentKind(→ glass)`, cam sayısı 0 → 1) camsız (`null`) mekanikleri o
 * cama bağlar. `segments` değişiklikten SONRAKİ parçalar. Bağlanacak mekanik
 * yoksa ya da cam yoksa AYNI dizi döner (geçmişe adım yazılmasın).
 */
export function attachMechanicalsToFirstGlass(segments: readonly WidthSegment[], layers: readonly ProductLayer[]): ProductLayer[] {
  const first = segments.find((segment) => segment.kind === 'glass');
  const orphan = (layer: ProductLayer) => isMechanicalLayer(layer) && layer.segmentId === null;
  if (first === undefined || !layers.some(orphan)) return layers as ProductLayer[];
  return layers.map((layer) => (orphan(layer) ? { ...layer, segmentId: first.id } : layer));
}

/**
 * Cam silinince ya da duvara çevrilince ona bağlı mekanikleri yerleştirir
 * (§3j/2). `segments` değişiklikten ÖNCEKİ parçalar (silinenin yeri buradan
 * bulunur). Hedef: silinenin solundaki en yakın cam, yoksa sağındaki en yakın
 * cam. Silinen camdaki her mekanik için hedefte AYNI TÜRDEN mekanik yoksa o
 * cama taşınır, varsa silinir (ölçüsü ve notuyla; farklı tür sayılmaz). Hiç
 * cam kalmazsa mekanikler silinmez, `null` olur. Silinen parça cam değilse ya
 * da ona bağlı mekanik yoksa AYNI dizi döner.
 */
export function relocateMechanicals(
  segments: readonly WidthSegment[],
  layers: readonly ProductLayer[],
  removedSegmentId: string
): ProductLayer[] {
  const bound = (layer: ProductLayer) => isMechanicalLayer(layer) && layer.segmentId === removedSegmentId;
  if (!layers.some(bound)) return layers as ProductLayer[];

  const removedIndex = segments.findIndex((segment) => segment.id === removedSegmentId);
  const glassAt = (index: number) => segments[index]?.kind === 'glass';
  let targetIndex = -1;
  for (let i = removedIndex - 1; i >= 0 && targetIndex === -1; i -= 1) if (glassAt(i)) targetIndex = i;
  for (let i = removedIndex + 1; i < segments.length && targetIndex === -1; i += 1) if (glassAt(i)) targetIndex = i;

  if (removedIndex === -1 || targetIndex === -1) {
    return layers.map((layer) => (bound(layer) ? { ...layer, segmentId: null } : layer));
  }

  const targetId = segments[targetIndex].id;
  const takenTypes = new Set(
    layers.filter((layer) => isMechanicalLayer(layer) && layer.segmentId === targetId).map((layer) => layer.type)
  );
  return layers.flatMap((layer) => {
    if (!bound(layer)) return [layer];
    if (takenTypes.has(layer.type)) return [];
    return [{ ...layer, segmentId: targetId }];
  });
}

/**
 * O türden mekaniği olmayan camların idleri, soldan sağa (§3j/3). "Boş
 * camların hepsine" eklemenin hedefi ve anahtarın pasif olup olmayacağının
 * ölçüsü.
 */
export function emptyGlassIds(
  segments: readonly WidthSegment[],
  layers: readonly ProductLayer[],
  type: MechanicalProductType
): string[] {
  const taken = new Set(
    layers.filter((layer) => isMechanicalLayer(layer) && layer.type === type).map((layer) => (layer as MechanicalLayer).segmentId)
  );
  return segments.filter((segment) => segment.kind === 'glass' && !taken.has(segment.id)).map((segment) => segment.id);
}

export function isMechanicalLayer(layer: ProductLayer): layer is MechanicalLayer {
  return layer.type === 'stor' || layer.type === 'jaluzi' || layer.type === 'plise';
}

/**
 * Katmanların panel etiketleri, `layers` ile aynı sırada (§3f): "Tül",
 * "Sol Fon" / "Sağ Fon", "Stor 1", "Jaluzi 1", "Plise 1". Mekanik
 * numaralar aynı tipin KENDİ içindeki sırasıdır (`Stor 1, Jaluzi 1, Stor 2`).
 * Güneşlik tekse "Güneşlik", birden fazlaysa "Güneşlik 1", "Güneşlik 2" (F8).
 */
export function productLayerLabels(layers: readonly ProductLayer[]): string[] {
  const counts: Record<string, number> = {};
  const guneslikTotal = layers.filter((layer) => layer.type === 'guneslik').length;
  return layers.map((layer) => {
    if (layer.type === 'tul') return 'Tül';
    if (layer.type === 'fon') return layer.side === 'left' ? 'Sol Fon' : 'Sağ Fon';
    if (layer.type === 'guneslik' && guneslikTotal === 1) return 'Güneşlik';
    counts[layer.type] = (counts[layer.type] ?? 0) + 1;
    return `${productTypeLabel(layer.type)} ${counts[layer.type]}`;
  });
}

/** Panel satırındaki salt okunur ölçü: "G × Y"; boş ölçü `?`. Tülün ölçüsü yok, `null`. */
export function productSizeText(layer: ProductLayer): string | null {
  if (!isMeasuredProduct(layer)) return null;
  return `${formatMeasurement(layer.width)} × ${formatMeasurement(layer.height)}`;
}
