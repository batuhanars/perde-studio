import { create } from 'zustand';

import { createHistoryActions } from './measurement/historyActions';
import { createOrderActions } from './measurement/orderActions';
import { createProductActions } from './measurement/productActions';
import { createRoomActions } from './measurement/roomActions';
import { deriveRooms, isSelectedOrderLocked } from './measurement/roomTree';
import { HISTORY_LIMIT, type MeasurementStore, type RoomHistorySnapshot, type StoreContext } from './measurement/types';
import { createWindowActions } from './measurement/windowActions';
import { guardWrites } from './writeGate';

/**
 * Salt okunur kapı (Tablet W5b): seçim, not görüntüleme ve sunucudan yükleme açık kalır, geri kalan her eylem
 * (oda/pencere/ürün/fiyat/ödeme/kilit/imza/arşiv/silme, geri al-yinele) reddedilir ve reddedilince state'e dokunmaz.
 */
const WRITE_GATE = {
  allow: ['selectOrder', 'selectRoom', 'selectWindow', 'openNote', 'closeNote', 'setEditingRoomDraft', 'hydrateOrders'],
  fallbacks: {
    createOrder: '',
    addRoom: null,
    addNamedRoom: null,
    copyWindow: null,
    addQuickProduct: null,
    applyPricingInJob: { count: 0, roomIds: [] },
    applyPricingToPeers: 0,
    deleteOrder: false,
    deleteOrdersOfCustomer: false,
    addOrderPayment: null,
    addOrderItem: null,
    signContract: false,
    markSupply: { written: [], skipped: [] },
  },
} as const;

/**
 * Ölçü Ekranı'nın tek domain deposu (contract §1: Zustand, `useState` değil).
 * Ekran ve component dosyaları domain verisini burada tutar; kendi state'lerini
 * yalnız geçici UI durumu (metin girişi taslağı vb.) için kullanabilir.
 */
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
      // Kilit koruması (Siparişi Kilitle L-b): kilitli siparişte oda içi hiçbir
      // eylem state'i değiştirmez, geçmişe adım yazmaz. Tek yer burası.
      if (isSelectedOrderLocked(state)) return {};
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

  const ctx: StoreContext = { set, get, mutate };

  return guardWrites({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
    editingNote: null,
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,

    ...createOrderActions(ctx),
    ...createRoomActions(ctx),
    ...createWindowActions(ctx),
    ...createProductActions(ctx),
    ...createHistoryActions(ctx),
  } satisfies MeasurementStore, WRITE_GATE);
});
