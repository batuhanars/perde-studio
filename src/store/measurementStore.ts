import { Keyboard } from 'react-native';
import { create } from 'zustand';

import { reconcileHeightPoints } from '../domain/heightPoint';
import { toggleMark as toggleMarkInList } from '../domain/mark';
import { nextOrderNumber, type Order, type OrderMode, type QuickGroup, type QuickPane } from '../domain/order';
import { createProductLayer, reconcileProductLayers } from '../domain/product';
import { nextGroupName, normalizeGroupName } from '../domain/quickMeasurement';
import { createSegmentsForTemplate } from '../domain/template';
import type {
  CanvasPosition,
  HeightPoint,
  Mark,
  MarkType,
  ProductLayer,
  Measurement,
  ProductPosition,
  ProductType,
  Room,
  TemplateType,
  Window,
  WidthSegment,
} from '../domain/types';
import { nextWindowPosition } from '../domain/window';
import { preserveIdentity } from '../lib/arrays';
import { newId } from '../lib/id';
import { nextNumberedName } from '../lib/numberedName';
import { normalizeRoomName } from '../lib/roomName';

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
   * durum `'draft'`, `orderDate` bugün, F1-4 alanları `null` doğar).
   * `mode` artık çağıran tarafça seçilir (Tur 2, contract §10a: "sipariş
   * modu oluşturulurken bir kez seçilir ve değişmez") — mod ekranının işi.
   *
   * - **`'detailed'`:** `rooms: []` ile doğar, **seçili yapılır**
   *   (`selectedOrderId` kurulur) — Tur 1'den beri değişmeyen davranış.
   * - **`'quick'`:** "Grup 1" (`commonHeight: null`, gözsüz) ile doğar,
   *   **seçili YAPILMAZ** (`selectedOrderId` dokunulmadan kalır) — Hızlı
   *   Ölçü ekranı kendi route param'ından (`orderId`) okur, `/measurement`
   *   ekranının aksine `selectedOrderId`e yaslanmaz (contract §10d).
   *
   * İki durumda da yeni siparişin id'sini döndürür.
   */
  createOrder: (customerId: string, mode: OrderMode) => string;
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
   * Seçili odaya şablondan bir pencere ekler (F0-2, contract §7d) ve yeni
   * pencereyi seçili yapar (G5a: sağ panel hemen onu göstersin). Seçili
   * oda yoksa hiçbir şey yapmaz — akış seçili oda olmadan başlamaz. UI zaten
   * bu girişi seçili oda yokken göstermez; burada da savunma amaçlı korunur.
   */
  addWindow: (templateType: TemplateType) => void;
  /** Tuvalde bir pencereye dokununca onu seçer (G5a, contract §7g). */
  selectWindow: (id: string | null) => void;
  /**
   * Pencereyi siler — içindeki tüm genişlik parçaları, yükseklikler, ürün
   * katmanları ve işaretler onunla birlikte gider (G10c, contract §7m).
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
   * Bir parçanın YÜKSEKLİĞİNİ yazar (F0-4, F0-7). `setSegmentWidth`'in
   * yükseklik ikizi; aynı şekilde `null` alanı boşaltmak için kullanılır.
   * Yükseklik noktası parçaya `segmentId` üzerinden bağlıdır ve
   * `reconcileHeightPoints` sayesinde her parça için zaten vardır —
   * bu yüzden burada nokta oluşturulmaz, yalnız değeri yazılır.
   */
  setSegmentHeight: (windowId: string, segmentId: string, height: Measurement) => void;
  /**
   * Pencereye yeni bir genişlik parçası ekler (F0-3, contract §7g). Parça
   * `width: null` doğar (F0-6) — sağ panelin "+ Parça Ekle" düğmesi çağırır.
   */
  addSegment: (windowId: string) => void;
  /** Bir genişlik parçasını siler. Son parça da silinebilir — parçasız pencere geçerlidir (`blank` şablonu zaten öyle doğuyor). */
  removeSegment: (windowId: string, segmentId: string) => void;
  /** Parçayı bir yukarı taşır. İlk parçadaysa hiçbir şey yapmaz. */
  moveSegmentUp: (windowId: string, segmentId: string) => void;
  /** Parçayı bir aşağı taşır. Son parçadaysa hiçbir şey yapmaz. */
  moveSegmentDown: (windowId: string, segmentId: string) => void;
  /**
   * Pencereye ürün katmanı ekler (F0-8, F0-9, contract §7i). Faz 0'da katman
   * yalnız tip + konum taşır; kumaş, miktar ve fiyat kapsam dışı.
   */
  addProductLayer: (windowId: string, type: ProductType, position: ProductPosition) => void;
  /** Ürün katmanını siler. */
  removeProductLayer: (windowId: string, layerId: string) => void;
  /**
   * Pencerenin bir işaretini açar/kapatır (F0-11, contract §7j). Tasarımın
   * çipleri aç/kapa davrandığı için ayrı `add`/`remove` yok; bir tip listede
   * en fazla bir kez bulunur.
   */
  toggleMark: (windowId: string, type: MarkType) => void;

  /**
   * Hızlı Ölçü'nün eylemleri (Tur 2, contract §10f, §10i). Hepsi `orderId`yi
   * AÇIKÇA alır, `selectedOrderId`e yaslanmaz (§10d: Hızlı Ölçü ekranı kendi
   * route param'ından okur — quick sipariş zaten `selectedOrderId` KURMAZ).
   * Hedef sipariş yoksa ya da **detaylıysa** no-op (`updateQuickOrder`),
   * detaylı ekranın oda/pencere eylemlerinin bunun TERSİ no-op'uyla
   * simetrik (§10i: "iki yön testli").
   *
   * Eylem gövdeleri kısa — kural (toplam, göz adedi, eksik ölçü, ad
   * üretimi) `src/domain/quickMeasurement.ts`te; burada yalnız liste
   * ekleme/çıkarma/yeniden-sıralama mekaniği var (rooms/segments'teki
   * `reindex`/`preserveIdentity` kalıbının aynısı).
   */
  /**
   * Yeni grup ekler (`Grup N`, `commonHeight: null`, gözsüz) ve sona
   * yerleştirir. Durum değişmez (§10c/7: "grup eklemek durumu değiştirmez").
   */
  addQuickGroup: (orderId: string) => void;
  /**
   * Grubu yeniden adlandırır. Boş/yalnız-boşluk ad mevcut adı korur
   * (`normalizeGroupName`, §10c/2 — `renameRoom`in oda kuralının aynısı).
   */
  renameQuickGroup: (orderId: string, groupId: string, name: string) => void;
  /**
   * Grubu ve içindeki bütün gözleri siler; kalan gruplar yeniden sıralanır.
   * Son grup da silinebilir (§10f: "grupsuz ekranda yalnız '+ Grup Ekle'
   * kalır"). Geri alma YOK (§10a — Hızlı Ölçü'de geçmiş yığını çizilmedi),
   * bu yüzden onay ekranın işi (§10f/6), store onaysız siler.
   */
  removeQuickGroup: (orderId: string, groupId: string) => void;
  /** Grubun ortak yüksekliğini yazar. `null` alanı boşaltır. Durum değişmez. */
  setQuickGroupHeight: (orderId: string, groupId: string, height: Measurement) => void;
  /**
   * Gruba yeni bir göz ekler — **`width` doğrudan verilir** (F0'daki
   * `width: null` doğup sonra doldurulan parçadan farklı olarak, burada
   * seri girişin kendisi "boş Tamam" ile "Sil"i (`width: null`) ayırt
   * ediyor, §10f/3). İlk göz eklendiğinde (siparişte bu ÖNCEKİ toplam göz
   * sayısı 0 ise) sipariş `'measuring'`e geçer — `markOrderMeasuring`
   * mantığı burada da çalışır, grup ekleme/ad/yükseklik eylemlerinde
   * ÇALIŞMAZ (§10c/7).
   */
  addQuickPane: (orderId: string, groupId: string, width: Measurement) => void;
  /** Bir gözün genişliğini yazar. `null` alanı boşaltır (F0-6 ile aynı kural). */
  setQuickPaneWidth: (orderId: string, groupId: string, paneId: string, width: Measurement) => void;
  /** Bir gözü siler; kalan gözler yeniden sıralanır. Onaysız (§10f/4: tek satır, geri alınabilir kadar ucuz). */
  removeQuickPane: (orderId: string, groupId: string, paneId: string) => void;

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
}

