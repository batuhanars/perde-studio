import { newId } from '../lib/id';
import { formatMeasurement, totalWidth } from './measurement';
import { defaultOptions, OPTION_LABELS } from './productOptions';
import { isMechanicalType, productTypeLabel } from './productTypes';
import type {
  CurtainSide,
  DuvarKagidiLayer,
  FonLayer,
  GuneslikLayer,
  MechanicalLayer,
  Measurement,
  MechanicalProductType,
  Pricing,
  ProductLayer,
  ProductType,
  RustikLayer,
  TulLayer,
  WidthSegment,
} from './types';

/** Fiyat alanları boş doğan katman: kumaş yok, miktar yok, otomatik mod (Fiyat contract §4a). */
export function emptyPricing(): Pricing {
  return { fabricId: null, pleatTypeId: null, quantity: null, quantityManual: false, unitPrice: null };
}

/**
 * Ölçüsü eksik ölçü sayımına (§2b) giren katman: fon, mekanikler ve duvar kağıdı (L2). Tülün,
 * güneşliğin ve rustiğin ölçüsü isteğe bağlı, sayıma girmez (Fiyat contract F8,
 * Teslim Revize B-d).
 */
export function isMeasuredProduct(layer: ProductLayer): layer is FonLayer | MechanicalLayer | DuvarKagidiLayer {
  return layer.type !== 'tul' && layer.type !== 'guneslik' && layer.type !== 'rustik';
}

/** Rustiğe asılabilen katman (H2/2): tül, fon ve güneşlik. Mekanikler değil. */
export function isRustikAttachable(layer: ProductLayer): layer is TulLayer | FonLayer | GuneslikLayer {
  return layer.type === 'tul' || layer.type === 'fon' || layer.type === 'guneslik';
}

/**
 * Bir rustike atanmış katmanların idleri (H2/3: bir perde en çok bir rustikte).
 * `exceptRustikId` verilirse o rustiğin ataması sayılmaz (düzenlerken kendi seçimi pasif olmasın).
 */
export function rustikAssignedIds(layers: readonly ProductLayer[], exceptRustikId?: string): Set<string> {
  const ids = new Set<string>();
  for (const layer of layers) {
    if (layer.type === 'rustik' && layer.id !== exceptRustikId) for (const id of layer.attachedLayerIds) ids.add(id);
  }
  return ids;
}

/**
 * Rustike seçilebilir tül ve fonlar, pencere sırasıyla; her biri için başka bir
 * rustikte olup olmadığı (`taken`, seçicide pasif). `exceptRustikId` düzenlenen rustik.
 */
export function rustikChoices(
  layers: readonly ProductLayer[],
  exceptRustikId?: string
): { layer: TulLayer | FonLayer | GuneslikLayer; label: string; taken: boolean }[] {
  const labels = productLayerLabels(layers);
  const assigned = rustikAssignedIds(layers, exceptRustikId);
  const choices: { layer: TulLayer | FonLayer | GuneslikLayer; label: string; taken: boolean }[] = [];
  layers.forEach((layer, index) => {
    if (isRustikAttachable(layer)) choices.push({ layer, label: labels[index], taken: assigned.has(layer.id) });
  });
  return choices;
}

/**
 * Katmanlardan bir perde silinince rustiklerin atamasından düşer (H2/7); rustik
 * silinmez. Düşecek id yoksa AYNI dizi döner (geçmişe boş adım yazılmasın).
 */
export function detachFromRustiks(layers: readonly ProductLayer[], removedLayerId: string): ProductLayer[] {
  const holds = (layer: ProductLayer) => layer.type === 'rustik' && layer.attachedLayerIds.includes(removedLayerId);
  if (!layers.some(holds)) return layers as ProductLayer[];
  return layers.map((layer) =>
    holds(layer) ? { ...(layer as RustikLayer), attachedLayerIds: (layer as RustikLayer).attachedLayerIds.filter((id) => id !== removedLayerId) } : layer
  );
}

/** Siparişe dahil mi (B-g). Hesaptan çıkan her yer `included`'ı yalnız buradan okur; filtre kopyalanmaz. */
export function isIncluded(layer: ProductLayer): boolean {
  return layer.included;
}

/** Katman listesinin yalnız siparişe dahil olanları (`isIncluded` ile süzer, sırayı korur). */
export function includedLayers(layers: readonly ProductLayer[]): ProductLayer[] {
  return layers.filter(isIncluded);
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
  return { id: newId(), type: 'tul', width: null, height: null, pricing: emptyPricing(), note: null, included: true, addons: [], options: defaultOptions('tul') };
}

