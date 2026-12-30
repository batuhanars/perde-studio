import { isOrderCancelled, isOrderLocked, normalizePaymentMethod, type Order, type OrderItem, type OrderPayment, type PaymentMethod } from './order';
import { deliveryDateFromPicker, deliveryDateToPickerValue } from './orderSummary';
import { isIncluded } from './product';
import { DEFAULT_SUPPLY_STATUS, type SupplyStatus } from './supplyStatus';
import type { ProductLayer, Room } from './types';

/**
 * Sipariş para eylemlerinin saf çekirdeği (Web D3a). Tablet store eylemleri (`orderActions.ts`) ve web paneli aynı
 * fonksiyonları kullanır: kilit koruması ve dönüşüm tek yerde. Hepsi saf: sipariş ve girdi gelir, yeni sipariş döner;
 * değişiklik yoksa (ya da kilit korumasına takılırsa) AYNI nesne döner. Tutuş (`isEditBlocked`) ağ/istemci durumudur,
 * burada değil, çağıranın işidir (tablet `patchOrder`, panel düğme pasifliği + sunucu).
 */

/** Giriş alanları (kimliği çağıran üretir). Tablet `OrderItemInput` ile aynı tip. */
export type OrderItemInput = Omit<OrderItem, 'id' | 'supplyStatus' | 'supplyOrderedAt'>;

/** Durumu değişecek satır (Teslim Revize AK). */
export type SupplyTarget =
  | { kind: 'layer'; layerId: string }
  | { kind: 'addon'; layerId: string; addonId: string }
  | { kind: 'item'; itemId: string };

/**
 * Kilit kuralı tablosu (Sipariş Kilit L-b + Teslim Revize AR/AK): kilitli siparişte hangi para işlemi geçer.
 * Tek kaynak: aşağıdaki dönüşümler bu tabloya bakar, panel düğmeleri de.
 */
export type MoneyAction =
  | 'discount'
  | 'discountDivisor'
  | 'deposit'
  | 'addPayment'
  | 'updatePayment'
  | 'removePayment'
  | 'addItem'
  | 'updateItem'
  | 'removeItem'
  | 'supplyStatus';

export const MONEY_ALLOWED_WHEN_LOCKED: Readonly<Record<MoneyAction, boolean>> = {
  discount: false,
  discountDivisor: false,
  deposit: true,
  addPayment: true,
  updatePayment: true,
  removePayment: true,
  addItem: false,
  updateItem: false,
  removeItem: false,
  supplyStatus: true,
};

/** İşlem bu siparişte yapılabilir mi (kilit kuralı). */
export function canEditMoney(order: Pick<Order, 'lockedAt'> & Partial<Pick<Order, 'cancelledAt'>>, action: MoneyAction): boolean {
  if (isOrderCancelled(order)) return false; // iptal sipariş: hiçbir para işlemi yok (Teslim Revize BE)
  return !isOrderLocked(order) || MONEY_ALLOWED_WHEN_LOCKED[action];
}

export function isValidAmount(amount: number | null): boolean {
  return amount === null || Number.isFinite(amount);
}

/** Ödeme tutarı sonlu ve > 0, tarih `YYYY-MM-DD` olmalı. */
export function isValidPayment(amount: number, paidOn: string): boolean {
  return Number.isFinite(amount) && amount > 0 && deliveryDateToPickerValue(paidOn) !== null;
}

/** Tarihe göre artan, eşit tarihte mevcut (ekleme) sırası: `Array.prototype.sort` kararlı. */
export function sortPayments(payments: readonly OrderPayment[]): OrderPayment[] {
  return [...payments].sort((a, b) => (a.paidOn < b.paidOn ? -1 : a.paidOn > b.paidOn ? 1 : 0));
}

/** Kalem girişini kırpar; boş ad ya da sonsuz sayı `null` (kabul edilmez). */
export function normalizeItemInput(input: OrderItemInput): OrderItemInput | null {
  const name = input.name.trim();
  if (name === '' || !isValidAmount(input.quantity) || !isValidAmount(input.unitPrice)) return null;
  return { name, quantity: input.quantity, unit: input.unit, unitPrice: input.unitPrice };
}

