import { hasAnySignature, signOrderContract } from '../../domain/contract';
import { isOrderLocked, nextOrderNumber, type Order, type OrderItem } from '../../domain/order';
import { orderDay } from '../../domain/archiveSearch';
import { orderDateFromDay } from '../../domain/orderSummary';
import { newId } from '../../lib/id';
import { normalizeOptionalText } from '../../lib/text';
import { deriveRooms, isOrderIdLocked } from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

function isValidAmount(amount: number | null): boolean {
  return amount === null || Number.isFinite(amount);
}

/**
 * Siparişleri store'dan çıkarır (silme, Teslim D-f). Silinen sipariş seçiliyse
 * seçim ve türetilmiş oda listesi sıfırlanır; oda geçmişi de düşer.
 */
function removeOrders(
  state: MeasurementStore,
  ids: readonly string[]
): Partial<MeasurementStore> {
  const gone = new Set(ids);
  const removedRoomIds = state.orders.filter((order) => gone.has(order.id)).flatMap((order) => order.rooms.map((room) => room.id));
  const historyByRoom = { ...state.historyByRoom };
  for (const roomId of removedRoomIds) delete historyByRoom[roomId];
  const patch: Partial<MeasurementStore> = {
    orders: state.orders.filter((order) => !gone.has(order.id)),
    historyByRoom,
  };
  if (state.selectedOrderId !== null && gone.has(state.selectedOrderId)) {
    patch.selectedOrderId = null;
    patch.rooms = [];
    patch.selectedRoomId = null;
    patch.selectedWindowId = null;
  }
  return patch;
}

export function createOrderActions({ set, get }: StoreContext): Pick<
  MeasurementStore,
  | 'createOrder'
  | 'selectOrder'
  | 'archiveOrders'
  | 'unarchiveOrders'
  | 'deleteOrder'
  | 'deleteOrdersOfCustomer'
  | 'hydrateOrders'
  | 'setOrderDiscount'
  | 'setOrderDiscountDivisor'
  | 'setOrderDeposit'
  | 'setDeliveryDate'
  | 'setOrderDate'
  | 'setOrderNote'
  | 'setOrderPaymentTerms'
  | 'addOrderItem'
  | 'updateOrderItem'
  | 'removeOrderItem'
  | 'lockOrder'
  | 'unlockOrder'
  | 'signContract'
