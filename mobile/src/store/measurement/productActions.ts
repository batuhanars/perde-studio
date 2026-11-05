import {
  createFon,
  createGuneslik,
  createMechanical,
  createMechanicalPair,
  createRustik,
  createWallpaper,
  createTul,
  emptyGlassIds,
  detachFromRustiks,
  rustikAssignedIds,
  isRustikAttachable,
  isMechanicalLayer,
  hasChain,
  innerWalls,
  nextMechanicalSegmentId,
  pairGroupIds,
  syncPairedSize,
} from '../../domain/product';
import { withAddonAdded, withAddonRemoved, withAddonUpdated } from '../../domain/layerAddons';
import { applyLayerComponent } from '../../domain/layerComponents';
import { applyOptionsPatch } from '../../domain/layerOptions';
import { hasProductVariants, type Fabric, type ProductVariant } from '../../domain/catalog';
import { layerQuantityUnit, quantityUnit, suggestedQuantity } from '../../domain/pricing';
import type { CurtainSide, MechanicalLayer, MechanicalProductType, Pricing, ProductLayer, Room } from '../../domain/types';
import { preserveIdentity } from '../../lib/arrays';
import { normalizeOptionalText } from '../../lib/text';
import { useCatalogStore } from '../catalogStore';
import { recomputeWindowQuantities } from './quantity';
import { updateSelectedOrderRooms, updateWindow, updateWindowProductLayers } from './roomTree';
import type { MeasurementStore, StoreContext } from './types';

/**
 * Bir katmanın fiyat alanlarını günceller: `updater` aynı `Pricing`i döndürürse
 * katman olduğu gibi kalır (no-op, geçmişe girmez). Sonra otomatik miktarlar
 * yeniden hesaplanır (F4) — ör. pile değişince ya da "önerilene dön"de.
 */
/**
 * Yeni mekanik katmanlar (L3): tül stor her zaman çift (`tul` + `stor`, aynı cam, bitişik), diğer
 * tipler tek katman. Çiftli plise ayrıdır: tür "Çiftli Sistem" seçilince oluşur (`setLayerOptions`).
 */
function newMechanicals(type: MechanicalProductType, segmentId: string | null): MechanicalLayer[] {
  return type === 'tul_stor' ? createMechanicalPair('tul_stor', segmentId) : [createMechanical(type, segmentId)];
}

function updatePricing(
  rooms: Room[],
  windowId: string,
  layerId: string,
  updater: (pricing: Pricing, layer: ProductLayer) => Pricing
): Room[] {
  return recomputeWindowQuantities(
    rooms,
    updateWindowProductLayers(rooms, windowId, (layers) =>
      layers.map((layer) => {
        if (layer.id !== layerId) return layer;
        const pricing = updater(layer.pricing, layer);
        return pricing === layer.pricing ? layer : ({ ...layer, pricing } as ProductLayer);
      })
    ),
    windowId
  );
}

/**
 * Rustik DIŞINDA bir satıra katalog kaydı seçme ya da kaldırma (Revize R3). Birim kayıttan gelir: kayıt ürünün
 * varsayılan biriminde ise `unit` alanı yoktur, farklıysa kopyalanır (birim fiyat gibi, sonradan katalogda
 * değişse satır bozulmaz). Kayıt kalkınca satır varsayılan birime döner.
 *
 * Birim DEĞİŞİYORSA eski miktar taşınmaz (2,40 m² hiçbir zaman 2,40 adet olmaz): `quantityManual = false`,
 * miktar boşalır ve `updatePricing`in yeniden hesabı yazar (varsayılan birimde öneri, diğerinde `null`).
 * Birim aynıysa miktar ve elle/otomatik durum olduğu gibi kalır. `onApplied` yalnız kayıt gerçekten seçilince çağrılır.
 */
