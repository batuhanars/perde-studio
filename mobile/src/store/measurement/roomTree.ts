import { isOrderLockedOrCancelled, type Order } from '@shared/domain/order';
import { isEditBlocked } from '../editHoldGate';
import type { Room } from '@shared/domain/types';
import type { MeasurementStore } from './types';

// Web D4a1: ağaç yardımcıları `shared/domain/roomTree.ts`e taşındı; tablet aynı adlarla kullanmaya devam eder.
export {
  moveWindowInRooms,
  removeWindowFromRooms,
  swapSegments,
  updateOrderRooms as updateSelectedOrderRooms,
  updateWindow,
  updateWindowProductLayers,
  updateWindowSegments,
} from '@shared/domain/roomTree';

/**
 * `rooms` alanının TEK hesaplama yeri (Sipariş Akışı Tur 1c-3, contract §6b
 * borç ödemesi). Seçili sipariş yoksa ya da eşleşen sipariş yoksa boş dizi —
 * `MeasurementStore.rooms`in başlangıç değeriyle aynı.
 *
 * Eşleşen sipariş için `order.rooms` referansı OLDUĞU GİBİ döner (yeni
 * bir dizi üretilmez) — `measurementStore.test.ts`teki "rooms her zaman
 * orders[selectedOrderId].rooms ile birebir aynı referans" testi bunu
 * doğruluyor; referans korunmazsa `preserveIdentity`in no-op tespiti bozulur.
 */
export function deriveRooms(orders: Order[], selectedOrderId: string | null): Room[] {
  if (selectedOrderId === null) return [];
  return orders.find((candidate) => candidate.id === selectedOrderId)?.rooms ?? [];
}

/**
 * Seçili siparişin listede olup olmadığını kontrol eder. `orders` dışında
 * BAŞKA alanları da (`selectedWindowId` gibi) aynı `set()` çağrısında
 * değiştiren eylemler (`addWindow`, `removeWindow`) bunu açıkça yapar —
 * yoksa "sipariş yok, oda mutasyonu no-op oldu" ile "gerçekten değişti"
 * ayrımı `orders` referansından okunamaz, `orders` değişmeyen ama
 * `selectedWindowId` yine de güncellenen tutarsız bir duruma düşülür.
 */
export function hasSelectedOrder(state: Pick<MeasurementStore, 'orders' | 'selectedOrderId'>): boolean {
  return state.orders.some((candidate) => candidate.id === state.selectedOrderId);
}

/**
 * Kilit koruması için TEK soru (Siparişi Kilitle contract L-b): `orderId`
 * kilitli bir siparişe mi işaret ediyor? Ölçü/fiyat/not/oda/geçmiş eylemleri
 * seçili siparişi, sipariş düzeyi eylemler hedef siparişi sorar. Bilinmeyen id
 * kilitli sayılmaz (eylem zaten kendi no-op yolundan çıkar).
 */
export function isOrderIdLocked(state: Pick<MeasurementStore, 'orders'>, orderId: string | null): boolean {
  if (orderId === null) return false;
  // Web D1: tutuşu başka istemcide olan sipariş de kilitli gibi davranır (yazma yok).
  // Teslim Revize BE: iptal sipariş de tamamen salt okunur (kilitle aynı yoldan).
  return isEditBlocked(orderId) || isOrderLockedOrCancelled(state.orders.find((candidate) => candidate.id === orderId));
}

/** Seçili sipariş kilitli mi — oda içi ve oda düzeyi eylemlerin erken dönüşü. */
export function isSelectedOrderLocked(state: Pick<MeasurementStore, 'orders' | 'selectedOrderId'>): boolean {
  return isOrderIdLocked(state, state.selectedOrderId);
}

// Web D4b: oda adı üretimi ve ilk odada 'measuring' geçişi shared'a taşındı; tablet aynı adlarla kullanır.
export { markOrderMeasuring, nextRoomName } from '@shared/domain/structureEdits';
