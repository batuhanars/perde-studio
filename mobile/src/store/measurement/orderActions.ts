import { hasAnySignature, signOrderContract } from '@shared/domain/contract';
import { isEditBlocked } from '../editHoldGate';
import { cancelledOrder, isOrderCancelled, isOrderLocked, newOrder, nextOrderNumber, uncancelledOrder, lockedOrder, unlockedOrder, heldOrder, holdNoteSet, resumedOrder, completedOrder, reopenedCompletion, installationSet, type Order } from '@shared/domain/order';
import {
  isValidPayment,
  normalizeItemInput,
  withAddedItem,
  withAddedPayment,
  withAllOrdered,
  withLayersOrdered,
  withDeposit,
  withDiscount,
  withDiscountDivisor,
  withSupplyStatus,
  withUpdatedItem,
  withUpdatedPayment,
  withoutItem,
  withoutPayment,
} from '@shared/domain/orderMoney';
import { orderDay } from '@shared/domain/archiveSearch';
import { orderDateFromDay } from '@shared/domain/orderSummary';
import { applySupplyMarks, type SupplyMark } from '@shared/domain/supplyMarking';
import { splitSupplyWrite } from '@shared/sync/supplyWrite';
import { newId } from '@shared/lib/id';
import { normalizeOptionalText } from '@shared/lib/text';
import { deriveRooms, isOrderIdLocked } from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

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

/** `changed` siparişlerinin odalarına ait geri-al kayıtlarını atar; hiçbiri yoksa aynı nesne döner. */
function withoutHistoryOf(
  history: MeasurementStore['historyByRoom'],
  orders: readonly Order[],
  changed: ReadonlySet<string>
): MeasurementStore['historyByRoom'] {
  const stale = orders.filter((order) => changed.has(order.id)).flatMap((order) => order.rooms.map((room) => room.id));
  if (!stale.some((roomId) => roomId in history)) return history;
  return Object.fromEntries(Object.entries(history).filter(([roomId]) => !stale.includes(roomId)));
}