function pricingForFabric(pricing: Pricing, layer: ProductLayer, fabric: Fabric | null, onApplied: () => void): Pricing {
  const defaultUnit = quantityUnit(layer.type);
  const nextUnit = fabric === null ? defaultUnit : fabric.unit;
  const unitChanged = layerQuantityUnit(layer) !== nextUnit;
  const storedUnit = nextUnit === defaultUnit ? undefined : nextUnit;
  // F5: katalog fiyatı `null` ise katmandaki birim fiyat OLDUĞU GİBİ kalır (§10 S1); kayıt kalkınca da fiyat kalır.
  const nextPrice = fabric === null ? pricing.unitPrice : (fabric.unitPrice ?? pricing.unitPrice);
  const nextFabricId = fabric === null ? null : fabric.id;
  if (fabric !== null) onApplied();
  if (pricing.fabricId === nextFabricId && pricing.unitPrice === nextPrice && !unitChanged && pricing.unit === storedUnit) return pricing;
  const { unit: _previousUnit, ...rest } = pricing;
  const next: Pricing = { ...rest, fabricId: nextFabricId, unitPrice: nextPrice, ...(storedUnit === undefined ? {} : { unit: storedUnit }) };
  return unitChanged ? { ...next, quantity: null, quantityManual: false } : next;
}

/**
 * Perde türü seçme ya da kaldırma (Revize V2). Seçilince türün fiyatı satırın birim fiyatına KOPYALANIR (F5; tür
 * fiyatı sonradan değişse ya da tür arşivlense satır bozulmaz); tür fiyatı boşsa (`null`) mevcut fiyat kalır.
 * Birim türün birimidir (Teslim Revize AG: mt, m² ya da adet; ürünün varsayılan birimiyle aynıysa `unit` alanı yoktur,
 * farklıysa kopyalanır, `pricingForFabric` deseni): satır başka birimdeyse (ör. katalog kaydı adetle) türün birimine döner ve eski miktar
 * taşınmaz (`pricingForFabric` ile aynı kural: otomatik, miktar boşalır, `updatePricing` yeniden hesaplar).
 * Tür kaldırılınca (`null`) yalnız `variantId` kalkar, fiyat ve birim kalır. Ürün tipine uymayan tür yok sayılır.
 */
function pricingForVariant(pricing: Pricing, layer: ProductLayer, variant: ProductVariant | null): Pricing {
  if (variant === null) return pricing.variantId === null ? pricing : { ...pricing, variantId: null };
  if (!hasProductVariants(layer.type) || variant.productType !== layer.type) return pricing;
  const unitChanged = layerQuantityUnit(layer) !== variant.unit;
  const storedUnit = variant.unit === quantityUnit(layer.type) ? undefined : variant.unit;
  const nextPrice = variant.unitPrice ?? pricing.unitPrice;
  if (pricing.variantId === variant.id && pricing.unitPrice === nextPrice && !unitChanged) return pricing;
  const { unit: _previousUnit, ...rest } = pricing;
  const next: Pricing = { ...rest, variantId: variant.id, unitPrice: nextPrice, ...(storedUnit === undefined ? {} : { unit: storedUnit }) };
  return unitChanged ? { ...next, quantity: null, quantityManual: false } : next;
}

/** Rustiğe asılabilecek idler: bu pencerenin tül/fonu, başka rustikte olmayan, tekrarsız. Sıra pencere sırası. */
function validRustikAttachments(layers: readonly ProductLayer[], ids: readonly string[], exceptRustikId?: string): string[] {
  const taken = rustikAssignedIds(layers, exceptRustikId);
  return layers.filter((layer) => isRustikAttachable(layer) && ids.includes(layer.id) && !taken.has(layer.id)).map((layer) => layer.id);
}

