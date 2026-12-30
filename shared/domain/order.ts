/**
 * Sipariş veri modeli (Sipariş Akışı Tur 1c, contract §6). İsterler §3
 * hiyerarşisinin ikinci halkası: Müşteri → **Sipariş** → Oda → Pencere →
 * Ürün katmanı.
 *
 * `customer.ts` gibi bilerek `types.ts`e konmadı — o dosyanın kapsamı Faz
 * 0'ın ölçü tuvaline özgü (`Room` ve aşağısı); müşteri/sipariş Faz 1'in
 * hiyerarşisi, kendi dosyasında yaşıyor.
 */

import type { OrderContract } from './contract';
import { isArchived } from './customer';
import { normalizeOptionalText } from '../lib/text';
import { roomMissing } from './missing';
import { includedLayers } from './product';
import { PRODUCT_TYPES } from './productTypes';
import type { SupplyStatus } from './supplyStatus';
import type { FabricUnit, Room } from './types';

/** Saklanan iki durum (contract §6). "Tamamlandı" ve "Eksik ölçü var" saklanmaz, `orderBadge` türetir. */
export type OrderStatus = 'draft' | 'measuring';

/**
 * Oda dışı sipariş kalemi (Sipariş Özeti Ö2; isterler §5 `siparis_kalemi`):
 * korniş, aksesuar. Katalogla bağlantısı yok, serbest ad. Tutar = miktar ×
 * birim fiyat (ikisi doluysa); iskonto DIŞI. Sırası `Order.items` dizisindeki
 * sıradır (`sort_index` satıra yazılırken indeksten gelir).
 */
export interface OrderItem {
  id: string;
  name: string;
  quantity: number | null;
  unit: FabricUnit;
  unitPrice: number | null;
  /** Ürün durumu (Teslim Revize AK): `not_ordered` doğar. Hediye aksesuar da sayılır. */
  supplyStatus: SupplyStatus;
  /** Sipariş tarihi (Ürün Takibi UT1), yalnız sunucu yazar. */
  supplyOrderedAt: string | null;
}

/**
 * Ödeme türü (Teslim Revize AU): sabit liste, zorunlu değil. Kod İngilizce; arayüz metni `PAYMENT_METHODS`ta, tek yerde.
 * Tür hiçbir tutarı etkilemez (taksit, komisyon, vade yok).
 */
export type PaymentMethod = 'cash' | 'transfer' | 'card';

export const PAYMENT_METHODS: readonly { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Nakit' },
  { value: 'transfer', label: 'Havale/EFT' },
  { value: 'card', label: 'Kredi Kartı' },
];

/** Üç değer dışındaki her şey (bozuk satır, bilinmeyen tür) `null`. */
export function normalizePaymentMethod(value: unknown): PaymentMethod | null {
  return PAYMENT_METHODS.some((method) => method.value === value) ? (value as PaymentMethod) : null;
}

export function paymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((entry) => entry.value === method)?.label ?? '';
}

/**
 * Kaporadan sonra alınan ödeme (Teslim Revize AR): tarih (`YYYY-MM-DD`) + tutar (> 0). Kapora `Order.deposit`te
 * ayrı kalır. `Order.payments` tarihe göre artan, eşit tarihte ekleme sırasıdır.
 */
export interface OrderPayment {
  id: string;
  paidOn: string;
  amount: number;
  /** Ödeme türü (Teslim Revize AU); `null` = türsüz (eski kayıtlar). */
  method: PaymentMethod | null;
}

/** İşin nasıl tamamlandığı: montaj yapıldı ya da montajsız teslim. */
export type CompletionKind = 'installed' | 'delivered';

/**
 * Sipariş (Sipariş Akışı Tur 1c, contract §6; Ölçü Modeli v2 Tur A, §4 —
 * `Order` tek tip). `id` kimlik — RAM'de üretilir, kalıcılık gelince (Faz 1'in
 * başka bir turu) aynı kalır. `number` yalnız GÖRÜNTÜ içindir, kimlik değildir
 * (contract §9-2) — "#143" gibi ustanın konuştuğu numara.
 *
 * `deliveryDate` (`YYYY-MM-DD`, Sipariş Özeti Ö3)/`modelNo`/`note` `null` olabilir: CLAUDE.md kural 1 —
 * boş alan `null`dur, `""` değil. Tur 1'de bu üçü **boş doğar ve
 * düzenlenmez** (contract §6) — F1-4'ün alanları, düzenleme ekranı sonraki
 * tur.
 *
 * Hızlı Ölçü ve mod seçimi kalktığı için (Ölçü Modeli v2, §3a) ayrımlı
 * birleşim de gitti: her sipariş oda listesi taşır, `rooms`a erişmeden önce
 * daraltma gerekmez.
 */
