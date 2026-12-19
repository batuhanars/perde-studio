import { windowWidthUnits } from '../drawing/windowWidth';
import { newId } from '../lib/id';
import { nextNumberedName } from '../lib/numberedName';
import { preserveIdentity, reindex } from '../lib/arrays';
import { normalizeOptionalText } from '../lib/text';
import type { Order } from './order';
import {
  attachMechanicalsToFirstGlass,
  detachFonsFromSegment,
  isMechanicalLayer,
  relocateMechanicals,
} from './product';
import { recomputeWindowQuantities, type QuantityCatalog } from './quantity';
import { removeWindowFromRooms, swapSegments, updateWindow, updateWindowSegments } from './roomTree';
import type { Room, SegmentKind, Window } from './types';
import { createSegment, createWindow } from './window';

/**
 * Ölçü yapısı eylemlerinin saf çekirdekleri (Web D4b1): oda, pencere ve parça ekle/sil/sırala. Tablet store'u
 * (`roomActions.ts`, `windowActions.ts`) ve panel düzenleyicisi aynı fonksiyonu çağırır. Seçim, satır içi ad düzenleme,
 * geçmiş ve kilit koruması çağıranda kalır; burada yalnız `rooms → yeni rooms`. Değişiklik yoksa aynı referans döner.
 */

/**
 * Serbest metin oda adını temizler (F0-1: ustanın kendi kodu + serbest metin): kenar boşlukları kırpılır, boşsa `null`
 * (boş oda adı eklenmez). Başka dönüşüm yok: büyük/küçük harf ve kısaltma noktaları ("B.Ç.O") korunur.
 */
export function normalizeRoomName(input: string): string | null {
  return normalizeOptionalText(input);
}

/**
 * Sıradaki `Oda N` adı (G1b). Numara oda sayısından değil mevcut en büyük `Oda N`den türetilir: silme sonrası
 * `Oda 1, Oda 3` iken yeni oda `Oda 4` olur, çakışma olmaz.
 */
export function nextRoomName(existingNames: readonly string[]): string {
  return nextNumberedName('Oda', existingNames);
}

/**
 * İlk oda eklenince siparişi `'measuring'`e geçirir (§7c): yalnız `'draft'`tan çıkış yazılır, tersi yok (durum geri
 * dönmez). Değişen yoksa aynı dizi referansı döner.
 */
export function markOrderMeasuring(orders: Order[], orderId: string | null): Order[] {
  if (orderId === null) return orders;
  return preserveIdentity(
    orders,
    orders.map((order) => (order.id === orderId && order.status === 'draft' ? { ...order, status: 'measuring' } : order))
  );
}

/** Tek siparişin `markOrderMeasuring` karşılığı (panel tek sipariş taslağıyla çalışır). */
export function markMeasuring(order: Order): Order {
  return markOrderMeasuring([order], order.id)[0];
}

/** Yeni oda ekler (adı `Oda N`, sona, sıralar kesintisiz). Yeni odanın kimliği de döner. */
export function addRoomToRooms(rooms: Room[]): { rooms: Room[]; roomId: string } {
  const room: Room = { id: newId(), sortIndex: rooms.length, name: nextRoomName(rooms.map((r) => r.name)), windows: [] };
  return { rooms: reindex([...rooms, room]), roomId: room.id };
}

/** Odayı içindeki her şeyle siler; kalanlar yeniden numaralanır. Oda yoksa da kalanlar aynı kalır. */
export function removeRoomFromRooms(rooms: Room[], roomId: string): Room[] {
  return reindex(rooms.filter((room) => room.id !== roomId));
}

/** Oda adını yazar. Boş/yalnız boşluk ad reddedilir (eski ad kalır); aynı ad no-op, kimlik korunur. */
export function renameRoomInRooms(rooms: Room[], roomId: string, name: string): Room[] {
  const normalized = normalizeRoomName(name);
  if (normalized === null) return rooms;
  return preserveIdentity(
    rooms,
    rooms.map((room) => (room.id === roomId && room.name !== normalized ? { ...room, name: normalized } : room))
  );
}

/**
 * Odaya yeni pencere ekler (Duvar · Cam · Duvar, tuvalde en sağdaki pencerenin yanına). `baseBoxDp` pencere kutusunun
 * referans genişliği: tablet gerçek ekran değerini, panel `REFERENCE_WINDOW_BOX_DP`yi verir. Oda yoksa `windowId` `null`.
 */