/** Yeni rustik — uzunluk `null` (elle girilir, ön değer yok, H3); atanan perdeler `attachedLayerIds`. */
export function createRustik(attachedLayerIds: readonly string[] = []): RustikLayer {
  return {
    id: newId(),
    type: 'rustik',
    width: null,
    attachedLayerIds: [...attachedLayerIds],
    pricing: { ...emptyPricing(), unit: 'mt' },
    note: null,
    included: true,
    addons: [],
  };
}

/**
 * Tülün ve güneşliğin geçerli genişliği (§3g-4/1, §2a/6, Fiyat contract F2):
 * elle girilmişse o, değilse pencerenin toplam genişliği (`totalWidth`). Toplam
 * da bilinmiyorsa `null`. Önerilen miktar bunu okur. Rustikte ön değer YOK (H3):
 * uzunluk `layer.width`in kendisidir, ne pencere toplamı ne atanan perdenin
 * genişliği devreye girer (perdeci "manuel" dedi, kural uydurulmaz).
 */
export function effectiveWidth(
  layer: TulLayer | GuneslikLayer | RustikLayer,
  win: { widthSegments: readonly { width: Measurement }[]; productLayers: readonly { type: string }[] }
): Measurement {
  if (layer.type === 'rustik') return layer.width;
  if (layer.type === 'tul' && !tulUsesWindowDefaults(win)) return layer.width;
  return layer.width ?? totalWidth(win.widthSegments);
}

/**
 * Tülün ölçü ön değeri pencereden gelir mi (Teslim C4-a)? Pencerede iki ya da
 * daha çok tül varsa (ortadan açılan kanatlar) HAYIR: genişlik de yükseklik de
 * elle girilir, boşsa `null` (nötr `?`). Tek tülde B-c kuralı geçerli. Kural
 * burada tek yerde; panel çipi, tuval ölçüsü, fiyat önerisi, belge satırı
 * `effectiveWidth` / `effectiveTulHeight` üstünden bunu okur, kopyalamaz.
 */
export function tulUsesWindowDefaults(win: { productLayers: readonly { type: string }[] }): boolean {
  return win.productLayers.filter((layer) => layer.type === 'tul').length <= 1;
}

/**
 * Tülün geçerli yüksekliği (B-c): elle girilmişse o; değilse yalnız sol ve sağ
 * yükseklik EŞİTSE o değer, yoksa `null`. Saklanan değer değişmez, ön değer her
 * seferinde hesaplanır (pencere ölçüsü düzelirse tül izler).
 */
export function effectiveTulHeight(
  layer: Pick<TulLayer, 'height'>,
  win: { leftHeight: Measurement; rightHeight: Measurement; productLayers: readonly { type: string }[] }
): Measurement {
  if (!tulUsesWindowDefaults(win)) return layer.height;
  return layer.height ?? (win.leftHeight !== null && win.leftHeight === win.rightHeight ? win.leftHeight : null);
}

/**
 * Eş fon (Teslim G3): pencerede TAM BİR sol ve TAM BİR sağ fon varsa birbirinin
 * eşidir; başka durumda (tek fon, aynı tarafta iki fon) eş yoktur.
 */
interface FonPeerSource {
  type: string;
  side?: CurtainSide;
  width?: Measurement;
  height?: Measurement;
}

function fonPeer(layer: { side?: CurtainSide }, layers: readonly FonPeerSource[]): FonPeerSource | null {
  const fons = layers.filter((candidate) => candidate.type === 'fon');
  const lefts = fons.filter((candidate) => candidate.side === 'left');
  const rights = fons.filter((candidate) => candidate.side === 'right');
  if (fons.length !== 2 || lefts.length !== 1 || rights.length !== 1) return null;
  return layer.side === 'left' ? rights[0] : layer.side === 'right' ? lefts[0] : null;
}

/**
 * Fonun geçerli genişliği (G3): elle girilmişse o; değilse eşinin KENDİ girilmiş
 * genişliği (zincir yok: eşin türetilmiş değeri kullanılmaz). Saklanan değer `null`
 * kalır, ön değer her seferinde hesaplanır. `layers` fonun içinde bulunduğu pencerenin
 * katmanları.
 */
export function effectiveFonWidth(layer: { side?: CurtainSide; width: Measurement }, layers: readonly FonPeerSource[]): Measurement {
  return layer.width ?? fonPeer(layer, layers)?.width ?? null;
}

/** Fonun geçerli yüksekliği (G3): `effectiveFonWidth` ile aynı kural, eksenler bağımsız. */
export function effectiveFonHeight(layer: { side?: CurtainSide; height: Measurement }, layers: readonly FonPeerSource[]): Measurement {
  return layer.height ?? fonPeer(layer, layers)?.height ?? null;
}

