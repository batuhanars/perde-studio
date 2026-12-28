import type { LayerEditCatalog } from './layerEdits';
import {
  addFonInRooms,
  addFonPairInRooms,
  addGuneslikInRooms,
  addMechanicalInRooms,
  addRustikInRooms,
  addTulInRooms,
  addWallpaperInRooms,
  removeProductLayerInRooms,
} from './layerEdits';
import { totalWidth } from './measurement';
import { hasPricingToCopy, pricingFromPeer } from './pricingPeers';
import { innerWalls, isMeasuredProduct, isMechanicalLayer, isPairFollower } from './product';
import { PRODUCT_GROUPS, PRODUCT_TYPES, type ProductType } from './productTypes';
import { recomputeWindowQuantities } from './quantity';
import type { Measurement, ProductLayer, Room, Window } from './types';

/**
 * Hızlı Ölçü'nün (panelin telefon ekranı) perde çekirdekleri: tek dokunuşla ekle/kaldır çipleri, pencereden ölçü önerisi ve
 * fiyatın işteki aynı türlere uygulanması. Saf; ekleme, silme ve fiyat kuralları `layerEdits` / `pricingPeers`tedir.
 */

interface QuickKind {
  key: string;
  label: string;
  matches: (layer: ProductLayer) => boolean;
  add: (rooms: Room[], windowId: string, catalog: LayerEditCatalog) => Room[];
  /** Orta fon iki kanat doğar, birlikte kalkar. */
  together?: boolean;
}

function fonKinds(win: Pick<Window, 'widthSegments'>): QuickKind[] {
  const walls = innerWalls(win.widthSegments);
  const edge = (side: 'left' | 'right', label: string): QuickKind => ({
    key: `fon:${side}`,
    label,
    matches: (layer) => layer.type === 'fon' && layer.segmentId === null && layer.side === side,
    add: (rooms, windowId) => addFonInRooms(rooms, windowId, side),
  });
  return [
    edge('left', 'Sol Fon'),
    edge('right', 'Sağ Fon'),
    ...walls.map((wall, index): QuickKind => ({
      key: `fon:${wall.id}`,
      label: walls.length === 1 ? 'Orta Fon' : `Orta ${index + 1} Fon`,
      matches: (layer) => layer.type === 'fon' && layer.segmentId === wall.id,
      add: (rooms, windowId) => addFonPairInRooms(rooms, windowId, wall.id),
      together: true,
    })),
  ];
}

function addOfType(type: ProductType): QuickKind['add'] {
  switch (type) {
    case 'tul':
      return addTulInRooms;
    case 'fon':
      return (rooms, windowId) => addFonInRooms(rooms, windowId, 'left');
    case 'guneslik':
      return addGuneslikInRooms;
    case 'duvar_kagidi':
      return addWallpaperInRooms;
    case 'rustik':
      return (rooms, windowId, catalog) => addRustikInRooms(rooms, windowId, [], catalog);
    default:
      return (rooms, windowId) => addMechanicalInRooms(rooms, windowId, type);
  }
}

function quickKinds(win: Pick<Window, 'widthSegments'>): QuickKind[] {
  return PRODUCT_GROUPS.flatMap(({ group }) => PRODUCT_TYPES.filter((definition) => definition.group === group)).flatMap(
    ({ type, label }): QuickKind[] =>
      type === 'fon' ? fonKinds(win) : [{ key: type, label, matches: (layer) => layer.type === type, add: addOfType(type) }]
  );
}

export interface QuickProductChip {
  key: string;
  label: string;
  /** Pencerede bu türden kaç ürün var (çift tek sayılır). */
  count: number;
}

export function quickProductChips(win: Pick<Window, 'widthSegments' | 'productLayers'>): QuickProductChip[] {
  return quickKinds(win).map(({ key, label, matches, together }) => {
    const found = win.productLayers.filter((layer) => matches(layer) && !isPairFollower(layer)).length;
    return { key, label, count: together ? Math.ceil(found / 2) : found };
  });
}

function windowOf(rooms: readonly Room[], windowId: string): Window | null {
  return rooms.flatMap((room) => room.windows).find((win) => win.id === windowId) ?? null;
}

/** Çipin türünden bir ürün ekler; `layerId` eklenenin (çiftte ilk bölmenin) kimliği. */
export function addQuickProduct(
  rooms: Room[],
  windowId: string,
  key: string,
  catalog: LayerEditCatalog
): { rooms: Room[]; layerId: string | null } {
  const win = windowOf(rooms, windowId);
  const kind = win === null ? undefined : quickKinds(win).find((candidate) => candidate.key === key);
  if (win === null || kind === undefined) return { rooms, layerId: null };
  const next = kind.add(rooms, windowId, catalog);
  const known = new Set(win.productLayers.map((layer) => layer.id));
  const added = windowOf(next, windowId)?.productLayers.find((layer) => !known.has(layer.id));
  return { rooms: next, layerId: added?.id ?? null };
}

