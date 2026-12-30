import type { StoreApi } from 'zustand';

import type { SupplyMark } from '@shared/domain/supplyMarking';
import type { SupplySkip } from '@shared/sync/supplyWrite';
import type { ContractRole, ContractSnapshot } from '@shared/domain/contract';
import type { CompletionKind, Order, OrderItem, PaymentMethod } from '@shared/domain/order';
import type { OrderItemInput, SupplyTarget } from '@shared/domain/orderMoney';
import type { ComponentDetail, ComponentPick, LayerComponent } from '@shared/domain/layerComponents';
import type { OptionsPatch } from '@shared/domain/productOptions';
import type { Signature } from '@shared/domain/signature';
import type { SupplyStatus } from '@shared/domain/supplyStatus';
import type {
  CanvasPosition,
  CurtainSide,
  LayerAddonInput,
  Measurement,
  MechanicalProductType,
  NoteTarget,
  Room,
  SegmentKind,
} from '@shared/domain/types';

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
export interface RoomHistorySnapshot {
  room: Room;
  selectedWindowId: string | null;
}

/** Bir odanın geri/ileri yığınları. */
export interface RoomHistory {
  past: RoomHistorySnapshot[];
  future: RoomHistorySnapshot[];
}

/** Geçmiş yığınının üst sınırı (oda başına) tek yerde: `shared/domain/editHistory.ts` (Web D7a; panel de kullanır). */
export { HISTORY_LIMIT } from '@shared/domain/editHistory';