export interface Order {
  id: string;
  customerId: string;
  number: number;
  status: OrderStatus;
  orderDate: string;
  deliveryDate: string | null;
  /** Arayüzde yok (Teslim D-g), veri korunur: sütun, yedek ve eski değerler durur; belgeye basılmaz, aramaya girmez. */
  modelNo: string | null;
  note: string | null;
  /** Arşivlendiği an (ISO), `null` = aktif (Kalıcılık contract §2/K5, §5). Silme değil. */
  archivedAt: string | null;
  /**
   * İskonto (TL, pozitif saklanır); `null` = girilmedi, hesapta 0 (Sipariş Özeti Ö1).
   * Teslim Revize A (A-a): yeni giriş yalnız yüzde; bu alan eski kayıtların tutarıdır.
   * `discount` ve `discountPercent`ten **en fazla biri** dolu olur.
   */
  discount: number | null;
  /** İskonto yüzdesi (0–100); `null` = yüzde girilmedi. Doluysa `discount` yok sayılır (A-b). */
  discountPercent: number | null;
  /**
   * İskonto böleni (Teslim Revize AG): `35.000 / 1,2`; `1`den büyük, `null` = girilmedi. Yeni giriş yalnız bölen;
   * `discount`, `discountPercent`, `discountDivisor`tan **en fazla biri** dolu olur.
   */
  discountDivisor: number | null;
  /**
   * İskonto aksesuar kalemlerini de kapsar mı (Teslim J5). Yeni sipariş `true`;
   * J5'ten önce açılmış siparişler `false` kalır (tutarları değişmez).
   */
  discountIncludesItems: boolean;
  /** Alınan kapora (TL); `null` = girilmedi, hesapta 0. */
  deposit: number | null;
  /** Kaporanın ödeme türü (Teslim Revize AU); kapora boşken (`deposit = null`) her zaman `null`. */
  depositMethod: PaymentMethod | null;
  /** Kaporadan sonraki ödemeler (Teslim Revize AR); tarih artan, eşitse ekleme sırası. Kalan'dan düşer. */
  payments: OrderPayment[];
  /** Ödeme şartları (Teslim Revize P2): siparişe ait serbest metin, sözleşmede basılır; boş = `null`. */
  paymentTerms: string | null;
  /** Kilitlendiği an (ISO), `null` = açık (Siparişi Kilitle contract L-a). Durum `OrderStatus`ta değil, buradan türer. */
  lockedAt: string | null;
  /** İptal anı (ISO), `null` = iptal değil (Teslim Revize BE). Durum `OrderStatus`ta değil, buradan türer; kilidi silmez. */
  cancelledAt: string | null;
  /** Montaj günü (`YYYY-MM-DD`), `null` = belirlenmedi. `deliveryDate`ten bağımsız (MT §2). */
  installationOn: string | null;
  /** Montaj saati (`HH:MM`), isteğe bağlı; gün boşsa boştur (TM1). */
  installationTime: string | null;
  /** Tamamlanma anı (ISO), `null` = tamamlanmadı. Dolu işte `lockedAt` de doludur. */
  completedAt: string | null;
  /** `completedAt` ile birlikte dolu ya da birlikte `null`. */
  completionKind: CompletionKind | null;
  /** Bekletmeye alınma anı (ISO), `null` = bekletilmiyor (BO §1). Onay ve iptal temizler. */
  onHoldAt: string | null;
  /** Bekletme notu; kırpılmış, en çok `HOLD_NOTE_MAX`, yalnız bekleyen işte. Belgeye basılmaz. */
  onHoldNote: string | null;
  /** Kaporanın alındığı gün (`YYYY-MM-DD`); `null` = eski kayıt (iş tarihi sayılır) ya da kapora yok. */
  depositOn: string | null;
  /**
   * Sözleşme kaydı (anlık görüntü + imzalar; Sözleşme + İmza S-f). `null` = imza yok.
   * Kilit açılınca silinir (S-g) ya da "İmzalar Kalsın" ile kalır (P3, `contract.reopenedAt` dolar).
   */
  contract: OrderContract | null;
  /** Oda dışı kalemler (aksesuar); iskonto kapsamı `discountIncludesItems`e bağlı. */
  items: OrderItem[];
  rooms: Room[];
}