/** Açık sipariş yenilendikten sonra hâlâ var olan seçim: oda silindiyse ilk oda; kaybolan pencereye bağlı durum kalkar. */
function keptSelection(state: MeasurementStore, order: Order) {
  const room = order.rooms.find((candidate) => candidate.id === state.selectedRoomId) ?? order.rooms[0];
  const hasWindow = (windowId: string) => room?.windows.some((candidate) => candidate.id === windowId) === true;
  const keepsRoomDraft = order.rooms.some((candidate) => candidate.id === state.editingRoomId);
  return {
    rooms: order.rooms,
    selectedRoomId: room?.id ?? null,
    selectedWindowId: state.selectedWindowId !== null && hasWindow(state.selectedWindowId) ? state.selectedWindowId : null,
    editingNote: state.editingNote !== null && hasWindow(state.editingNote.windowId) ? state.editingNote : null,
    editingRoomId: keepsRoomDraft ? state.editingRoomId : null,
    editingRoomDraft: keepsRoomDraft ? state.editingRoomDraft : '',
    editingRoomSelectAll: keepsRoomDraft && state.editingRoomSelectAll,
  };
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
  | 'completeOrder'
  | 'reopenCompletion'
  | 'setInstallationDay'
  | 'holdOrder'
  | 'setHoldNote'
  | 'resumeOrder'
  | 'cancelOrder'
  | 'uncancelOrder'
  | 'unlockOrder'
  | 'signContract'
  | 'setSupplyStatus'
  | 'markAllOrdered'
  | 'markSupply'
  | 'markLayersOrdered'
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
      if (isOrderCancelled(target)) return {}; // Teslim Revize BE: iptal sipariş tamamen salt okunur (`allowLocked` bile açmaz)
      if (!allowLocked && isOrderLocked(target)) return {};
      const next = change(target);
      if (next === target) return {};
      return { orders: state.orders.map((order) => (order === target ? next : order)) };
    });
  }

  /** Montaj bölümü: kilit korumasının dışında; arşivli iş yazılmaz (iptal ve tutuş `patchOrder`da). */
  function patchInstallation(orderId: string, change: (order: Order) => Order): void {
    patchOrder(orderId, (order) => (order.archivedAt !== null ? order : change(order)), true);
  }

  /**
   * Durum yazımı (Teslim Revize AK): kilit korumasının DIŞINDA (kilitli ve imzalı siparişte de değişir), ama
   * `rooms`u da yeniden türetir; seçili siparişin odaları ayrı bir kopya taşıdığı için yoksa ölçü ekranı eski durumu görürdü.
   * `change` aynı nesneyi döndürürse hiçbir şey yazılmaz.
   */
  function patchSupply(orderId: string, change: (order: Order) => Order): void {
    set((state) => {
      const target = state.orders.find((order) => order.id === orderId);
      if (target === undefined || isEditBlocked(orderId) || isOrderCancelled(target)) return {};
      const next = change(target);
      if (next === target) return {};
      const orders = state.orders.map((order) => (order === target ? next : order));
      return { orders, rooms: deriveRooms(orders, state.selectedOrderId) };
    });
  }

  /** İptal ve geri alma yolu: `patchOrder`un iptal korumasının DIŞINDA (geri alma iptal siparişe yazar), `rooms`u yeniden türetir. */
  function setCancelled(orderId: string, change: (order: Order) => Order): void {
    set((state) => {
      const target = state.orders.find((order) => order.id === orderId);
      if (target === undefined || isEditBlocked(orderId)) return {};
      const next = change(target);
      if (next === target) return {};
      const orders = state.orders.map((order) => (order === target ? next : order));
      return { orders, rooms: deriveRooms(orders, state.selectedOrderId) };
    });
  }

  return {
    createOrder: (customerId) => {
      get().commitEditingRoomName();
      const id = newId();
      set((state) => {
        const number = nextOrderNumber(state.orders, state.orderNumberFloor);
        const order = newOrder({ id, customerId, number, orderDate: new Date().toISOString() });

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

    // Para eylemlerinin kilit korumalı saf çekirdeği shared/domain/orderMoney.ts'te (Web D3a): web paneli aynısını kullanır.
    // `patchOrder` yalnız tutuş kapısı + yazım; kilit kuralı çekirdekte (`MONEY_ALLOWED_WHEN_LOCKED`), bu yüzden
    // her eylem `allowLocked = true` ile geçer ve karar çekirdeğe bırakılır.
    setOrderDiscount: (orderId, amount) => patchOrder(orderId, (order) => withDiscount(order, amount), true),

    setOrderDiscountDivisor: (orderId, divisor) => patchOrder(orderId, (order) => withDiscountDivisor(order, divisor), true),

    // Kapora + türü tek eylemde (Teslim Revize AU): ikisi aynı pencereden kaydedilir. Tutar `null` -> tür de `null`.
    setOrderDeposit: (orderId, amount, method = null, on) =>
      patchOrder(orderId, (order) => withDeposit(order, amount, method, on), true),

    // Kaporadan sonraki ödemeler (Teslim Revize AR): kilitliyken de yazılır. Tutar > 0 ve sonlu, tarih `YYYY-MM-DD`.
    addOrderPayment: (orderId, amount, paidOn, method = null) => {
      if (!isValidPayment(amount, paidOn)) return null;
      if (!get().orders.some((order) => order.id === orderId)) return null;
      const id = newId();
      patchOrder(orderId, (order) => withAddedPayment(order, { id, amount, paidOn, method }), true);
      return id;
    },

    updateOrderPayment: (orderId, paymentId, patch) => patchOrder(orderId, (order) => withUpdatedPayment(order, paymentId, patch), true),

    removeOrderPayment: (orderId, paymentId) => patchOrder(orderId, (order) => withoutPayment(order, paymentId), true),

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
      patchOrder(orderId, (order) => lockedOrder(order, now), true),

    // Beklemede (BO §1): onaylı işte zaten no-op, `allowLocked` gerekmez.
    holdOrder: (orderId, at, note) => patchOrder(orderId, (order) => heldOrder(order, at, note)),
    setHoldNote: (orderId, note) => patchOrder(orderId, (order) => holdNoteSet(order, note)),
    resumeOrder: (orderId) => patchOrder(orderId, resumedOrder),

    completeOrder: (orderId, at, kind) => patchInstallation(orderId, (order) => completedOrder(order, at, kind)),
    reopenCompletion: (orderId) => patchInstallation(orderId, reopenedCompletion),
    setInstallationDay: (orderId, day, time) => patchInstallation(orderId, (order) => installationSet(order, day, time)),

    // Kilit açma kuralı (varsayılan: sözleşme silinir; `keepContract`: sözleşme kalır, `reopenedAt` yazılır) shared'da:
    // web paneli aynı `unlockedOrder`ı kullanır.
    // İptal / geri alma (Teslim Revize BE): kilit, sözleşme ve imzalar olduğu gibi kalır. Tutuş başka istemcideyse yazılmaz.
    cancelOrder: (orderId, at) => setCancelled(orderId, (order) => cancelledOrder(order, at)),
    uncancelOrder: (orderId) => setCancelled(orderId, uncancelledOrder),

    unlockOrder: (orderId, options) => patchOrder(orderId, (order) => unlockedOrder(order, options), true),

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
      if (normalizeItemInput(input) === null || !get().orders.some((order) => order.id === orderId)) return null;
      if (isOrderIdLocked(get(), orderId)) return null; // kilitli siparişe kalem eklenmez (L-b)
      const id = newId();
      patchOrder(orderId, (order) => withAddedItem(order, id, input), true);
      return id;
    },

    updateOrderItem: (orderId, itemId, input) => patchOrder(orderId, (order) => withUpdatedItem(order, itemId, input), true),

    removeOrderItem: (orderId, itemId) => patchOrder(orderId, (order) => withoutItem(order, itemId), true),

    setSupplyStatus: (orderId, target, status) => patchSupply(orderId, (order) => withSupplyStatus(order, target, status)),

    markAllOrdered: (orderId) => patchSupply(orderId, (order) => withAllOrdered(order)),

    // Ürün Takibi (UT3): çok işe tek `set` (tek diff, tek SQLite işlemi). Tutuşu başkasında olan iş atlanır; iptal
    // işi `planSupplyMarks` zaten listeye koymaz. `patchSupply` gibi kilit korumasının dışında, tutuş almaz.
    markSupply: (marks) => {
      const byOrder = new Map<string, SupplyMark[]>();
      for (const mark of marks) {
        const own = byOrder.get(mark.orderId);
        if (own === undefined) byOrder.set(mark.orderId, [mark]);
        else own.push(mark);
      }
      const blocked = new Set([...byOrder.keys()].filter((orderId) => isEditBlocked(orderId)));
      set((state) => {
        let changed = false;
        const orders = state.orders.map((order) => {
          const own = byOrder.get(order.id);
          if (own === undefined || blocked.has(order.id) || isOrderCancelled(order)) return order;
          const next = applySupplyMarks(order, own);
          if (next !== order) changed = true;
          return next;
        });
        return changed ? { orders, rooms: deriveRooms(orders, state.selectedOrderId) } : {};
      });
      return splitSupplyWrite(marks, blocked, []);
    },

    markLayersOrdered: (orderId, layerIds) => patchSupply(orderId, (order) => withLayersOrdered(order, layerIds)),

    hydrateOrders: (orders, orderNumberFloor = 0, options) =>
      set((state) => {
        const changed = options?.changedOrderIds;
        const open = changed === undefined ? undefined : state.orders.find((order) => order.id === state.selectedOrderId);
        const next = open === undefined ? undefined : orders.find((order) => order.id === open.id);
        // Yedekten geri yükleme (`changedOrderIds` yok) ya da açık sipariş silindi / arşivlendi: her şey sıfırlanır.
        if (changed === undefined || open === undefined || next === undefined || (changed.has(open.id) && next.archivedAt !== null)) {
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
        }
        // Değişen siparişlerin geri-al kayıtları eskidi: geri almak uzaktan geleni ezerdi.
        const historyByRoom = withoutHistoryOf(state.historyByRoom, state.orders, changed);
        // Açık siparişi olduğu gibi tut (K5-4): içerik değişmedi, yalnız başkaları yenilenir. Açık siparişin nesnesi
        // korunur (render kararlı); kalıcılık farkı satır düzeyinde olduğundan yazım doğurmaz.
        if (!changed.has(open.id)) {
          return { orders: orders.map((order) => (order.id === open.id ? open : order)), orderNumberFloor, historyByRoom };
        }
        // Açık sipariş uzaktan değişti (Tablet Canlı B2 §2.4): seçim ve tuval yerinde kalır, veri yenilenir.
        return { orders, orderNumberFloor, historyByRoom, ...keptSelection(state, next) };
      }),
  };
}