/** Yeni fon: ölçüleri `null` (F0-6). */
export function createFon(side: CurtainSide): FonLayer {
  return {
    id: newId(),
    type: 'fon',
    side,
    width: null,
    height: null,
    pricing: emptyPricing(),
    note: null,
    included: true,
    addons: [],
    options: defaultOptions('fon'),
  };
}

/** Yeni güneşlik — tül gibi ölçüler `null` (isteğe bağlı), pencere başına sınır yok (F8). */
export function createGuneslik(): GuneslikLayer {
  return { id: newId(), type: 'guneslik', width: null, height: null, pricing: emptyPricing(), note: null, included: true, addons: [] };
}

/** Yeni duvar kağıdı (L2): ölçüler `null`, parçaya bağlı değil, pencere başına sınır yok. */
export function createWallpaper(): DuvarKagidiLayer {
  return { id: newId(), type: 'duvar_kagidi', width: null, height: null, pricing: emptyPricing(), note: null, included: true, addons: [] };
}

/**
 * Yeni mekanik: ölçüleri `null`, `segmentId` verilmezse camsız (`null`, §3j/1). Bitişik
 * bölme çifti için `pair` verilir (L3): `createMechanical` tek katman döndürür, çifti
 * `createMechanicalPair` kurar.
 */
export function createMechanical(
  type: MechanicalProductType,
  segmentId: string | null = null,
  pair: { pairId: string; pairPart: NonNullable<MechanicalLayer['pairPart']> } | null = null
): MechanicalLayer {
  const base = {
    id: newId(),
    width: null,
    height: null,
    pricing: emptyPricing(),
    note: null,
    segmentId,
    chainSide: null,
    included: true,
    addons: [],
    pairId: pair?.pairId ?? null,
    pairPart: pair?.pairPart ?? null,
  };
  switch (type) {
    case 'stor':
      return { ...base, type, options: defaultOptions('stor') };
    case 'dikey_stor':
      return { ...base, type, options: defaultOptions('dikey_stor') };
    case 'zebra':
      return { ...base, type, options: defaultOptions('zebra') };
    case 'jaluzi':
      return { ...base, type, options: defaultOptions('jaluzi') };
    case 'plise':
      return { ...base, type, options: defaultOptions('plise') };
    case 'tul_stor':
      return { ...base, type };
  }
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
  return isMechanicalType(layer.type);
}

/**
 * Katmanların panel etiketleri, `layers` ile aynı sırada (§3f): "Tül",
 * "Sol Fon" / "Sağ Fon", "Stor 1", "Jaluzi 1", "Plise 1". Mekanik
 * numaralar aynı tipin KENDİ içindeki sırasıdır (`Stor 1, Jaluzi 1, Stor 2`).
 * Güneşlik tekse "Güneşlik", birden fazlaysa "Güneşlik 1", "Güneşlik 2" (F8);
 * tül de aynı kuralla: tekse "Tül", birden çoksa "Tül 1", "Tül 2" (B-b); duvar kağıdı da (L2).
 */
export function productLayerLabels(layers: readonly ProductLayer[]): string[] {
  const counts: Record<string, number> = {};
  const guneslikTotal = layers.filter((layer) => layer.type === 'guneslik').length;
  const tulTotal = layers.filter((layer) => layer.type === 'tul').length;
  const wallpaperTotal = layers.filter((layer) => layer.type === 'duvar_kagidi').length;
  const labels = layers.map((layer) => {
    if (layer.type === 'fon') return layer.side === 'left' ? 'Sol Fon' : 'Sağ Fon';
    if (layer.type === 'rustik') return ''; // ikinci geçişte doldurulur (atandığı perdelerin etiketleri)
    if (layer.type === 'guneslik' && guneslikTotal === 1) return 'Güneşlik';
    if (layer.type === 'tul' && tulTotal === 1) return 'Tül';
    if (layer.type === 'duvar_kagidi' && wallpaperTotal === 1) return 'Duvar Kağıdı';
    counts[layer.type] = (counts[layer.type] ?? 0) + 1;
    return `${productTypeLabel(layer.type)} ${counts[layer.type]}`;
  });
  // Rustik etiketi atandığı perdeleri taşır, pencere sırasıyla (H2/6): "Rustik · Sol Fon + Sağ Fon".
  return labels.map((label, index) => {
    const layer = layers[index];
    if (layer.type !== 'rustik') return label;
    const names = labels.filter((_, other) => {
      const candidate = layers[other];
      return isRustikAttachable(candidate) && layer.attachedLayerIds.includes(candidate.id);
    });
    return names.length === 0 ? RUSTIK_UNASSIGNED_LABEL : `Rustik · ${names.join(' + ')}`;
  });
}