> {
  /**
   * Tek siparişi günceller. `change` aynı nesneyi döndürürse (no-op) `orders`
   * referansı değişmez. Sipariş düzeyi alanlar `rooms`u etkilemez, `rooms`
   * yeniden türetilmez.
   *
   * **Kilit koruması (Siparişi Kilitle L-b) burada:** kilitli siparişte
   * `allowLocked` verilmedikçe no-op. Yalnız kapora ve teslim tarihi verir.
   */
  function patchOrder(orderId: string, change: (order: Order) => Order, allowLocked = false): void {
    set((state) => {
      const target = state.orders.find((order) => order.id === orderId);
      if (target === undefined) return {};
      if (!allowLocked && isOrderLocked(target)) return {};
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
        const number = nextOrderNumber(state.orders, state.orderNumberFloor);
        const order: Order = {
          id,
          customerId,
          number,
          status: 'draft',
          orderDate: new Date().toISOString(),
          deliveryDate: null,
          modelNo: null,
          note: null,
          archivedAt: null,
          discount: null,
          discountPercent: null,
          discountDivisor: null,
          discountIncludesItems: true,
          paymentTerms: null,
          deposit: null,
          lockedAt: null,
          contract: null,
          items: [],
          rooms: [],
        };

        return {
          // Yeni sipariş `rooms: []` doğar — `deriveRooms`in bu durumda zaten
          // döneceği değer (§6b: literal `[]` burada `deriveRooms`la aynı
          // sonucu üretiyor, ekstra çağrıya gerek yok).
          orders: [...state.orders, order],
          orderNumberFloor: number, // D-b: numara silinse bile geri verilmez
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

    unarchiveOrders: (ids) =>
      set((state) => {
        const targets = new Set(ids);
        const shouldChange = (order: Order) => targets.has(order.id) && order.archivedAt !== null;
        if (!state.orders.some(shouldChange)) return {};
        return {
          orders: state.orders.map((order) => (shouldChange(order) ? { ...order, archivedAt: null } : order)),
        };
      }),

    deleteOrder: (orderId) => {
      const target = get().orders.find((order) => order.id === orderId);
      if (target === undefined) return false;
      set((state) => removeOrders(state, [orderId]));
      return true;
    },

    deleteOrdersOfCustomer: (customerId) => {
      const own = get().orders.filter((order) => order.customerId === customerId);
      if (own.length === 0) return true;
      set((state) => removeOrders(state, own.map((order) => order.id)));
      return true;
    },

    setOrderDiscount: (orderId, amount) => {
      if (!isValidAmount(amount)) return;
      patchOrder(orderId, (order) => (order.discount === amount ? order : { ...order, discount: amount }));
    },

    setOrderDiscountDivisor: (orderId, divisor) => {
      if (!isValidAmount(divisor)) return;
      // `1` ve altı yok sayılır (iskonto böleni 1'den büyük olmalı, Teslim Revize AG).
      if (divisor !== null && divisor <= 1) return;
      // Bölen yazılınca eski tutar (TL) ve yüzde temizlenir: üçünden en fazla biri dolu; `null` üçünü de boşaltır.
      patchOrder(orderId, (order) =>
        order.discountDivisor === divisor && order.discountPercent === null && order.discount === null
          ? order
          : { ...order, discountDivisor: divisor, discountPercent: null, discount: null },
      );
    },

    setOrderDeposit: (orderId, amount) => {
      if (!isValidAmount(amount)) return;
      patchOrder(orderId, (order) => (order.deposit === amount ? order : { ...order, deposit: amount }), true);
    },

    setDeliveryDate: (orderId, date) =>
      patchOrder(orderId, (order) => (order.deliveryDate === date ? order : { ...order, deliveryDate: date }), true),

    // Sipariş tarihi elle (Teslim J4): kilit korumalı (`allowLocked` yok), bozuk gün no-op; numara değişmez.
    setOrderDate: (orderId, day) => {
      const stored = orderDateFromDay(day);
      if (stored === null) return;
      patchOrder(orderId, (order) => (orderDay(order.orderDate) === day ? order : { ...order, orderDate: stored }));
    },

    setOrderNote: (orderId, text) => {
      const note = normalizeOptionalText(text);
      patchOrder(orderId, (order) => (order.note === note ? order : { ...order, note }));
    },

    // Ödeme şartları (Teslim Revize P2): kilitliyken de yazılır (sözleşme kilitli siparişte açılır), ama
    // sözleşmede en az bir imza varsa no-op (imzalı belge değişmez). Boş metin → null.
    setOrderPaymentTerms: (orderId, text) => {
      const terms = normalizeOptionalText(text);
      patchOrder(
        orderId,
        (order) => (hasAnySignature(order.contract) || order.paymentTerms === terms ? order : { ...order, paymentTerms: terms }),
        true,
      );
    },

    lockOrder: (orderId, now) =>
      // Zaten kilitliyse tarih değişmez (no-op); kilit açılıp yeniden kilitlenince yeni an yazılır.
      patchOrder(orderId, (order) => (order.lockedAt === null ? { ...order, lockedAt: now } : order), true),

    unlockOrder: (orderId, options) =>
      // Varsayılan: kilit açılınca sözleşme kaydı (görüntü + imzalar) AYNI yazımda silinir (S-g).
      // `keepContract` (Teslim Revize P3): kilit kalkar, sözleşme olduğu gibi kalır ve `reopenedAt` o anı alır
      // (varsa önceki değerin yerine son açılış yazılır). Sözleşme yoksa iki hal de aynıdır.
      patchOrder(
        orderId,
        (order) => {
          if (order.lockedAt === null) return order;
          if (options?.keepContract === true && order.contract !== null) {
            const reopenedAt = options.at ?? new Date().toISOString();
            return { ...order, lockedAt: null, contract: { ...order.contract, reopenedAt } };
          }
          return { ...order, lockedAt: null, contract: null };
        },
        true,
      ),

    signContract: (orderId, role, signature, snapshot, at, nationalId) => {
      let signed = false;
      // Yalnız kilitli siparişe imza atılır; kilitsizde no-op (S-k).
      patchOrder(
        orderId,
        (order) => {
          if (order.lockedAt === null) return order;
          const contract = signOrderContract(order.contract, role, signature, at, snapshot, nationalId);
          if (contract === null) return order;
          signed = true;
          return { ...order, contract };
        },
        true,
      );
      return signed;
    },

    addOrderItem: (orderId, input) => {
      const fields = normalizeItem(input);
      if (fields === null || !get().orders.some((order) => order.id === orderId)) return null;
      if (isOrderIdLocked(get(), orderId)) return null; // kilitli siparişe kalem eklenmez (L-b)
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

    hydrateOrders: (orders, orderNumberFloor = 0) =>
      set({
        orders,
        orderNumberFloor,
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
