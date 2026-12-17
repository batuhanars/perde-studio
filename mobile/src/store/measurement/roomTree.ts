import { followVariantQuantities } from '@shared/domain/layerAddons';
import { isOrderLocked, type Order } from '@shared/domain/order';
import { isEditBlocked } from '../editHoldGate';
import type { ProductLayer, Room, Window, WidthSegment } from '@shared/domain/types';
import { preserveIdentity, reindex } from '../../lib/arrays';
import { nextNumberedName } from '../../lib/numberedName';
import type { MeasurementStore } from './types';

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
 * Seçili siparişin `rooms`unu `updater`la değiştirir, güncellenmiş `orders`
 * dizisini döner (Tur 1c-3, contract §6b). Oda/pencere mutasyonu yapan HER
 * eylem doğrudan `orders`ı değiştiriyor — `rooms` bundan `deriveRooms`
 * ile türetiliyor, ayrı bir yazım yolu yok (Tur 1c-1'in `syncOrderRooms`u
 * burada bitiyor).
 *
 * `orderId` `null` ise (savunma: oda mutasyonu seçili sipariş olmadan
 * tetiklenmemeli, ama çağıranlar zaten `addRoom` gibi giriş noktalarında
 * bunu koruyor) `orders` olduğu gibi döner. `preserveIdentity` iki katmanda
 * da çalışıyor: `updater` no-op dönerse (`rooms === order.rooms`) o sipariş
 * de, dizinin tamamı da aynı referansı korur — `mutate()`in no-op tespiti
 * (`nextOrders === state.orders`) bu sayede doğru çalışmaya devam ediyor.
 */