/**
 * Arşivlenmemiş siparişler (Kalıcılık contract §5). Selector içinde
 * ÇAĞRILMAZ — bkz. `activeCustomers`. `nextOrderNumber` bunu KULLANMAZ:
 * numara arşivliler dahil sayılır (K4).
 */
export function activeOrders<T extends { archivedAt: string | null }>(orders: readonly T[]): T[] {
  return orders.filter((order) => !isArchived(order));
}

/**
 * Ölçü ekranı route kararı (Kalıcılık contract §6b): route'tan gelen `id`
 * store'a verilmeden önce doğrulanır. `'open'` = sipariş var ve aktif;
 * `'missing'` = böyle bir sipariş yok; `'archived'` = var ama arşivli.
 * İkisi de ekranda `/customers`e yönlendirir.
 */
export function measurementRouteDecision(
  orders: readonly { id: string; archivedAt: string | null }[],
  id: string | undefined
): 'open' | 'missing' | 'archived' {
  const order = orders.find((candidate) => candidate.id === id);
  if (order === undefined) return 'missing';
  return isArchived(order) ? 'archived' : 'open';
}

/**
 * Yeni sipariş kurucusu (Web D2 §3): boş doğar (oda yok), `draft`, kilitsiz, ödemesiz. Tablet `createOrder` ve web
 * paneli aynı kurucuyu kullanır. Saf: kimlik, numara ve tarih çağıran taraftan gelir.
 */
export function newOrder(input: { id: string; customerId: string; number: number; orderDate: string }): Order {
  return {
    id: input.id,
    customerId: input.customerId,
    number: input.number,
    status: 'draft',
    orderDate: input.orderDate,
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
    cancelledAt: null,
    installationOn: null,
    installationTime: null,
    completedAt: null,
    completionKind: null,
    onHoldAt: null,
    onHoldNote: null,
    depositOn: null,
    contract: null,
    items: [],
    rooms: [],
  };
}

/**
 * Sıradaki sipariş numarasını üretir — `Oda N` kuralının aynısı
 * (`measurementStore.ts`teki `nextRoomName`, FAZ0 §7b, contract §6: "sayıdan
 * değil, var olan en büyük numaradan türetilir"). Araya silinmiş bir
 * sipariş olsa bile boşluk doldurulmaz: numara asla tekrar kullanılmaz.
 * `floor` (Teslim D-b): silinmiş siparişler dahil görülmüş en büyük numara;
 * canlı siparişlerden küçük kalsa da sonuç `floor`un üstüne çıkar.
 * Saf fonksiyon — sipariş nesnesinin tamamına değil yalnız `number`
 * alanına ihtiyacı var.
 */
export function nextOrderNumber(existingOrders: readonly Pick<Order, 'number'>[], floor = 0): number {
  let highest = floor;
  for (const order of existingOrders) {
    if (order.number > highest) highest = order.number;
  }
  return highest + 1;
}

/**
 * Siparişin müşterisinin siparişleri içindeki sırası, 1'den (Teslim Revize Q3): aynı `customerId`,
 * `number`a göre artan, arşivliler dahil. Yalnız belge dosya adı için (`pdfFileName`). Sipariş silinirse
 * sıra kayabilir. Sipariş listede yoksa 1.
 */