/**
 * Bir diziyi gösterim sırasıyla aynı şekilde, 0..n-1 aralığında kesintisiz
 * yeniden numaralar (G1 denetimi, madde 2; G5a'da genişlik parçalarına da
 * uygulanmak üzere genelleştirildi).
 *
 * Neden gerekli: `sortIndex` isterler §5'in sıralama alanı, Faz 1'de
 * SQLite'a yazılıp imalat föyünün satır sırasını belirleyecek. Diziden bir
 * öge silindiğinde geri kalanların `sortIndex`'i olduğu gibi bırakılırsa
 * boşluk kalır; yeni bir öge `array.length`'ten `sortIndex` alınca da bu
 * boşluğun ötesindeki bir değerle çakışabilir. `ORDER BY sort_index` bu
 * durumda belirsiz sonuç verir. Bu yüzden her ekleme/silme/sıralamadan
 * sonra tüm dizi burada yeniden numaralanır — çağıran taraf `sortIndex`
 * hesaplamaz.
 */
function reindex<T extends { sortIndex: number }>(items: T[]): T[] {
  return preserveIdentity(
    items,
    items.map((item, index) => (item.sortIndex === index ? item : { ...item, sortIndex: index }))
  );
}

/**
 * `rooms` alanının TEK hesaplama yeri (Sipariş Akışı Tur 1c-3, contract §6b
 * borç ödemesi). Seçili sipariş yoksa, eşleşen sipariş yoksa YA DA eşleşen
 * sipariş **hızlıysa** (Tur 2, contract §10b — `QuickOrder`ın `rooms` alanı
 * yok, ayrımlı birleşim bunu TypeScript düzeyinde zaten engelliyor) boş
 * dizi — `MeasurementStore.rooms`in başlangıç değeriyle aynı.
 *
 * Detaylı bir sipariş için `order.rooms` referansı OLDUĞU GİBİ döner (yeni
 * bir dizi üretilmez) — `measurementStore.test.ts`teki "rooms her zaman
 * orders[selectedOrderId].rooms ile birebir aynı referans" testi bunu
 * doğruluyor; referans korunmazsa `preserveIdentity`in no-op tespiti bozulur.
 */
