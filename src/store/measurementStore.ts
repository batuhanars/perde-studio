import { Keyboard } from 'react-native';
import { create } from 'zustand';

import { nextOrderNumber, type Order } from '../domain/order';
import {
  availableFonSides,
  createFon,
  createMechanical,
  createTul,
  attachMechanicalsToFirstGlass,
  emptyGlassIds,
  hasTul,
  isMechanicalLayer,
  nextMechanicalSegmentId,
  relocateMechanicals,
} from '../domain/product';
import type {
  CanvasPosition,
  CurtainSide,
  ProductLayer,
  Measurement,
  MechanicalProductType,
  NoteTarget,
  Room,
  SegmentKind,
  Window,
  WidthSegment,
} from '../domain/types';
import { createSegment, createWindow } from '../domain/window';
import { windowWidthUnits } from '../theme/windowWidth';
import { preserveIdentity, reindex } from '../lib/arrays';
import { newId } from '../lib/id';
import { nextNumberedName } from '../lib/numberedName';
import { normalizeRoomName } from '../lib/roomName';
import { normalizeOptionalText } from '../lib/text';

/**
 * Ölçü Ekranı'nın tek domain deposu (contract §1: Zustand, `useState` değil).
 * Ekran ve component dosyaları domain verisini burada tutar; kendi state'lerini
 * yalnız geçici UI durumu (metin girişi taslağı vb.) için kullanabilir.
 */
/**
 * Geri alma için tutulan anlık görüntü — **oda başına** (G10b, contract §7m,
 * §7k'yi ezer). Sahibi 2026-09-14: "oda ekleme çıkarmayı etkilemesin, oda
 * içindeki pencere, perde, ölçüler etkilensin, tamamen tuval özelinde
 * çalışsın."
 *
 * Anlık görüntü tek bir odanın `Room` nesnesi + o andaki `selectedWindowId`.
 * Seçim de saklanıyor çünkü "pencereyi sil"i geri almak (G10c) o pencereyi
 * yeniden SEÇMELİ — yoksa usta geri aldığı şeyi ekranda bulamaz.
 *
 * **Oda düzeyi eylemler bu yapıya hiç girmez** (`addRoom`, `removeRoom`,
 * `renameRoom`, `selectRoom`, G10d'nin dosya adı): bunlar `mutate()`
 * sarmalayıcısından değil ham `set`ten geçer. Oda silme artık geri
 * alınamıyor — bu yüzden G1c'nin iki adımlı onayı korunuyor (G10c).
 */
interface RoomHistorySnapshot {
  room: Room;
  selectedWindowId: string | null;
}

/** Bir odanın geri/ileri yığınları. */
interface RoomHistory {
  past: RoomHistorySnapshot[];
  future: RoomHistorySnapshot[];
}

/**
 * Geçmiş yığınının üst sınırı — **oda başına**. Faz 0'da veri RAM'de ve
 * küçük; yine de sınırsız büyüme uzun bir saha oturumunda belleği şişirir.
 * En eski adım düşer — ustanın 50 adım geriye gitmesi gerçekçi değil.
 */
const HISTORY_LIMIT = 50;

