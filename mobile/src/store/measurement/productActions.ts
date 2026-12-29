import {
  addFonInRooms,
  addFonPairInRooms,
  addGuneslikInRooms,
  addLayerAddonInRooms,
  addLayerComponentInRooms,
  addMechanicalInRooms,
  addMechanicalToEmptyGlassesInRooms,
  addRustikInRooms,
  addTulInRooms,
  addWallpaperInRooms,
  applyPricingToPeersInRooms,
  removeLayerAddonInRooms,
  removeProductLayerInRooms,
  resetLayerQuantityInRooms,
  setLayerChainSideInRooms,
  setLayerFabricInRooms,
  setLayerIncludedInRooms,
  setLayerOptionsInRooms,
  setLayerPleatInRooms,
  setLayerQuantityInRooms,
  setLayerUnitPriceInRooms,
  setLayerVariantInRooms,
  setMechanicalSegmentInRooms,
  setNoteInRooms,
  setProductSizeInRooms,
  setRustikAttachmentsInRooms,
  updateLayerAddonInRooms,
  type LayerEditCatalog,
} from '@shared/domain/layerEdits';
import { recordStep } from '@shared/domain/editHistory';
import { addQuickProduct, applyPricingInJob } from '@shared/domain/quickProducts';
import type { Room } from '@shared/domain/types';
import { useCatalogStore } from '../catalogStore';
import { deriveRooms, isSelectedOrderLocked, updateSelectedOrderRooms } from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

/**
 * Ürün eylemleri (Web D4a2): kurallar `shared/domain/layerEdits.ts`te, tablet ve panel aynı kodu kullanır.
 * Burada yalnız store bağlantısı kalır: katalog durumunu okumak, `mutate` (kilit koruması + geçmiş),
 * "kumaş kullanıldı" işareti, seçim ve not penceresi. Davranış değişmedi.
 */
function catalogNow(): LayerEditCatalog {
  const { fabrics, pleatTypes, productVariants, settings } = useCatalogStore.getState();
  return { fabrics, pleatTypes, productVariants, settings };
}

export function createProductActions({ set, mutate }: StoreContext): Pick<
  MeasurementStore,
  | 'addQuickProduct'
  | 'applyPricingInJob'
  | 'addTul'
  | 'addFon'
  | 'addFonPair'
  | 'addGuneslik'
  | 'addWallpaper'
  | 'addRustik'
  | 'setRustikAttachments'
  | 'setLayerFabric'
  | 'setLayerVariant'
  | 'applyPricingToPeers'
  | 'setLayerPleat'
  | 'setLayerQuantity'
  | 'resetLayerQuantity'
  | 'setLayerUnitPrice'
  | 'addMechanical'
  | 'addMechanicalToEmptyGlasses'
  | 'setMechanicalSegment'
  | 'setProductSize'
  | 'setLayerChainSide'
  | 'setLayerOptions'
  | 'addLayerComponent'
  | 'addLayerAddon'
  | 'updateLayerAddon'
  | 'removeLayerAddon'
  | 'setLayerIncluded'
  | 'removeProductLayer'
  | 'setNote'
  | 'openNote'
  | 'closeNote'