function deriveRooms(orders: Order[], selectedOrderId: string | null): Room[] {
  if (selectedOrderId === null) return [];
  const order = orders.find((candidate) => candidate.id === selectedOrderId);
  return order !== undefined && order.mode === 'detailed' ? order.rooms : [];
}

/**
 * Seçili siparişin **detaylı** olup olmadığını kontrol eder (Tur 2, contract
 * §10i: "detaylı eylemler seçili sipariş hızlıysa no-op"). Oda/pencere
 * mutasyonu yapan eylemlerden `orders`ı yalnız `updateSelectedOrderRooms`
 * üzerinden değiştirenler bu kontrole ihtiyaç duymaz (o yardımcı zaten
 * `order.mode !== 'detailed'` iken kendiliğinden no-op'tur); ama `orders`
 * dışında BAŞKA alanları da (`selectedWindowId` gibi) aynı `set()`
 * çağrısında değiştiren eylemler (`addWindow`, `removeWindow`) bu kontrolü
 * açıkça yapar — yoksa "sipariş hızlı olduğu için oda mutasyonu no-op oldu"
 * ile "gerçekten değişti" ayrımı `orders` referansından okunamaz, yalnızca
 * `orders` değişmeyen ama `selectedWindowId` yine de güncellenen tutarsız
 * bir duruma düşülür.
 */
