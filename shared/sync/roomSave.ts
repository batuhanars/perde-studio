import type { Order } from '../domain/order';
import type { Room } from '../domain/types';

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