/** İskonto tutarı (eski kayıt düzeltmesi; yeni giriş arayüzde yok). Kilitliyken değişmez. */
export function withDiscount(order: Order, amount: number | null): Order {
  if (!isValidAmount(amount) || !canEditMoney(order, 'discount')) return order;
  return order.discount === amount ? order : { ...order, discount: amount };
}

/**
 * İskonto böleni (Teslim Revize AG): `1` ve altı yok sayılır. Bölen yazılınca eski tutar ve yüzde temizlenir
 * (üçünden en fazla biri dolu); `null` üçünü de boşaltır. Kilitliyken değişmez.
 */
export function withDiscountDivisor(order: Order, divisor: number | null): Order {
  if (!isValidAmount(divisor) || !canEditMoney(order, 'discountDivisor')) return order;
  if (divisor !== null && divisor <= 1) return order;
  return order.discountDivisor === divisor && order.discountPercent === null && order.discount === null
    ? order
    : { ...order, discountDivisor: divisor, discountPercent: null, discount: null };
}

/**
 * Kapora + türü (Teslim Revize AU): tutar `null` -> tür ve gün de `null`. Kilitliyken de yazılır. Gün (BO §2):
 * `on` verilmezse ilk yazımda bugün, sonraki düzenlemelerde değişmez.
 */
export function withDeposit(
  order: Order,
  amount: number | null,
  method: PaymentMethod | null = null,
  on?: string,
  today: string = deliveryDateFromPicker(new Date()),
): Order {
  if (!isValidAmount(amount) || !canEditMoney(order, 'deposit')) return order;
  const nextMethod = amount === null ? null : normalizePaymentMethod(method);
  if (on !== undefined && deliveryDateToPickerValue(on) === null) return order;
  const depositOn = amount === null ? null : on ?? (order.deposit === null ? today : order.depositOn);
  return order.deposit === amount && order.depositMethod === nextMethod && order.depositOn === depositOn
    ? order
    : { ...order, deposit: amount, depositMethod: nextMethod, depositOn };
}

/** Ödeme ekler (kimliği çağıran verir); geçersiz tutar/tarih no-op. Liste tarihe göre sıralı. */
export function withAddedPayment(order: Order, payment: { id: string; amount: number; paidOn: string; method?: PaymentMethod | null }): Order {
  if (!isValidPayment(payment.amount, payment.paidOn) || !canEditMoney(order, 'addPayment')) return order;
  const added: OrderPayment = { id: payment.id, paidOn: payment.paidOn, amount: payment.amount, method: normalizePaymentMethod(payment.method ?? null) };
  return { ...order, payments: sortPayments([...order.payments, added]) };
}

export function withUpdatedPayment(
  order: Order,
  paymentId: string,
  patch: { amount?: number; paidOn?: string; method?: PaymentMethod | null },
): Order {
  if (!canEditMoney(order, 'updatePayment')) return order;
  const current = order.payments.find((payment) => payment.id === paymentId);
  if (current === undefined) return order;
  const amount = patch.amount ?? current.amount;
  const paidOn = patch.paidOn ?? current.paidOn;
  if (!isValidPayment(amount, paidOn)) return order;
  const method = patch.method === undefined ? current.method : normalizePaymentMethod(patch.method);
  if (amount === current.amount && paidOn === current.paidOn && method === current.method) return order;
  return { ...order, payments: sortPayments(order.payments.map((payment) => (payment === current ? { ...payment, amount, paidOn, method } : payment))) };
}

export function withoutPayment(order: Order, paymentId: string): Order {
  if (!canEditMoney(order, 'removePayment')) return order;
  return order.payments.some((payment) => payment.id === paymentId) ? { ...order, payments: order.payments.filter((payment) => payment.id !== paymentId) } : order;
}

/** Aksesuar kalemi ekler (sona, `not_ordered` doğar). Boş ad / kilitli sipariş no-op. */
export function withAddedItem(order: Order, id: string, input: OrderItemInput): Order {
  const fields = normalizeItemInput(input);
  if (fields === null || !canEditMoney(order, 'addItem')) return order;
  return { ...order, items: [...order.items, { id, ...fields, supplyStatus: DEFAULT_SUPPLY_STATUS, supplyOrderedAt: null }] };
}

