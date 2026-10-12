import { nextOrderNumber, type Order, type OrderItem } from '../../domain/order';
import { newId } from '../../lib/id';
import { deriveRooms } from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

function isValidAmount(amount: number | null): boolean {
  return amount === null || Number.isFinite(amount);
}

export function createOrderActions({ set, get }: StoreContext): Pick<
  MeasurementStore,
  | 'createOrder'
  | 'selectOrder'
  | 'archiveOrders'
  | 'hydrateOrders'
  | 'setOrderDiscount'
  | 'setOrderDeposit'
  | 'setDeliveryDate'
  | 'addOrderItem'
  | 'updateOrderItem'
  | 'removeOrderItem'
> {
  /**
   * Tek siparişi günceller. `change` aynı nesneyi döndürürse (no-op) `orders`
   * referansı değişmez. Sipariş düzeyi alanlar `rooms`u etkilemez, `rooms`
   * yeniden türetilmez.
   */
  function patchOrder(orderId: string, change: (order: Order) => Order): void {
    set((state) => {
      const target = state.orders.find((order) => order.id === orderId);
      if (target === undefined) return {};
      const next = change(target);
      if (next === target) return {};
      return { orders: state.orders.map((order) => (order === target ? next : order)) };
    });
  }

  function normalizeItem(input: Omit<OrderItem, 'id'>): Omit<OrderItem, 'id'> | null {
    const name = input.name.trim();
    if (name === '' || !isValidAmount(input.quantity) || !isValidAmount(input.unitPrice)) return null;
    return { name, quantity: input.quantity, unit: input.unit, unitPrice: input.unitPrice };
  }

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
          discount: null,
          deposit: null,
          items: [],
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

    setOrderDiscount: (orderId, amount) => {
      if (!isValidAmount(amount)) return;
      patchOrder(orderId, (order) => (order.discount === amount ? order : { ...order, discount: amount }));
    },

    setOrderDeposit: (orderId, amount) => {
      if (!isValidAmount(amount)) return;
      patchOrder(orderId, (order) => (order.deposit === amount ? order : { ...order, deposit: amount }));
    },

    setDeliveryDate: (orderId, date) =>
      patchOrder(orderId, (order) => (order.deliveryDate === date ? order : { ...order, deliveryDate: date })),

    addOrderItem: (orderId, input) => {
      const fields = normalizeItem(input);
      if (fields === null || !get().orders.some((order) => order.id === orderId)) return null;
      const id = newId();
      patchOrder(orderId, (order) => ({ ...order, items: [...order.items, { id, ...fields }] }));
      return id;
    },

    updateOrderItem: (orderId, itemId, input) => {
      const fields = normalizeItem(input);
      if (fields === null) return;
      patchOrder(orderId, (order) => {
        const current = order.items.find((item) => item.id === itemId);
        if (current === undefined) return order;
        if (
          current.name === fields.name &&
          current.quantity === fields.quantity &&
          current.unit === fields.unit &&
          current.unitPrice === fields.unitPrice
        ) {
          return order;
        }
        return { ...order, items: order.items.map((item) => (item === current ? { id: itemId, ...fields } : item)) };
      });
    },

    removeOrderItem: (orderId, itemId) =>
      patchOrder(orderId, (order) =>
        order.items.some((item) => item.id === itemId)
          ? { ...order, items: order.items.filter((item) => item.id !== itemId) }
          : order
      ),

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
