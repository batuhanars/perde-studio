import { carrySupplyStatuses } from './supplyStatus';
import type { Order } from './order';
import type { Room } from './types';

/**
 * Oda başına geri al / ileri al geçmişi (Web D7a): saf, Vue'suz. Tabletin `historyByRoom` mantığıyla aynı kural:
 * kayıt = `{ room, selectedWindowId }`, sınır `HISTORY_LIMIT`, yeni düzenleme `future`'ı siler, geri alma yalnız o odanın
 * yığınına dokunur. Tablet sabiti `mobile/src/store/measurement/types.ts` buradan yeniden dışa açar (kopya yok).
 */

/** Geçmiş yığınının üst sınırı, **oda başına**: en eski adım düşer. */
export const HISTORY_LIMIT = 50;

export interface RoomHistorySnapshot {
  room: Room;
  selectedWindowId: string | null;
}

export interface RoomHistory {
  past: RoomHistorySnapshot[];
  future: RoomHistorySnapshot[];
}

export type HistoryByRoom = Readonly<Record<string, RoomHistory>>;

const EMPTY: RoomHistory = { past: [], future: [] };

/**
 * Bir düzenleme adımı kaydeder: `before` düzenlemeden önceki durum, `afterRoom` sonrası oda. Oda aynı referanssa
 * (değişiklik yok) geçmişe girmez. Yeni düzenleme `future`'ı siler.
 */
export function recordStep(
  byRoom: HistoryByRoom,
  roomId: string,
  before: RoomHistorySnapshot,
  afterRoom: Room
): HistoryByRoom {
  if (before.room === afterRoom) return byRoom;
  const history = byRoom[roomId] ?? EMPTY;
  const past = [...history.past, before];
  return {
    ...byRoom,
    [roomId]: { past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past, future: [] },
  };
}

export interface HistoryStep {
  history: HistoryByRoom;
  /** Geri yüklenecek durum (ürün durumları şimdikinden taşınmış). */
  restore: RoomHistorySnapshot;
}

function step(
  byRoom: HistoryByRoom,
  roomId: string,
  current: RoomHistorySnapshot,
  direction: 'undo' | 'redo'
): HistoryStep | null {
  const history = byRoom[roomId];
  if (history === undefined) return null;
  const target = direction === 'undo' ? history.past[history.past.length - 1] : history.future[history.future.length - 1];
  if (target === undefined) return null;
  // Ürün durumu geçmişe ait değil (Teslim Revize AK4): geri yüklenen odaya şimdiki durumlar taşınır.
  const restore: RoomHistorySnapshot = {
    room: carrySupplyStatuses(target.room, current.room),
    selectedWindowId: target.selectedWindowId,
  };
  const next: RoomHistory =
    direction === 'undo'
      ? { past: history.past.slice(0, -1), future: [...history.future, current] }
      : { past: [...history.past, current], future: history.future.slice(0, -1) };
  return { history: { ...byRoom, [roomId]: next }, restore };
}

export function undoStep(byRoom: HistoryByRoom, roomId: string, current: RoomHistorySnapshot): HistoryStep | null {
  return step(byRoom, roomId, current, 'undo');
}

export function redoStep(byRoom: HistoryByRoom, roomId: string, current: RoomHistorySnapshot): HistoryStep | null {
  return step(byRoom, roomId, current, 'redo');
}

export function canUndo(byRoom: HistoryByRoom, roomId: string | null): boolean {
  return roomId !== null && (byRoom[roomId]?.past.length ?? 0) > 0;
}

export function canRedo(byRoom: HistoryByRoom, roomId: string | null): boolean {
  return roomId !== null && (byRoom[roomId]?.future.length ?? 0) > 0;
}

/**
 * Geri al / ileri al kaydını siparişe uygular (Web D7e): verilen oda kimliğiyle siparişteki odanın yerine geçer. Oda siparişte
 * yoksa (silinmiş) sipariş aynen döner: silinen oda geri al ile dirilmez. Sonuç sıradan bir düzenleme gibi yazılır.
 */
export function withRoomSnapshot(order: Order, room: Room): Order {
  if (!order.rooms.some((r) => r.id === room.id)) return order;
  return { ...order, rooms: order.rooms.map((r) => (r.id === room.id ? room : r)) };
}

/** Odanın geçmişini siler (oda silme). */
export function clearRoomHistory(byRoom: HistoryByRoom, roomId: string): HistoryByRoom {
  if (byRoom[roomId] === undefined) return byRoom;
  const { [roomId]: _removed, ...rest } = byRoom;
  return rest;
}

/**
 * Oda listesi işleri (ad değiştirme) geri al'a girmez; geçmişteki kayıtlara aynı değişiklik uygulanır ki geri al
 * kaydedilmiş adı eski haline döndürmesin.
 */
export function mapHistoryRooms(byRoom: HistoryByRoom, roomId: string, change: (room: Room) => Room): HistoryByRoom {
  const history = byRoom[roomId];
  if (history === undefined) return byRoom;
  const mapSnapshot = (snapshot: RoomHistorySnapshot): RoomHistorySnapshot => ({ ...snapshot, room: change(snapshot.room) });
  return { ...byRoom, [roomId]: { past: history.past.map(mapSnapshot), future: history.future.map(mapSnapshot) } };
}