export function customerOrderSequence(orders: readonly Pick<Order, 'id' | 'customerId' | 'number'>[], order: Pick<Order, 'id' | 'customerId' | 'number'>): number {
  let before = 0;
  for (const other of orders) {
    if (other.id !== order.id && other.customerId === order.customerId && other.number < order.number) before += 1;
  }
  return before + 1;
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

/** ISO anı `GG.AA.YYYY SS:DD` biçimine çevirir (yerel saat; imza zamanı etiketleri). */
export function formatOrderDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${formatOrderDate(isoDate)} ${hours}:${minutes}`;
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

/** Müşteri kartı sayaçları: sipariş sayısı ve en son sipariş tarihi (Arama Hızı H2-d). */
export interface CustomerOrderStats {
  orderCount: number;
  lastOrderDate: string | null;
}

/**
 * Müşteri başına sayaçları TEK geçişte kurar (kart başına `orders.filter` yerine).
 * Sipariş olmayan müşteri haritada yoktur; okuyan `{ 0, null }` varsayar.
 * `lastOrderDate` kuralı `mostRecentOrderDate`inkiyle aynı: en büyük `orderDate`.
 */
export function orderStatsByCustomer(
  orders: readonly Pick<Order, 'customerId' | 'orderDate'>[]
): Map<string, CustomerOrderStats> {
  const stats = new Map<string, CustomerOrderStats>();
  for (const order of orders) {
    const current = stats.get(order.customerId);
    if (current === undefined) {
      stats.set(order.customerId, { orderCount: 1, lastOrderDate: order.orderDate });
    } else {
      current.orderCount += 1;
      if (current.lastOrderDate === null || order.orderDate > current.lastOrderDate) {
        current.lastOrderDate = order.orderDate;
      }
    }
  }
  return stats;
}

/** Rozet görünüm türü (Rozet Rail R1): her durumun bir görünümü var. */
export type OrderBadgeTone = 'completed' | 'approved' | 'onHold' | 'missing' | 'measuring' | 'draft' | 'cancelled';

export interface OrderBadge {
  label: string;
  tone: OrderBadgeTone;
}

/**
 * Sipariş durum rozeti (Rozet Rail R1) — metin ve görünüm TEK yerden. Öncelik
 * yukarıdan aşağı, ilk tutan kazanır: iptal → "İptal" (Teslim Revize BE; kilitli de olsa); tamamlanmış →
 * "Tamamlandı"; kilitli → "Onaylandı"; bekletiliyorsa → "Beklemede" (BO §1); kilitsiz ve eksik ölçü > 0 → "Eksik ölçü var" (`roomMissing` toplamı, eksik ölçü
 * şeridiyle aynı sayı); `measuring` → "Ölçü alınıyor"; `draft` → "Taslak".
 * Fiyat eksikliği rozeti etkilemez (rozet ölçü durumudur).
 */
export function orderBadge(
  order: Pick<Order, 'status' | 'lockedAt' | 'completedAt' | 'rooms'> & Partial<Pick<Order, 'cancelledAt' | 'onHoldAt'>>,
): OrderBadge {
  if (isOrderCancelled(order)) return { label: 'İptal', tone: 'cancelled' };
  if (isOrderCompleted(order)) return { label: 'Tamamlandı', tone: 'completed' };
  if (isOrderLocked(order)) return { label: 'Onaylandı', tone: 'approved' };
  if (isOrderOnHold(order)) return { label: ON_HOLD_LABEL, tone: 'onHold' };
  const missing = order.rooms.reduce((sum, room) => sum + roomMissing(room).measurements, 0);
  if (missing > 0) return { label: 'Eksik ölçü var', tone: 'missing' };
  return order.status === 'draft'
    ? { label: 'Taslak', tone: 'draft' }
    : { label: 'Ölçü alınıyor', tone: 'measuring' };
}

/**
 * Ölçü ekranı üst çubuğunun alt satırı: "Sipariş #N · <durum> · <oda adı>".
 * Durum metni rozetle aynı (`orderBadge`: kilitliyse "Onaylandı", eksik ölçüde "Eksik ölçü var"); sipariş
 * yoksa yalnız "Ölçü alınıyor", oda seçili değilse oda adı eki düşer.
 */
export function measurementSubtitle(order: Order | null, roomName: string | null): string {
  if (order === null) return 'Ölçü alınıyor';
  const base = `İş ${formatOrderNumber(order.number)} · ${orderBadge(order).label}`;
  return roomName === null ? base : `${base} · ${roomName}`;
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

  const presentTypes = new Set(windows.flatMap((win) => includedLayers(win.productLayers).map((layer) => layer.type)));
  const typeLabels = PRODUCT_TYPES.filter((definition) => presentTypes.has(definition.type)).map(
    (definition) => definition.label
  );

  const windowCountLabel = `${windows.length} pencere`;
  return typeLabels.length === 0 ? windowCountLabel : `${typeLabels.join(', ')} · ${windowCountLabel}`;
}

/** Sipariş kilitli mi (contract L-a): `lockedAt` doluysa. Tek kaynak. */
export function isOrderLocked(order: Pick<Order, 'lockedAt'> | undefined | null): boolean {
  return order !== undefined && order !== null && order.lockedAt !== null;
}

/** Sipariş iptal edildi mi (Teslim Revize BE): `cancelledAt` doluysa. Tek kaynak. */
export function isOrderCancelled(order: Partial<Pick<Order, 'cancelledAt'>> | undefined | null): boolean {
  return order !== undefined && order !== null && order.cancelledAt !== undefined && order.cancelledAt !== null;
}

/** İş tamamlandı mı (MT §2): `completedAt` doluysa. Tek kaynak. */
export function isOrderCompleted(order: Partial<Pick<Order, 'completedAt'>> | undefined | null): boolean {
  return order !== undefined && order !== null && (order.completedAt ?? null) !== null;
}

/**
 * Devam eden iş: tamamlanmamış ve iptal değil; onaylanmış iş de devam eder. Müşteri kartındaki "+N açık" ve "Açık"
 * çipi bunu sayar. İçerik düzenlenebilir mi sorusu BU DEĞİL, `isOrderLockedOrCancelled`dır.
 */
export function isOrderOpen(order: Pick<Order, 'completedAt'> & Partial<Pick<Order, 'cancelledAt'>>): boolean {
  return !isOrderCompleted(order) && !isOrderCancelled(order);
}

/** Tutuş (düzenleme kilidi) gerektirmeyen sipariş: kilitli ya da iptal; ikisi de yazılamaz durumda. */
export function isOrderLockedOrCancelled(order: Partial<Pick<Order, 'lockedAt' | 'cancelledAt'>> | undefined | null): boolean {
  return order !== undefined && order !== null && ((order.lockedAt ?? null) !== null || isOrderCancelled(order));
}

/** İptal sipariş şeridi metni: "Sipariş iptal edildi · GG.AA.YYYY". İptal değilse `null`. */
export function cancelledLabel(order: Partial<Pick<Order, 'cancelledAt'>>): string | null {
  return order.cancelledAt === undefined || order.cancelledAt === null ? null : `İş iptal edildi · ${formatOrderDate(order.cancelledAt)}`;
}

/**
 * İptal (Teslim Revize BE; tablet ve web paneli aynı fonksiyon). Zaten iptalse aynı nesne döner. Kilit, sözleşme ve
 * imzalar OLDUĞU GİBİ kalır; yalnız `cancelledAt` yazılır.
 */
export function cancelledOrder(order: Order, at: string): Order {
  return order.cancelledAt !== null ? order : { ...order, cancelledAt: at, onHoldAt: null, onHoldNote: null };
}

/**
 * İptali geri alır: kilitliyse eski durumuna ("Onaylandı" ya da "Tamamlandı") döner (kilit, sözleşme, imza yerinde); kilitli değilse durum
 * `measuring` ("Ölçü alınıyor"; eksik ölçü varsa rozet zaten "Eksik ölçü var" der). İptal değilse aynı nesne döner.
 */
export function uncancelledOrder(order: Order): Order {
  if (order.cancelledAt === null) return order;
  return { ...order, cancelledAt: null, status: order.lockedAt === null ? 'measuring' : order.status };
}

export const ON_HOLD_LABEL = 'Beklemede';
export const HOLD_NOTE_MAX = 200;
export const HOLD_NOTE_PLACEHOLDER = 'Müşteri mağazaya gelecek';

type HoldState = Partial<Pick<Order, 'onHoldAt' | 'lockedAt' | 'completedAt' | 'cancelledAt'>>;

/** İş beklemede mi (BO §1): bekletilmiş ve onaylanmamış, tamamlanmamış, iptal olmayan. Tek kaynak. */
export function isOrderOnHold(order: HoldState): boolean {
  return (order.onHoldAt ?? null) !== null && (order.lockedAt ?? null) === null && !isOrderCompleted(order) && !isOrderCancelled(order);
}

/** Kırpılır, boş → `null`, en çok `HOLD_NOTE_MAX` karakter. */
export function normalizeHoldNote(note: string | null): string | null {
  const trimmed = Array.from((note ?? '').trim()).slice(0, HOLD_NOTE_MAX).join('').trim();
  return trimmed === '' ? null : trimmed;
}

/** "Beklemeye Al". Onaylı, tamamlanmış, iptal ya da zaten bekleyen işte aynı nesne. */
export function heldOrder(order: Order, at: string, note: string | null): Order {
  if (order.lockedAt !== null || order.cancelledAt !== null || order.completedAt !== null || order.onHoldAt !== null) return order;
  return { ...order, onHoldAt: at, onHoldNote: normalizeHoldNote(note) };
}

/** Bekleyen işin notunu değiştirir. */
export function holdNoteSet(order: Order, note: string | null): Order {
  const next = normalizeHoldNote(note);
  return !isOrderOnHold(order) || next === order.onHoldNote ? order : { ...order, onHoldNote: next };
}

/** "Devam Et": bekletme ve notu kalkar. */
export function resumedOrder(order: Order): Order {
  return order.onHoldAt === null ? order : { ...order, onHoldAt: null, onHoldNote: null };
}

/** İş şeridi metni: onaylandı ya da tamamlandı, tarihiyle. Onaylanmamış işte `null`. */
export function lockedLabel(order: Pick<Order, 'lockedAt' | 'completedAt' | 'completionKind'>): string | null {
  if (order.completedAt !== null) {
    const label = order.completionKind === 'delivered' ? 'Montajsız teslim edildi' : 'İş tamamlandı';
    return `${label} · ${formatOrderDate(order.completedAt)}`;
  }
  return order.lockedAt === null ? null : `Sipariş onaylandı · ${formatOrderDate(order.lockedAt)}`;
}

/**
 * İşi tamamlama (tablet `lockOrder` ve web paneli aynı fonksiyonu kullanır). Zaten tamamlanmışsa aynı nesne döner
 * (tarih değişmez). Yalnız `lockedAt` değişir; sözleşmeye ve `reopenedAt`e dokunmaz.
 */
export function lockedOrder(order: Order, at: string): Order {
  return order.lockedAt === null ? { ...order, lockedAt: at, onHoldAt: null, onHoldNote: null } : order;
}

/** İşi tamamlar; kilitli değilse aynı anda kilitler. Zaten tamamlanmışsa aynı nesne döner. */
export function completedOrder(order: Order, at: string, kind: CompletionKind): Order {
  if (order.completedAt !== null) return order;
  return { ...order, lockedAt: order.lockedAt ?? at, completedAt: at, completionKind: kind, onHoldAt: null, onHoldNote: null };
}

/** "Tamamlandıyı Geri Al": iş onaylanmış duruma döner; kilit, sözleşme ve montaj günü kalır. */
export function reopenedCompletion(order: Order): Order {
  return order.completedAt === null ? order : { ...order, completedAt: null, completionKind: null };
}

/**
 * Montaj gününü ve saatini yazar; gün `null` ise ikisi de boşalır. Bozuk tarih ya da saat, ya da değişiklik yoksa:
 * aynı nesne.
 */
export function installationSet(order: Order, day: string | null, time: string | null): Order {
  const at = day === null ? null : time;
  if (day !== null && !CALENDAR_DAY.test(day)) return order;
  if (at !== null && !CLOCK_TIME.test(at)) return order;
  return day === order.installationOn && at === order.installationTime
    ? order
    : { ...order, installationOn: day, installationTime: at };
}

/**
 * Kilit açma (Sipariş Kilit L-d; tablet `unlockOrder` ve web paneli aynı fonksiyonu kullanır). Kilitli değilse aynı
 * nesne döner. Tamamlanma da kalkar (MT §2). Varsayılan: kilit kalkar, sözleşme kaydı (görüntü + imzalar) silinir. `keepContract` ve sözleşme
 * varsa: kilit kalkar, sözleşme olduğu gibi kalır ve `reopenedAt` o anı (`at`) alır.
 */
export function unlockedOrder(order: Order, options?: { keepContract?: boolean; at?: string }): Order {
  if (order.lockedAt === null) return order;
  const unlocked = { ...order, lockedAt: null, completedAt: null, completionKind: null };
  if (options?.keepContract === true && order.contract !== null) {
    const reopenedAt = options.at ?? new Date().toISOString();
    return { ...unlocked, contract: { ...order.contract, reopenedAt } };
  }
  return { ...unlocked, contract: null };
}

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Sipariş başlığı düzenlemesi (Web D2 §4d): teslim tarihi (`YYYY-MM-DD` ya da boş = `null`) ve not (kırpılır, boş =
 * `null`). Tabletteki kurallar: teslim tarihi kilitliyken de yazılır, not kilitliyken yazılmaz (`setOrderNote` no-op).
 * Bozuk tarih yok sayılır (değişmez).
 */
export function editedOrderHeader(order: Order, edit: { deliveryDate: string | null; note: string | null }): Order {
  const deliveryDate = edit.deliveryDate === null || CALENDAR_DAY.test(edit.deliveryDate) ? edit.deliveryDate : order.deliveryDate;
  const note = order.lockedAt === null ? normalizeOptionalText(edit.note ?? '') : order.note;
  if (deliveryDate === order.deliveryDate && note === order.note) return order;
  return { ...order, deliveryDate, note };
}