export function withUpdatedItem(order: Order, itemId: string, input: OrderItemInput): Order {
  const fields = normalizeItemInput(input);
  if (fields === null || !canEditMoney(order, 'updateItem')) return order;
  const current = order.items.find((item) => item.id === itemId);
  if (current === undefined) return order;
  if (current.name === fields.name && current.quantity === fields.quantity && current.unit === fields.unit && current.unitPrice === fields.unitPrice) return order;
  return { ...order, items: order.items.map((item) => (item === current ? { ...item, ...fields } : item)) };
}

export function withoutItem(order: Order, itemId: string): Order {
  if (!canEditMoney(order, 'removeItem')) return order;
  return order.items.some((item) => item.id === itemId) ? { ...order, items: order.items.filter((item) => item.id !== itemId) } : order;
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

/**
 * Satırın durum alanları. `not_ordered`a dönen satırın sipariş tarihi sunucu gibi silinir: yeniden sipariş verilince
 * (çevrimdışı) eski gün sayısı görünmez, yenisi eşitlemeyle gelir.
 */
const supplyFields = (status: SupplyStatus) =>
  status === 'not_ordered' ? { supplyStatus: status, supplyOrderedAt: null } : { supplyStatus: status };

/** Satırın ürün durumu (Teslim Revize AK). Kilit korumasının DIŞINDA; bulunamayan hedef ve aynı değer no-op. */
export function withSupplyStatus(order: Order, target: SupplyTarget, status: SupplyStatus): Order {
  switch (target.kind) {
    case 'item': {
      const items = mapOne(order.items, (item) => item.id === target.itemId, (item) => (item.supplyStatus === status ? item : { ...item, ...supplyFields(status) }));
      return items === order.items ? order : { ...order, items: items as OrderItem[] };
    }
    case 'layer':
      return mapLayers(order, (layer) => (layer.id !== target.layerId || layer.supplyStatus === status ? layer : ({ ...layer, ...supplyFields(status) } as ProductLayer)));
    case 'addon':
      return mapLayers(order, (layer) => {
        if (layer.id !== target.layerId) return layer;
        const addons = mapOne(layer.addons, (addon) => addon.id === target.addonId, (addon) => (addon.supplyStatus === status ? addon : { ...addon, ...supplyFields(status) }));
        return addons === layer.addons ? layer : ({ ...layer, addons } as ProductLayer);
      });
  }
}

/**
 * Sipariş föyü gönderildi (Teslim Revize BH): verilen katmanlardan yalnız `not_ordered` olanlar `ordered` olur; ileri durumdaki
 * (atölyede, mağazada) ve listede olmayan katmanlara dokunulmaz. Ek kalemler ve aksesuarlar ETKİLENMEZ. Tek geçiş, tek sipariş nesnesi.
 */
export function withLayersOrdered(order: Order, layerIds: readonly string[]): Order {
  const wanted = new Set(layerIds);
  return mapLayers(order, (layer) =>
    wanted.has(layer.id) && layer.supplyStatus === DEFAULT_SUPPLY_STATUS ? ({ ...layer, supplyStatus: 'ordered' } as ProductLayer) : layer,
  );
}

/** Yalnız dahil katmanlar, ek kalemleri ve aksesuarlar: `not_ordered` -> `ordered`; ileri durum geri alınmaz. */
export function withAllOrdered(order: Order): Order {
  const advance = <T extends { supplyStatus: SupplyStatus }>(row: T): T => (row.supplyStatus === DEFAULT_SUPPLY_STATUS ? { ...row, supplyStatus: 'ordered' } : row);
  const withItems = order.items.some((item) => item.supplyStatus === DEFAULT_SUPPLY_STATUS) ? { ...order, items: order.items.map(advance) } : order;
  return mapLayers(withItems, (layer) => {
    if (!isIncluded(layer)) return layer;
    const selfDue = layer.supplyStatus === DEFAULT_SUPPLY_STATUS;
    const addonsDue = layer.addons.some((addon) => addon.supplyStatus === DEFAULT_SUPPLY_STATUS);
    if (!selfDue && !addonsDue) return layer;
    return { ...advance(layer), addons: layer.addons.map(advance) } as ProductLayer;
  });
}