interface MeasurementStore {
  /**
   * Siparişler (Sipariş Akışı Tur 1c, contract §6) — odaların TEK kalıcı yeri
   * ve tek doğruluk kaynağı. `rooms` alanı (aşağıda) buradan TÜRETİLİR, ayrı
   * bir kopya olarak yazılmaz (contract §6b borç ödemesi, Tur 1c-3 — bkz. o
   * alanın kendi JSDoc'u).
   */
  orders: Order[];
  /** Hangi siparişin ölçü ekranında açık olduğu. `null` = hiçbiri (contract §8: ekran açılmaz). */
  selectedOrderId: string | null;
  /**
   * SEÇİLİ siparişin oda listesi — `deriveRooms(orders, selectedOrderId)`nin
   * SONUCU, ayrı bir kopya DEĞİL. Hiçbir eylem bu alanı bağımsız yazmaz; her
   * eylem `orders`ı değiştirir, `rooms` o değişikliğin yan ürünü olarak TEK
   * yerde (`mutate()` ve raw-`set` eylemleri, hepsi `deriveRooms` çağırır)
   * yeniden hesaplanır. Bu, Tur 1c-1'de açılan borcu kapatıyor: o turda
   * `rooms` "kaynak", `orders` "ayna" idi (`syncOrderRooms` iki alanı ayrı ayrı
   * yazıyordu) — kaynak/aynadan biri unutulursa sessizce kayardı. Artık kayacak
   * ikinci bir yazım yolu yok; `rooms` her zaman `orders`ın o anki hâlinden
   * hesaplanıyor.
   *
   * Alan adı ve şekli Faz 0'dan bilerek DEĞİŞMEDİ (PM kararı §6b):
   * `MeasurementScreen`, `RoomList`, `CanvasContent` gibi ekran dosyaları
   * bunu doğrudan okuyor, imza aynı kaldığı için değişmelerine gerek yok.
   * Sipariş değişince (`selectOrder`) yeniden türetilir — başka siparişin
   * odası asla sızmaz (contract §8: "sipariş A'nın odası sipariş B'de
   * görünmez").
   */
  rooms: Room[];
  selectedRoomId: string | null;
  /** Tuvalde hangi pencerenin seçili olduğu (G5a, contract §7g). Sağ panel bunu gösterir. */
  selectedWindowId: string | null;
  /**
   * Yeni sipariş oluşturur (contract §7c, §10i: numara mevcut en büyük + 1,
   * durum `'draft'`, `orderDate` bugün, F1-4 alanları `null` doğar) ve
   * **seçili yapar** (`selectedOrderId` kurulur) — "Yeni Sipariş"ten
   * doğrudan ölçü ekranına geçilir (Ölçü Modeli v2 Tur A, §3a: mod seçimi
   * kalktı). `rooms: []` ile doğar. Yeni siparişin id'sini döndürür.
   */
  createOrder: (customerId: string) => string;
  /**
   * Ölçü ekranının bağlamını başka bir siparişe çevirir: `rooms` aynası o
   * siparişin kendi odalarına, `selectedRoomId` o siparişin ilk odasına (yoksa
   * `null`) döner, `selectedWindowId` sıfırlanır (başka siparişin penceresi
   * seçili kalmasın). Açık satır içi ad düzenlemesi varsa önce commit edilir
   * (`selectRoom`deki tek çıkış noktası kuralıyla aynı). Eşleşen sipariş
   * yoksa sessizce hiçbir şey yapmaz.
   */
  selectOrder: (id: string) => void;
  /**
   * Yeni oda ekler, adını kendisi üretir (`Oda N`) ve seçili yapar. Yeni odanın
   * id'sini döndürür — ekran bunu isim alanını odaklamak için kullanır (contract
   * §7b: ekleme sonrası isim alanı otomatik odaklanır). Odaklanma sinyali
   * store'da tutulmaz, bu yalnız çağırana bir dönüş değeri.
   *
   * **Seçili sipariş yoksa no-op, `null` döner** (contract §8: "seçili
   * sipariş yokken ekran açılmaz" — ekranın kendisi bu kuralı henüz
   * uygulamıyor olsa da, data katmanı odanın nereye ait olacağını bilmeden
   * oda oluşturmaz). `MeasurementScreen`in tek çağıranı `focusRoomId`i zaten
   * `string | null` tutuyor, bu yüzden dönüş tipi genişlemesi ekran
   * tarafında bir değişiklik gerektirmiyor.
   */
  addRoom: () => string | null;
  /** Odayı siler. Silinen oda seçiliyse, kalan ilk oda seçilir; kalan yoksa seçim boşalır. */
  removeRoom: (id: string) => void;
  selectRoom: (id: string) => void;
  /**
   * Odayı yeniden adlandırır. Boş/yalnız-boşluk ad kabul edilmez — bu
   * durumda oda mevcut adını korur, hiçbir değişiklik uygulanmaz (contract
   * §7b: "ad boş bırakılırsa Oda N geri gelir, boş adlı oda oluşmaz"; yeni
   * oluşan odanın adı zaten `Oda N` biçiminde olduğundan, boş girişte o adı
   * korumak bu kuralı karşılar).
   */
  renameRoom: (id: string, name: string) => void;

