/**
 * Sipariş veri modeli (Sipariş Akışı Tur 1c, contract §6). İsterler §3
 * hiyerarşisinin ikinci halkası: Müşteri → **Sipariş** → Oda → Pencere →
 * Ürün katmanı.
 *
 * `customer.ts` gibi bilerek `types.ts`e konmadı — o dosyanın kapsamı Faz
 * 0'ın ölçü tuvaline özgü (`Room` ve aşağısı); müşteri/sipariş Faz 1'in
 * hiyerarşisi, kendi dosyasında yaşıyor.
 */

import { PRODUCT_TYPES } from './product';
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

/**
 * Sipariş numarasının kullanıcıya görünen biçimi — ustanın konuştuğu numara
 * (contract §9-2: "142 numaralı sipariş"). Tek yerde tanımlı: sipariş
 * listesi tablosu bunu kullanır, ikinci bir `#${n}` yazılmaz.
 */
export function formatOrderNumber(number: number): string {
  return `#${number}`;
}

/**
 * ISO tarihi GG.AA.YYYY biçimine çevirir (contract §7b: "Tarih" sütunu ve
 * "Son sipariş GG.AA.YYYY"). `orderDate` her zaman ISO string olarak
 * saklanır (contract §6); ekran kendi başına formatlamaz.
 */
export function formatOrderDate(isoDate: string): string {
  const date = new Date(isoDate);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

/**
 * En son oluşturulan siparişin tarihi (contract §7b başlık satırı: "Son
 * sipariş GG.AA.YYYY"). Sipariş yoksa `null` — çağıran bu durumda satırı hiç
 * ÇİZMEZ (contract §7c-2/4: "hiç sipariş yokken 'Son sipariş …' çizilmez").
 * `orderDate` ISO olduğu için dizge karşılaştırması tarih karşılaştırmasıyla
 * aynı sonucu verir, ekstra `Date` ayrıştırması gerekmez.
 */
export function mostRecentOrderDate(orders: readonly Pick<Order, 'orderDate'>[]): string | null {
  if (orders.length === 0) return null;
  return orders.reduce(
    (latest, order) => (order.orderDate > latest ? order.orderDate : latest),
    orders[0].orderDate
  );
}

/** Durum rozetinin kullanıcıya görünen metni (contract §7b: Tur 1'in tanıdığı iki durum). */
export function orderStatusLabel(status: OrderStatus): string {
  return status === 'draft' ? 'Taslak' : 'Ölçü alınıyor';
}

/**
 * Sipariş listesi tablosundaki özet metni (contract §7b, §7c-2/1) — ELLE
 * YAZILMAZ, saf fonksiyondan türer.
 *
 * - Hiç pencere yoksa `—` (contract §7c-2/2 — §7b'nin "Ölçü alınıyor"unu bu
 *   değiştirdi: durum rozeti zaten `measuring`de aynı metni gösteriyordu).
 * - Aksi halde siparişteki ürün tiplerinin TEKİL listesi + pencere sayısı,
 *   ör. "Tül, Fon, Stor · 8 pencere". Tip sırası `PRODUCT_TYPES`in bildirim
 *   sırası (contract §7c-2/1) — alfabetik değil, eklenme sırası değil,
 *   belirlenimci.
 * - Pencere var ama hiçbirinde ürün katmanı yoksa yalnız pencere sayısı
 *   basılır (ör. "8 pencere") — tip listesi boşsa "· " ayracı da düşer.
 */
export function orderSummary(order: Pick<Order, 'rooms'>): string {
  const windows = order.rooms.flatMap((room) => room.windows);
  if (windows.length === 0) return '—';

  const presentTypes = new Set(windows.flatMap((win) => win.productLayers.map((layer) => layer.type)));
  const typeLabels = PRODUCT_TYPES.filter((definition) => presentTypes.has(definition.type)).map(
    (definition) => definition.label
  );

  const windowCountLabel = `${windows.length} pencere`;
  return typeLabels.length === 0 ? windowCountLabel : `${typeLabels.join(', ')} · ${windowCountLabel}`;
}
