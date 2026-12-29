import { Keyboard } from 'react-native';

import { addNamedRoom } from '@shared/domain/quickMeasure';
import { addRoomToRooms, removeRoomFromRooms, renameRoomInRooms, normalizeRoomName } from '@shared/domain/structureEdits';
import {
  deriveRooms,
  hasSelectedOrder,
  isSelectedOrderLocked,
  markOrderMeasuring,
  updateSelectedOrderRooms,
} from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

export function createRoomActions({ set, get }: StoreContext): Pick<
  MeasurementStore,
  | 'addRoom'
  | 'addNamedRoom'
  | 'removeRoom'
  | 'selectRoom'
  | 'renameRoom'
  | 'beginEditingRoomName'
  | 'setEditingRoomDraft'
  | 'commitEditingRoomName'
> {
  return {
    addRoom: () => {
      const selectedOrderId = get().selectedOrderId;
      if (selectedOrderId === null) return null; // contract §8: sipariş seçili değilken oda oluşmaz
      if (!hasSelectedOrder(get())) return null; // seçili sipariş listede yoksa oda oluşmaz
      if (isSelectedOrderLocked(get())) return null; // kilitli siparişe oda eklenmez (L-b)
      // Başka bir odanın satır içi ad düzenlemesi açıksa önce commit edilir
      // (G10l-2, contract §7m: "başka odayı seçme" kapatan olaylardan biri —
      // yeni oda ekleme de seçimi değiştirir, `selectRoom`la aynı kural).
      get().commitEditingRoomName();
      let id = '';
      // Ham `set` — oda ekleme geçmişe girmez (G10b, contract §7m).
      set((state) => {
        const added = addRoomToRooms(deriveRooms(state.orders, selectedOrderId));
        id = added.roomId;
        // İlk oda eklendiğinde sipariş 'measuring'e geçer, geri dönmez
        // (contract §7c, §7c-2/3) — `markOrderMeasuring` yalnız hâlâ 'draft'
        // olan siparişte bir şey değiştirir.
        const orders = markOrderMeasuring(
          updateSelectedOrderRooms(state.orders, selectedOrderId, () => added.rooms),
          selectedOrderId
        );
        return { orders, rooms: added.rooms, selectedRoomId: added.roomId };
      });
      return id;
    },

    addNamedRoom: (name, baseBoxDp) => {
      const selectedOrderId = get().selectedOrderId;
      if (selectedOrderId === null || !hasSelectedOrder(get()) || isSelectedOrderLocked(get())) return null;
      get().commitEditingRoomName();
      const added = addNamedRoom(deriveRooms(get().orders, selectedOrderId), name, baseBoxDp);
      if (added === null) return null;
      set((state) => ({
        orders: markOrderMeasuring(updateSelectedOrderRooms(state.orders, selectedOrderId, () => added.rooms), selectedOrderId),
        rooms: added.rooms,
        selectedRoomId: added.roomId,
        selectedWindowId: added.windowId,
      }));
      return { roomId: added.roomId, windowId: added.windowId };
    },

    removeRoom: (id) =>
      // Ham `set` — oda silme geçmişe girmez ve artık geri alınamaz (G10b);
      // silinen odanın kendi geçmişi de temizlenir, yoksa aynı id yeniden
      // kullanılsa (pratikte olmaz, `newId()` çakışmaz) hayalet geçmiş kalırdı.
      set((state) => {
        if (!hasSelectedOrder(state)) return {}; // seçili sipariş listede yoksa no-op
        if (isSelectedOrderLocked(state)) return {}; // kilitli siparişte oda silinmez (L-b)
        const currentRooms = deriveRooms(state.orders, state.selectedOrderId);
        const remaining = removeRoomFromRooms(currentRooms, id);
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
        if (isSelectedOrderLocked(state)) return {}; // kilitli siparişte oda adı değişmez (L-b)
        const orders = updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          renameRoomInRooms(rooms, id, normalizedName)
        );
        return { orders, rooms: deriveRooms(orders, state.selectedOrderId) };
      });
    },

    beginEditingRoomName: (id, selectAll) => {
      const room = get().rooms.find((r) => r.id === id);
      if (room === undefined) return; // savunma: id eşleşmiyor
      if (isSelectedOrderLocked(get())) return; // kilitliyken ad düzenleme açılmaz (L-b)
      set({ editingRoomId: id, editingRoomDraft: room.name, editingRoomSelectAll: selectAll });
    },

    setEditingRoomDraft: (value) => {
      if (get().editingRoomId === null) return; // düzenleme kapalıyken taslak yazılmaz
      set({ editingRoomDraft: value });
    },

    commitEditingRoomName: () => {
      const { editingRoomId, editingRoomDraft } = get();
      if (editingRoomId === null) return; // zaten kapalı: no-op — klavyeyi de indirmeye gerek yok
      // Kilitliyse (L-b) ad yazılmaz; açık düzenleme yine de kapanır, taslak atılır.
      if (isSelectedOrderLocked(get())) {
        set({ editingRoomId: null, editingRoomDraft: '', editingRoomSelectAll: false });
        Keyboard.dismiss();
        return;
      }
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
  };
}