export interface MeasurementStore {
  /**
   * Siparişler (Sipariş Akışı Tur 1c, contract §6) — odaların TEK kalıcı yeri
   * ve tek doğruluk kaynağı. `rooms` alanı (aşağıda) buradan TÜRETİLİR, ayrı
   * bir kopya olarak yazılmaz (contract §6b borç ödemesi, Tur 1c-3 — bkz. o
   * alanın kendi JSDoc'u).
   */
  orders: Order[];
  /**
   * Görülmüş en büyük sipariş numarası, silinmişler dahil (Teslim D-b). Yeni
   * numara `max(canlı en büyük, bu) + 1`; silinen siparişin numarası geri
   * verilmez. Açılışta `loadAll`dan gelir, yeni sipariş açılınca güncellenir.
   */
  orderNumberFloor: number;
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
  /** Adıyla oda + bir boş pencere (telefon ölçüsü); boş adda ya da yazım kapalıyken `null`. Geçmişe girmez. */
  addNamedRoom: (name: string, baseBoxDp: number) => { roomId: string; windowId: string } | null;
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
  /** "Aynısından": pencereyi odasının sonuna kopyalar; kopyanın kimliği, yazılmazsa `null`. */
  copyWindow: (windowId: string, baseBoxDp: number) => string | null;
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
   * Pencereye tül ekler (Teslim Revize B-b): pencere başına sınır yok, her
   * çağrı yeni bir tül ekler (etiketler `Tül 1`, `Tül 2` …).
   */
  addTul: (windowId: string) => void;
  /**
   * Pencereye pencere kenarına yaslı fon ekler. Fon hep eklenebilir (Teslim Revize M6: aynı
   * tarafa ikinci fon içe kaydırılarak çizilir). Fon `null` ölçülerle doğar.
   */
  addFon: (windowId: string, side: CurtainSide) => void;
  /**
   * İki fonu TEK eylemle ekler; tek geri alma adımı. `segmentId` yoksa "Sol + Sağ" (Teslim G2, M6): iki kenar
   * fonu, her zaman. `segmentId` bir İÇ DUVARSA (`innerWalls`) "Orta" (M6): `right` fon duvarın ortasına yaslı
   * sola, `left` fon duvarın ortasına yaslı sağa açılır; iç duvar olmayan `segmentId` yok sayılır, geçmişe girmez.
   */
  addFonPair: (windowId: string, segmentId?: string) => void;
  /**
   * Pencereye güneşlik ekler (Fiyat contract F8): tül gibi ama pencere başına
   * sınır yok. Ölçüsüz doğar; önerilen miktar hesaplanabiliyorsa (pencere
   * toplamı ve pay biliniyorsa) miktar da aynı adımda yazılır.
   */
  addGuneslik: (windowId: string) => void;
  /**
   * Pencereye duvar kağıdı ekler (Teslim Revize L2): güneşlik gibi parçaya bağlı değil, pencere
   * başına sınır yok. Ölçüsüz doğar; ölçüsü eksik ölçü sayımına girer (fon/mekanik gibi).
   */
  addWallpaper: (windowId: string) => void;
  /**
   * Pencereye rustik ekler ve verilen tül/fonlara asar (Teslim Revize H2): pencerede
   * birden çok rustik olabilir; bir perde en çok bir rustikte. Penceredeki tül/fon
   * olmayan ya da başka rustike atanmış idler SESSİZCE düşer. Uzunluk `null` doğar
   * (elle girilir, H3). Tek mutate, tek geri alma adımı.
   */
  addRustik: (windowId: string, attachedLayerIds?: readonly string[]) => void;
  /**
   * Rustiğin atandığı perdeleri değiştirir (H2/5): aynı doğrulama (yalnız bu
   * penceredeki tül/fon, başka rustikte olmayan); aynı küme no-op, geçmişe girmez.
   */
  setRustikAttachments: (windowId: string, rustikId: string, attachedLayerIds: readonly string[]) => void;
  /**
   * Katmana kumaş bağlar (Fiyat contract F5): katalogdaki birim fiyat katmana
   * KOPYALANIR (katalog fiyatı sonradan değişirse katman değişmez) ve kumaşın
   * "son kullanıldı" damgası yazılır. Kumaş yoksa, arşivliyse ya da birimi
   * ürünün birimiyle (F6) eşleşmiyorsa yok sayılır. `null` kumaşı kaldırır,
   * birim fiyata dokunmaz.
   */
  setLayerFabric: (windowId: string, layerId: string, fabricId: string | null) => void;
  /**
   * Katmana perde türü bağlar (Teslim Revize V2; yalnız jaluzi): türün fiyatı satırın birim fiyatına KOPYALANIR
   * (F5), tür fiyatı boşsa mevcut fiyat kalır; birim türün birimi (m²). `null` türü kaldırır, fiyata dokunmaz.
   * Yok olan, arşivli ya da ürün tipine uymayan tür yok sayılır. Tür seçiliyken `setLayerFabric` fiyatı değiştirmez,
   * kaydı yalnız bilgi olarak yazar.
   */
  setLayerVariant: (windowId: string, layerId: string, variantId: string | null) => void;
  /**
   * "Hepsine Uygula" (Teslim Revize AV2): satırın katalog kaydı, birim fiyatı, birimi, türü ve pile türü aynı penceredeki
   * eş satırlara (`pricingPeers`) kopyalanır; dolu olanların üzerine yazar, miktar ve elle/otomatik durumu kopyalanmaz.
   * Tek mutate (tek geri alma adımı), sonra miktarlar yeniden hesaplanır; kilitli siparişte hiçbir şey yazmaz.
   * Dönüş: eş satır sayısı (kilitliyse, eş ya da kopyalanacak bir şey yoksa 0).
   */
  applyPricingToPeers: (windowId: string, layerId: string) => number;
  /**
   * Tül/fonun pile türünü yazar ve otomatik moddaysa miktarı yeniden hesaplar.
   * Diğer katmanlarda (güneşlik pilesiz) ve yok/arşivli pile türünde yok sayılır.
   */
  setLayerPleat: (windowId: string, layerId: string, pleatTypeId: string | null) => void;
  /** Miktarı elle yazar ve katmanı ELLE moda alır (F4): girdiler değişse de miktar dokunulmaz. Negatif yok sayılır. */
  setLayerQuantity: (windowId: string, layerId: string, quantity: number | null) => void;
  /** "Önerilene dön" (F4): otomatik moda geçer ve miktarı önerilenle yeniden yazar. */
  resetLayerQuantity: (windowId: string, layerId: string) => void;
  /** Birim fiyatı elle yazar (`null` boşaltır); negatif yok sayılır. */
  setLayerUnitPrice: (windowId: string, layerId: string, unitPrice: number | null) => void;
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
   * Bir ürünün (fon, mekanik, tül, rustik) genişlik/yüksekliğini yazar (§3g-2/1 — sağ
   * paneldeki çip çağırır). `null` alanı boşaltır. Tülün ve rustiğin ölçüsü isteğe
   * bağlı (§3g-4/1, B-d); eksik sayımına girmez. Rustikte yalnız `width` (uzunluk)
   * yazılır, `height` yok sayılır.
   */
  setProductSize: (windowId: string, layerId: string, axis: 'width' | 'height', value: Measurement) => void;
  /**
   * Stor / jaluzi / plise zincir yönünü yazar (Teslim Revize B-f): `left` / `right`,
   * `null` seçimi kaldırır. Mekanik olmayan katman ve değişmeyen değer sessizce yok
   * sayılır (geçmişe girmez); kilitli siparişte yazmaz.
   */
  setLayerChainSide: (windowId: string, layerId: string, side: CurtainSide | null) => void;
  /**
   * Ürünün "Siparişe dahil" anahtarı (Teslim Revize B-g): kapalı ürünün fiyatı görünür
   * ama toplama, eksik sayımına, föye ve sözleşmeye girmez. Değişmeyen değer no-op
   * (geçmişe girmez); kilitli siparişte yazmaz.
   */
  setLayerIncluded: (windowId: string, layerId: string, included: boolean) => void;
  /**
   * Ürün seçeneklerini günceller (Teslim Revize L4): yalnız değişen alanlar (`OptionsPatch`); üst seçim
   * (malzeme, çalışma şekli) değişince geçersiz alt seçimler temizlenir (`mergeOptions`). Çiftli plise
   * türü seçilince alt bölme doğar, başka tür seçilince alt bölme silinir; tür ve kasa rengi çiftte ortaktır
   * (L3/8). Seçeneği olmayan katman, bilinmeyen id ve değişmeyen yama no-op (geçmişe girmez); kilitli
   * siparişte yazmaz. Tek mutate, tek geri alma adımı.
   */
  setLayerOptions: (windowId: string, layerId: string, patch: OptionsPatch) => void;
  /**
   * Ürün Ekle'nin Bileşen grubu (Teslim Revize AH): seçeneği yazar, `pick` varsa katalog kalemini kurar
   * (`applyLayerComponent`). Uygunsuz hedef no-op (geçmişe girmez); kilitli siparişte yazmaz; tek geri al adımı.
   */
  addLayerComponent: (windowId: string, layerId: string, component: LayerComponent, detail: ComponentDetail, pick: ComponentPick | null) => void;
  /**
   * Katmana ek kalem ekler (Teslim Revize L6): ad, birim, miktar × birim fiyat (`source: 'manual'`). Boş ad ve
   * geçersiz sayı no-op; kilitli siparişte yazmaz; geri al çalışır.
   */
  addLayerAddon: (windowId: string, layerId: string, input: LayerAddonInput) => void;
  /** Ek kalemi günceller (kaynağı değişmez); bilinmeyen kalem, geçersiz girdi ve değişmeyen değer no-op. */
  updateLayerAddon: (windowId: string, layerId: string, addonId: string, input: LayerAddonInput) => void;
  /** Ek kalemi kaldırır (motor kalemi dahil); bilinmeyen kalem no-op. */
  removeLayerAddon: (windowId: string, layerId: string, addonId: string) => void;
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
  /** Ürün katmanını siler. */
  removeProductLayer: (windowId: string, layerId: string) => void;
  /** Hızlı ürün çipi (telefon): `quickProductChips` anahtarından ürün ekler; eklenenin (çiftte ilk bölmenin) kimliği. */
  addQuickProduct: (windowId: string, key: string) => string | null;
  /**
   * "Diğerlerine uygula" (telefon): katalog kaydı, pile/tür ve birim fiyat işin bütün odalarındaki aynı türden ürünlere
   * yazılır. `roomIds` değişen odalardır; her biri kendi geçmişine bir adım alır (`undoRooms`).
   */
  applyPricingInJob: (layerId: string) => { count: number; roomIds: string[] };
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
  /** Verilen odaların her birinde son adımı geri alır; açık oda değişmez. */
  undoRooms: (roomIds: readonly string[]) => void;
  /** Seçili odada geri alınan son değişikliği tekrar uygular. İleri yığını boşsa hiçbir şey yapmaz. */
  redo: () => void;
  /**
   * Açılışta veritabanından yüklenen siparişleri store'a koyar (Kalıcılık
   * contract §4). Geçmiş yığınına GİRMEZ; seçimleri (`selectedOrderId`,
   * `selectedRoomId`, `selectedWindowId`) ve bütün oda geçmişlerini (K6)
   * sıfırlar, açık satır içi/not düzenlemelerini kapatır. Yazım üretmez.
   * `changedOrderIds` (senkron çekmesi, K5-4 ve Tablet Canlı B2): seçili sipariş durduğu sürece seçim korunur.
   * Seçili sipariş değişmediyse geri-al yığını da kalır; uzaktan değiştiyse yığın temizlenir, silinen odada ilk oda
   * seçilir. Verilmezse (yedekten geri yükleme) ya da sipariş silindi / arşivlendiyse her şey sıfırlanır.
   */
  hydrateOrders: (orders: Order[], orderNumberFloor?: number, options?: { changedOrderIds?: ReadonlySet<string> }) => void;
  /**
   * Verilen siparişleri arşivler: `archivedAt = at` (Kalıcılık K5, silme
   * DEĞİL). Zaten arşivli siparişin damgası değişmez; bilinmeyen id yok
   * sayılır. Ekranlar müşteri arşivi için bunu değil `archiveCustomer`i
   * çağırır (müşteri + siparişler tek yerden).
   */
  archiveOrders: (ids: readonly string[], at: string) => void;
  /**
   * Siparişleri arşivden çıkarır: `archivedAt = null` (Arşiv Arama A-f).
   * Kilit, numara, içerik değişmez. Bilinmeyen/zaten aktif id yok sayılır.
   * Ekranlar `unarchiveCustomer`/`unarchiveOrder`i çağırır (`restoreFromArchive.ts`).
   */
  unarchiveOrders: (ids: readonly string[]) => void;
  /**
   * Siparişi kalıcı siler (Teslim D-f): store'dan ÇIKARIR; persister farkı
   * siparişi ve bütün çocuk satırlarını tombstone yazar. Kuralı kendisi denetler
   * kayıt yoksa no-op, `false` döner.
   */
  deleteOrder: (orderId: string) => boolean;
  /**
   * Müşterinin bütün siparişlerini siler (müşteri silmenin parçası, D-f).
   * İmzalı sipariş engel değildir (Teslim S1). Ekran
   * bunu doğrudan çağırmaz; `deleteCustomer` çağırır.
   */
  deleteOrdersOfCustomer: (customerId: string) => boolean;
  /**
   * Sipariş Özeti eylemleri (contract §4). Oda geçmişine (undo) GİRMEZ:
   * sipariş düzeyi, ham `set`. Bilinmeyen sipariş/kalem id'si ve değişmeyen
   * değer no-op'tur (referans aynı kalır, yazım üretmez). Tutar `null` =
   * girilmedi (kural 1); `NaN`/sonsuz reddedilir (no-op).
   */
  setOrderDiscount: (orderId: string, amount: number | null) => void;
  /**
   * İskonto böleni (Teslim Revize AG): `35.000 / 1,2`. Böleni yazar, eski `discount` ve `discountPercent`i `null`
   * yapar; `null` üçünü de boşaltır. `1` ve altı ile `NaN` no-op. Kilitli siparişte no-op.
   */
  setOrderDiscountDivisor: (orderId: string, divisor: number | null) => void;
  /** Kaporayı ve ödeme türünü yazar (Teslim Revize AU); `amount` `null` ise tür de `null` olur. Kilitli siparişte de çalışır. */
  setOrderDeposit: (orderId: string, amount: number | null, method?: PaymentMethod | null, on?: string) => void;
  /** Beklemeye al / notu değiştir / devam et (BO §1); onaylı, tamamlanmış ve iptal işte no-op. */
  holdOrder: (orderId: string, at: string, note: string | null) => void;
  setHoldNote: (orderId: string, note: string | null) => void;
  resumeOrder: (orderId: string) => void;
  /**
   * Kaporadan sonraki ödeme ekler (Teslim Revize AR); yeni ödemenin kimliğini döner. `amount` sonlu ve > 0,
   * `paidOn` geçerli `YYYY-MM-DD` olmalı, yoksa `null` (kayıt açılmaz). Kilitli siparişte de çalışır.
   * Liste tarihe göre artan, eşit tarihte ekleme sırasıdır.
   */
  addOrderPayment: (orderId: string, amount: number, paidOn: string, method?: PaymentMethod | null) => string | null;
  /** Ödemenin tutarını, tarihini ve/veya türünü düzeltir; geçersiz değer no-op. Kilitli siparişte de çalışır. */
  updateOrderPayment: (orderId: string, paymentId: string, patch: { amount?: number; paidOn?: string; method?: PaymentMethod | null }) => void;
  /** Ödemeyi siler (kalıcı katmanda tombstone). Kilitli siparişte de çalışır. */
  removeOrderPayment: (orderId: string, paymentId: string) => void;
  /** `YYYY-MM-DD` (`deliveryDateFromPicker`) ya da `null` (temizle). */
  setDeliveryDate: (orderId: string, date: string | null) => void;
  /**
   * Sipariş tarihi (Teslim J4): `YYYY-MM-DD` yerel gün; saklanan değer o günün
   * yerel 12:00'si (ISO). Kilitliyken no-op, aynı gün no-op, bozuk gün no-op.
   */
  setOrderDate: (orderId: string, day: string) => void;
  /**
   * Sipariş notu (Sipariş Başlığı H-a): serbest metin, kırpılır, boş → `null`.
   * Kilit korumalı (kilitliyken yazmaz); değişmeyen değer no-op. Model no eylemi
   * Teslim D-g'de kalktı.
   */
  setOrderNote: (orderId: string, text: string) => void;
  /**
   * Ödeme şartları (Teslim Revize P2): kırpılır, boş → `null`. Kilit korumasının dışında
   * (kilitliyken yazılır) ama sözleşmede en az bir imza varsa no-op.
   */
  setOrderPaymentTerms: (orderId: string, text: string) => void;
  /** Aksesuar kalemi ekler (sona). Ad kırpılır; boş ad kabul edilmez: `null` döner. Yeni kalemin id'sini döndürür. */
  addOrderItem: (orderId: string, input: OrderItemInput) => string | null;
  /** Kalemi günceller; boş ad ya da bilinmeyen id no-op. */
  updateOrderItem: (orderId: string, itemId: string, input: OrderItemInput) => void;
  removeOrderItem: (orderId: string, itemId: string) => void;
  /**
   * Satırın ürün durumu (Teslim Revize AK): ürün katmanı, ek kalem ya da aksesuar. Kilit korumasının DIŞINDA:
   * kilitli ve imzalı siparişte de değişir, sözleşmeye dokunmaz. Bulunamayan hedef ve aynı değer no-op.
   */
  setSupplyStatus: (orderId: string, target: SupplyTarget, status: SupplyStatus) => void;
  /**
   * Yalnız siparişe dahil olup `not_ordered` olan satırları (katman, ek kalem, aksesuar) `ordered` yapar;
   * ileri durumları geri almaz, dahil olmayana dokunmaz. Kilitli siparişte de çalışır.
   */
  markAllOrdered: (orderId: string) => void;
  /**
   * Ürün Takibi işaretlemesi (UT3): birden çok işin değişikliği TEK yazımda. Tutuşu başkasında olan iş atlanır
   * (`skipped`); kilitli işte de çalışır.
   */
  markSupply: (marks: readonly SupplyMark[]) => { written: SupplyMark[]; skipped: SupplySkip[] };
  /**
   * Sipariş föyü gönderildi (Teslim Revize BH): verilen katmanlardan yalnız `not_ordered` olanları `ordered` yapar, TEK yazımla.
   * İleri durumlara, ek kalemlere ve aksesuarlara dokunmaz. Kilitli siparişte çalışır, iptal siparişte no-op.
   */
  markLayersOrdered: (orderId: string, layerIds: readonly string[]) => void;
  /**
   * Siparişi kilitler (`lockedAt = now`, ISO). Zaten kilitliyse no-op (tarih
   * değişmez). Kilitliyken yalnız `setOrderDeposit`, ödeme eylemleri ve `setDeliveryDate`
   * çalışır; ölçü/fiyat/not/oda/iskonto/aksesuar/geri al-ileri al no-op'tur
   * (Siparişi Kilitle L-b). Koruma: `mutate()` (oda içi), `patchOrder()`
   * (sipariş düzeyi), oda ve geçmiş eylemlerinin başı.
   */
  lockOrder: (orderId: string, now: string) => void;

