import { create } from 'zustand';

import { reconcileHeightPoints } from '../domain/heightPoint';
import { toggleMark as toggleMarkInList } from '../domain/mark';
import { createProductLayer, reconcileProductLayers } from '../domain/product';
import { createSegmentsForTemplate } from '../domain/template';
import type {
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
import { preserveIdentity } from '../lib/arrays';
import { newId } from '../lib/id';
import { normalizeRoomName } from '../lib/roomName';

/**
 * Ölçü Ekranı'nın tek domain deposu (contract §1: Zustand, `useState` değil).
 * Ekran ve component dosyaları domain verisini burada tutar; kendi state'lerini
 * yalnız geçici UI durumu (metin girişi taslağı vb.) için kullanabilir.
 */
/**
 * Geri alma için tutulan anlık görüntü (G8, contract §7k).
 *
 * Domain'in tamamı `rooms`ta; seçim de saklanıyor çünkü "odayı sil"i geri
 * almak o odayı yeniden SEÇMELİ — yoksa usta geri aldığı şeyi ekranda
 * bulamaz.
 */
interface HistorySnapshot {
  rooms: Room[];
  selectedRoomId: string | null;
  selectedWindowId: string | null;
}

/**
 * Geçmiş yığınının üst sınırı. Faz 0'da veri RAM'de ve küçük; yine de
 * sınırsız büyüme uzun bir saha oturumunda belleği şişirir. En eski adım
 * düşer — ustanın 50 adım geriye gitmesi gerçekçi değil.
 */
const HISTORY_LIMIT = 50;

interface MeasurementStore {
  rooms: Room[];
  selectedRoomId: string | null;
  /** Tuvalde hangi pencerenin seçili olduğu (G5a, contract §7g). Sağ panel bunu gösterir. */
  selectedWindowId: string | null;
  /**
   * Yeni oda ekler, adını kendisi üretir (`Oda N`) ve seçili yapar. Yeni odanın
   * id'sini döndürür — ekran bunu isim alanını odaklamak için kullanır (contract
   * §7b: ekleme sonrası isim alanı otomatik odaklanır). Odaklanma sinyali
   * store'da tutulmaz, bu yalnız çağırana bir dönüş değeri.
   */
  addRoom: () => string;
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
   * Seçili odaya şablondan bir pencere ekler (F0-2, contract §7d) ve yeni
   * pencereyi seçili yapar (G5a: sağ panel hemen onu göstersin). Seçili
   * oda yoksa hiçbir şey yapmaz — akış seçili oda olmadan başlamaz. UI zaten
   * bu girişi seçili oda yokken göstermez; burada da savunma amaçlı korunur.
   */
  addWindow: (templateType: TemplateType) => void;
  /** Tuvalde bir pencereye dokununca onu seçer (G5a, contract §7g). */
  selectWindow: (id: string | null) => void;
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

  /** Geri alınabilecek adımlar (en yenisi sonda). UI `past.length > 0` ile düğmeyi etkinleştirir. */
  past: HistorySnapshot[];
  /** İleri alınabilecek adımlar. Yeni bir değişiklik yapılınca **boşalır**. */
  future: HistorySnapshot[];
  /** Son domain değişikliğini geri alır. Geçmiş boşsa hiçbir şey yapmaz. */
  undo: () => void;
  /** Geri alınan son değişikliği tekrar uygular. İleri yığını boşsa hiçbir şey yapmaz. */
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

/** `Oda N` adlarını yakalar. Elle adlandırılmış odalar (`Salon`) eşleşmez. */
const ROOM_N_PATTERN = /^Oda (\d+)$/;

/**
 * Sıradaki `Oda N` adını üretir (G1b, contract §7b).
 *
 * Numara oda **sayısından** türetilmez — `sortIndex`'teki hatanın aynısına
 * düşer: silme sonrası çakışır (`Oda 1, Oda 2, Oda 3` → sil `Oda 2` →
 * sayıya göre "2 oda var" denip `Oda 3` üretilirse mevcut `Oda 3` ile
 * çakışır). Bunun yerine mevcut adlar `^Oda (\d+)$` kalıbıyla taranır, en
 * büyük numara bulunur, bir fazlası verilir. `Number(match[1])` burada bir
 * ölçü değeri değil — regex zaten yalnız rakam yakalıyor — bu yüzden
 * `parseNum`'ın kapsamına girmiyor (contract §5.3 ölçü metni
 * ayrıştırmasıyla ilgili).
 */
function nextRoomName(existingNames: readonly string[]): string {
  let highestNumber = 0;
  for (const name of existingNames) {
    const match = ROOM_N_PATTERN.exec(name);
    if (match === null) continue;
    const number = Number(match[1]);
    if (number > highestNumber) highestNumber = number;
  }
  return `Oda ${highestNumber + 1}`;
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

/** O anki domain durumunun anlık görüntüsü. */
function snapshotOf(state: MeasurementStore): HistorySnapshot {
  return {
    rooms: state.rooms,
    selectedRoomId: state.selectedRoomId,
    selectedWindowId: state.selectedWindowId,
  };
}

export const useMeasurementStore = create<MeasurementStore>((set) => {
  /**
   * Domain'i değiştiren HER eylem bunu kullanır, ham `set`i değil (G8,
   * contract §7k).
   *
   * İki iş yapıyor:
   * 1. Değişiklikten ÖNCEKİ durumu geçmişe yazar ve ileri yığınını boşaltır
   *    (yeni bir dal açıldı, eski ileri adımları artık geçersiz).
   * 2. **Hiçbir şey değişmediyse geçmişe yazmaz.** `rooms` referansı aynı
   *    kaldıysa eylem no-op'tur (ör. ilk parçayı yukarı taşıma denemesi,
   *    eşleşmeyen id ile yazma, aynı değeri tekrar girme). Referansın
   *    anlamlı olması `preserveIdentity`den geliyor; o olmasaydı her eylem
   *    yeni dizi üretir ve "Geri Al" ustaya hiçbir şey olmamış gibi
   *    görünürdü.
   *
   * Seçim eylemleri (`selectRoom`, `selectWindow`) bundan GEÇMEZ: seçim
   * domain değişikliği değil, geri alınacak bir şey de değil.
   */
  function mutate(updater: (state: MeasurementStore) => Partial<MeasurementStore>) {
    set((state) => {
      const patch = updater(state);
      const nextRooms = patch.rooms ?? state.rooms;
      if (nextRooms === state.rooms) return patch;

      const past = [...state.past, snapshotOf(state)];
      return {
        ...patch,
        past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past,
        future: [],
      };
    });
  }

  return {
  rooms: [],
  selectedRoomId: null,
  selectedWindowId: null,
  past: [],
  future: [],

  addRoom: () => {
    const id = newId();
    mutate((state) => {
      const newRoom: Room = {
        id,
        sortIndex: state.rooms.length,
        name: nextRoomName(state.rooms.map((room) => room.name)),
        windows: [],
      };
      return {
        rooms: reindex([...state.rooms, newRoom]),
        selectedRoomId: newRoom.id,
      };
    });
    return id;
  },

  removeRoom: (id) =>
    mutate((state) => {
      const remaining = reindex(state.rooms.filter((room) => room.id !== id));
      const removedWasSelected = state.selectedRoomId === id;
      return {
        rooms: remaining,
        selectedRoomId: removedWasSelected ? (remaining[0]?.id ?? null) : state.selectedRoomId,
      };
    }),

  selectRoom: (id) => set({ selectedRoomId: id }),

  renameRoom: (id, name) => {
    const normalizedName = normalizeRoomName(name);
    if (normalizedName === null) return; // bos/yalniz-bosluk: mevcut ad korunur, degisiklik yok
    mutate((state) => ({
      rooms: preserveIdentity(
        state.rooms,
        state.rooms.map((room) =>
          room.id === id && room.name !== normalizedName ? { ...room, name: normalizedName } : room
        )
      ),
    }));
  },

  addWindow: (templateType) => {
    const id = newId();
    mutate((state) => {
      const selectedId = state.selectedRoomId;
      if (selectedId === null) return {}; // secili oda yoksa akis baslamaz (contract SS7d)
      return {
        rooms: state.rooms.map((room) => {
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
          };
          return { ...room, windows: [...room.windows, newWindow] };
        }),
        selectedWindowId: id,
      };
    });
  },

  selectWindow: (id) => set({ selectedWindowId: id }),

  setSegmentWidth: (windowId, segmentId, width) =>
    mutate((state) => ({
      rooms: updateWindowSegments(state.rooms, windowId, (segments) =>
        segments.map((segment) =>
          segment.id === segmentId && segment.width !== width ? { ...segment, width } : segment
        )
      ),
    })),

  setSegmentHeight: (windowId, segmentId, height) =>
    mutate((state) => ({
      rooms: updateWindowHeightPoints(state.rooms, windowId, (heightPoints) =>
        heightPoints.map((point) =>
          point.segmentId === segmentId && point.height !== height ? { ...point, height } : point
        )
      ),
    })),

  addSegment: (windowId) =>
    mutate((state) => ({
      rooms: updateWindowSegments(state.rooms, windowId, (segments) =>
        reindex([...segments, { id: newId(), sortIndex: segments.length, name: null, width: null }])
      ),
    })),

  removeSegment: (windowId, segmentId) =>
    mutate((state) => ({
      rooms: updateWindowSegments(state.rooms, windowId, (segments) =>
        reindex(segments.filter((segment) => segment.id !== segmentId))
      ),
    })),

  moveSegmentUp: (windowId, segmentId) =>
    mutate((state) => ({
      rooms: updateWindowSegments(state.rooms, windowId, (segments) => {
        const index = segments.findIndex((segment) => segment.id === segmentId);
        if (index <= 0) return segments; // yok ya da zaten ilk sirada
        return swapSegments(segments, index, index - 1);
      }),
    })),

  moveSegmentDown: (windowId, segmentId) =>
    mutate((state) => ({
      rooms: updateWindowSegments(state.rooms, windowId, (segments) => {
        const index = segments.findIndex((segment) => segment.id === segmentId);
        if (index === -1 || index >= segments.length - 1) return segments; // yok ya da zaten son sirada
        return swapSegments(segments, index, index + 1);
      }),
    })),

  addProductLayer: (windowId, type, position) =>
    mutate((state) => ({
      rooms: updateWindowProductLayers(state.rooms, windowId, (layers) => [
        ...layers,
        createProductLayer(type, position),
      ]),
    })),

  removeProductLayer: (windowId, layerId) =>
    mutate((state) => ({
      rooms: updateWindowProductLayers(state.rooms, windowId, (layers) =>
        layers.filter((layer) => layer.id !== layerId)
      ),
    })),

  toggleMark: (windowId, type) =>
    mutate((state) => ({
      rooms: updateWindowMarks(state.rooms, windowId, (marks) => toggleMarkInList(marks, type)),
    })),

  undo: () =>
    set((state) => {
      const previous = state.past[state.past.length - 1];
      if (previous === undefined) return {};
      return {
        ...previous,
        past: state.past.slice(0, -1),
        future: [...state.future, snapshotOf(state)],
      };
    }),

  redo: () =>
    set((state) => {
      const next = state.future[state.future.length - 1];
      if (next === undefined) return {};
      return {
        ...next,
        past: [...state.past, snapshotOf(state)],
        future: state.future.slice(0, -1),
      };
    }),
  };
});
