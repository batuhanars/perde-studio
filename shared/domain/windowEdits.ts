import { attachMechanicalsToFirstGlass, detachFonsFromSegment, relocateMechanicals } from './product';
import { recomputeWindowQuantities, type QuantityCatalog } from './quantity';
import { updateWindow, updateWindowSegments } from './roomTree';
import type { Measurement, Room, SegmentKind } from './types';
import { preserveIdentity } from '../lib/arrays';

/**
 * Pencere sayı eylemlerinin saf çekirdekleri (Web D4a1): tablet store'u (`windowActions.ts`) ve panel
 * düzenleyicisi aynı fonksiyonu çağırır. Geçmiş, seçim ve kilit koruması çağıranda kalır; burada yalnız
 * `rooms → yeni rooms`. Değişiklik yoksa aynı `rooms` referansı döner (no-op).
 */

/** Pencerenin sol ya da sağ yüksekliğini yazar. `null` = boş ölçü (kural 1). */
export function setWindowHeightInRooms(rooms: Room[], windowId: string, side: 'left' | 'right', height: Measurement): Room[] {
  return updateWindow(rooms, windowId, (win) => {
    const key = side === 'left' ? 'leftHeight' : 'rightHeight';
    return win[key] === height ? win : { ...win, [key]: height };
  });
}

/** Bir genişlik parçasının genişliğini yazar; pencere toplamı değişir, otomatik miktarlar yenilenir (Fiyat F4). */
export function setSegmentWidthInRooms(
  rooms: Room[],
  windowId: string,
  segmentId: string,
  width: Measurement,
  catalog: QuantityCatalog
): Room[] {
  return recomputeWindowQuantities(
    rooms,
    updateWindowSegments(rooms, windowId, (segments) =>
      segments.map((segment) => (segment.id === segmentId && segment.width !== width ? { ...segment, width } : segment))
    ),
    windowId,
    catalog
  );
}

/**
 * Parça tipini (duvar/cam) değiştirir. Cam duvara dönerse bağlı mekanikler aynı adımda komşu cama taşınır/silinir (§3j/2);
 * duvar cama dönerek ilk cam olursa camsız mekanikler ona bağlanır (§3j/1); duvar cama dönünce ona yaslı fonlar pencere kenarına döner (M6/8).
 */
export function setSegmentKindInRooms(rooms: Room[], windowId: string, segmentId: string, kind: SegmentKind): Room[] {
  return updateWindow(rooms, windowId, (win) => {
    const widthSegments = preserveIdentity(
      win.widthSegments,
      win.widthSegments.map((segment) => (segment.id === segmentId && segment.kind !== kind ? { ...segment, kind } : segment))
    );
    if (widthSegments === win.widthSegments) return win;
    const productLayers =
      kind === 'glass'
        ? attachMechanicalsToFirstGlass(widthSegments, detachFonsFromSegment(win.productLayers, segmentId))
        : relocateMechanicals(win.widthSegments, win.productLayers, segmentId);
    return { ...win, widthSegments, productLayers };
  });
}
