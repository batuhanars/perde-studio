import { nextOrderNumber, type Order } from '../../domain/order';
import { newId } from '../../lib/id';
import { deriveRooms } from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

export function createOrderActions({ set, get }: StoreContext): Pick<
  MeasurementStore,
  'createOrder' | 'selectOrder' | 'archiveOrders' | 'hydrateOrders'
> {
  return {
    createOrder: (customerId) => {
      get().commitEditingRoomName();
      const id = newId();
      set((state) => {
        const order: Order = {
          id,
          customerId,
          number: nextOrderNumber(state.orders),
          status: 'draft',
          orderDate: new Date().toISOString(),
          deliveryDate: null,
          modelNo: null,
          note: null,
          archivedAt: null,
          rooms: [],
        };

        return {
          // Yeni sipariş `rooms: []` doğar — `deriveRooms`in bu durumda zaten
          // döneceği değer (§6b: literal `[]` burada `deriveRooms`la aynı
          // sonucu üretiyor, ekstra çağrıya gerek yok).
          orders: [...state.orders, order],
          selectedOrderId: id,
          rooms: [],
          selectedRoomId: null,
          selectedWindowId: null,
        };
      });
      return id;
    },

    selectOrder: (id) => {
      get().commitEditingRoomName();
      set((state) => {
        const order = state.orders.find((candidate) => candidate.id === id);
        if (order === undefined) return {}; // savunma: id eşleşmiyor
        return {
          selectedOrderId: id,
          rooms: deriveRooms(state.orders, id),
          selectedRoomId: order.rooms[0]?.id ?? null,
          selectedWindowId: null,
        };
      });
    },

    archiveOrders: (ids, at) =>
      set((state) => {
        const targets = new Set(ids);
        const shouldChange = (order: Order) => targets.has(order.id) && order.archivedAt === null;
        if (!state.orders.some(shouldChange)) return {};
        return {
          orders: state.orders.map((order) => (shouldChange(order) ? { ...order, archivedAt: at } : order)),
        };
      }),

    hydrateOrders: (orders) =>
      set({
        orders,
        selectedOrderId: null,
        rooms: [],
        selectedRoomId: null,
        selectedWindowId: null,
        historyByRoom: {},
        editingNote: null,
        editingRoomId: null,
        editingRoomDraft: '',
        editingRoomSelectAll: false,
      }),
  };
}
