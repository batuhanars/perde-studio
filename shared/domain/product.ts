import { newId } from '../lib/id';
import { formatMeasurement, totalWidth } from './measurement';
import { defaultOptions, driveAllowsChain, hasOptions, OPTION_LABELS } from './productOptions';
import { isMechanicalType, isPairFollowerPart, type PairPart, productTypeLabel } from './productTypes';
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
  return { fabricId: null, variantId: null, pleatTypeId: null, quantity: null, quantityManual: false, unitPrice: null };
}

/**
 * Ölçüsü eksik ölçü sayımına (§2b) giren katman: fon, mekanikler ve duvar kağıdı (L2). Tülün,
 * güneşliğin ve rustiğin ölçüsü isteğe bağlı, sayıma girmez (Fiyat contract F8,
 * Teslim Revize B-d).
 */
export function isMeasuredProduct(layer: ProductLayer): layer is FonLayer | MechanicalLayer | DuvarKagidiLayer {
  return layer.type !== 'tul' && layer.type !== 'guneslik' && layer.type !== 'rustik';
}

/** Ölçüsü boş kalabilen ürün: tül, güneşlik, rustik ve adetle satılan duvar kağıdı. Boşken eksik sayılmaz. */
export function isSizeOptional(layer: ProductLayer): boolean {
  return !isMeasuredProduct(layer) || (layer.type === 'duvar_kagidi' && layer.pricing.unit === 'adet');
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
 * Orta fonun yaslanabileceği iç duvarlar (Teslim Revize M6): ilk ve son parça DIŞINDAKİ `wall` parçalar, soldan sağa.
 * Boş dizi = "Orta" düğmesi yok. Parça sırası değişince liste yeniden hesaplanır; kayıtlı bir fon duvarı izler, listeden
 * düşmesi (duvar kenara geçti) fonu etkilemez, yeni eklemede listelenmez.
 */
export function innerWalls(segments: readonly WidthSegment[]): WidthSegment[] {
  return segments.filter((segment, index) => segment.kind === 'wall' && index > 0 && index < segments.length - 1);
}

/** Duvar parçası silinince ya da cama dönünce ona yaslı fonlar pencere kenarına döner (M6/8); fon silinmez. Değişen yoksa AYNI dizi. */
export function detachFonsFromSegment(layers: readonly ProductLayer[], segmentId: string): ProductLayer[] {
  const bound = (layer: ProductLayer) => layer.type === 'fon' && layer.segmentId === segmentId;
  if (!layers.some(bound)) return layers as ProductLayer[];
  return layers.map((layer) => (layer.type === 'fon' && layer.segmentId === segmentId ? { ...layer, segmentId: null } : layer));
}

/** Yeni tül — ölçüler `null` (isteğe bağlı, §3g-4/1). */
export function createTul(): TulLayer {
  return { id: newId(), type: 'tul', width: null, height: null, pricing: emptyPricing(), note: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: defaultOptions('tul') };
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
    supplyStatus: 'not_ordered' as const, supplyOrderedAt: null,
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
  /** Fonun yaslandığı duvar (M6); yok ya da `null` = pencere kenarı. Eş yalnız aynı yerdeki fonlar arasındadır. */
  segmentId?: string | null;
  width?: Measurement;
  height?: Measurement;
}

function fonPeer(layer: { side?: CurtainSide; segmentId?: string | null }, layers: readonly FonPeerSource[]): FonPeerSource | null {
  // Yalnız aynı yerdeki fonlar sayılır (M6/6): kenar fonları kendi aralarında, her duvarın fonları kendi aralarında.
  const fons = layers.filter((candidate) => candidate.type === 'fon' && (candidate.segmentId ?? null) === (layer.segmentId ?? null));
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
export function effectiveFonWidth(layer: { side?: CurtainSide; segmentId?: string | null; width: Measurement }, layers: readonly FonPeerSource[]): Measurement {
  return layer.width ?? fonPeer(layer, layers)?.width ?? null;
}

/** Fonun geçerli yüksekliği (G3): `effectiveFonWidth` ile aynı kural, eksenler bağımsız. */
export function effectiveFonHeight(layer: { side?: CurtainSide; segmentId?: string | null; height: Measurement }, layers: readonly FonPeerSource[]): Measurement {
  return layer.height ?? fonPeer(layer, layers)?.height ?? null;
}

/** Yeni fon: ölçüleri `null` (F0-6). `segmentId` verilmezse pencere kenarına (M6). */
export function createFon(side: CurtainSide, segmentId: string | null = null): FonLayer {
  return {
    id: newId(),
    type: 'fon',
    side,
    segmentId,
    width: null,
    height: null,
    pricing: emptyPricing(),
    note: null,
    included: true,
    supplyStatus: 'not_ordered' as const, supplyOrderedAt: null,
    addons: [],
    options: defaultOptions('fon'),
  };
}

/** Yeni güneşlik — tül gibi ölçüler `null` (isteğe bağlı), pencere başına sınır yok (F8). */
export function createGuneslik(): GuneslikLayer {
  return { id: newId(), type: 'guneslik', width: null, height: null, pricing: emptyPricing(), note: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: defaultOptions('guneslik') };
}

/** Yeni duvar kağıdı (L2): adetle başlar (rulo), ölçüler `null`, parçaya bağlı değil, pencere başına sınır yok. */
export function createWallpaper(): DuvarKagidiLayer {
  return { id: newId(), type: 'duvar_kagidi', width: null, height: null, pricing: { ...emptyPricing(), unit: 'adet' }, note: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [] };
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
    supplyStatus: 'not_ordered' as const, supplyOrderedAt: null,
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
      return { ...base, type, options: defaultOptions('tul_stor') };
    case 'katlama':
      return { ...base, type, options: defaultOptions('katlama') };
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
    // Çift (L3) tek sayılır: izleyici bölme (`lower`, `stor`) ayrıca sayıma girmez.
    const count = layers.filter(
      (layer) => isMechanicalLayer(layer) && layer.type === type && layer.segmentId === segment.id && !isPairFollower(layer)
    ).length;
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

// ---------------------------------------------------------------------------
// Bitişik bölme çifti (Teslim Revize L3): çiftli plise (`upper` + `lower`) ve tül stor (`tul` + `stor`).
// Tek karede iki katman; her bölmenin kendi ölçüsü, kataloğu, fiyatı, notu ve "Siparişe dahil"i var.
// Ekleme, silme, cam değiştirme ve cam taşıma çifte birlikte uygulanır.

/** Bölmenin kullanıcıya görünen adı ("Plise 1 · Üst"). */
export const PAIR_PART_LABELS: Record<PairPart, string> = { upper: 'Üst', lower: 'Alt', tul: 'Tül', stor: 'Stor' };

/** Çifte ait mi (`pairId` dolu). */
export function isPaired(layer: ProductLayer): layer is MechanicalLayer & { pairId: string; pairPart: PairPart } {
  return isMechanicalLayer(layer) && layer.pairId !== null && layer.pairPart !== null;
}

/** Çiftin ilk bölmesi (`upper`, `tul`). Çiftsiz katman için `false`. */
export function isPairStart(layer: ProductLayer): boolean {
  return isPaired(layer) && !isPairFollowerPart(layer.pairPart);
}

/** Çiftin ikinci bölmesi (`lower`, `stor`): tuvalde ayrı dilim ve etiket almaz. Çiftsiz katman için `false`. */
export function isPairFollower(layer: ProductLayer): boolean {
  return isPaired(layer) && isPairFollowerPart(layer.pairPart);
}

/** Katmanın çift eşi (aynı `pairId`, başka katman); çiftsizse ya da eş yoksa `null`. */
export function pairedLayer(layers: readonly ProductLayer[], layer: ProductLayer): MechanicalLayer | null {
  if (!isPaired(layer)) return null;
  const partner = layers.find((candidate) => candidate.id !== layer.id && isPaired(candidate) && candidate.pairId === layer.pairId);
  return partner !== undefined && isMechanicalLayer(partner) ? partner : null;
}

/**
 * Çiftte tek ölçü (Revize AM/1-3): `layerId` bölmesine en ya da boy yazılınca öbür bölmenin AYNI alanına da aynı
 * değer yazılır, dolu olsa bile; `null` (Sil) de ikisini birden boşaltır. Plise çifti ve tül stor çifti için geçerli;
 * çiftsiz katman değişmez. `layers` değer yazılmış halidir; değişen yoksa AYNI dizi döner.
 */
export function syncPairedSize(layers: readonly ProductLayer[], layerId: string, axis: 'width' | 'height', value: Measurement): ProductLayer[] {
  const layer = layers.find((candidate) => candidate.id === layerId);
  if (layer === undefined || !isPaired(layer)) return layers as ProductLayer[];
  const partner = pairedLayer(layers, layer);
  if (partner === null || partner[axis] === value) return layers as ProductLayer[];
  return layers.map((candidate) => (candidate.id === partner.id ? ({ ...candidate, [axis]: value } as ProductLayer) : candidate));
}

/** Ölçü çipleri bu katmanın satırında görünür mü (Revize AM/6): çiftin ikinci bölmesinde yok, ölçü ilk bölmede girilir. */
export function showsSizeChips(layer: ProductLayer): boolean {
  return !isPairFollower(layer);
}

/** Ölçü girişinin yapıldığı katman: çiftin ikinci bölmesi için ilk bölme, diğerleri için kendisi (Revize AM/6). */
export function sizeEntryLayer(layers: readonly ProductLayer[], layer: ProductLayer): ProductLayer {
  return isPairFollower(layer) ? (pairedLayer(layers, layer) ?? layer) : layer;
}

/** Katmanın ve (varsa) çift eşinin idleri: silme, cam değiştirme gibi çifte birlikte uygulanan eylemlerin hedefi. */
export function pairGroupIds(layers: readonly ProductLayer[], layerId: string): Set<string> {
  const layer = layers.find((candidate) => candidate.id === layerId);
  const ids = new Set<string>();
  if (layer === undefined) return ids;
  ids.add(layer.id);
  if (isPaired(layer)) for (const candidate of layers) if (isPaired(candidate) && candidate.pairId === layer.pairId) ids.add(candidate.id);
  return ids;
}

/**
 * Yeni çift: tül stor için `tul` + `stor`, plise için `upper` + `lower` (aynı `pairId`, aynı cam,
 * başlangıç bölmesi önce). Diğer tiplerde çift yoktur.
 */
export function createMechanicalPair(type: 'tul_stor' | 'plise', segmentId: string | null): [MechanicalLayer, MechanicalLayer] {
  const pairId = newId();
  const parts: [PairPart, PairPart] = type === 'tul_stor' ? ['tul', 'stor'] : ['upper', 'lower'];
  return [
    createMechanical(type, segmentId, { pairId, pairPart: parts[0] }),
    createMechanical(type, segmentId, { pairId, pairPart: parts[1] }),
  ];
}

/**
 * Fon etiketleri (M6/7), katman kimliğine göre. Kenar fonları "Sol Fon" / "Sağ Fon"; aynı etiket birden çoksa
 * numaralanır ("Sol Fon 1", "Sol Fon 2"). Orta fonlar: `right` fon duvarın soluna açıldığı için "Orta Fon · Sol",
 * `left` fon "Orta Fon · Sağ"; birden çok duvarda fon varsa duvar sırası ("Orta 2 Fon · Sol"), tek duvarda tekrar varsa
 * tekrar sırası, aynı duvarda aynı taraf tekrar ederse sonuna sıra eklenir.
 */
function fonLabelsById(layers: readonly ProductLayer[]): Map<string, string> {
  const fons = layers.filter((layer): layer is FonLayer => layer.type === 'fon');
  const labels = new Map<string, string>();

  const edge = fons.filter((fon) => fon.segmentId === null);
  const edgeBase = (fon: FonLayer) => (fon.side === 'left' ? 'Sol Fon' : 'Sağ Fon');
  const edgeSeen: Record<string, number> = {};
  for (const fon of edge) {
    const base = edgeBase(fon);
    const total = edge.filter((other) => edgeBase(other) === base).length;
    edgeSeen[base] = (edgeSeen[base] ?? 0) + 1;
    labels.set(fon.id, total > 1 ? `${base} ${edgeSeen[base]}` : base);
  }

  const middle = fons.filter((fon) => fon.segmentId !== null);
  const walls = [...new Set(middle.map((fon) => fon.segmentId))];
  const groupKey = (fon: FonLayer) => `${fon.segmentId}|${fon.side}`;
  const groupSeen: Record<string, number> = {};
  const hasRepeat = middle.some((fon) => middle.filter((other) => groupKey(other) === groupKey(fon)).length > 1);
  for (const fon of middle) {
    const key = groupKey(fon);
    const groupTotal = middle.filter((other) => groupKey(other) === key).length;
    groupSeen[key] = (groupSeen[key] ?? 0) + 1;
    const side = fon.side === 'right' ? 'Sol' : 'Sağ';
    const number = walls.length > 1 ? walls.indexOf(fon.segmentId) + 1 : hasRepeat ? groupSeen[key] : null;
    const base = number === null ? `Orta Fon · ${side}` : `Orta ${number} Fon · ${side}`;
    labels.set(fon.id, walls.length > 1 && groupTotal > 1 ? `${base} ${groupSeen[key]}` : base);
  }
  return labels;
}

/**
 * Katmanların panel etiketleri, `layers` ile aynı sırada (§3f): "Tül",
 * "Sol Fon" / "Sağ Fon", "Stor 1", "Jaluzi 1", "Plise 1". Mekanik
 * numaralar aynı tipin KENDİ içindeki sırasıdır (`Stor 1, Jaluzi 1, Stor 2`).
 * Güneşlik tekse "Güneşlik", birden fazlaysa "Güneşlik 1", "Güneşlik 2" (F8);
 * tül de aynı kuralla: tekse "Tül", birden çoksa "Tül 1", "Tül 2" (B-b); duvar kağıdı da (L2).
 * Çifte ait bölmeler ortak numarayı bir kez artırır ve bölme adını taşır (L3): "Plise 1 · Üst",
 * "Plise 1 · Alt", "Tül Stor 1 · Tül", "Tül Stor 1 · Stor".
 */
export function productLayerLabels(layers: readonly ProductLayer[]): string[] {
  const counts: Record<string, number> = {};
  const pairNumbers = new Map<string, number>();
  const guneslikTotal = layers.filter((layer) => layer.type === 'guneslik').length;
  const tulTotal = layers.filter((layer) => layer.type === 'tul').length;
  const wallpaperTotal = layers.filter((layer) => layer.type === 'duvar_kagidi').length;
  const fonLabels = fonLabelsById(layers);
  const labels = layers.map((layer) => {
    if (layer.type === 'fon') return fonLabels.get(layer.id) ?? '';
    if (layer.type === 'rustik') return ''; // ikinci geçişte doldurulur (atandığı perdelerin etiketleri)
    if (layer.type === 'guneslik' && guneslikTotal === 1) return 'Güneşlik';
    if (layer.type === 'tul' && tulTotal === 1) return 'Tül';
    if (layer.type === 'duvar_kagidi' && wallpaperTotal === 1) return 'Duvar Kağıdı';
    if (isPaired(layer)) {
      // Çift tek numara alır (hangi bölme önce görülürse görülsün); bölme adı eklenir.
      let number = pairNumbers.get(layer.pairId);
      if (number === undefined) {
        counts[layer.type] = (counts[layer.type] ?? 0) + 1;
        number = counts[layer.type];
        pairNumbers.set(layer.pairId, number);
      }
      return `${productTypeLabel(layer.type)} ${number} · ${PAIR_PART_LABELS[layer.pairPart]}`;
    }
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
 * PDF değişmez. Çifte ait bölmeler birlikte hareket eder ve kendi sırasını korur (L3): en yeni çift
 * üstte, içinde ilk bölme (Üst / Tül) önce.
 */
export function productPanelOrder(layers: readonly ProductLayer[]): { layer: ProductLayer; index: number }[] {
  const units: { layer: ProductLayer; index: number }[][] = [];
  layers.forEach((layer, index) => {
    const previous = units[units.length - 1];
    const head = previous?.[0];
    // İzleyici bölme hemen önündeki başlangıç bölmesiyle aynı birimde (çift bitişik doğar ve bitişik kalır).
    if (head !== undefined && isPairFollower(layer) && isPairStart(head.layer) && pairedLayer([head.layer], layer) !== null) {
      previous.push({ layer, index });
    } else {
      units.push([{ layer, index }]);
    }
  });
  return units.reverse().flat();
}

/** Zincir yönünün kullanıcıya görünen adı (B-f). */
export const CHAIN_SIDE_LABELS: Record<CurtainSide, string> = OPTION_LABELS.side;

/**
 * Belge ve özet satır etiketinin zincir eki (B-f): " · Zincir Sağ"; zincir
 * yönü yoksa (ya da mekanik değilse) boş metin. Etiketin sonuna eklenir.
 */
export function chainSuffix(layer: ProductLayer): string {
  // Seçeneği olan tiplerde zincir yönü seçenek özetinde yazılır (Revize T2): etikette çift yazılmaz.
  if (hasOptions(layer.type)) return '';
  const side = effectiveChainSide(layer);
  return side !== null ? ` · Zincir ${CHAIN_SIDE_LABELS[side]}` : '';
}

/** Zinciri olan mekanik tip (Teslim J2, L2): stor, dikey stor, zebra, jaluzi, tül stor, katlama evet; plise hayır (plisede zincir yok). */
export function hasChain(type: ProductType): boolean {
  return type === 'stor' || type === 'dikey_stor' || type === 'zebra' || type === 'jaluzi' || type === 'tul_stor' || type === 'katlama';
}

/**
 * Katmanın OKUNAN zincir yönü (Teslim J2): zincirli mekanik değilse `null`.
 * Saklı `chain_side` değerine dokunulmaz, plisede yalnız okunmaz. Zincir okuyan
 * her yer (ek, yerleşim, belge çizimi) bunu kullanır.
 */
export function effectiveChainSide(layer: ProductLayer): CurtainSide | null {
  return isMechanicalLayer(layer) && canHaveChain(layer) ? layer.chainSide : null;
}

/**
 * Tül storun stor bölmesi çalışma şekli ve zincir yönünü okumaz (Revize AE): tek ayar başlangıç bölmesindedir.
 * Saklı değerine dokunulmaz.
 */
function readsOwnChain(layer: ProductLayer): boolean {
  return !(layer.type === 'tul_stor' && layer.pairPart === 'stor');
}

/** Tül stor ayarı çifte aittir: pencere başlığı bölme adını taşımaz ("Tül Stor 1 · Tül" -> "Tül Stor 1"). Diğer katmanlarda etiket aynen. */
export function optionsLabel(layer: ProductLayer, label: string): string {
  if (layer.type !== 'tul_stor' || layer.pairPart === null) return label;
  return label.replace(` · ${PAIR_PART_LABELS[layer.pairPart]}`, '');
}

/**
 * Seçenek ayarının sahibi (Revize AE): tül stor çiftinde stor bölmesinden başlangıç bölmesi, diğer her katmanda
 * katmanın kendisi. Hızlı menü stor bölmesine dokunulsa da aynı tek ayarı açar; ölçü ve fiyat bölmeye özel kalır.
 */
export function optionsOwner(layers: readonly ProductLayer[], layer: ProductLayer): ProductLayer {
  if (layer.type !== 'tul_stor' || layer.pairPart !== 'stor') return layer;
  const partner = pairedLayer(layers, layer);
  return partner !== null && partner.pairPart === 'tul' ? partner : layer;
}

/**
 * Tuvalde ve PDF çiziminde ÇİZİLEN zincir tarafı (Teslim Revize M3, T5): manuel ya da çalışma şekli seçilmemiş
 * mekanik `chainSide`; redüktör, motor ve otomasyon `null` (redüktörün kendi kutu çizimi var, `layerDetailOps`); zincirsiz
 * tip (plise) `null`. `effectiveChainSide` belgedeki "Zincir" yazısı için olduğu gibi kalır.
 */
export function drawnChainSide(layer: ProductLayer): CurtainSide | null {
  if (!isMechanicalLayer(layer) || !hasChain(layer.type) || !readsOwnChain(layer)) return null;
  return driveAllowsChain(layer) ? layer.chainSide : null;
}

/**
 * Zincir yönü bu katmanda seçilebilir/okunur mu (J2, L4): zincirli mekanik tip VE çalışma şekli
 * seçilmemiş ya da manuel. Motor, otomasyon, redüktörde zincir yok; panel çipleri de gizlenir.
 */
export function canHaveChain(layer: ProductLayer): boolean {
  return isMechanicalLayer(layer) && hasChain(layer.type) && readsOwnChain(layer) && driveAllowsChain(layer);
}

/** Panel satırındaki salt okunur ölçü: "G × Y"; boş ölçü `?`. Tül, güneşlik ve rustiğin ölçüsü ayrı çipte, `null`. */
export function productSizeText(layer: ProductLayer): string | null {
  if (!isMeasuredProduct(layer)) return null;
  return `${formatMeasurement(layer.width)} × ${formatMeasurement(layer.height)}`;
}