export function addWindowToRoom(rooms: Room[], roomId: string, baseBoxDp: number): { rooms: Room[]; windowId: string | null } {
  let windowId: string | null = null;
  const next = rooms.map((room) => {
    if (room.id !== roomId) return room;
    const win = createWindow(
      room.windows.map((existing) => ({
        canvasPosition: existing.canvasPosition,
        widthUnits: windowWidthUnits(existing, baseBoxDp),
      }))
    );
    windowId = win.id;
    return { ...room, windows: [...room.windows, win] };
  });
  return { rooms: windowId === null ? rooms : next, windowId };
}

/** Pencereye parça ekler (genişliği boş). İlk cam gelince camsız mekanikler ona bağlanır (§3j/1); otomatik miktarlar yenilenir (F4). */
export function addSegmentInRooms(rooms: Room[], windowId: string, kind: SegmentKind, catalog: QuantityCatalog): Room[] {
  return recomputeWindowQuantities(
    rooms,
    updateWindow(rooms, windowId, (win) => {
      const widthSegments = reindex([...win.widthSegments, createSegment(kind, win.widthSegments.length)]);
      return { ...win, widthSegments, productLayers: attachMechanicalsToFirstGlass(widthSegments, win.productLayers) };
    }),
    windowId,
    catalog
  );
}

/**
 * Parçayı siler. Bağlı mekanikler aynı adımda komşu cama taşınır/silinir (§3j/2), silinen duvara yaslı fonlar pencere
 * kenarına döner (M6/8); toplam değiştiği için otomatik miktarlar yenilenir (F4).
 */
export function removeSegmentInRooms(rooms: Room[], windowId: string, segmentId: string, catalog: QuantityCatalog): Room[] {
  return recomputeWindowQuantities(
    rooms,
    updateWindow(rooms, windowId, (win) => {
      const widthSegments = preserveIdentity(
        win.widthSegments,
        reindex(win.widthSegments.filter((segment) => segment.id !== segmentId))
      );
      if (widthSegments === win.widthSegments) return win;
      return {
        ...win,
        widthSegments,
        productLayers: relocateMechanicals(win.widthSegments, detachFonsFromSegment(win.productLayers, segmentId), segmentId),
      };
    }),
    windowId,
    catalog
  );
}

/** Parçayı bir komşusuyla yer değiştirir (`up` = öne). Başta/sonda ya da bulunamazsa no-op. */
export function moveSegmentInRooms(rooms: Room[], windowId: string, segmentId: string, direction: 'up' | 'down'): Room[] {
  return updateWindowSegments(rooms, windowId, (segments) => {
    const index = segments.findIndex((segment) => segment.id === segmentId);
    if (index === -1) return segments;
    const other = direction === 'up' ? index - 1 : index + 1;
    if (other < 0 || other >= segments.length) return segments;
    return swapSegments(segments, index, other);
  });
}

/** Pencereyi siler (zaten `roomTree.ts`te); panel tek yerden alsın diye burada yeniden dışa verilir. */
export { removeWindowFromRooms };

const hasText = (note: string | null): boolean => note !== null && note.trim() !== '';

/** Odada silinince veri kaybettirecek şey var mı: en az bir pencere (onay "yalnız içi doluysa", D4b §1/2). */
export function roomHasContent(room: Room): boolean {
  return room.windows.length > 0;
}

/** Pencerede girilmiş bir ölçü (genişlik/yükseklik), ürün ya da not var mı (parça notları dahil). */
export function windowHasContent(win: Window): boolean {
  return (
    win.leftHeight !== null ||
    win.rightHeight !== null ||
    win.productLayers.length > 0 ||
    hasText(win.note) ||
    win.widthSegments.some((segment) => segment.width !== null || hasText(segment.note))
  );
}

/** Parçanın genişliği ya da notu var mı, ya da ona bağlı mekanik/fon var mı. Parça yoksa `false`. */
export function segmentHasContent(win: Window, segmentId: string): boolean {
  const segment = win.widthSegments.find((candidate) => candidate.id === segmentId);
  if (segment === undefined) return false;
  if (segment.width !== null || hasText(segment.note)) return true;
  return win.productLayers.some(
    (layer) => (layer.type === 'fon' || isMechanicalLayer(layer)) && layer.segmentId === segmentId
  );
}