function isSelectedOrderDetailed(state: Pick<MeasurementStore, 'orders' | 'selectedOrderId'>): boolean {
  const order = state.orders.find((candidate) => candidate.id === state.selectedOrderId);
  return order !== undefined && order.mode === 'detailed';
}

/**
 * Seçili siparişin `rooms`unu `updater`la değiştirir, güncellenmiş `orders`
 * dizisini döner (Tur 1c-3, contract §6b). Oda/pencere mutasyonu yapan HER
 * eylem artık doğrudan `orders`ı değiştiriyor — `rooms` bundan `deriveRooms`
 * ile türetiliyor, ayrı bir yazım yolu yok (Tur 1c-1'in `syncOrderRooms`u
 * burada bitiyor).
 *
 * `orderId` `null` ise (savunma: oda mutasyonu seçili sipariş olmadan
 * tetiklenmemeli, ama çağıranlar zaten `addRoom` gibi giriş noktalarında
 * bunu koruyor) `orders` olduğu gibi döner. **Hedef sipariş hızlıysa da
 * aynı şekilde dokunulmadan döner** (Tur 2, contract §10i: "detaylı
 * eylemler seçili sipariş hızlıysa no-op") — `QuickOrder`ın `rooms` alanı
 * yok, ayrımlı birleşim bunu zaten TypeScript düzeyinde engelliyor, burada
 * yalnız çalışma zamanı karşılığı. `preserveIdentity` iki katmanda da
 * çalışıyor: `updater` no-op dönerse (`rooms === order.rooms`) o sipariş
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
      if (order.id !== orderId || order.mode !== 'detailed') return order;
      const rooms = preserveIdentity(order.rooms, updater(order.rooms));
      return rooms === order.rooms ? order : { ...order, rooms };
    })
  );
}

/**
 * Hızlı siparişin `groups`unu `updater`la değiştirir (Tur 2, contract §10i)
 * — `updateSelectedOrderRooms`in hızlı karşılığı. TEK yapısal fark:
 * `selectedOrderId`e değil açıkça verilen `orderId`ye bakar (contract §10d:
 * Hızlı Ölçü ekranı kendi route param'ından okur, `selectedOrderId`
 * hızlı siparişte hiç KURULMAZ).
 *
 * Hedef sipariş yoksa YA DA **detaylıysa** hiçbir şey yapmaz (§10i'nin öbür
 * yönü: "hızlı olmayan siparişte no-op") — detaylı bir sipariş üzerinde
 * grup/göz eylemi çalıştırmak, ayrımlı birleşimin engellemesi gereken tam
 * olarak o tutarsız duruma düşerdi.
 */
function updateQuickOrder(
  orders: Order[],
  orderId: string,
  updater: (groups: QuickGroup[]) => QuickGroup[]
): Order[] {
  return preserveIdentity(
    orders,
    orders.map((order) => {
      if (order.id !== orderId || order.mode !== 'quick') return order;
      const groups = preserveIdentity(order.groups, updater(order.groups));
      return groups === order.groups ? order : { ...order, groups };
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
 * taşınır") — Hızlı Ölçü'nün `nextGroupName`i (`quickMeasurement.ts`) aynı
 * yere delege ediyor, davranış DEĞİŞMEDİ.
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
 * **Parçaya bağlı her şey burada eşitlenir:** `updater` parçalara ne yaparsa
 * yapsın, sonrasında `reconcileHeightPoints` (G5b) ve `reconcileProductLayers`
 * (G6) çalışır. Böylece "her parça için tam olarak bir yükseklik noktası" ve
 * "konum referansı ya geçerlidir ya `null`dur" kuralları korunur. Kurallar bu
 * tek sınırda uygulandığı için çağıran eylemlerin hiçbiri bunları düşünmez —
 * parça silen bir eylemin yetim nokta ya da hayalet konum bırakması yapısal
 * olarak mümkün değil.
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
    const heightPoints = reconcileHeightPoints(widthSegments, targetWindow.heightPoints);
    const productLayers = reconcileProductLayers(widthSegments, targetWindow.productLayers);

    // Hiçbiri değişmediyse odayı olduğu gibi geri ver — yoksa hiçbir şey
    // yapmayan bir eylem (ör. ilk parçayı yukarı taşıma denemesi) yeni
    // referans üretir ve geçmiş yığınına boş bir adım yazılır (G8).
    if (
      widthSegments === targetWindow.widthSegments &&
      heightPoints === targetWindow.heightPoints &&
      productLayers === targetWindow.productLayers
    ) {
      return room;
    }

    const updatedWindow: Window = { ...targetWindow, widthSegments, heightPoints, productLayers };
    const windows = [...room.windows];
    windows[windowIndex] = updatedWindow;
    return { ...room, windows };
  }));
}

