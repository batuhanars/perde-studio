import { hasAnySignature, signOrderContract } from '@shared/domain/contract';
import { isEditBlocked } from '../editHoldGate';
import { isOrderLocked, nextOrderNumber, normalizePaymentMethod, type Order, type OrderItem, type OrderPayment } from '@shared/domain/order';
import { orderDay } from '@shared/domain/archiveSearch';
import { deliveryDateToPickerValue, orderDateFromDay } from '@shared/domain/orderSummary';
import { DEFAULT_SUPPLY_STATUS, type SupplyStatus } from '@shared/domain/supplyStatus';
import { isIncluded } from '@shared/domain/product';
import type { ProductLayer, Room } from '@shared/domain/types';
import { newId } from '@shared/lib/id';
import { normalizeOptionalText } from '@shared/lib/text';
import { deriveRooms, isOrderIdLocked } from './roomTree';
import type { MeasurementStore, OrderItemInput, StoreContext, SupplyTarget } from './types';

function isValidAmount(amount: number | null): boolean {
  return amount === null || Number.isFinite(amount);
}

function isValidPayment(amount: number, paidOn: string): boolean {
  return Number.isFinite(amount) && amount > 0 && deliveryDateToPickerValue(paidOn) !== null;
}

/** Tarihe göre artan, eşit tarihte mevcut (ekleme) sırası: `Array.prototype.sort` kararlı. */
function sortPayments(payments: OrderPayment[]): OrderPayment[] {
  return [...payments].sort((a, b) => (a.paidOn < b.paidOn ? -1 : a.paidOn > b.paidOn ? 1 : 0));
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
  | 'addOrderPayment'
  | 'updateOrderPayment'
  | 'removeOrderPayment'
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
  | 'setSupplyStatus'
  | 'markAllOrdered'
> {
  /**
   * Tek siparişi günceller. `change` aynı nesneyi döndürürse (no-op) `orders`
   * referansı değişmez. Sipariş düzeyi alanlar `rooms`u etkilemez, `rooms`
   * yeniden türetilmez.
   *
   * **Kilit koruması (Siparişi Kilitle L-b) burada:** kilitli siparişte
   * `allowLocked` verilmedikçe no-op. Yalnız kapora, ödemeler ve teslim tarihi verir (ayrıca ödeme şartları, kilit, imza, ürün durumu).
   */
  function patchOrder(orderId: string, change: (order: Order) => Order, allowLocked = false): void {
    set((state) => {
      const target = state.orders.find((order) => order.id === orderId);
      if (target === undefined) return {};
      if (isEditBlocked(orderId)) return {}; // Web D1: tutuş başkasında, hiçbir sipariş yazımı yok
      if (!allowLocked && isOrderLocked(target)) return {};
      const next = change(target);
      if (next === target) return {};
      return { orders: state.orders.map((order) => (order === target ? next : order)) };
    });
  }

  /**
   * Durum yazımı (Teslim Revize AK): kilit korumasının DIŞINDA (kilitli ve imzalı siparişte de değişir), ama
   * `rooms`u da yeniden türetir; seçili siparişin odaları ayrı bir kopya taşıdığı için yoksa ölçü ekranı eski durumu görürdü.
   * `change` aynı nesneyi döndürürse hiçbir şey yazılmaz.
   */
  function patchSupply(orderId: string, change: (order: Order) => Order): void {
    set((state) => {
      const target = state.orders.find((order) => order.id === orderId);
      if (target === undefined || isEditBlocked(orderId)) return {};
      const next = change(target);
      if (next === target) return {};
      const orders = state.orders.map((order) => (order === target ? next : order));
      return { orders, rooms: deriveRooms(orders, state.selectedOrderId) };
    });
  }

  /** Dizideki tek elemanı `change` ile değiştirir; değişmediyse AYNI dizi. */
  function mapOne<T>(list: readonly T[], match: (item: T) => boolean, change: (item: T) => T): readonly T[] {
    let changed = false;
    const next = list.map((item) => {
      if (!match(item)) return item;
      const result = change(item);
      if (result !== item) changed = true;
      return result;
    });
    return changed ? next : list;
  }

  function mapLayers(order: Order, change: (layer: ProductLayer) => ProductLayer): Order {
    let changed = false;
    const rooms = order.rooms.map((room) => {
      const windows = room.windows.map((win) => {
        const productLayers = win.productLayers.map((layer) => {
          const result = change(layer);
          if (result !== layer) changed = true;
          return result;
        });
        return productLayers.some((layer, index) => layer !== win.productLayers[index]) ? { ...win, productLayers } : win;
      });
      return windows.some((win, index) => win !== room.windows[index]) ? { ...room, windows } : room;
    });
    return changed ? { ...order, rooms: rooms as Room[] } : order;
  }

  function normalizeItem(input: OrderItemInput): OrderItemInput | null {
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
          depositMethod: null,
          payments: [],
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

    // Kapora + türü tek eylemde (Teslim Revize AU): ikisi aynı pencereden kaydedilir. Tutar `null` -> tür de `null`.
    setOrderDeposit: (orderId, amount, method = null) => {
      if (!isValidAmount(amount)) return;
      const nextMethod = amount === null ? null : normalizePaymentMethod(method);
      patchOrder(
        orderId,
        (order) =>
          order.deposit === amount && order.depositMethod === nextMethod
            ? order
            : { ...order, deposit: amount, depositMethod: nextMethod },
        true,
      );
    },

    // Kaporadan sonraki ödemeler (Teslim Revize AR): kilitliyken de yazılır (kapora gibi, `allowLocked`).
    // Tutar > 0 ve sonlu, tarih `YYYY-MM-DD` olmalı; yoksa no-op. Liste tarihe göre kararlı sıralı tutulur.
    addOrderPayment: (orderId, amount, paidOn, method = null) => {
      if (!isValidPayment(amount, paidOn)) return null;
      if (!get().orders.some((order) => order.id === orderId)) return null;
      const id = newId();
      patchOrder(orderId, (order) => ({ ...order, payments: sortPayments([...order.payments, { id, paidOn, amount, method: normalizePaymentMethod(method) }]) }), true);
      return id;
    },

    updateOrderPayment: (orderId, paymentId, patch) => {
      patchOrder(
        orderId,
        (order) => {
          const current = order.payments.find((payment) => payment.id === paymentId);
          if (current === undefined) return order;
          const amount = patch.amount ?? current.amount;
          const paidOn = patch.paidOn ?? current.paidOn;
          if (!isValidPayment(amount, paidOn)) return order;
          const method = patch.method === undefined ? current.method : normalizePaymentMethod(patch.method);
          if (amount === current.amount && paidOn === current.paidOn && method === current.method) return order;
          return {
            ...order,
            payments: sortPayments(order.payments.map((payment) => (payment === current ? { ...payment, amount, paidOn, method } : payment))),
          };
        },
        true,
      );
    },

    removeOrderPayment: (orderId, paymentId) =>
      patchOrder(
        orderId,
        (order) =>
          order.payments.some((payment) => payment.id === paymentId)
            ? { ...order, payments: order.payments.filter((payment) => payment.id !== paymentId) }
            : order,
        true,
      ),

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
      patchOrder(orderId, (order) => ({ ...order, items: [...order.items, { id, ...fields, supplyStatus: DEFAULT_SUPPLY_STATUS }] }));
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
        return { ...order, items: order.items.map((item) => (item === current ? { ...item, ...fields } : item)) };
      });
    },

    removeOrderItem: (orderId, itemId) =>
      patchOrder(orderId, (order) =>
        order.items.some((item) => item.id === itemId)
          ? { ...order, items: order.items.filter((item) => item.id !== itemId) }
          : order
      ),

    setSupplyStatus: (orderId, target, status) =>
      patchSupply(orderId, (order) => {
        switch (target.kind) {
          case 'item': {
            const items = mapOne(order.items, (item) => item.id === target.itemId, (item) => (item.supplyStatus === status ? item : { ...item, supplyStatus: status }));
            return items === order.items ? order : { ...order, items: items as OrderItem[] };
          }
          case 'layer':
            return mapLayers(order, (layer) => (layer.id !== target.layerId || layer.supplyStatus === status ? layer : ({ ...layer, supplyStatus: status } as ProductLayer)));
          case 'addon':
            return mapLayers(order, (layer) => {
              if (layer.id !== target.layerId) return layer;
              const addons = mapOne(layer.addons, (addon) => addon.id === target.addonId, (addon) => (addon.supplyStatus === status ? addon : { ...addon, supplyStatus: status }));
              return addons === layer.addons ? layer : ({ ...layer, addons } as ProductLayer);
            });
        }
      }),

    markAllOrdered: (orderId) =>
      patchSupply(orderId, (order) => {
        const advance = <T extends { supplyStatus: SupplyStatus }>(row: T): T => (row.supplyStatus === DEFAULT_SUPPLY_STATUS ? { ...row, supplyStatus: 'ordered' } : row);
        const withItems = order.items.some((item) => item.supplyStatus === DEFAULT_SUPPLY_STATUS)
          ? { ...order, items: order.items.map(advance) }
          : order;
        // Yalnız dahil katmanlar ve onların ek kalemleri (`isIncluded`); dahil olmayana dokunulmaz.
        return mapLayers(withItems, (layer) => {
          if (!isIncluded(layer)) return layer;
          const selfDue = layer.supplyStatus === DEFAULT_SUPPLY_STATUS;
          const addonsDue = layer.addons.some((addon) => addon.supplyStatus === DEFAULT_SUPPLY_STATUS);
          if (!selfDue && !addonsDue) return layer;
          return { ...advance(layer), addons: layer.addons.map(advance) } as ProductLayer;
        });
      }),

    hydrateOrders: (orders, orderNumberFloor = 0, options) =>
      set((state) => {
        // Açık siparişi olduğu gibi tut (K5-4): içerik değişmedi, yalnız başkaları yenilenir. Açık siparişin nesnesi
        // korunur (render ve geri-al yığını kararlı); kalıcılık farkı satır düzeyinde olduğundan yazım doğurmaz.
        const open = options?.keepOpenOrder === true && state.selectedOrderId !== null
          ? state.orders.find((order) => order.id === state.selectedOrderId)
          : undefined;
        if (open !== undefined && orders.some((order) => order.id === open.id)) {
          return { orders: orders.map((order) => (order.id === open.id ? open : order)), orderNumberFloor };
        }
        return {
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
        };
      }),
  };
}