> {
  /** Seçili siparişin odalarına bir saf eylem uygular (tek `mutate` = tek geri alma adımı). */
  const apply = (edit: (rooms: Room[], catalog: LayerEditCatalog) => Room[]) =>
    mutate((state) => ({
      orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) => edit(rooms, catalogNow())),
    }));

  return {
    addQuickProduct: (windowId, key) => {
      let layerId: string | null = null;
      apply((rooms, catalog) => {
        const result = addQuickProduct(rooms, windowId, key, catalog);
        layerId = result.layerId;
        return result.rooms;
      });
      return layerId;
    },

    // "Diğerlerine uygula" birden çok odaya yazar: her değişen odanın geçmişine kendi adımı girer (`mutate` yalnız seçili odayı tutar).
    applyPricingInJob: (layerId) => {
      let outcome: { count: number; roomIds: string[] } = { count: 0, roomIds: [] };
      let fabricId: string | null = null;
      set((state) => {
        if (isSelectedOrderLocked(state)) return {};
        const result = applyPricingInJob(state.rooms, layerId, catalogNow());
        if (result.count === 0) return {};
        const changed = state.rooms.flatMap((before, index) => (result.rooms[index] === before ? [] : [{ before, after: result.rooms[index] }]));
        outcome = { count: result.count, roomIds: changed.map(({ before }) => before.id) };
        fabricId = state.rooms.flatMap((room) => room.windows).flatMap((win) => win.productLayers).find((layer) => layer.id === layerId)?.pricing.fabricId ?? null;
        const orders = updateSelectedOrderRooms(state.orders, state.selectedOrderId, () => result.rooms);
        return {
          orders,
          rooms: deriveRooms(orders, state.selectedOrderId),
          historyByRoom: changed.reduce<typeof state.historyByRoom>(
            (history, { before, after }) =>
              recordStep(history, before.id, { room: before, selectedWindowId: before.id === state.selectedRoomId ? state.selectedWindowId : null }, after) as typeof state.historyByRoom,
            state.historyByRoom
          ),
        };
      });
      if (outcome.count > 0 && fabricId !== null) useCatalogStore.getState().markFabricUsed(fabricId);
      return outcome;
    },

    addTul: (windowId) => apply((rooms) => addTulInRooms(rooms, windowId)),

    addFon: (windowId, side) => apply((rooms) => addFonInRooms(rooms, windowId, side)),

    addFonPair: (windowId, segmentId) => apply((rooms) => addFonPairInRooms(rooms, windowId, segmentId)),

    addGuneslik: (windowId) => apply((rooms, catalog) => addGuneslikInRooms(rooms, windowId, catalog)),

    addWallpaper: (windowId) => apply((rooms, catalog) => addWallpaperInRooms(rooms, windowId, catalog)),

    addRustik: (windowId, attachedLayerIds = []) =>
      apply((rooms, catalog) => addRustikInRooms(rooms, windowId, attachedLayerIds, catalog)),

    setRustikAttachments: (windowId, rustikId, attachedLayerIds) =>
      apply((rooms) => setRustikAttachmentsInRooms(rooms, windowId, rustikId, attachedLayerIds)),

    setLayerFabric: (windowId, layerId, fabricId) => {
      let applied = false;
      apply((rooms, catalog) => {
        const result = setLayerFabricInRooms(rooms, windowId, layerId, fabricId, catalog);
        applied = result.applied;
        return result.rooms;
      });
      if (applied && fabricId !== null) useCatalogStore.getState().markFabricUsed(fabricId);
    },

    setLayerVariant: (windowId, layerId, variantId) =>
      apply((rooms, catalog) => setLayerVariantInRooms(rooms, windowId, layerId, variantId, catalog)),

    // Hepsine Uygula (AV2): bütün eşler TEK mutate'te güncellenir; kilit koruması `mutate`te. Eş sayısı kilitliyse 0.
    applyPricingToPeers: (windowId, layerId) => {
      let count = 0;
      let fabricId: string | null = null;
      apply((rooms, catalog) => {
        const result = applyPricingToPeersInRooms(rooms, windowId, layerId, catalog);
        count = result.count;
        fabricId = result.fabricId;
        return result.rooms;
      });
      if (count > 0 && fabricId !== null) useCatalogStore.getState().markFabricUsed(fabricId);
      return count;
    },

    setLayerPleat: (windowId, layerId, pleatTypeId) =>
      apply((rooms, catalog) => setLayerPleatInRooms(rooms, windowId, layerId, pleatTypeId, catalog)),

    setLayerQuantity: (windowId, layerId, quantity) =>
      apply((rooms, catalog) => setLayerQuantityInRooms(rooms, windowId, layerId, quantity, catalog)),

    resetLayerQuantity: (windowId, layerId) =>
      apply((rooms, catalog) => resetLayerQuantityInRooms(rooms, windowId, layerId, catalog)),

    setLayerUnitPrice: (windowId, layerId, unitPrice) =>
      apply((rooms, catalog) => setLayerUnitPriceInRooms(rooms, windowId, layerId, unitPrice, catalog)),

    addMechanical: (windowId, type) => apply((rooms) => addMechanicalInRooms(rooms, windowId, type)),

    addMechanicalToEmptyGlasses: (windowId, type) =>
      apply((rooms) => addMechanicalToEmptyGlassesInRooms(rooms, windowId, type)),

    setMechanicalSegment: (windowId, layerId, segmentId) =>
      apply((rooms) => setMechanicalSegmentInRooms(rooms, windowId, layerId, segmentId)),

    setProductSize: (windowId, layerId, axis, value) =>
      apply((rooms, catalog) => setProductSizeInRooms(rooms, windowId, layerId, axis, value, catalog)),

    // Zincir yönü (B-f): yalnız mekanikte; aynı değer no-op (geçmişe girmez).
    setLayerChainSide: (windowId, layerId, side) => apply((rooms) => setLayerChainSideInRooms(rooms, windowId, layerId, side)),

    // Ürün seçenekleri (L4): kural `applyOptionsPatch`te; değişmeyen yama aynı diziyi döner.
    setLayerOptions: (windowId, layerId, patch) =>
      apply((rooms, catalog) => setLayerOptionsInRooms(rooms, windowId, layerId, patch, catalog)),

    // Bileşen ekle (Teslim Revize AH): tek mutate = tek geri al adımı.
    addLayerComponent: (windowId, layerId, component, detail, pick) =>
      apply((rooms) => addLayerComponentInRooms(rooms, windowId, layerId, component, detail, pick)),

    // Ek kalemler (L6).
    addLayerAddon: (windowId, layerId, input) => apply((rooms) => addLayerAddonInRooms(rooms, windowId, layerId, input)),

    updateLayerAddon: (windowId, layerId, addonId, input) =>
      apply((rooms) => updateLayerAddonInRooms(rooms, windowId, layerId, addonId, input)),

    removeLayerAddon: (windowId, layerId, addonId) =>
      apply((rooms) => removeLayerAddonInRooms(rooms, windowId, layerId, addonId)),

    // Siparişe dahil (B-g): kilit koruması `mutate`te (kilitliyken yazmaz).
    setLayerIncluded: (windowId, layerId, included) =>
      apply((rooms) => setLayerIncludedInRooms(rooms, windowId, layerId, included)),

    setNote: (windowId, target, text) => apply((rooms) => setNoteInRooms(rooms, windowId, target, text)),

    openNote: (windowId, target) => set({ editingNote: { windowId, target } }),

    closeNote: () => set({ editingNote: null }),

    removeProductLayer: (windowId, layerId) => apply((rooms) => removeProductLayerInRooms(rooms, windowId, layerId)),
  };
}
