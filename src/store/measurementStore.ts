import { create } from 'zustand';

import { createSegmentsForTemplate } from '../domain/template';
import type { Measurement, Room, TemplateType, Window } from '../domain/types';
import { newId } from '../lib/id';
import { normalizeRoomName } from '../lib/roomName';

/**
 * Ölçü Ekranı'nın tek domain deposu (contract §1: Zustand, `useState` değil).
 * Ekran ve component dosyaları domain verisini burada tutar; kendi state'lerini
 * yalnız geçici UI durumu (metin girişi taslağı vb.) için kullanabilir.
 */
interface MeasurementStore {
  rooms: Room[];
  selectedRoomId: string | null;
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
   * Seçili odaya şablondan bir pencere ekler (F0-2, contract §7d). Seçili
   * oda yoksa hiçbir şey yapmaz — akış seçili oda olmadan başlamaz. UI zaten
   * bu girişi seçili oda yokken göstermez; burada da savunma amaçlı korunur.
   */
  addWindow: (templateType: TemplateType) => void;
  /**
   * Bir genişlik parçasının değerini yazar (F0-7, contract §7f — tuş
   * takımının `Tamam`/`Sil` tuşları çağırır). `width: null` alan
   * boşaltmak için de kullanılır (`Sil`); `0` bir ölçü değildir, bu yol
   * `Measurement` tipini korur, ham sıfır yazmaz. Eşleşen pencere/parça
   * yoksa sessizce hiçbir şey yapmaz.
   */
  setSegmentWidth: (windowId: string, segmentId: string, width: Measurement) => void;
}

/**
 * Odaları gösterim sırasıyla aynı şekilde, 0..n-1 aralığında kesintisiz
 * yeniden numaralar (G1 denetimi, madde 2).
 *
 * Neden gerekli: `sortIndex` isterler §5'in sıralama alanı, Faz 1'de
 * SQLite'a yazılıp imalat föyünün satır sırasını belirleyecek. Diziden bir
 * oda silindiğinde geri kalanların `sortIndex`'i olduğu gibi bırakılırsa
 * boşluk kalır; yeni bir oda `state.rooms.length`'ten `sortIndex` alınca da
 * bu boşluğun ötesindeki bir değerle çakışabilir (`A:0 C:2` + yeni `D` →
 * `D:2`, `C` ile çakışıyor). `ORDER BY sort_index` bu durumda belirsiz
 * sonuç verir. Bu yüzden her ekleme/silmeden sonra tüm dizi burada yeniden
 * numaralanır — çağıran taraf `sortIndex` hesaplamaz.
 */
function reindex(rooms: Room[]): Room[] {
  return rooms.map((room, index) => (room.sortIndex === index ? room : { ...room, sortIndex: index }));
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

export const useMeasurementStore = create<MeasurementStore>((set) => ({
  rooms: [],
  selectedRoomId: null,

  addRoom: () => {
    const id = newId();
    set((state) => {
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
    set((state) => {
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
    set((state) => ({
      rooms: state.rooms.map((room) => (room.id === id ? { ...room, name: normalizedName } : room)),
    }));
  },

  addWindow: (templateType) =>
    set((state) => {
      const selectedId = state.selectedRoomId;
      if (selectedId === null) return {}; // secili oda yoksa akis baslamaz (contract SS7d)
      return {
        rooms: state.rooms.map((room) => {
          if (room.id !== selectedId) return room;
          const newWindow: Window = {
            id: newId(),
            sortIndex: room.windows.length,
            templateType,
            widthSegments: createSegmentsForTemplate(templateType),
            heightPoints: [],
            marks: [],
            productLayers: [],
          };
          return { ...room, windows: [...room.windows, newWindow] };
        }),
      };
    }),

  setSegmentWidth: (windowId, segmentId, width) =>
    set((state) => ({
      rooms: state.rooms.map((room) => {
        const windowIndex = room.windows.findIndex((win) => win.id === windowId);
        if (windowIndex === -1) return room;

        const targetWindow = room.windows[windowIndex];
        const updatedWindow: Window = {
          ...targetWindow,
          widthSegments: targetWindow.widthSegments.map((segment) =>
            segment.id === segmentId ? { ...segment, width } : segment
          ),
        };

        const windows = [...room.windows];
        windows[windowIndex] = updatedWindow;
        return { ...room, windows };
      }),
    })),
}));