export function createProductActions({ set, mutate }: StoreContext): Pick<
  MeasurementStore,
  | 'addTul'
  | 'addFon'
  | 'addFonPair'
  | 'addGuneslik'
  | 'addWallpaper'
  | 'addRustik'
  | 'setRustikAttachments'
  | 'setLayerFabric'
  | 'setLayerVariant'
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
  return {
    addTul: (windowId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createTul()])
        ),
      })),

    // Fon hep eklenebilir (M6): aynı yere ikinci fon çizimde içe kaydırılır.
    addFon: (windowId, side) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createFon(side)])
        ),
      })),

    // Çift fon TEK mutate'te eklenir (tek geri alma adımı): "Sol + Sağ" (G2) ya da bir iç duvarda "Orta" (M6).
    addFonPair: (windowId, segmentId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindow(rooms, windowId, (win) => {
            if (segmentId === undefined) {
              return { ...win, productLayers: [...win.productLayers, createFon('left'), createFon('right')] };
            }
            // Yalnız iç duvara: soldaki fon `right` (sola açılır), sağdaki `left` (sağa açılır).
            if (!innerWalls(win.widthSegments).some((segment) => segment.id === segmentId)) return win;
            return { ...win, productLayers: [...win.productLayers, createFon('right', segmentId), createFon('left', segmentId)] };
          })
        ),
      })),

    addGuneslik: (windowId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          recomputeWindowQuantities(
            rooms,
            updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createGuneslik()]),
            windowId
          )
        ),
      })),

    addWallpaper: (windowId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          recomputeWindowQuantities(
            rooms,
            updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createWallpaper()]),
            windowId
          )
        ),
      })),

    // Rustik ekle (H2): atanabilir = bu penceredeki tül/fon, başka rustikte olmayan; gerisi sessizce düşer.
    addRustik: (windowId, attachedLayerIds = []) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          recomputeWindowQuantities(
            rooms,
            updateWindowProductLayers(rooms, windowId, (layers) => [
              ...layers,
              createRustik(validRustikAttachments(layers, attachedLayerIds)),
            ]),
            windowId
          )
        ),
      })),

    setRustikAttachments: (windowId, rustikId, attachedLayerIds) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) =>
            preserveIdentity(
              layers,
              layers.map((layer) => {
                if (layer.id !== rustikId || layer.type !== 'rustik') return layer;
                const next = validRustikAttachments(layers, attachedLayerIds, rustikId);
                const same = next.length === layer.attachedLayerIds.length && next.every((id) => layer.attachedLayerIds.includes(id));
                return same ? layer : { ...layer, attachedLayerIds: next };
              })
            )
          )
        ),
      })),

    setLayerFabric: (windowId, layerId, fabricId) => {
      const fabric =
        fabricId === null ? null : useCatalogStore.getState().fabrics.find((candidate) => candidate.id === fabricId);
      if (fabric === undefined) return; // katalogda yok
      if (fabric !== null && fabric.archivedAt !== null) return; // arşivli kumaş seçilemez (F7)

      let applied = false;
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updatePricing(rooms, windowId, layerId, (pricing, layer) => {
            // Tür seçiliyken (Revize V2) kayıt yalnız bilgidir: fiyat ve birim türden gelir, kayıt onları değiştirmez.
            if (pricing.variantId !== null && layer.type !== 'rustik') {
              if (fabric !== null) applied = true;
              const nextFabricId = fabric === null ? null : fabric.id;
              return pricing.fabricId === nextFabricId ? pricing : { ...pricing, fabricId: nextFabricId };
            }
            if (layer.type !== 'rustik') return pricingForFabric(pricing, layer, fabric, () => (applied = true));
            if (fabric === null) return pricing.fabricId === null ? pricing : { ...pricing, fabricId: null };
            // Rustikte mt ya da adet (H4); m² kayıt rustiğe seçilemez.
            const rustikUnit = fabric.unit === 'mt' || fabric.unit === 'adet' ? fabric.unit : null;
            if (rustikUnit === null) return pricing;
            applied = true;
            // F5: birim fiyat katmana kopyalanır. Katalog fiyatı `null` ise katmandaki (elle
            // yazılmış olabilir) birim fiyat OLDUĞU GİBİ kalır (Fiyat contract §10 S1).
            const nextPrice = fabric.unitPrice ?? pricing.unitPrice;
            // H4: rustiğin birimi de kayıttan kopyalanır (birim fiyat gibi).
            if (pricing.fabricId === fabric.id && pricing.unitPrice === nextPrice && pricing.unit === rustikUnit) return pricing;
            return { ...pricing, fabricId: fabric.id, unitPrice: nextPrice, unit: rustikUnit };
          })
        ),
      }));
      if (applied && fabric !== null) useCatalogStore.getState().markFabricUsed(fabric.id);
    },

    setLayerVariant: (windowId, layerId, variantId) => {
      const variant =
        variantId === null ? null : useCatalogStore.getState().productVariants.find((candidate) => candidate.id === variantId);
      if (variant === undefined) return; // katalogda yok
      if (variant !== null && variant.archivedAt !== null) return; // arşivli tür seçilemez (F7)
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updatePricing(rooms, windowId, layerId, (pricing, layer) => pricingForVariant(pricing, layer, variant))
        ),
      }));
    },

    setLayerPleat: (windowId, layerId, pleatTypeId) => {
      const pleatTypes = useCatalogStore.getState().pleatTypes;
      const known = pleatTypeId === null || pleatTypes.some((p) => p.id === pleatTypeId && p.archivedAt === null);
      if (!known) return;
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updatePricing(rooms, windowId, layerId, (pricing, layer) =>
            (layer.type === 'tul' || layer.type === 'fon' || layer.type === 'guneslik') && pricing.pleatTypeId !== pleatTypeId
              ? { ...pricing, pleatTypeId }
              : pricing
          )
        ),
      }));
    },

    setLayerQuantity: (windowId, layerId, quantity) => {
      if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) return;
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updatePricing(rooms, windowId, layerId, (pricing) =>
            pricing.quantityManual && pricing.quantity === quantity
              ? pricing
              : { ...pricing, quantity, quantityManual: true }
          )
        ),
      }));
    },

    resetLayerQuantity: (windowId, layerId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindow(rooms, windowId, (win) => {
            const { pleatTypes, settings } = useCatalogStore.getState();
            const productLayers = win.productLayers.map((layer) => {
              if (layer.id !== layerId) return layer;
              const quantity = suggestedQuantity(layer, win, pleatTypes, settings);
              if (!layer.pricing.quantityManual && layer.pricing.quantity === quantity) return layer;
              return { ...layer, pricing: { ...layer.pricing, quantity, quantityManual: false } } as ProductLayer;
            });
            const next = preserveIdentity(win.productLayers, productLayers);
            return next === win.productLayers ? win : { ...win, productLayers: next };
          })
        ),
      })),

    setLayerUnitPrice: (windowId, layerId, unitPrice) => {
      if (unitPrice !== null && (!Number.isFinite(unitPrice) || unitPrice < 0)) return;
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updatePricing(rooms, windowId, layerId, (pricing) =>
            pricing.unitPrice === unitPrice ? pricing : { ...pricing, unitPrice }
          )
        ),
      }));
    },

    addMechanical: (windowId, type) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindow(rooms, windowId, (win) => ({
            ...win,
            productLayers: [
              ...win.productLayers,
              ...newMechanicals(type, nextMechanicalSegmentId(win.widthSegments, win.productLayers, type)),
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
            return { ...win, productLayers: [...win.productLayers, ...glassIds.flatMap((id) => newMechanicals(type, id))] };
          })
        ),
      })),

    setMechanicalSegment: (windowId, layerId, segmentId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindow(rooms, windowId, (win) => {
            // Cam varken `null` geçersiz, dolu id bu penceredeki bir cam olmalı (§3j/1, §3j/4).
            if (segmentId === null || !win.widthSegments.some((s) => s.id === segmentId && s.kind === 'glass')) return win;
            // Çift (L3) cama birlikte taşınır: iki bölme aynı camda kalır.
            const moving = pairGroupIds(win.productLayers, layerId);
            const productLayers = preserveIdentity(
              win.productLayers,
              win.productLayers.map((layer) =>
                moving.has(layer.id) && isMechanicalLayer(layer) && layer.segmentId !== segmentId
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
          recomputeWindowQuantities(
            rooms,
            updateWindowProductLayers(rooms, windowId, (layers) => {
              const target = layers.find((layer) => layer.id === layerId);
              const updated = layers.map((layer) => {
                if (layer.id !== layerId) return layer;
                // Rustikte yalnız uzunluk (`width`) var, yükseklik yok (B-d).
                if (layer.type === 'rustik') return axis === 'width' && layer.width !== value ? { ...layer, width: value } : layer;
                return layer[axis] !== value ? { ...layer, [axis]: value } : layer;
              });
              // Çiftte (plise, tül stor) iki bölmenin ölçüsü tektir (Revize AM): öbür bölmeye de yazılır, Sil ikisini boşaltır.
              // Bu alan değişmese de eşi farklıysa (eski kayıt) eşitler; hiçbiri değişmediyse AYNI dizi döner (no-op).
              return target === undefined ? updated : syncPairedSize(updated, layerId, axis, value);
            }),
            windowId
          )
        ),
      })),

    // Zincir yönü (B-f): yalnız mekanikte; aynı değer no-op (geçmişe girmez). Kilit koruması `mutate`te.
    setLayerChainSide: (windowId, layerId, side: CurtainSide | null) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) =>
            preserveIdentity(
              layers,
              layers.map((layer) =>
                layer.id === layerId && isMechanicalLayer(layer) && hasChain(layer.type) && layer.chainSide !== side ? { ...layer, chainSide: side } : layer
              )
            )
          )
        ),
      })),

    // Ürün seçenekleri (L4): kural `applyOptionsPatch`te; değişmeyen yama aynı diziyi döner (no-op, geçmişe girmez).
    setLayerOptions: (windowId, layerId, patch) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) => applyOptionsPatch(layers, layerId, patch))
        ),
      })),

    // Bileşen ekle (Teslim Revize AH): kural `applyLayerComponent`te; uygunsuz hedef aynı diziyi döner (no-op), tek mutate = tek geri al adımı.
    addLayerComponent: (windowId, layerId, component, detail, pick) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) => applyLayerComponent(layers, layerId, component, detail, pick))
        ),
      })),

    // Ek kalemler (L6): kural `layerAddons`ta; değişmeyen katman aynı referanstır (no-op, geçmişe girmez).
    addLayerAddon: (windowId, layerId, input) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) =>
            layers.map((layer) => (layer.id === layerId ? withAddonAdded(layer, input) : layer))
          )
        ),
      })),

    updateLayerAddon: (windowId, layerId, addonId, input) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) =>
            layers.map((layer) => (layer.id === layerId ? withAddonUpdated(layer, addonId, input) : layer))
          )
        ),
      })),

    removeLayerAddon: (windowId, layerId, addonId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) =>
            layers.map((layer) => (layer.id === layerId ? withAddonRemoved(layer, addonId) : layer))
          )
        ),
      })),

    // Siparişe dahil (B-g): aynı değer no-op; kilit koruması `mutate`te (kilitliyken yazmaz).
    setLayerIncluded: (windowId, layerId, included) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          updateWindowProductLayers(rooms, windowId, (layers) =>
            preserveIdentity(
              layers,
              layers.map((layer) => (layer.id === layerId && layer.included !== included ? { ...layer, included } : layer))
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

    removeProductLayer: (windowId, layerId) =>
      mutate((state) => ({
        orders: updateSelectedOrderRooms(state.orders, state.selectedOrderId, (rooms) =>
          // Silinen tül/fon rustiklerin atamasından düşer, rustik kalır (H2/7); aynı adımda, tek geri alma.
          // Çifte ait bölme tek başına silinemez: silme iki bölmeyi (ek kalemleriyle) birlikte götürür (L3).
          updateWindowProductLayers(rooms, windowId, (layers) => {
            const removed = pairGroupIds(layers, layerId);
            return detachFromRustiks(layers, layerId).filter((layer) => !removed.has(layer.id));
          })
        ),
      })),
  };
}
