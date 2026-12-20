import type { Order } from '../domain/order';
import type { Room } from '../domain/types';
import { orderChangeRows } from './orderRowsDiff';

/**
 * Oda bazlı kayıt (Web D7a): panel ölçü ekranında "oda = dosya". Kaydet yalnız seçili odanın taslaktaki hâlini
 * `lastSaved` içine koyar; `orderChangeRows(lastSaved, sonuç)` farkı yalnız o odanın satırlarını içerir.
 * Saf; başka odalara, sipariş başlığına ve para alanlarına dokunmaz.
 */

/**
 * `lastSaved` içinde yalnız `roomId` odasını taslaktaki hâliyle değiştirir.
 * - Oda ikisinde de varsa: yerinde değişir (sıra korunur).
 * - Yalnız taslakta varsa: sona eklenir.
 * - Taslakta yoksa (taslakta silinmiş): `lastSaved`'tan çıkarılır.
 * Oda taslakta da `lastSaved`'da da aynı referanssa sipariş aynen döner.
 */
export function withRoomFromDraft(lastSaved: Order, draft: Order, roomId: string): Order {
  const draftRoom = draft.rooms.find((room) => room.id === roomId);
  const savedRoom = lastSaved.rooms.find((room) => room.id === roomId);
  if (draftRoom === savedRoom) return lastSaved;
  let rooms: Room[];
  if (draftRoom === undefined) rooms = lastSaved.rooms.filter((room) => room.id !== roomId);
  else if (savedRoom === undefined) rooms = [...lastSaved.rooms, draftRoom];
  else rooms = lastSaved.rooms.map((room) => (room.id === roomId ? draftRoom : room));
  return { ...lastSaved, rooms };
}

/** Siparişte odayı (kimliğiyle) verilen odayla değiştirir; yoksa sona ekler. */
export function withRoom(order: Order, room: Room): Order {
  return withRoomFromDraft(order, { ...order, rooms: [room] }, room.id);
}

/**
 * Taslakta `lastSaved`'dan gerçekten farklı (yazılacak satırı olan) odaların kimlikleri. Referans farkı yalnız aday seçer;
 * değeri eski hâline dönen oda (aynı içerik, yeni nesne) fark üretmediği için kirli sayılmaz.
 */
export function dirtyRoomIds(lastSaved: Order, draft: Order): string[] {
  if (lastSaved === draft) return [];
  const ids = new Set<string>();
  for (const room of draft.rooms) if (lastSaved.rooms.find((r) => r.id === room.id) !== room) ids.add(room.id);
  for (const room of lastSaved.rooms) if (!draft.rooms.some((r) => r.id === room.id)) ids.add(room.id);
  return [...ids].filter((id) => orderChangeRows(lastSaved, withRoomFromDraft(lastSaved, draft, id)).length > 0);
}