export function updateSelectedOrderRooms(
  orders: Order[],
  orderId: string | null,
  updater: (rooms: Room[]) => Room[]
): Order[] {
  if (orderId === null) return orders;
  return preserveIdentity(
    orders,
    orders.map((order) => {
      if (order.id !== orderId) return order;
      // Tür farkı kalemi katmanın miktarını izler (Revize AN/5): miktar yazan her yol buradan geçer.
      const rooms = preserveIdentity(order.rooms, followVariantQuantities(order.rooms, updater(order.rooms)));
      return rooms === order.rooms ? order : { ...order, rooms };
    })
  );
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

/**
 * Bir pencerenin genişlik parçalarını günceller — odalar arasında pencereyi
 * id'ye göre bulup (hangi odada olduğunu bilmeye gerek yok) yalnız onun
 * `widthSegments`'ini `updater` ile değiştirir. `setSegmentWidth`,
 * `addSegment`, `removeSegment`, `moveSegmentUp/Down` hepsi bunu kullanır —
 * "odalar içinde pencereyi bul, değiştir" mantığı tek yerde. Eşleşen
 * pencere yoksa odalar aynen döner (sessizce hiçbir şey yapmaz).
 *
 * Ürünler parçaya bağlı değil (Ölçü Modeli v2 §2a/8): parça silmek, eklemek
 * ya da taşımak ürün katmanlarına dokunmaz.
 */
export function updateWindowSegments(
  rooms: Room[],
  windowId: string,
  updater: (segments: WidthSegment[]) => WidthSegment[]
): Room[] {
  return preserveIdentity(rooms, rooms.map((room) => {
    const windowIndex = room.windows.findIndex((win) => win.id === windowId);
    if (windowIndex === -1) return room;

    const targetWindow = room.windows[windowIndex];
    const widthSegments = preserveIdentity(targetWindow.widthSegments, updater(targetWindow.widthSegments));

    // Hiçbiri değişmediyse odayı olduğu gibi geri ver — yoksa hiçbir şey
    // yapmayan bir eylem (ör. ilk parçayı yukarı taşıma denemesi) yeni
    // referans üretir ve geçmiş yığınına boş bir adım yazılır (G8).
    if (widthSegments === targetWindow.widthSegments) return room;

    const updatedWindow: Window = { ...targetWindow, widthSegments };
    const windows = [...room.windows];
    windows[windowIndex] = updatedWindow;
    return { ...room, windows };
  }));
}

/**
 * Bir pencerenin ürün katmanlarını günceller. Parça listesine dokunmadığı için
 * eşitleme gerekmez — `updateWindowSegments`in ikizi, yükseklik tarafındaki
 * `updateWindow` ile aynı desen.
 */
export function updateWindowProductLayers(
  rooms: Room[],
  windowId: string,
  updater: (layers: ProductLayer[]) => ProductLayer[]
): Room[] {
  return preserveIdentity(rooms, rooms.map((room) => {
    const windowIndex = room.windows.findIndex((win) => win.id === windowId);
    if (windowIndex === -1) return room;

    const targetWindow = room.windows[windowIndex];
    const next = preserveIdentity(targetWindow.productLayers, updater(targetWindow.productLayers));
    if (next === targetWindow.productLayers) return room;

    const updatedWindow: Window = { ...targetWindow, productLayers: next };
    const windows = [...room.windows];
    windows[windowIndex] = updatedWindow;
    return { ...room, windows };
  }));
}

/**
 * Bir pencereyi odalar arasında id'ye göre bulup siler (G10c, contract §7m —
 * `updateWindowSegments`teki "hangi odada olduğunu bilmeye gerek yok" deseni).
 * Pencereyle birlikte içindeki genişlik parçaları, yükseklikler ve ürün
 * katmanları da gider — hepsi zaten pencerenin kendi alt ağacında,
 * ayrı bir eşitleme gerekmez (parça silmedeki yetim nokta riski burada yok).
 * Silinen pencerenin sıradaki kardeşleri `reindex` ile yeniden numaralanır.
 */
export function removeWindowFromRooms(rooms: Room[], windowId: string): Room[] {
  return preserveIdentity(rooms, rooms.map((room) => {
    if (!room.windows.some((win) => win.id === windowId)) return room;
    const windows = reindex(room.windows.filter((win) => win.id !== windowId));
    return { ...room, windows };
  }));
}

/**
 * Bir pencerenin `canvasPosition`ını yazar (G10f, contract §7m). Aynı
 * konuma "taşımak" burada elenir — `preserveIdentity` bunu no-op olarak
 * görsün diye referans değişmeden döner, `mutate()` de geçmişe yazmaz.
 */
export function moveWindowInRooms(rooms: Room[], windowId: string, position: Window['canvasPosition']): Room[] {
  return preserveIdentity(rooms, rooms.map((room) => {
    const windowIndex = room.windows.findIndex((win) => win.id === windowId);
    if (windowIndex === -1) return room;

    const targetWindow = room.windows[windowIndex];
    if (targetWindow.canvasPosition.x === position.x && targetWindow.canvasPosition.y === position.y) {
      return room;
    }

    const windows = [...room.windows];
    windows[windowIndex] = { ...targetWindow, canvasPosition: position };
    return { ...room, windows };
  }));
}

/**
 * Pencerenin kendi alanlarını (yükseklikler) günceller — `updateWindowSegments`in
 * pencere-düzeyi ikizi. `updater` aynı pencere nesnesini dönerse oda olduğu
 * gibi kalır, geçmişe adım yazılmaz.
 */
export function updateWindow(rooms: Room[], windowId: string, updater: (win: Window) => Window): Room[] {
  return preserveIdentity(rooms, rooms.map((room) => {
    const windowIndex = room.windows.findIndex((win) => win.id === windowId);
    if (windowIndex === -1) return room;

    const targetWindow = room.windows[windowIndex];
    const updatedWindow = updater(targetWindow);
    if (updatedWindow === targetWindow) return room;

    const windows = [...room.windows];
    windows[windowIndex] = updatedWindow;
    return { ...room, windows };
  }));
}

/**
 * İki komşu parçanın dizideki yerini değiştirir, ardından yeniden numaralar.
 * Hedef indeks dizi sınırlarının dışındaysa (ilk parçayı yukarı, son
 * parçayı aşağı taşıma denemesi) diziyi olduğu gibi döner — çağıran taraf
 * (`moveSegmentUp`/`Down`) zaten bu sınırı kontrol eder, burada ikinci bir
 * güvenlik katmanı.
 */
export function swapSegments(segments: WidthSegment[], index: number, otherIndex: number): WidthSegment[] {
  if (otherIndex < 0 || otherIndex >= segments.length) return segments;
  const next = [...segments];
  const temp = next[index];
  next[index] = next[otherIndex];
  next[otherIndex] = temp;
  return reindex(next);
}