/**
 * Bir pencerenin ürün katmanlarını günceller. Parça listesine dokunmadığı için
 * eşitleme gerekmez — `updateWindowSegments`in ikizi, yükseklik tarafındaki
 * `updateWindowHeightPoints` ile aynı desen.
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
 * Bir pencerenin işaretlerini günceller. Parça listesine dokunmadığı için
 * eşitleme gerekmez — işaret pencereye aittir, parçaya değil (isterler §5:
 * `isaret` pencerenin altında, `parca_ref` taşımıyor).
 */
function updateWindowMarks(
  rooms: Room[],
  windowId: string,
  updater: (marks: Mark[]) => Mark[]
): Room[] {
  return preserveIdentity(rooms, rooms.map((room) => {
    const windowIndex = room.windows.findIndex((win) => win.id === windowId);
    if (windowIndex === -1) return room;

    const targetWindow = room.windows[windowIndex];
    const next = preserveIdentity(targetWindow.marks, updater(targetWindow.marks));
    if (next === targetWindow.marks) return room;

    const updatedWindow: Window = { ...targetWindow, marks: next };
    const windows = [...room.windows];
    windows[windowIndex] = updatedWindow;
    return { ...room, windows };
  }));
}

/**
 * Bir pencereyi odalar arasında id'ye göre bulup siler (G10c, contract §7m —
 * `updateWindowSegments`teki "hangi odada olduğunu bilmeye gerek yok" deseni).
 * Pencereyle birlikte içindeki genişlik parçaları, yükseklik noktaları, ürün
 * katmanları ve işaretler de gider — hepsi zaten pencerenin kendi alt ağacında,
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
 * Bir pencerenin yükseklik noktalarını günceller. `updateWindowSegments`in
 * yükseklik ikizi; parça listesine dokunmadığı için eşitleme (reconcile)
 * gerekmez — nokta kümesi zaten parçalardan türemiş durumda.
 */
