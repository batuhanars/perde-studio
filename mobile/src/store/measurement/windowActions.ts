import { copyWindowInRoom } from '@shared/domain/quickMeasure';
import { setSegmentKindInRooms, setSegmentWidthInRooms, setWindowHeightInRooms } from '@shared/domain/windowEdits';
import {
  addSegmentInRooms,
  addWindowToRoom,
  moveSegmentInRooms,
  removeSegmentInRooms,
} from '@shared/domain/structureEdits';
import { catalogForQuantities } from './quantity';
import { hasSelectedOrder, moveWindowInRooms, removeWindowFromRooms, updateSelectedOrderRooms } from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

export function createWindowActions({ set, mutate }: StoreContext): Pick<
  MeasurementStore,
  | 'addWindow'
  | 'copyWindow'
  | 'selectWindow'
  | 'removeWindow'
  | 'moveWindow'
  | 'setWindowHeight'
  | 'setSegmentWidth'
  | 'addSegment'
  | 'setSegmentKind'
  | 'removeSegment'
  | 'moveSegmentUp'
  | 'moveSegmentDown'
> {
  return {
    addWindow: (baseBoxDp) => {
      let newWindowId: string | null = null;
      mutate((state) => {
        if (!hasSelectedOrder(state)) return {}; // seçili sipariş listede yoksa no-op
        const selectedId = state.selectedRoomId;
        if (selectedId === null) return {}; // secili oda yoksa akis baslamaz (contract SS7d)
        return {
          orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) => {
            const added = addWindowToRoom(rooms, selectedId, baseBoxDp); // kural shared'da (Web D4b1)
            newWindowId = added.windowId;
            return added.rooms;
          }),
          selectedWindowId: newWindowId,
        };
      });
    },

    copyWindow: (windowId, baseBoxDp) => {
      let copyId: string | null = null;
      mutate((state) => {
        if (!hasSelectedOrder(state)) return {};
        return {
          orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) => {
            const copied = copyWindowInRoom(rooms, windowId, baseBoxDp);
            copyId = copied.windowId;
            return copied.rooms;
          }),
          selectedWindowId: copyId ?? state.selectedWindowId,
        };
      });
      return copyId;
    },

    selectWindow: (id) => set({ selectedWindowId: id }),

    removeWindow: (windowId) =>
      mutate((state) => {
        if (!hasSelectedOrder(state)) return {}; // seçili sipariş listede yoksa no-op
        return {
          orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
            removeWindowFromRooms(rooms, windowId)
          ),
          selectedWindowId: state.selectedWindowId === windowId ? null : state.selectedWindowId,
        };
      }),

    moveWindow: (windowId, position) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          moveWindowInRooms(rooms, windowId, position)
        ),
      })),

    setSegmentWidth: (windowId, segmentId, width) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          // Pencere toplamı değişir: genişliği boş tül/güneşliğin otomatik miktarı yenilenir (Fiyat F4). Kural shared'da (Web D4a1).
          setSegmentWidthInRooms(rooms, windowId, segmentId, width, catalogForQuantities())
        ),
      })),

    setWindowHeight: (windowId, side, height) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          setWindowHeightInRooms(rooms, windowId, side, height)
        ),
      })),

    addSegment: (windowId, kind) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          // İlk cam gelince camsız mekanikler ona bağlanır (§3j/1); otomatik miktarlar yenilenir (F4). Kural shared'da (Web D4b1).
          addSegmentInRooms(rooms, windowId, kind, catalogForQuantities())
        ),
      })),

    setSegmentKind: (windowId, segmentId, kind) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          // Kural (§3j/1, §3j/2, M6/8) shared'da (Web D4a1).
          setSegmentKindInRooms(rooms, windowId, segmentId, kind)
        ),
      })),

    removeSegment: (windowId, segmentId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          // Bağlı mekanikler komşu cama taşınır/silinir, fonlar kenara döner (§3j/2, M6/8); geri al hepsini birlikte döndürür. Kural shared'da (Web D4b1).
          removeSegmentInRooms(rooms, windowId, segmentId, catalogForQuantities())
        ),
      })),

    moveSegmentUp: (windowId, segmentId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          moveSegmentInRooms(rooms, windowId, segmentId, 'up')
        ),
      })),

    moveSegmentDown: (windowId, segmentId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          moveSegmentInRooms(rooms, windowId, segmentId, 'down')
        ),
      })),
  };
}