/** Çipe dokunuş: türden ürün yoksa ekler, varsa en son ekleneni kaldırır. `removed` kaldırılan çipin adı. */
export function toggleQuickProduct(
  rooms: Room[],
  windowId: string,
  key: string,
  catalog: LayerEditCatalog
): { rooms: Room[]; removed: string | null } {
  const win = windowOf(rooms, windowId);
  const kind = win === null ? undefined : quickKinds(win).find((candidate) => candidate.key === key);
  if (win === null || kind === undefined) return { rooms, removed: null };
  const present = win.productLayers.filter((layer) => kind.matches(layer) && !isPairFollower(layer));
  if (present.length === 0) return { rooms: kind.add(rooms, windowId, catalog), removed: null };
  const leaving = kind.together ? present : present.slice(-1);
  return {
    rooms: leaving.reduce((list, layer) => removeProductLayerInRooms(list, windowId, layer.id), rooms),
    removed: kind.label,
  };
}

/** Ürünün çipi; "bir tane daha" için. Orta fonda ve bilinmeyende `null` (iki kanat birlikte eklenir). */
export function quickProductChipOf(win: Pick<Window, 'widthSegments'>, layer: ProductLayer): { key: string; label: string } | null {
  const kind = quickKinds(win).find((candidate) => candidate.matches(layer));
  return kind === undefined || kind.together ? null : { key: kind.key, label: kind.label };
}

export interface QuickSizeSuggestion {
  kind: 'glass' | 'total' | 'height';
  width: Measurement;
  height: Measurement;
}

/**
 * Kendi ölçüsünü isteyen ürünlere pencereden tek dokunuşluk öneri; kendiliğinden yazılmaz. Mekanikte bağlı olduğu cam ve
 * pencere toplamı, duvar kağıdında yalnız toplam, fonda yalnız yükseklik (genişliği pencereden çıkmaz). Yükseklik yalnız
 * sol ve sağ eşitse önerilir.
 */
export function quickSizeSuggestions(win: Window, layer: ProductLayer): QuickSizeSuggestion[] {
  if (!isMeasuredProduct(layer)) return [];
  const height = win.leftHeight === win.rightHeight ? win.leftHeight : null;
  if (layer.type === 'fon') return height === null ? [] : [{ kind: 'height', width: null, height }];
  const own = isMechanicalLayer(layer) ? layer.segmentId : null;
  const glasses = isMechanicalLayer(layer)
    ? win.widthSegments.filter((segment) => segment.kind === 'glass' && (own === null || segment.id === own))
    : [];
  const widths = [...new Set(glasses.flatMap((segment) => segment.width ?? []))];
  const total = totalWidth(win.widthSegments);
  return [
    ...widths.map((width): QuickSizeSuggestion => ({ kind: 'glass', width, height })),
    ...(total === null || widths.includes(total) ? [] : [{ kind: 'total' as const, width: total, height }]),
  ];
}

/** İşin bütün odalarında kaynakla aynı türden ürünler. Tül storda bölme kendi bölmesiyle eşleşir (`pricingPeers` kuralı). */
export function jobPricingPeerIds(rooms: readonly Room[], layerId: string): Set<string> {
  const layers = rooms.flatMap((room) => room.windows).flatMap((win) => win.productLayers);
  const source = layers.find((layer) => layer.id === layerId);
  if (source === undefined) return new Set();
  const partOf = (layer: ProductLayer) => (isMechanicalLayer(layer) ? layer.pairPart : null);
  return new Set(
    layers
      .filter((layer) => layer.id !== layerId && layer.type === source.type && (source.type !== 'tul_stor' || partOf(layer) === partOf(source)))
      .map((layer) => layer.id)
  );
}

/** "Diğerlerine de uygula": katalog kaydı, pile/tür ve birim fiyat işteki bütün eşlere yazılır; miktarlar yeniden önerilir. */
export function applyPricingInJob(rooms: Room[], layerId: string, catalog: LayerEditCatalog): { rooms: Room[]; count: number } {
  const source = rooms
    .flatMap((room) => room.windows)
    .flatMap((win) => win.productLayers)
    .find((layer) => layer.id === layerId);
  const peers = jobPricingPeerIds(rooms, layerId);
  if (source === undefined || !hasPricingToCopy(source) || peers.size === 0) return { rooms, count: 0 };
  let next = rooms;
  for (const win of rooms.flatMap((room) => room.windows)) {
    if (!win.productLayers.some((layer) => peers.has(layer.id))) continue;
    const priced = next.map((room) =>
      room.windows.some((candidate) => candidate.id === win.id)
        ? {
            ...room,
            windows: room.windows.map((candidate) =>
              candidate.id === win.id
                ? {
                    ...candidate,
                    productLayers: candidate.productLayers.map((layer) =>
                      peers.has(layer.id) ? pricingFromPeer(layer, source, catalog.productVariants) : layer
                    ),
                  }
                : candidate
            ),
          }
        : room
    );
    next = recomputeWindowQuantities(next, priced, win.id, catalog);
  }
  return { rooms: next, count: peers.size };
}

/** Ürün sayfasında tuş takımının yazdığı alan. */
export type ProductField = 'width' | 'height' | 'quantity' | 'price';

/** Genişlik → yükseklik, miktar → birim fiyat; sonrası `null` (tuş takımı kapanır). Rustikte yükseklik yok. */
export function nextProductField(type: ProductType, field: ProductField): ProductField | null {
  if (field === 'width') return type === 'rustik' ? null : 'height';
  return field === 'quantity' ? 'price' : null;
}