function updateWindowHeightPoints(
  rooms: Room[],
  windowId: string,
  updater: (heightPoints: HeightPoint[]) => HeightPoint[]
): Room[] {
  return preserveIdentity(rooms, rooms.map((room) => {
    const windowIndex = room.windows.findIndex((win) => win.id === windowId);
    if (windowIndex === -1) return room;

    const targetWindow = room.windows[windowIndex];
    const next = preserveIdentity(targetWindow.heightPoints, updater(targetWindow.heightPoints));
    if (next === targetWindow.heightPoints) return room;

    const updatedWindow: Window = { ...targetWindow, heightPoints: next };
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
  editingRoomId: null,
  editingRoomDraft: '',
  editingRoomSelectAll: false,

  createOrder: (customerId, mode) => {
    get().commitEditingRoomName();
    const id = newId();
    set((state) => {
      const base = {
        id,
        customerId,
        number: nextOrderNumber(state.orders),
        status: 'draft' as const,
        orderDate: new Date().toISOString(),
        deliveryDate: null,
        modelNo: null,
        note: null,
      };

      if (mode === 'quick') {
        // Grup 1 ile doğar, `selectedOrderId` KURULMAZ (contract §10i) —
        // Hızlı Ölçü ekranı kendi route param'ından okur.
        const order: Order = {
          ...base,
          mode: 'quick',
          groups: [{ id: newId(), sortIndex: 0, name: nextGroupName([]), commonHeight: null, panes: [] }],
        };
        return { orders: [...state.orders, order] };
      }

      const order: Order = { ...base, mode: 'detailed', rooms: [] };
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
        // Hızlı siparişte oda yok — `selectedRoomId` `null` kalır (contract
        // §10d bu ekranı `/measurement`e hiç yönlendirmiyor olsa da, tip
        // güvenliği burada `order.rooms`a erişmeden önce daraltma ister).
        selectedRoomId: order.mode === 'detailed' ? (order.rooms[0]?.id ?? null) : null,
        selectedWindowId: null,
      };
    });
  },

  addRoom: () => {
    const selectedOrderId = get().selectedOrderId;
    if (selectedOrderId === null) return null; // contract §8: sipariş seçili değilken oda oluşmaz
    if (!isSelectedOrderDetailed(get())) return null; // contract §10i: hızlı siparişte no-op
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
      if (!isSelectedOrderDetailed(state)) return {}; // contract §10i: hızlı siparişte no-op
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
      if (!isSelectedOrderDetailed(state)) return {}; // contract §10i: hızlı siparişte no-op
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

  addWindow: (templateType) => {
    const id = newId();
    mutate((state) => {
      if (!isSelectedOrderDetailed(state)) return {}; // contract §10i: hızlı siparişte no-op
      const selectedId = state.selectedRoomId;
      if (selectedId === null) return {}; // secili oda yoksa akis baslamaz (contract SS7d)
      return {
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          rooms.map((room) => {
            if (room.id !== selectedId) return room;
            const widthSegments = createSegmentsForTemplate(templateType);
            const newWindow: Window = {
              id,
              sortIndex: room.windows.length,
              templateType,
              widthSegments,
              // Sifirdan pencerede de ayni kural: her parcaya bir yukseklik
              // noktasi (F0-4), hepsi `height: null` dogar (F0-6).
              heightPoints: reconcileHeightPoints(widthSegments, []),
              marks: [],
              productLayers: [],
              // En sagdaki pencerenin sagina, tasarimin araligiyla (G10f,
              // contract SS7m) — sablon secicinin ekledigi pencere de bu
              // fonksiyonu kullanir, ayri bir yerlesim hesabi yazilmaz.
              canvasPosition: nextWindowPosition(room.windows),
            };
            return { ...room, windows: [...room.windows, newWindow] };
          })
        ),
        selectedWindowId: id,
      };
    });
  },

  selectWindow: (id) => set({ selectedWindowId: id }),

  removeWindow: (windowId) =>
    mutate((state) => {
      if (!isSelectedOrderDetailed(state)) return {}; // contract §10i: hızlı siparişte no-op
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

  setSegmentHeight: (windowId, segmentId, height) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowHeightPoints(rooms, windowId, (heightPoints) =>
          heightPoints.map((point) =>
            point.segmentId === segmentId && point.height !== height ? { ...point, height } : point
          )
        )
      ),
    })),

  addSegment: (windowId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowSegments(rooms, windowId, (segments) =>
          reindex([...segments, { id: newId(), sortIndex: segments.length, name: null, width: null }])
        )
      ),
    })),

  removeSegment: (windowId, segmentId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowSegments(rooms, windowId, (segments) =>
          reindex(segments.filter((segment) => segment.id !== segmentId))
        )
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

  addProductLayer: (windowId, type, position) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createProductLayer(type, position)])
      ),
    })),

  removeProductLayer: (windowId, layerId) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowProductLayers(rooms, windowId, (layers) => layers.filter((layer) => layer.id !== layerId))
      ),
    })),

  toggleMark: (windowId, type) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
        updateWindowMarks(rooms, windowId, (marks) => toggleMarkInList(marks, type))
      ),
    })),

  // --- Hızlı Ölçü (Tur 2, contract §10f/§10i) ---
  // Ham `set` — Hızlı Ölçü'de geri al/ileri al yığını çizilmedi (§10a: tasarımın
  // üst barında yok), `mutate()`in oda-geçmişi sarmalayıcısına ihtiyaç yok.

  addQuickGroup: (orderId) =>
    set((state) => ({
      orders: updateQuickOrder(state.orders, orderId, (groups) => {
        const newGroup: QuickGroup = {
          id: newId(),
          sortIndex: groups.length,
          name: nextGroupName(groups.map((group) => group.name)),
          commonHeight: null,
          panes: [],
        };
        return reindex([...groups, newGroup]);
      }),
    })),

  renameQuickGroup: (orderId, groupId, name) => {
    const normalizedName = normalizeGroupName(name);
    if (normalizedName === null) return; // bos/yalniz-bosluk: mevcut ad korunur (contract §10c/2)
    set((state) => ({
      orders: updateQuickOrder(state.orders, orderId, (groups) =>
        preserveIdentity(
          groups,
          groups.map((group) =>
            group.id === groupId && group.name !== normalizedName ? { ...group, name: normalizedName } : group
          )
        )
      ),
    }));
  },

  removeQuickGroup: (orderId, groupId) =>
    set((state) => ({
      orders: updateQuickOrder(state.orders, orderId, (groups) =>
        reindex(groups.filter((group) => group.id !== groupId))
      ),
    })),

  setQuickGroupHeight: (orderId, groupId, height) =>
    set((state) => ({
      orders: updateQuickOrder(state.orders, orderId, (groups) =>
        preserveIdentity(
          groups,
          groups.map((group) =>
            group.id === groupId && group.commonHeight !== height ? { ...group, commonHeight: height } : group
          )
        )
      ),
    })),

  addQuickPane: (orderId, groupId, width) =>
    set((state) => {
      // `markOrderMeasuring` moddan bağımsız çalışır (yalnız `status`a
      // bakar) — hedef sipariş DETAYLIYSA `updateQuickOrder` grupları
      // no-op bırakır ama bu kontrol olmadan `markOrderMeasuring` yine de
      // o siparişin durumunu 'measuring'e çevirirdi (§10i'nin "hızlı
      // olmayan siparişte no-op" kuralını yarı yarıya ihlal ederdi). Bu
      // yüzden mod burada AÇIKÇA kontrol edilir.
      const targetOrder = state.orders.find((order) => order.id === orderId);
      if (targetOrder === undefined || targetOrder.mode !== 'quick') return {};

      // İlk göz eklendiğinde sipariş 'measuring'e geçer, geri dönmez
      // (contract §10c/7 — `roomMissing`in "measuring" geçişiyle aynı ilke).
      // Grup ekleme/ad/yükseklik eylemleri bu satırdan GEÇMEZ, yalnız göz
      // ekleme tetikler.
      const orders = markOrderMeasuring(
        updateQuickOrder(state.orders, orderId, (groups) =>
          groups.map((group) => {
            if (group.id !== groupId) return group;
            const newPane: QuickPane = { id: newId(), sortIndex: group.panes.length, width };
            return { ...group, panes: [...group.panes, newPane] };
          })
        ),
        orderId
      );
      return { orders };
    }),

  setQuickPaneWidth: (orderId, groupId, paneId, width) =>
    set((state) => ({
      orders: updateQuickOrder(state.orders, orderId, (groups) =>
        groups.map((group) => {
          if (group.id !== groupId) return group;
          const panes = preserveIdentity(
            group.panes,
            group.panes.map((pane) => (pane.id === paneId && pane.width !== width ? { ...pane, width } : pane))
          );
          return panes === group.panes ? group : { ...group, panes };
        })
      ),
    })),

  removeQuickPane: (orderId, groupId, paneId) =>
    set((state) => ({
      orders: updateQuickOrder(state.orders, orderId, (groups) =>
        groups.map((group) =>
          group.id !== groupId ? group : { ...group, panes: reindex(group.panes.filter((pane) => pane.id !== paneId)) }
        )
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
  };
});