  /**
   * Satır içi oda adı düzenlemesinin AÇIK/KAPALI durumu (G10l-2, contract
   * §7m). `RoomRow`un kendi local `useState`i yerine store'da tutulur —
   * kapanış tetikleyicilerinden en az biri (`selectRoom`, başka bir satıra
   * dokunma) düzenlenen satırdan TAMAMEN AYRI bir component örneğinde
   * gerçekleşiyor; iki ayrı satırın local state'i birbirinden habersiz
   * olduğu için önceki tasarımda (RoomRow içi `useState`) satırın DIŞINDAN
   * "düzenlemeyi kapat" çağrısı yapılamıyordu — bu da G10l-2'nin kök nedeniydi
   * (Oda 2 düzenlenirken Oda 5'e dokununca yazı hâlâ Oda 2'ye gidiyordu).
   * `null` iken hiçbir oda düzenlenmiyor.
   */
  editingRoomId: string | null;
  /** Düzenlenmekte olan odanın taslak adı — `commitEditingRoomName` çağrılana kadar `rooms`a yazılmaz. */
  editingRoomDraft: string;
  /**
   * Düzenleme metni seçili mi başladı. `true`: "Oda Ekle" sonrası otomatik
   * odaklanma (G1b — ilk tuş vuruşu eski adın üstüne yazsın). `false`: ⋮ →
   * "Adı Değiştir" (G1b'nin ayrımı, metin seçili GELMEZ — imleç normal).
   */
  editingRoomSelectAll: boolean;
  /** Bir odayı satır içi ad düzenlemesine alır. Eşleşen oda yoksa hiçbir şey yapmaz. */
  beginEditingRoomName: (id: string, selectAll: boolean) => void;
  /** Düzenleme taslağını günceller — her tuş vuruşunda çağrılır. Düzenleme kapalıyken çağrılırsa yok sayılır. */
  setEditingRoomDraft: (value: string) => void;
  /**
   * Açık satır içi ad düzenlemesini KAPATIR: taslağı `renameRoom` ile commit
   * eder (normalize kuralları aynen uygulanır — boş ad reddedilir, §7b) ve
   * düzenleme durumunu temizler.
   *
   * **Tek çıkış noktası** (G10l-2, contract §7m: "tek çıkış noktası olsun;
   * her çağıran yer kendi kopyasını yazmasın"). Odak kaybının HER yolu bunu
   * çağırır: başka satıra dokunma/başka odayı seçme (`selectRoom`), yeni oda
   * ekleme (`addRoom`), ⋮ menüsü açma, tuş takımı açma, tuvale dokunma,
   * klavyenin kapanması (`useBlurOnKeyboardHide`). Düzenleme zaten kapalıysa
   * no-op — çağıran taraf "açık mı" diye önceden sormaz.
   *
   * **Gerçekten commit ederken yumuşak klavyeyi de kapatır** (G10m-2,
   * contract §7m: "tersi yazılmamıştı, bu yüzden gerileme değil eksik
   * yarım — commit olduğunda klavye de kapanır"). Bu da AYNI tek çıkış
   * noktasına bağlı — çağıran taraflar (`RoomRow`'un ⋮ menüsü,
   * `CanvasContent`'in pencere/alan seçimi) kendi `Keyboard.dismiss()`
   * kopyasını YAZMAZ, hepsi bunun üstünden gelir.
   */
  commitEditingRoomName: () => void;
  /**
   * Seçili odaya Duvar · Cam · Duvar bir pencere ekler (`createWindow`,
   * Ölçü Modeli v2 §2a/1, §3b — şablon seçici yok) ve yeni pencereyi seçili
   * yapar (G5a: sağ panel hemen onu göstersin). Seçili oda yoksa hiçbir şey
   * yapmaz — akış seçili oda olmadan başlamaz. UI zaten bu girişi seçili oda
   * yokken göstermez; burada da savunma amaçlı korunur.
   *
   * `baseBoxDp`: ekranın gerçek taban kutu genişliği — komşu pencerelerin
   * parça sayısına göre genişliğini (`windowWidthUnits`) hesaplayıp yeni
   * pencerenin konumunu bulmak için. Store dp sabiti tutmaz, çağıran verir.
   */
  addWindow: (baseBoxDp: number) => void;
  /** Tuvalde bir pencereye dokununca onu seçer (G5a, contract §7g). */
  selectWindow: (id: string | null) => void;
  /**
   * Pencereyi siler — içindeki tüm genişlik parçaları, yükseklikler ve ürün
   * katmanları onunla birlikte gider (G10c, contract §7m).
   * Önceki Faz 0'da pencere silme hiç yoktu; sağ panelin başlık satırındaki
   * çöp kutusu düğmesi çağırır, tek adımlı `Alert` onayından sonra.
   *
   * **Geri alınabilir** — oda içi bir eylem, `mutate()`den geçer (G10b).
   * Bu yüzden oda silmenin aksine (artık geri alınamıyor, G10c) tek onay
   * yeterli: yanlış dokunuş "Geri Al" ile telafi edilebiliyor.
   *
   * Silinen pencere seçiliyse seçim boşalır. Eşleşen pencere yoksa
   * sessizce hiçbir şey yapmaz.
   */
  removeWindow: (windowId: string) => void;
  /**
   * Pencerenin tuvaldeki konumunu yazar (G10f, contract §7m). Sürükleme
   * sırasında ÇAĞRILMAZ — parmak hareketi yerel `Animated` değerde tutulur;
   * parmak kalkınca **tek** çağrı yapılır (bkz. `useCanvasViewport`).
   * Aynı konuma "taşımak" no-op'tur (`mutate()`in referans kontrolü zaten
   * bunu sağlıyor, ekstra kontrol gerekmez). Eşleşen pencere yoksa sessizce
   * hiçbir şey yapmaz.
   */
  moveWindow: (windowId: string, position: CanvasPosition) => void;
  /**
   * Bir genişlik parçasının değerini yazar (F0-7, contract §7f — tuş
   * takımının `Tamam`/`Sil` tuşları çağırır). `width: null` alan
   * boşaltmak için de kullanılır (`Sil`); `0` bir ölçü değildir, bu yol
   * `Measurement` tipini korur, ham sıfır yazmaz. Eşleşen pencere/parça
   * yoksa sessizce hiçbir şey yapmaz.
   */
  setSegmentWidth: (windowId: string, segmentId: string, width: Measurement) => void;
  /**
   * Pencerenin sol ya da sağ YÜKSEKLİĞİNİ yazar (F0-4, F0-7, Ölçü Modeli v2
   * §3d). `setSegmentWidth`'in yükseklik ikizi; aynı şekilde `null` alanı
   * boşaltmak için kullanılır. Aynı değeri tekrar yazmak geçmişe girmez.
   */
  setWindowHeight: (windowId: string, side: CurtainSide, height: Measurement) => void;
  /**
   * Pencerenin SONUNA yeni bir genişlik parçası ekler (F0-3, §3c) — sağ
   * panelin "+ Duvar" / "+ Cam" düğmeleri çağırır. Parça `width: null` doğar (F0-6).
   */
  addSegment: (windowId: string, kind: SegmentKind) => void;
  /**
   * Parçanın tipini çevirir (`wall` ↔ `glass`, §3c) — yanlış eklenen parçayı
   * silip yeniden eklemek gerekmesin. Genişlik korunur; aynı tip verilirse no-op.
   */
  setSegmentKind: (windowId: string, segmentId: string, kind: SegmentKind) => void;
  /** Bir genişlik parçasını siler. Son parça da silinebilir — parçasız pencere geçerlidir. */
  removeSegment: (windowId: string, segmentId: string) => void;
  /** Parçayı bir yukarı taşır. İlk parçadaysa hiçbir şey yapmaz. */
  moveSegmentUp: (windowId: string, segmentId: string) => void;
  /** Parçayı bir aşağı taşır. Son parçadaysa hiçbir şey yapmaz. */
  moveSegmentDown: (windowId: string, segmentId: string) => void;
  /**
   * Pencereye tül ekler (§2a/2): pencere başına en fazla bir. Zaten varsa
   * SESSİZCE yok sayılır ve geçmişe girmez (arayüz zaten pasif gösterir).
   */
  addTul: (windowId: string) => void;
  /**
   * Pencereye fon ekler (§2a/3): her taraftan en fazla bir. Dolu tarafa
   * çağrı sessizce yok sayılır, geçmişe girmez. Fon `null` ölçülerle ve
   * rüstiksiz doğar.
   */
  addFon: (windowId: string, side: CurtainSide) => void;
  /**
   * Stor / jaluzi / plise ekler; her zaman sona (§2a/4), eklenme sırası çizim
   * sırasıdır. Camı store seçer (`nextMechanicalSegmentId`, §3i-E2): arayüz cam bilmez.
   */
  addMechanical: (windowId: string, type: MechanicalProductType) => void;
  /**
   * "Boş camların hepsine" (§3j/3): o türden mekaniği olmayan her cama soldan
   * sağa birer mekanik, tek geçmiş adımı. Boş cam yoksa (cam yokken de)
   * sessizce yok sayılır, geçmişe girmez.
   */
  addMechanicalToEmptyGlasses: (windowId: string, type: MechanicalProductType) => void;
  /**
   * Mekaniği bir cama bağlar (§3i-E2, §3j/4). Mekanik olmayan katman, bu
   * penceredeki `glass` olmayan parça, `null` (cam yokken zaten `null`; cam
   * varken geçersiz) ya da değişmeyen değer sessizce yok sayılır, geçmişe girmez.
   */
  setMechanicalSegment: (windowId: string, layerId: string, segmentId: string | null) => void;
  /**
   * Bir ürünün (fon, mekanik, tül) genişlik/yüksekliğini yazar (§3g-2/1 — sağ
   * paneldeki çip çağırır). `null` alanı boşaltır. Tülün ölçüsü isteğe bağlı
   * (§3g-4/1); eksik sayımına girmez.
   */
  setProductSize: (windowId: string, layerId: string, axis: 'width' | 'height', value: Measurement) => void;
  /**
   * Pencereye, parçaya ya da ürüne not yazar (§3h). Normalizasyon BURADA
   * (`normalizeOptionalText`): boş ya da yalnız boşluk `null` olur, `""`
   * saklanmaz — çağıran taraf düşünmez. Değişmeyen metin (ya da hedef
   * bulunamazsa) hiçbir şey yapmaz ve geçmişe girmez; ekleme, değiştirme ve
   * silme geri al / ileri al'a girer.
   */
  setNote: (windowId: string, target: NoteTarget, text: string) => void;
  /**
   * Açık not penceresinin hedefi (§3h) — yalnız arayüz durumu: geri al
   * geçmişine ve sipariş verisine girmez. Tuvaldeki "!" işareti ve sağ
   * paneldeki ⋮ menüsü ikisi de bunu açar; `NoteSheet` tek yerde (ekran
   * kökünde) render edilir.
   */
  editingNote: { windowId: string; target: NoteTarget } | null;
  openNote: (windowId: string, target: NoteTarget) => void;
  closeNote: () => void;
  /** Fonun rüstiğini açar/kapatır (§3f). Yalnız fonda anlamlı; diğer katmanlarda yok sayılır. */
  toggleRustik: (windowId: string, layerId: string) => void;
  /** Ürün katmanını siler. */
  removeProductLayer: (windowId: string, layerId: string) => void;
  /**
   * Oda id'sine göre geri/ileri yığınları (G10b). UI düğmelerin etkinliğini
   * **seçili odanın** yığınından okur: `historyByRoom[selectedRoomId]?.past.length > 0`
   * — oda seçili değilse ikisi de pasif (`CanvasHeader`).
   */
  historyByRoom: Record<string, RoomHistory>;
  /**
   * Seçili odadaki son değişikliği geri alır. Oda seçili değilse ya da o
   * odanın geçmişi boşsa hiçbir şey yapmaz. Başka bir odanın geçmişine
   * dokunmaz (contract §7m: "A odasında geri al, B odasındaki değişikliği
   * asla geri almaz").
   */
  undo: () => void;
  /** Seçili odada geri alınan son değişikliği tekrar uygular. İleri yığını boşsa hiçbir şey yapmaz. */
  redo: () => void;
  /**
   * Açılışta veritabanından yüklenen siparişleri store'a koyar (Kalıcılık
   * contract §4). Geçmiş yığınına GİRMEZ; seçimleri (`selectedOrderId`,
   * `selectedRoomId`, `selectedWindowId`) ve bütün oda geçmişlerini (K6)
   * sıfırlar, açık satır içi/not düzenlemelerini kapatır. Yazım üretmez.
   */
  hydrateOrders: (orders: Order[]) => void;
  /**
   * Verilen siparişleri arşivler: `archivedAt = at` (Kalıcılık K5, silme
   * DEĞİL). Zaten arşivli siparişin damgası değişmez; bilinmeyen id yok
   * sayılır. Ekranlar müşteri arşivi için bunu değil `archiveCustomer`i
   * çağırır (müşteri + siparişler tek yerden).
   */
  archiveOrders: (ids: readonly string[], at: string) => void;
}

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
function deriveRooms(orders: Order[], selectedOrderId: string | null): Room[] {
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
function hasSelectedOrder(state: Pick<MeasurementStore, 'orders' | 'selectedOrderId'>): boolean {
  return state.orders.some((candidate) => candidate.id === state.selectedOrderId);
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
function updateSelectedOrderRooms(
  orders: Order[],
  orderId: string | null,
  updater: (rooms: Room[]) => Room[]
): Order[] {
  if (orderId === null) return orders;
  return preserveIdentity(
    orders,
    orders.map((order) => {
      if (order.id !== orderId) return order;
      const rooms = preserveIdentity(order.rooms, updater(order.rooms));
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
function markOrderMeasuring(orders: Order[], orderId: string | null): Order[] {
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
function nextRoomName(existingNames: readonly string[]): string {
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
function updateWindowSegments(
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
function updateWindowProductLayers(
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
function removeWindowFromRooms(rooms: Room[], windowId: string): Room[] {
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
function moveWindowInRooms(rooms: Room[], windowId: string, position: Window['canvasPosition']): Room[] {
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
function updateWindow(rooms: Room[], windowId: string, updater: (win: Window) => Window): Room[] {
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
function swapSegments(segments: WidthSegment[], index: number, otherIndex: number): WidthSegment[] {
  if (otherIndex < 0 || otherIndex >= segments.length) return segments;
  const next = [...segments];
  const temp = next[index];
  next[index] = next[otherIndex];
  next[otherIndex] = temp;
  return reindex(next);
}

export const useMeasurementStore = create<MeasurementStore>((set, get) => {
  /**
   * Oda İÇİ domain'i değiştiren HER eylem bunu kullanır, ham `set`i değil
   * (G8, contract §7k; oda başına bölündü G10b'de, contract §7m).
   *
   * Geçmiş **seçili odaya** yazılır — oda içi eylemler ekranda zaten yalnız
   * seçili odanın pencereleri üzerinden tetikleniyor (tuval ve sağ panel
   * `selectedRoom`u gösteriyor), bu yüzden "hangi oda değişti" sorusunu
   * `rooms` dizisini diff'lemek yerine doğrudan `selectedRoomId`den okumak
   * yeterli ve basit.
   *
   * İki iş yapıyor:
   * 1. Değişiklikten ÖNCEKİ oda durumunu o odanın geçmişine yazar ve ileri
   *    yığınını boşaltır (yeni bir dal açıldı, eski ileri adımları artık
   *    geçersiz). Başka odaların geçmişine dokunmaz.
   * 2. **Hiçbir şey değişmediyse geçmişe yazmaz.** `orders` referansı aynı
   *    kaldıysa eylem no-op'tur (ör. ilk parçayı yukarı taşıma denemesi,
   *    eşleşmeyen id ile yazma, aynı değeri tekrar girme). Referansın
   *    anlamlı olması `preserveIdentity`den geliyor; o olmasaydı her eylem
   *    yeni dizi üretir ve "Geri Al" ustaya hiçbir şey olmamış gibi
   *    görünürdü.
   *
   * Seçim eylemleri (`selectRoom`, `selectWindow`) ve oda düzeyi eylemler
   * (`addRoom`, `removeRoom`, `renameRoom`) bundan hiç GEÇMEZ — onlar ham
   * `set` kullanır, aşağıda ayrı tanımlı.
   *
   * **`orders` tek kaynak, `rooms` ondan türer** (Tur 1c-3, contract §6b —
   * `syncOrderRooms`un yerini `deriveRooms` aldı). Eylemler artık `patch`
   * içinde `orders`ı döndürür (`updateSelectedOrderRooms` ile); `mutate` bu
   * `orders`tan `rooms`u TEK yerde hesaplar — ikinci bir yazım yolu yok.
   */
  function mutate(updater: (state: MeasurementStore) => Partial<MeasurementStore>) {
    set((state) => {
      const patch = updater(state);
      const nextOrders = patch.orders ?? state.orders;
      if (nextOrders === state.orders) return patch;

      const rooms = deriveRooms(nextOrders, state.selectedOrderId);

      const roomId = state.selectedRoomId;
      if (roomId === null) return { ...patch, orders: nextOrders, rooms }; // savunma: oda içi eylem seçili oda olmadan tetiklenmemeli

      const previousRoom = state.rooms.find((room) => room.id === roomId);
      if (previousRoom === undefined) return { ...patch, orders: nextOrders, rooms }; // savunma: id eşleşmiyor

      const snapshot: RoomHistorySnapshot = { room: previousRoom, selectedWindowId: state.selectedWindowId };
      const roomHistory = state.historyByRoom[roomId] ?? { past: [], future: [] };
      const past = [...roomHistory.past, snapshot];

      return {
        ...patch,
        orders: nextOrders,
        rooms,
        historyByRoom: {
          ...state.historyByRoom,
          [roomId]: {
            past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past,
            future: [],
          },
        },
      };
    });
  }

  return {
  orders: [],
  selectedOrderId: null,
  rooms: [],
  selectedRoomId: null,
  selectedWindowId: null,
  historyByRoom: {},
  editingNote: null,
  editingRoomId: null,
  editingRoomDraft: '',
  editingRoomSelectAll: false,

  createOrder: (customerId) => {
    get().commitEditingRoomName();
    const id = newId();
    set((state) => {
      const order: Order = {
        id,
        customerId,
        number: nextOrderNumber(state.orders),
        status: 'draft',
        orderDate: new Date().toISOString(),
        deliveryDate: null,
        modelNo: null,
        note: null,
        archivedAt: null,
        rooms: [],
      };

      return {
        // Yeni sipariş `rooms: []` doğar — `deriveRooms`in bu durumda zaten
        // döneceği değer (§6b: literal `[]` burada `deriveRooms`la aynı
        // sonucu üretiyor, ekstra çağrıya gerek yok).
        orders: [...state.orders, order],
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

  addRoom: () => {
    const selectedOrderId = get().selectedOrderId;
    if (selectedOrderId === null) return null; // contract §8: sipariş seçili değilken oda oluşmaz
    if (!hasSelectedOrder(get())) return null; // seçili sipariş listede yoksa oda oluşmaz
    // Başka bir odanın satır içi ad düzenlemesi açıksa önce commit edilir
    // (G10l-2, contract §7m: "başka odayı seçme" kapatan olaylardan biri —
    // yeni oda ekleme de seçimi değiştirir, `selectRoom`la aynı kural).
    get().commitEditingRoomName();
    const id = newId();
    // Ham `set` — oda ekleme geçmişe girmez (G10b, contract §7m).
    set((state) => {
      const currentRooms = deriveRooms(state.orders, selectedOrderId);
      const newRoom: Room = {
        id,
        sortIndex: currentRooms.length,
        name: nextRoomName(currentRooms.map((room) => room.name)),
        windows: [],
      };
      const rooms = reindex([...currentRooms, newRoom]);
      // İlk oda eklendiğinde sipariş 'measuring'e geçer, geri dönmez
      // (contract §7c, §7c-2/3) — `markOrderMeasuring` yalnız hâlâ 'draft'
      // olan siparişte bir şey değiştirir.
      const orders = markOrderMeasuring(
        updateSelectedOrderRooms(state.orders, selectedOrderId, () => rooms),
        selectedOrderId
      );
      return { orders, rooms, selectedRoomId: newRoom.id };
    });
    return id;
  },

  removeRoom: (id) =>
    // Ham `set` — oda silme geçmişe girmez ve artık geri alınamaz (G10b);
    // silinen odanın kendi geçmişi de temizlenir, yoksa aynı id yeniden
    // kullanılsa (pratikte olmaz, `newId()` çakışmaz) hayalet geçmiş kalırdı.
    set((state) => {
      if (!hasSelectedOrder(state)) return {}; // seçili sipariş listede yoksa no-op
      const currentRooms = deriveRooms(state.orders, state.selectedOrderId);
      const remaining = reindex(currentRooms.filter((room) => room.id !== id));
      const orders = updateSelectedOrderRooms(state.orders, state.selectedOrderId, () => remaining);
      const removedWasSelected = state.selectedRoomId === id;
      const { [id]: _removedHistory, ...restHistory } = state.historyByRoom;
      // Silinen oda tam o anda düzenleniyorsa düzenleme durumu da temizlenir
      // (sınır durumu: yoksa `editingRoomId` var olmayan bir odaya işaret
      // eden hayalet bir değer olarak kalırdı — commit edilecek oda gitti,
      // yeniden adlandırma anlamsız, sessizce temizlemek doğrusu).
      const wasEditing = state.editingRoomId === id;
      return {
        orders,
        rooms: remaining,
        selectedRoomId: removedWasSelected ? (remaining[0]?.id ?? null) : state.selectedRoomId,
        historyByRoom: restHistory,
        editingRoomId: wasEditing ? null : state.editingRoomId,
        editingRoomDraft: wasEditing ? '' : state.editingRoomDraft,
        editingRoomSelectAll: wasEditing ? false : state.editingRoomSelectAll,
      };
    }),

  selectRoom: (id) => {
    // Tek çıkış noktası (G10l-2, contract §7m) — başka bir odayı seçmek
    // açık satır içi ad düzenlemesini kapatır ve commit eder. Bu, cihazda
    // doğrulanan kusuru (Oda 2 düzenlenirken Oda 5'e dokununca yazının Oda
    // 2'ye gitmesi) kökten çözer: artık `selectRoom` çağrısının KENDİSİ
    // düzenlemeyi kapatıyor, hangi component'ten çağrıldığı önemli değil.
    get().commitEditingRoomName();
    set({ selectedRoomId: id });
  },

  renameRoom: (id, name) => {
    const normalizedName = normalizeRoomName(name);
    if (normalizedName === null) return; // bos/yalniz-bosluk: mevcut ad korunur, degisiklik yok
    // Ham `set` — yeniden adlandırma geçmişe girmez (G10b).
    set((state) => {
      if (!hasSelectedOrder(state)) return {}; // seçili sipariş listede yoksa no-op
      const orders = updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        preserveIdentity(
          rooms,
          rooms.map((room) => (room.id === id && room.name !== normalizedName ? { ...room, name: normalizedName } : room))
        )
      );
      return { orders, rooms: deriveRooms(orders, state.selectedOrderId) };
    });
  },

  beginEditingRoomName: (id, selectAll) => {
    const room = get().rooms.find((r) => r.id === id);
    if (room === undefined) return; // savunma: id eşleşmiyor
    set({ editingRoomId: id, editingRoomDraft: room.name, editingRoomSelectAll: selectAll });
  },

  setEditingRoomDraft: (value) => {
    if (get().editingRoomId === null) return; // düzenleme kapalıyken taslak yazılmaz
    set({ editingRoomDraft: value });
  },

  commitEditingRoomName: () => {
    const { editingRoomId, editingRoomDraft } = get();
    if (editingRoomId === null) return; // zaten kapalı: no-op — klavyeyi de indirmeye gerek yok
    // `renameRoom` zaten normalize + boş-ad reddi kuralını uyguluyor (§7b) —
    // burada tekrarlanmıyor (DRY), tek kaynak `renameRoom`.
    get().renameRoom(editingRoomId, editingRoomDraft);
    set({ editingRoomId: null, editingRoomDraft: '', editingRoomSelectAll: false });
    // G10m-2, contract §7m: commit olunca satırın `TextInput`ı unmount
    // olur ama Android'de bu TEK BAŞINA yumuşak klavyeyi kapatmıyor —
    // klavye odaksız kalıp ekranın alt kısmını kaplamaya devam ediyordu.
    // Bu tuş takımını (uygulama içi `NumericKeypad`) ETKİLEMEZ — o sistem
    // klavyesi değil, ayrı bir component.
    Keyboard.dismiss();
  },

  addWindow: (baseBoxDp) => {
    let newWindowId: string | null = null;
    mutate((state) => {
      if (!hasSelectedOrder(state)) return {}; // seçili sipariş listede yoksa no-op
      const selectedId = state.selectedRoomId;
      if (selectedId === null) return {}; // secili oda yoksa akis baslamaz (contract SS7d)
      return {
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          rooms.map((room) => {
            if (room.id !== selectedId) return room;
            const newWindow = createWindow(
              room.windows.map((win) => ({
                canvasPosition: win.canvasPosition,
                widthUnits: windowWidthUnits(win, baseBoxDp),
              }))
            );
            newWindowId = newWindow.id;
            return { ...room, windows: [...room.windows, newWindow] };
          })
        ),
        selectedWindowId: newWindowId,
      };
    });
  },

  selectWindow: (id) => set({ selectedWindowId: id }),

  removeWindow: (windowId) =>
    mutate((state) => {
      if (!hasSelectedOrder(state)) return {}; // seçili sipariş listede yoksa no-op
      return {
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          removeWindowFromRooms(rooms, windowId)
        ),
        selectedWindowId: state.selectedWindowId === windowId ? null : state.selectedWindowId,
      };
    }),

  moveWindow: (windowId, position) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        moveWindowInRooms(rooms, windowId, position)
      ),
    })),

  setSegmentWidth: (windowId, segmentId, width) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowSegments(rooms, windowId, (segments) =>
          segments.map((segment) =>
            segment.id === segmentId && segment.width !== width ? { ...segment, width } : segment
          )
        )
      ),
    })),

  setWindowHeight: (windowId, side, height) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindow(rooms, windowId, (win) => {
          const key = side === 'left' ? 'leftHeight' : 'rightHeight';
          return win[key] === height ? win : { ...win, [key]: height };
        })
      ),
    })),

  addSegment: (windowId, kind) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        // İlk cam gelince camsız mekanikler aynı adımda ona bağlanır (§3j/1).
        updateWindow(rooms, windowId, (win) => {
          const widthSegments = reindex([...win.widthSegments, createSegment(kind, win.widthSegments.length)]);
          return { ...win, widthSegments, productLayers: attachMechanicalsToFirstGlass(widthSegments, win.productLayers) };
        })
      ),
    })),

  setSegmentKind: (windowId, segmentId, kind) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        // Cam duvara dönerse bağlı mekanikler aynı adımda komşu cama taşınır/silinir (§3j/2);
        // duvar cama dönerek ilk cam olursa camsız mekanikler ona bağlanır (§3j/1).
        updateWindow(rooms, windowId, (win) => {
          const widthSegments = preserveIdentity(
            win.widthSegments,
            win.widthSegments.map((segment) =>
              segment.id === segmentId && segment.kind !== kind ? { ...segment, kind } : segment
            )
          );
          if (widthSegments === win.widthSegments) return win;
          const productLayers =
            kind === 'glass'
              ? attachMechanicalsToFirstGlass(widthSegments, win.productLayers)
              : relocateMechanicals(win.widthSegments, win.productLayers, segmentId);
          return { ...win, widthSegments, productLayers };
        })
      ),
    })),

  removeSegment: (windowId, segmentId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        // Bağlı mekanikler aynı adımda komşu cama taşınır/silinir; geri al hepsini birlikte döndürür (§3j/2).
        updateWindow(rooms, windowId, (win) => {
          const widthSegments = preserveIdentity(
            win.widthSegments,
            reindex(win.widthSegments.filter((segment) => segment.id !== segmentId))
          );
          if (widthSegments === win.widthSegments) return win;
          return { ...win, widthSegments, productLayers: relocateMechanicals(win.widthSegments, win.productLayers, segmentId) };
        })
      ),
    })),

  moveSegmentUp: (windowId, segmentId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowSegments(rooms, windowId, (segments) => {
          const index = segments.findIndex((segment) => segment.id === segmentId);
          if (index <= 0) return segments; // yok ya da zaten ilk sirada
          return swapSegments(segments, index, index - 1);
        })
      ),
    })),

  moveSegmentDown: (windowId, segmentId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowSegments(rooms, windowId, (segments) => {
          const index = segments.findIndex((segment) => segment.id === segmentId);
          if (index === -1 || index >= segments.length - 1) return segments; // yok ya da zaten son sirada
          return swapSegments(segments, index, index + 1);
        })
      ),
    })),

  addTul: (windowId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowProductLayers(rooms, windowId, (layers) => (hasTul(layers) ? layers : [...layers, createTul()]))
      ),
    })),

  addFon: (windowId, side) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowProductLayers(rooms, windowId, (layers) =>
          availableFonSides(layers).includes(side) ? [...layers, createFon(side)] : layers
        )
      ),
    })),

  addMechanical: (windowId, type) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindow(rooms, windowId, (win) => ({
          ...win,
          productLayers: [
            ...win.productLayers,
            createMechanical(type, nextMechanicalSegmentId(win.widthSegments, win.productLayers, type)),
          ],
        }))
      ),
    })),

  addMechanicalToEmptyGlasses: (windowId, type) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindow(rooms, windowId, (win) => {
          const glassIds = emptyGlassIds(win.widthSegments, win.productLayers, type);
          if (glassIds.length === 0) return win;
          return { ...win, productLayers: [...win.productLayers, ...glassIds.map((id) => createMechanical(type, id))] };
        })
      ),
    })),

  setMechanicalSegment: (windowId, layerId, segmentId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindow(rooms, windowId, (win) => {
          // Cam varken `null` geçersiz, dolu id bu penceredeki bir cam olmalı (§3j/1, §3j/4).
          if (segmentId === null || !win.widthSegments.some((s) => s.id === segmentId && s.kind === 'glass')) return win;
          const productLayers = preserveIdentity(
            win.productLayers,
            win.productLayers.map((layer) =>
              layer.id === layerId && isMechanicalLayer(layer) && layer.segmentId !== segmentId
                ? { ...layer, segmentId }
                : layer
            )
          );
          return productLayers === win.productLayers ? win : { ...win, productLayers };
        })
      ),
    })),

  setProductSize: (windowId, layerId, axis, value) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowProductLayers(rooms, windowId, (layers) =>
          layers.map((layer) =>
            layer.id === layerId && layer[axis] !== value ? { ...layer, [axis]: value } : layer
          )
        )
      ),
    })),

  setNote: (windowId, target, text) => {
    const note = normalizeOptionalText(text);
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindow(rooms, windowId, (win) => {
          if (target.kind === 'window') return win.note === note ? win : { ...win, note };

          if (target.kind === 'segment') {
            const widthSegments = preserveIdentity(
              win.widthSegments,
              win.widthSegments.map((segment) =>
                segment.id === target.segmentId && segment.note !== note ? { ...segment, note } : segment
              )
            );
            return widthSegments === win.widthSegments ? win : { ...win, widthSegments };
          }

          const productLayers = preserveIdentity(
            win.productLayers,
            win.productLayers.map((layer) =>
              layer.id === target.layerId && layer.note !== note ? { ...layer, note } : layer
            )
          );
          return productLayers === win.productLayers ? win : { ...win, productLayers };
        })
      ),
    }));
  },

  openNote: (windowId, target) => set({ editingNote: { windowId, target } }),

  closeNote: () => set({ editingNote: null }),

  toggleRustik: (windowId, layerId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowProductLayers(rooms, windowId, (layers) =>
          layers.map((layer) =>
            layer.id === layerId && layer.type === 'fon' ? { ...layer, hasRustik: !layer.hasRustik } : layer
          )
        )
      ),
    })),

  removeProductLayer: (windowId, layerId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowProductLayers(rooms, windowId, (layers) => layers.filter((layer) => layer.id !== layerId))
      ),
    })),

  undo: () =>
    set((state) => {
      const roomId = state.selectedRoomId;
      if (roomId === null) return {};
      const history = state.historyByRoom[roomId];
      const previous = history?.past[history.past.length - 1];
      if (previous === undefined) return {};

      const currentRoom = state.rooms.find((room) => room.id === roomId);
      if (currentRoom === undefined) return {}; // savunma: oda gitmis olmamali

      const currentSnapshot: RoomHistorySnapshot = { room: currentRoom, selectedWindowId: state.selectedWindowId };
      const orders = updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        preserveIdentity(rooms, rooms.map((room) => (room.id === roomId ? previous.room : room)))
      );
      return {
        orders,
        rooms: deriveRooms(orders, state.selectedOrderId),
        selectedWindowId: previous.selectedWindowId,
        historyByRoom: {
          ...state.historyByRoom,
          [roomId]: {
            past: history.past.slice(0, -1),
            future: [...history.future, currentSnapshot],
          },
        },
      };
    }),

  redo: () =>
    set((state) => {
      const roomId = state.selectedRoomId;
      if (roomId === null) return {};
      const history = state.historyByRoom[roomId];
      const next = history?.future[history.future.length - 1];
      if (next === undefined) return {};

      const currentRoom = state.rooms.find((room) => room.id === roomId);
      if (currentRoom === undefined) return {}; // savunma: oda gitmis olmamali

      const currentSnapshot: RoomHistorySnapshot = { room: currentRoom, selectedWindowId: state.selectedWindowId };
      const orders = updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        preserveIdentity(rooms, rooms.map((room) => (room.id === roomId ? next.room : room)))
      );
      return {
        orders,
        rooms: deriveRooms(orders, state.selectedOrderId),
        selectedWindowId: next.selectedWindowId,
        historyByRoom: {
          ...state.historyByRoom,
          [roomId]: {
            past: [...history.past, currentSnapshot],
            future: history.future.slice(0, -1),
          },
        },
      };
    }),

    archiveOrders: (ids, at) =>
      set((state) => {
        const targets = new Set(ids);
        const shouldChange = (order: Order) => targets.has(order.id) && order.archivedAt === null;
        if (!state.orders.some(shouldChange)) return {};
        return {
          orders: state.orders.map((order) => (shouldChange(order) ? { ...order, archivedAt: at } : order)),
        };
      }),

    hydrateOrders: (orders) =>
      set({
        orders,
        selectedOrderId: null,
        rooms: [],
        selectedRoomId: null,
        selectedWindowId: null,
        historyByRoom: {},
        editingNote: null,
        editingRoomId: null,
        editingRoomDraft: '',
        editingRoomSelectAll: false,
      }),
  };
});
