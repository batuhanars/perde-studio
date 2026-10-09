import {
  availableFonSides,
  createFon,
  createMechanical,
  createTul,
  emptyGlassIds,
  hasTul,
  isMechanicalLayer,
  nextMechanicalSegmentId,
} from '../../domain/product';
import { preserveIdentity } from '../../lib/arrays';
import { normalizeOptionalText } from '../../lib/text';
import { updateSelectedOrderRooms, updateWindow, updateWindowProductLayers } from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

export function createProductActions({ set, mutate }: StoreContext): Pick<
  MeasurementStore,
  | 'addTul'
  | 'addFon'
  | 'addMechanical'
  | 'addMechanicalToEmptyGlasses'
  | 'setMechanicalSegment'
  | 'setProductSize'
  | 'toggleRustik'
  | 'removeProductLayer'
  | 'setNote'
  | 'openNote'
  | 'closeNote'
> {
  return {
    addTul: (windowId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) => (hasTul(layers) ? layers : [...layers, createTul()]))
        ),
      })),

    addFon: (windowId, side) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) =>
            availableFonSides(layers).includes(side) ? [...layers, createFon(side)] : layers
          )
        ),
      })),

    addMechanical: (windowId, type) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindow(rooms, windowId, (win) => ({
            ...win,
            productLayers: [
              ...win.productLayers,
              createMechanical(type, nextMechanicalSegmentId(win.widthSegments, win.productLayers, type)),
            ],
          }))
        ),
      })),

    addMechanicalToEmptyGlasses: (windowId, type) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindow(rooms, windowId, (win) => {
            const glassIds = emptyGlassIds(win.widthSegments, win.productLayers, type);
            if (glassIds.length === 0) return win;
            return { ...win, productLayers: [...win.productLayers, ...glassIds.map((id) => createMechanical(type, id))] };
          })
        ),
      })),

    setMechanicalSegment: (windowId, layerId, segmentId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindow(rooms, windowId, (win) => {
            // Cam varken `null` geçersiz, dolu id bu penceredeki bir cam olmalı (§3j/1, §3j/4).
            if (segmentId === null || !win.widthSegments.some((s) => s.id === segmentId && s.kind === 'glass')) return win;
            const productLayers = preserveIdentity(
              win.productLayers,
              win.productLayers.map((layer) =>
                layer.id === layerId && isMechanicalLayer(layer) && layer.segmentId !== segmentId
                  ? { ...layer, segmentId }
                  : layer
              )
            );
            return productLayers === win.productLayers ? win : { ...win, productLayers };
          })
        ),
      })),

    setProductSize: (windowId, layerId, axis, value) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) =>
            layers.map((layer) =>
              layer.id === layerId && layer[axis] !== value ? { ...layer, [axis]: value } : layer
            )
          )
        ),
      })),

    setNote: (windowId, target, text) => {
      const note = normalizeOptionalText(text);
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindow(rooms, windowId, (win) => {
            if (target.kind === 'window') return win.note === note ? win : { ...win, note };

            if (target.kind === 'segment') {
              const widthSegments = preserveIdentity(
                win.widthSegments,
                win.widthSegments.map((segment) =>
                  segment.id === target.segmentId && segment.note !== note ? { ...segment, note } : segment
                )
              );
              return widthSegments === win.widthSegments ? win : { ...win, widthSegments };
            }

            const productLayers = preserveIdentity(
              win.productLayers,
              win.productLayers.map((layer) =>
                layer.id === target.layerId && layer.note !== note ? { ...layer, note } : layer
              )
            );
            return productLayers === win.productLayers ? win : { ...win, productLayers };
          })
        ),
      }));
    },

    openNote: (windowId, target) => set({ editingNote: { windowId, target } }),

    closeNote: () => set({ editingNote: null }),

    toggleRustik: (windowId, layerId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) =>
            layers.map((layer) =>
              layer.id === layerId && layer.type === 'fon' ? { ...layer, hasRustik: !layer.hasRustik } : layer
            )
          )
        ),
      })),

    removeProductLayer: (windowId, layerId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) => layers.filter((layer) => layer.id !== layerId))
        ),
      })),
  };
}
