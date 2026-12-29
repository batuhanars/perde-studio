import { newId } from '../lib/id';
import { updateWindow } from './roomTree';
import { addRoomToRooms, addWindowToRoom, normalizeRoomName, renameRoomInRooms } from './structureEdits';
import type { CurtainSide, LayerAddon, ProductLayer, Room, WidthSegment, Window } from './types';

/**
 * Hızlı Ölçü (panelin telefon ekranı) çekirdekleri: hazır adla oda, aynısından pencere, alan sırası ve tuş takımı.
 * Saf; yazma, seçim ve onay çağırandadır. Ölçü kuralları `windowEdits` / `structureEdits`tedir.
 */

/** Oda eklerken sunulan hazır adlar (panelin telefon ekranıyla aynı liste). */
export const ROOM_NAME_PRESETS = [
  'Salon',
  'Oturma Odası',
  'Mutfak',
  'Yatak Odası',
  'Çocuk Odası',
  'Çalışma Odası',
  'Banyo',
  'Balkon',
] as const;

/** Kayıtlı bir ad ikinci kez seçilirse sonuna sıra alır ("Çocuk Odası", "Çocuk Odası 2"). Boş ad `null`. */
export function uniqueRoomName(name: string, existingNames: readonly string[]): string | null {
  const base = normalizeRoomName(name);
  if (base === null) return null;
  const taken = new Set(existingNames);
  let candidate = base;
  for (let n = 2; taken.has(candidate); n += 1) candidate = `${base} ${n}`;
  return candidate;
}

/** Odayı adıyla ve bir boş pencereyle ekler. Ad boşsa `null`. */
export function addNamedRoom(
  rooms: Room[],
  name: string,
  baseBoxDp: number
): { rooms: Room[]; roomId: string; windowId: string } | null {
  const unique = uniqueRoomName(name, rooms.map((room) => room.name));
  if (unique === null) return null;
  const added = addRoomToRooms(rooms);
  const filled = addWindowToRoom(renameRoomInRooms(added.rooms, added.roomId, unique), added.roomId, baseBoxDp);
  return filled.windowId === null ? null : { rooms: filled.rooms, roomId: added.roomId, windowId: filled.windowId };
}

function copyAddon(addon: LayerAddon): LayerAddon {
  return { ...addon, id: newId(), supplyStatus: 'not_ordered', supplyOrderedAt: null };
}

/** Kopyalanan perdeler: yeni kimlikler; cam, çift ve rustik bağları yeni kimliklere taşınır, ürün durumu sıfırlanır. */
function copyLayers(layers: readonly ProductLayer[], segmentIds: ReadonlyMap<string, string>): ProductLayer[] {
  const layerIds = new Map(layers.map((layer) => [layer.id, newId()]));
  const pairIds = new Map<string, string>();
  const pairOf = (id: string): string => {
    const known = pairIds.get(id) ?? newId();
    pairIds.set(id, known);
    return known;
  };
  return layers.map((layer) => {
    const copy = {
      ...layer,
      id: layerIds.get(layer.id) ?? newId(),
      supplyStatus: 'not_ordered',
      supplyOrderedAt: null,
      addons: layer.addons.map(copyAddon),
    } as ProductLayer;
    if ('segmentId' in copy && copy.segmentId !== null) copy.segmentId = segmentIds.get(copy.segmentId) ?? null;
    if ('pairId' in copy && copy.pairId !== null) copy.pairId = pairOf(copy.pairId);
    if (copy.type === 'rustik') {
      copy.attachedLayerIds = copy.attachedLayerIds.flatMap((id) => layerIds.get(id) ?? []);
    }
    return copy;
  });
}

/**
 * "Aynısından": pencereyi ölçüleri ve perdeleriyle aynı odanın sonuna kopyalar. Notlar taşınmaz (o pencereye özeldir).
 * Pencere bulunamazsa `windowId` `null`.
 */
export function copyWindowInRoom(
  rooms: Room[],
  windowId: string,
  baseBoxDp: number
): { rooms: Room[]; windowId: string | null } {
  const room = rooms.find((candidate) => candidate.windows.some((win) => win.id === windowId));
  const source = room?.windows.find((win) => win.id === windowId);
  if (room === undefined || source === undefined) return { rooms, windowId: null };
  const added = addWindowToRoom(rooms, room.id, baseBoxDp);
  if (added.windowId === null) return { rooms, windowId: null };
  const segmentIds = new Map(source.widthSegments.map((segment) => [segment.id, newId()]));
  const next = updateWindow(added.rooms, added.windowId, (win) => ({
    ...win,
    widthSegments: source.widthSegments.map((segment) => ({
      ...segment,
      id: segmentIds.get(segment.id) ?? newId(),
      note: null,
    })),
    leftHeight: source.leftHeight,
    rightHeight: source.rightHeight,
    productLayers: copyLayers(source.productLayers, segmentIds).map((layer) => ({ ...layer, note: null })),
  }));
  return { rooms: next, windowId: added.windowId };
}

/** Tuş takımının yazdığı alan: bir parça, bir yükseklik ya da ölçüsü biten pencere (`done`: Not, Aynısından, + Pencere). */
export type QuickField = { kind: 'width'; segmentId: string } | { kind: 'height'; side: CurtainSide } | { kind: 'done' };

/** Sonraki alan: parçalar soldan sağa → sol yükseklik → sağ yükseklik → bitti. */
export function nextQuickField(win: Pick<Window, 'widthSegments'>, field: QuickField): QuickField {
  if (field.kind === 'done') return field;
  if (field.kind === 'height') return field.side === 'left' ? { kind: 'height', side: 'right' } : { kind: 'done' };
  const index = win.widthSegments.findIndex((segment: WidthSegment) => segment.id === field.segmentId);
  const following = index === -1 ? undefined : win.widthSegments[index + 1];
  return following ? { kind: 'width', segmentId: following.id } : { kind: 'height', side: 'left' };
}

export interface KeypadLimits {
  whole: number;
  decimals: number;
  /** `0,5` yazılabilir mi (miktar, fiyat); santim ölçüsü sıfırla başlamaz. */
  leadingZero: boolean;
}
export const SIZE_LIMITS: KeypadLimits = { whole: 4, decimals: 1, leadingZero: false };
export const AMOUNT_LIMITS: KeypadLimits = { whole: 6, decimals: 2, leadingZero: true };

/** Tuş takımı: rakam, `00`, `,` ya da `back` tuşunun metne etkisi. */
export function applyQuickKey(text: string, key: string, limits: KeypadLimits = SIZE_LIMITS): string {
  if (key === 'back') return text.slice(0, -1);
  if (key === ',') return text === '' || text.includes(',') ? text : `${text},`;
  let next = text;
  for (const digit of key) {
    const [whole, decimals] = next.split(',');
    if (decimals === undefined && (whole === '' || whole === '0')) {
      if (digit !== '0' || limits.leadingZero) next = digit;
      continue;
    }
    const fits = decimals === undefined ? whole.length < limits.whole : decimals.length < limits.decimals;
    if (fits) next += digit;
  }
  return next;
}