  /**
   * Montaj bölümü (§5): onaylanmış işte de yazılır; iptal ve arşivli işte no-op. Tamamlamak açık işi aynı anda
   * onaylar; geri almak onayı, sözleşmeyi ve montaj gününü bırakır.
   */
  completeOrder: (orderId: string, at: string, kind: CompletionKind) => void;
  reopenCompletion: (orderId: string) => void;
  /** `day` = `YYYY-MM-DD`; `null` tarihi kaldırır. */
  setInstallationDay: (orderId: string, day: string | null, time: string | null) => void;
  /**
   * Siparişi iptal eder (Teslim Revize BE; `cancelledAt = at`, ISO). Zaten iptalse no-op. Kilitli sipariş de iptal
   * edilir; kilit, sözleşme ve imzalar yerinde kalır. İptal sipariş bundan sonra tamamen salt okunur (`uncancelOrder` hariç).
   */
  cancelOrder: (orderId: string, at: string) => void;
  /** İptali geri alır: kilitliyse "Tamamlandı"ya, değilse "Ölçü alınıyor"a (`measuring`) döner. İptal değilse no-op. */
  uncancelOrder: (orderId: string) => void;
  /**
   * Kilidi kaldırır (`lockedAt = null`). Onay sorusu ekranın işi. Kilitli değilse no-op.
   * Varsayılan: sözleşme kaydı (görüntü + imzalar) aynı yazımda silinir (S-g). `keepContract: true`
   * (Teslim Revize P3): sözleşme olduğu gibi kalır, `contract.reopenedAt` `at` zamanını (verilmezse şimdiyi)
   * alır. `lockOrder` sözleşmeye ve `reopenedAt`e dokunmaz.
   */
  unlockOrder: (orderId: string, options?: { keepContract?: boolean; at?: string }) => void;
  /**
   * İmza atar ya da yeniler (Sözleşme + İmza S-f, S-k). Yalnız KİLİTLİ siparişe;
   * kilitsizde ya da geçersiz (çok kısa) imzada no-op, `false`. İlk imzada
   * `snapshot` anlık görüntü olarak saklanır; sonraki imzalarda ve yenilemede
   * mevcut görüntü kalır, verilen `snapshot` yok sayılır. `nationalId` (P2) yalnız
   * müşteri imzasında yazılır (verilmezse mevcut değer kalır; 1-10 hane reddedilir, `false`);
   * satıcı imzası değeri değiştirmez.
   */
  signContract: (
    orderId: string,
    role: ContractRole,
    signature: Signature,
    snapshot: ContractSnapshot,
    at: string,
    nationalId?: string | null,
  ) => boolean;
}

/** Durumu değişecek satır ve aksesuar girişi: tanım shared'da (Web D3a), burada yeniden dışa aktarılır. */
export type { OrderItemInput, SupplyTarget };

/** Slice fabrikalarına verilen ortak bağlam: ham `set`/`get` ve geçmişe yazan `mutate` (kökte tanımlı). */
export interface StoreContext {
  set: StoreApi<MeasurementStore>['setState'];
  get: StoreApi<MeasurementStore>['getState'];
  mutate: (updater: (state: MeasurementStore) => Partial<MeasurementStore>) => void;
}
