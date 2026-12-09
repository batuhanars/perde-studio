import {
  attachMechanicalsToFirstGlass,
  detachFonsFromSegment,
  relocateMechanicals,
} from '@shared/domain/product';
import { createSegment, createWindow } from '@shared/domain/window';
import { preserveIdentity, reindex } from '../../lib/arrays';
import { windowWidthUnits } from '@shared/drawing/windowWidth';
import { recomputeWindowQuantities } from './quantity';
import {
  hasSelectedOrder,
  moveWindowInRooms,
  removeWindowFromRooms,
  swapSegments,
  updateSelectedOrderRooms,
  updateWindow,
  updateWindowSegments,
} from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

export function createWindowActions({ set, mutate }: StoreContext): Pick<
  MeasurementStore,
  | 'addWindow'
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
          orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
            rooms.map((room) => {
              if (room.id !== selectedId) return room;
              const newWindow = createWindow(
                room.windows.map((win) => ({
                  canvasPosition: win.canvasPosition,
                  widthUnits: windowWidthUnits(win, baseBoxDp),
                }))
              );
              newWindowId = newWindow.id;
              return { ...room, windows: [...room.windows, newWindow] };
            })
          ),
          selectedWindowId: newWindowId,
        };
      });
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
          // Pencere toplamı değişir: genişliği boş tül/güneşliğin otomatik miktarı yenilenir (Fiyat F4).
          recomputeWindowQuantities(
            rooms,
            updateWindowSegments(rooms, windowId, (segments) =>
              segments.map((segment) =>
                segment.id === segmentId && segment.width !== width ? { ...segment, width } : segment
              )
            ),
            windowId
          )
        ),
      })),

    setWindowHeight: (windowId, side, height) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindow(rooms, windowId, (win) => {
            const key = side === 'left' ? 'leftHeight' : 'rightHeight';
            return win[key] === height ? win : { ...win, [key]: height };
          })
        ),
      })),

    addSegment: (windowId, kind) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          // İlk cam gelince camsız mekanikler aynı adımda ona bağlanır (§3j/1).
          // Yeni parça toplamı `null` yapar (genişliği boş), otomatik miktarlar buna göre yenilenir (Fiyat F4).
          recomputeWindowQuantities(
            rooms,
            updateWindow(rooms, windowId, (win) => {
              const widthSegments = reindex([...win.widthSegments, createSegment(kind, win.widthSegments.length)]);
              return { ...win, widthSegments, productLayers: attachMechanicalsToFirstGlass(widthSegments, win.productLayers) };
            }),
            windowId
          )
        ),
      })),

    setSegmentKind: (windowId, segmentId, kind) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          // Cam duvara dönerse bağlı mekanikler aynı adımda komşu cama taşınır/silinir (§3j/2);
          // duvar cama dönerek ilk cam olursa camsız mekanikler ona bağlanır (§3j/1).
          updateWindow(rooms, windowId, (win) => {
            const widthSegments = preserveIdentity(
              win.widthSegments,
              win.widthSegments.map((segment) =>
                segment.id === segmentId && segment.kind !== kind ? { ...segment, kind } : segment
              )
            );
            if (widthSegments === win.widthSegments) return win;
            // Duvar cama dönünce ona yaslı fonlar pencere kenarına döner (M6/8).
            const productLayers =
              kind === 'glass'
                ? attachMechanicalsToFirstGlass(widthSegments, detachFonsFromSegment(win.productLayers, segmentId))
                : relocateMechanicals(win.widthSegments, win.productLayers, segmentId);
            return { ...win, widthSegments, productLayers };
          })
        ),
      })),

    removeSegment: (windowId, segmentId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          // Bağlı mekanikler aynı adımda komşu cama taşınır/silinir; geri al hepsini birlikte döndürür (§3j/2).
          // Toplam değişir: otomatik miktarlar yenilenir (Fiyat F4).
          recomputeWindowQuantities(
            rooms,
            updateWindow(rooms, windowId, (win) => {
              const widthSegments = preserveIdentity(
                win.widthSegments,
                reindex(win.widthSegments.filter((segment) => segment.id !== segmentId))
              );
              if (widthSegments === win.widthSegments) return win;
              // Silinen duvara yaslı fonlar pencere kenarına döner, silinmez (M6/8).
              return {
                ...win,
                widthSegments,
                productLayers: relocateMechanicals(win.widthSegments, detachFonsFromSegment(win.productLayers, segmentId), segmentId),
              };
            }),
            windowId
          )
        ),
      })),

    moveSegmentUp: (windowId, segmentId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowSegments(rooms, windowId, (segments) => {
            const index = segments.findIndex((segment) => segment.id === segmentId);
            if (index <= 0) return segments; // yok ya da zaten ilk sirada
            return swapSegments(segments, index, index - 1);
          })
        ),
      })),

    moveSegmentDown: (windowId, segmentId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowSegments(rooms, windowId, (segments) => {
            const index = segments.findIndex((segment) => segment.id === segmentId);
            if (index === -1 || index >= segments.length - 1) return segments; // yok ya da zaten son sirada
            return swapSegments(segments, index, index + 1);
          })
        ),
      })),
  };
}
