import { carrySupplyStatuses } from '@shared/domain/supplyStatus';
import { preserveIdentity } from '../../lib/arrays';
import { deriveRooms, isSelectedOrderLocked, updateSelectedOrderRooms } from './roomTree';
import type { MeasurementStore, RoomHistorySnapshot, StoreContext } from './types';

/**
 * `undo` ve `redo` aynı gövdenin aynasıdır (yön dışında birebir): `undo` son
 * `past` adımını geri yükler ve mevcut durumu `future`a iter, `redo` tersini
 * yapar. Davranış değişmedi; yalnız ortak yardımcıya indirildi (Store Refactor
 * contract §3).
 */
function stepHistory(state: MeasurementStore, direction: 'undo' | 'redo'): Partial<MeasurementStore> {
  if (isSelectedOrderLocked(state)) return {}; // kilitliyken geri al / ileri al yok (L-b)
  const roomId = state.selectedRoomId;
  if (roomId === null) return {};
  const history = state.historyByRoom[roomId];
  const target = direction === 'undo' ? history?.past[history.past.length - 1] : history?.future[history.future.length - 1];
  if (target === undefined) return {};

  const currentRoom = state.rooms.find((room) => room.id === roomId);
  if (currentRoom === undefined) return {}; // savunma: oda gitmis olmamali

  const currentSnapshot: RoomHistorySnapshot = { room: currentRoom, selectedWindowId: state.selectedWindowId };
  // Ürün durumu geçmişe ait değil (Teslim Revize AK4): geri yüklenen odaya şimdiki durumlar taşınır.
  const restored = carrySupplyStatuses(target.room, currentRoom);
  const orders = updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
    preserveIdentity(rooms, rooms.map((room) => (room.id === roomId ? restored : room)))
  );
  return {
    orders,
    rooms: deriveRooms(orders, state.selectedOrderId),
    selectedWindowId: target.selectedWindowId,
    historyByRoom: {
      ...state.historyByRoom,
      [roomId]:
        direction === 'undo'
          ? { past: history.past.slice(0, -1), future: [...history.future, currentSnapshot] }
          : { past: [...history.past, currentSnapshot], future: history.future.slice(0, -1) },
    },
  };
}

export function createHistoryActions({ set }: StoreContext): Pick<MeasurementStore, 'undo' | 'redo'> {
  return {
    undo: () => set((state) => stepHistory(state, 'undo')),
    redo: () => set((state) => stepHistory(state, 'redo')),
  };
}
