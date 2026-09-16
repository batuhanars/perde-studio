/**
 * Sipariş veri modeli (Sipariş Akışı Tur 1c, contract §6). İsterler §3
 * hiyerarşisinin ikinci halkası: Müşteri → **Sipariş** → Oda → Pencere →
 * Ürün katmanı.
 *
 * `customer.ts` gibi bilerek `types.ts`e konmadı — o dosyanın kapsamı Faz
 * 0'ın ölçü tuvaline özgü (`Room` ve aşağısı); müşteri/sipariş Faz 1'in
 * hiyerarşisi, kendi dosyasında yaşıyor.
 */

import type { Room } from './types';

/** F1-3: Tur 1'de her sipariş `'detailed'` doğar, mod seçimi Tur 2'nin işi. */
export type OrderMode = 'detailed' | 'quick';

/** Tur 1'in tanıdığı iki durum (contract §6). "Tamamlandı" ve "Eksik ölçü var" bu turda yok. */
export type OrderStatus = 'draft' | 'measuring';

/**
 * Sipariş (F1-3, F1-4, F1-5). `id` kimlik — RAM'de üretilir, kalıcılık
 * gelince (Faz 1'in başka bir turu) aynı kalır. `number` yalnız GÖRÜNTÜ
 * içindir, kimlik değildir (contract §9-2) — "#143" gibi ustanın konuştuğu
 * numara.
 *
 * `deliveryDate`/`modelNo`/`note` `null` olabilir: CLAUDE.md kural 1 —
 * boş alan `null`dur, `""` değil. Tur 1'de bu üçü **boş doğar ve
 * düzenlenmez** (contract §6) — F1-4'ün alanları, düzenleme ekranı sonraki
 * tur.
 */
export interface Order {
  id: string;
  customerId: string;
  number: number;
  mode: OrderMode;
  status: OrderStatus;
  orderDate: string;
  deliveryDate: string | null;
  modelNo: string | null;
  note: string | null;
  rooms: Room[];
}

/**
 * Sıradaki sipariş numarasını üretir — `Oda N` kuralının aynısı
 * (`measurementStore.ts`teki `nextRoomName`, FAZ0 §7b, contract §6: "sayıdan
 * değil, var olan en büyük numaradan türetilir"). Araya silinmiş bir
 * sipariş olsa bile boşluk doldurulmaz: numara asla tekrar kullanılmaz.
 * Saf fonksiyon — sipariş nesnesinin tamamına değil yalnız `number`
 * alanına ihtiyacı var.
 */
export function nextOrderNumber(existingOrders: readonly Pick<Order, 'number'>[]): number {
  let highest = 0;
  for (const order of existingOrders) {
    if (order.number > highest) highest = order.number;
  }
  return highest + 1;
}

/**
 * Ölçü ekranı yalnız bir sipariş seçiliyken açılabilir (contract §8: "Ölçü
 * ekranına yalnız bir siparişten girilir; seçili sipariş yokken ekran
 * açılmaz"). Saf ve testli — asıl navigasyon koruması (route guard/redirect)
 * Tur 1c-3'ün işi, burada yalnızca kuralın kendisi tek yerde tanımlanıyor ki
 * 1c-3 bunu kafadan tekrar yazmasın.
 */
export function canOpenMeasurementScreen(selectedOrderId: string | null): boolean {
  return selectedOrderId !== null;
}