/** Ataması boş rustiğin etiketi (H2/7). */
export const RUSTIK_UNASSIGNED_LABEL = 'Rustik · perde seçilmemiş';

/**
 * Panel satırındaki ölçü çiplerinin gösterilen değeri (B-c, B-d). Tülün
 * genişliği ve yüksekliği elle girilmemişse pencereden gelir (`fromWindow`):
 * çip soluk görünür (ek yazı yok). Rustiğin uzunluğunda ön değer yok (H3). Diğer
 * katmanlarda değer katmanın kendisidir. `height` rustikte yok (`null`).
 */
export interface SizeChipValue {
  value: Measurement;
  fromWindow: boolean;
}

export function productSizeChips(
  layer: ProductLayer,
  win: {
    widthSegments: readonly { width: Measurement }[];
    leftHeight: Measurement;
    rightHeight: Measurement;
    productLayers: readonly FonPeerSource[];
  }
): { width: SizeChipValue; height: SizeChipValue | null } {
  if (layer.type === 'tul') {
    const width = effectiveWidth(layer, win);
    const height = effectiveTulHeight(layer, win);
    return {
      width: { value: width, fromWindow: layer.width === null && width !== null },
      height: { value: height, fromWindow: layer.height === null && height !== null },
    };
  }
  if (layer.type === 'rustik') {
    // Ön değer yok (H3): uzunluk elle girilir, `fromWindow` hep `false`.
    return { width: { value: layer.width, fromWindow: false }, height: null };
  }
  if (layer.type === 'fon') {
    const width = effectiveFonWidth(layer, win.productLayers);
    const height = effectiveFonHeight(layer, win.productLayers);
    return {
      width: { value: width, fromWindow: layer.width === null && width !== null },
      height: { value: height, fromWindow: layer.height === null && height !== null },
    };
  }
  return { width: { value: layer.width, fromWindow: false }, height: { value: layer.height, fromWindow: false } };
}

/**
 * Sağ panelin "Perdeler" listesinin görünüm sırası (B-e): EN YENİ ÜSTTE, yani
 * saklanan sıranın tersi. `index` saklanan sıradaki yerdir (etiket numaraları
 * ve `productLayerLabels` buna göre kalır). Saklanan dizi, `sort_index`, özet ve
 * PDF değişmez.
 */
export function productPanelOrder(layers: readonly ProductLayer[]): { layer: ProductLayer; index: number }[] {
  return layers.map((layer, index) => ({ layer, index })).reverse();
}

/** Zincir yönünün kullanıcıya görünen adı (B-f). */
export const CHAIN_SIDE_LABELS: Record<CurtainSide, string> = OPTION_LABELS.side;

/**
 * Belge ve özet satır etiketinin zincir eki (B-f): " · Zincir Sağ"; zincir
 * yönü yoksa (ya da mekanik değilse) boş metin. Etiketin sonuna eklenir.
 */
export function chainSuffix(layer: ProductLayer): string {
  const side = effectiveChainSide(layer);
  return side !== null ? ` · Zincir ${CHAIN_SIDE_LABELS[side]}` : '';
}

/** Zinciri olan mekanik tip (Teslim J2, L2): stor, dikey stor, zebra, jaluzi, tül stor evet; plise hayır (plisede zincir yok). */
export function hasChain(type: ProductType): boolean {
  return type === 'stor' || type === 'dikey_stor' || type === 'zebra' || type === 'jaluzi' || type === 'tul_stor';
}

/**
 * Katmanın OKUNAN zincir yönü (Teslim J2): zincirli mekanik değilse `null`.
 * Saklı `chain_side` değerine dokunulmaz, plisede yalnız okunmaz. Zincir okuyan
 * her yer (ek, yerleşim, belge çizimi) bunu kullanır.
 */
export function effectiveChainSide(layer: ProductLayer): CurtainSide | null {
  return isMechanicalLayer(layer) && hasChain(layer.type) ? layer.chainSide : null;
}

/** Panel satırındaki salt okunur ölçü: "G × Y"; boş ölçü `?`. Tül, güneşlik ve rustiğin ölçüsü ayrı çipte, `null`. */
export function productSizeText(layer: ProductLayer): string | null {
  if (!isMeasuredProduct(layer)) return null;
  return `${formatMeasurement(layer.width)} × ${formatMeasurement(layer.height)}`;
}
