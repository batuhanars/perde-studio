/**
 * Sipariş veri modeli (Sipariş Akışı Tur 1c, contract §6). İsterler §3
 * hiyerarşisinin ikinci halkası: Müşteri → **Sipariş** → Oda → Pencere →
 * Ürün katmanı.
 *
 * `customer.ts` gibi bilerek `types.ts`e konmadı — o dosyanın kapsamı Faz
 * 0'ın ölçü tuvaline özgü (`Room` ve aşağısı); müşteri/sipariş Faz 1'in
 * hiyerarşisi, kendi dosyasında yaşıyor.
 */

import { paneCount } from './quickMeasurement';
import { PRODUCT_TYPES } from './product';
import type { Measurement, Room } from './types';

/** F1-3: sipariş oluşturulurken bir kez seçilir, değişmez (contract §10a). */
export type OrderMode = 'detailed' | 'quick';

/** Tur 1'in tanıdığı iki durum (contract §6). "Tamamlandı" ve "Eksik ölçü var" bu turda yok. */
export type OrderStatus = 'draft' | 'measuring';

/**
 * Moddan bağımsız sipariş alanları (Sipariş Akışı Tur 2, contract §10b).
 * `id` kimlik — RAM'de üretilir, kalıcılık gelince (Faz 1'in başka bir
 * turu) aynı kalır. `number` yalnız GÖRÜNTÜ içindir, kimlik değildir
 * (contract §9-2) — "#143" gibi ustanın konuştuğu numara.
 *
 * `deliveryDate`/`modelNo`/`note` `null` olabilir: CLAUDE.md kural 1 —
 * boş alan `null`dur, `""` değil. Tur 1'de bu üçü **boş doğar ve
 * düzenlenmez** (contract §6) — F1-4'ün alanları, düzenleme ekranı sonraki
 * tur.
 */
export interface OrderBase {
  id: string;
  customerId: string;
  number: number;
  status: OrderStatus;
  orderDate: string;
  deliveryDate: string | null;
  modelNo: string | null;
  note: string | null;
}

/** Oda oda gezilen, Faz 0'ın çizim tuvaline bağlı sipariş (F1-3, F1-4, F1-5). */
export interface DetailedOrder extends OrderBase {
  mode: 'detailed';
  rooms: Room[];
}

/**
 * Hızlı Ölçü grubu — kağıt 1'in "üst taraf" / "alt taraf"ı (contract §10b).
 * `commonHeight` GRUP başına tek yükseklik (tasarım-prompt Düzeltme 2).
 */
export interface QuickGroup {
  id: string;
  sortIndex: number;
  /** "Grup N" doğar (`nextGroupName`), usta değiştirir ("Üst Taraf"). */
  name: string;
  commonHeight: Measurement;
  panes: QuickPane[];
}

/** Hızlı Ölçü gözü — tek bir genişlik. `width: null` = "?" (F0-6 ile aynı kural). */
export interface QuickPane {
  id: string;
  sortIndex: number;
  width: Measurement;
}

/** Çizimsiz, grup/göz listesi tutan sipariş (F1-3, contract §10). */
export interface QuickOrder extends OrderBase {
  mode: 'quick';
  groups: QuickGroup[];
}

/**
 * Ayrımlı birleşim (MİMARİ, KİLİTLİ — contract §10b). Sipariş modu bir kez
 * seçilir ve değişmez; "odası olan hızlı sipariş" gibi tutarsız bir durum
 * bu birleşimde **yazılamaz**. `rooms`a erişmeden önce `order.mode` daralt-
 * ması TypeScript tarafından zorunlu kılınır — düz bir `Order`a hem
 * `rooms` hem `groups` eklemenin (her siparişin iki dizi taşıyıp hangisinin
 * gerçek olduğunu her okuyan yerin yeniden kontrol etmesi) yerine bu tercih
 * edildi, bedeli `rooms`a dokunan mevcut yerlerin (`updateSelectedOrderRooms`,
 * `deriveRooms`, `orderSummary`, `OrderTable`, …) daraltma alması — bir kez
 * ödenir, düz modelinki her yeni ekranda yeniden ödenirdi.
 */
export type Order = DetailedOrder | QuickOrder;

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
 * Ölçü ekranı yalnız **detaylı** bir sipariş seçiliyken açılabilir (contract
 * §8: "seçili sipariş yokken ekran açılmaz"; §10d Tur 2'de genişledi: "ya da
 * detaylı değilse" — Hızlı Ölçü kendi ekranında açılır, `/measurement`
 * değil). Saf ve testli — asıl navigasyon koruması (route guard/redirect)
 * ekranın işi, burada yalnızca kuralın kendisi tek yerde tanımlanıyor ki
 * kafadan tekrar yazılmasın.
 *
 * Girdi `Pick<Order, 'mode'>` — çağıran taraf `.find()`in dönebileceği
 * `undefined`'ı da doğrudan geçebilir, ekstra bir `?? null` gerekmez.
 */
export function canOpenMeasurementScreen(order: Pick<Order, 'mode'> | null | undefined): boolean {
  return order?.mode === 'detailed';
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
 * Sipariş listesi tablosundaki özet metni (contract §7b, §7c-2/1, §10c/8) —
 * ELLE YAZILMAZ, saf fonksiyondan türer, **moda göre dallanır** (Tur 2:
 * "tek fonksiyon `mode`a göre dallanır; iki ayrı özet fonksiyonu yazılmaz").
 *
 * **Detaylı** (davranış Tur 1'den beri DEĞİŞMEDİ):
 * - Hiç pencere yoksa `—` (contract §7c-2/2 — §7b'nin "Ölçü alınıyor"unu bu
 *   değiştirdi: durum rozeti zaten `measuring`de aynı metni gösteriyordu).
 * - Aksi halde siparişteki ürün tiplerinin TEKİL listesi + pencere sayısı,
 *   ör. "Tül, Fon, Stor · 8 pencere". Tip sırası `PRODUCT_TYPES`in bildirim
 *   sırası (contract §7c-2/1) — alfabetik değil, eklenme sırası değil,
 *   belirlenimci.
 * - Pencere var ama hiçbirinde ürün katmanı yoksa yalnız pencere sayısı
 *   basılır (ör. "8 pencere") — tip listesi boşsa "· " ayracı da düşer.
 *
 * **Hızlı** (§10c/8): göz yoksa `—` (detaylının boş hâliyle aynı ton),
 * varsa `"N göz"`. Göz sayısı `paneCount` ile hesaplanır — ikinci bir sayma
 * döngüsü yazılmaz (DRY, `quickMeasurement.ts`teki "Otomatik Hesap"
 * panelinin "Göz adedi"yle AYNI fonksiyon).
 */
export function orderSummary(
  order: Pick<DetailedOrder, 'mode' | 'rooms'> | Pick<QuickOrder, 'mode' | 'groups'>
): string {
  if (order.mode === 'quick') {
    const count = paneCount(order.groups);
    return count === 0 ? '—' : `${count} göz`;
  }

  const windows = order.rooms.flatMap((room) => room.windows);
  if (windows.length === 0) return '—';

  const presentTypes = new Set(windows.flatMap((win) => win.productLayers.map((layer) => layer.type)));
  const typeLabels = PRODUCT_TYPES.filter((definition) => presentTypes.has(definition.type)).map(
    (definition) => definition.label
  );

  const windowCountLabel = `${windows.length} pencere`;
  return typeLabels.length === 0 ? windowCountLabel : `${typeLabels.join(', ')} · ${windowCountLabel}`;
}
