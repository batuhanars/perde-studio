import { isOrderLocked, type Order } from '@shared/domain/order';
import { isEditBlocked } from '../editHoldGate';
import type { Room } from '@shared/domain/types';
import { preserveIdentity } from '../../lib/arrays';
import { nextNumberedName } from '../../lib/numberedName';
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
  return isEditBlocked(orderId) || isOrderLocked(state.orders.find((candidate) => candidate.id === orderId));
}

/** Seçili sipariş kilitli mi — oda içi ve oda düzeyi eylemlerin erken dönüşü. */
export function isSelectedOrderLocked(state: Pick<MeasurementStore, 'orders' | 'selectedOrderId'>): boolean {
  return isOrderIdLocked(state, state.selectedOrderId);
}


/**
 * İlk oda eklenince siparişi `'measuring'`e geçirir (contract §7c: "İlk oda
 * eklendiğinde durum 'measuring' olur"; §7c-2/3: "durum geri dönmez" — bu
 * yüzden yalnız `'draft'`tan çıkışı yazıyor, tersi yok). Zaten `'measuring'`
 * ise dokunmaz; `addRoom` her çağrıldığında çağrılır ama yalnız İLK seferde
 * bir şey değiştirir.
 */
export function markOrderMeasuring(orders: Order[], orderId: string | null): Order[] {
  if (orderId === null) return orders;
  return preserveIdentity(
    orders,
    orders.map((order) => (order.id === orderId && order.status === 'draft' ? { ...order, status: 'measuring' } : order))
  );
}

/**
 * Sıradaki `Oda N` adını üretir (G1b, contract §7b).
 *
 * Numara oda **sayısından** türetilmez — `sortIndex`'teki hatanın aynısına
 * düşer: silme sonrası çakışır (`Oda 1, Oda 2, Oda 3` → sil `Oda 2` →
 * sayıya göre "2 oda var" denip `Oda 3` üretilirse mevcut `Oda 3` ile
 * çakışır). `nextNumberedName`e delege eder (Sipariş Akışı Tur 2, contract
 * §10c/1: "kopyalanmaz — önek alan tek fonksiyona çevrilip `src/lib/`e
 * taşınır") — davranış DEĞİŞMEDİ.
 */
export function nextRoomName(existingNames: readonly string[]): string {
  return nextNumberedName('Oda', existingNames);
}






