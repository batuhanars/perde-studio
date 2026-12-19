import type { Fabric, PleatType, ProductVariant, ShopSettings } from './catalog';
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
} from './product';
import { withAddonAdded, withAddonRemoved, withAddonUpdated, withVariantSelected } from './layerAddons';
import { applyLayerComponent, type ComponentDetail, type ComponentPick, type LayerComponent } from './layerComponents';
import { applyOptionsPatch } from './layerOptions';
import type { OptionsPatch } from './productOptions';
import { pricingForFabric, suggestedQuantity } from './pricing';
import { hasPricingToCopy, pricingFromPeer, pricingPeers } from './pricingPeers';
import { recomputeWindowQuantities } from './quantity';
import { updateWindow, updateWindowProductLayers } from './roomTree';
import type {
  CurtainSide,
  LayerAddonInput,
  Measurement,
  MechanicalLayer,
  MechanicalProductType,
  NoteTarget,
  Pricing,
  ProductLayer,
  Room,
} from './types';
import { preserveIdentity } from '../lib/arrays';
import { normalizeOptionalText } from '../lib/text';

/**
 * Ürün katmanı eylemlerinin saf çekirdekleri (Web D4a2). Tablet store'unun `productActions.ts`i ve panel
 * düzenleyicisi aynı fonksiyonu çağırır: `rooms (+ katalog) → yeni rooms`. Kilit koruması, geçmiş, seçim
 * ve "kumaş kullanıldı" işareti çağıranda kalır. Değişiklik yoksa aynı `rooms` referansı döner (no-op).
 */

/** Eylemlerin okuduğu katalog görünümü (arşivli kayıtlar dahil tam liste). */
export interface LayerEditCatalog {
  fabrics: readonly Fabric[];
  pleatTypes: readonly PleatType[];
  productVariants: readonly ProductVariant[];
  settings: ShopSettings;
}

/**
 * Yeni mekanik katmanlar (L3): tül stor her zaman çift (`tul` + `stor`, aynı cam, bitişik), diğer
 * tipler tek katman. Çiftli plise ayrıdır: tür "Çiftli Sistem" seçilince oluşur (`setLayerOptions`).
 */
function newMechanicals(type: MechanicalProductType, segmentId: string | null): MechanicalLayer[] {
  return type === 'tul_stor' ? createMechanicalPair('tul_stor', segmentId) : [createMechanical(type, segmentId)];
}

/**
 * Bir katmanın fiyat alanlarını günceller: `updater` aynı `Pricing`i döndürürse katman olduğu gibi kalır
 * (no-op). Sonra otomatik miktarlar yeniden hesaplanır (F4) — ör. pile değişince ya da "önerilene dön"de.
 */
function updatePricing(
  rooms: Room[],
  windowId: string,
  layerId: string,
  catalog: LayerEditCatalog,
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
    windowId,
    catalog
  );
}

/** Rustiğe asılabilecek idler: bu pencerenin tül/fonu, başka rustikte olmayan, tekrarsız. Sıra pencere sırası. */
function validRustikAttachments(layers: readonly ProductLayer[], ids: readonly string[], exceptRustikId?: string): string[] {
  const taken = rustikAssignedIds(layers, exceptRustikId);
  return layers.filter((layer) => isRustikAttachable(layer) && ids.includes(layer.id) && !taken.has(layer.id)).map((layer) => layer.id);
}

// --- ekleme -----------------------------------------------------------------------------------------

export function addTulInRooms(rooms: Room[], windowId: string): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createTul()]);
}

/** Fon hep eklenebilir (M6): aynı yere ikinci fon çizimde içe kaydırılır. */
export function addFonInRooms(rooms: Room[], windowId: string, side: CurtainSide): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createFon(side)]);
}

/** Çift fon: "Sol + Sağ" (G2) ya da bir iç duvarda "Orta" (M6). */
export function addFonPairInRooms(rooms: Room[], windowId: string, segmentId?: string): Room[] {
  return updateWindow(rooms, windowId, (win) => {
    if (segmentId === undefined) {
      return { ...win, productLayers: [...win.productLayers, createFon('left'), createFon('right')] };
    }
    // Yalnız iç duvara: soldaki fon `right` (sola açılır), sağdaki `left` (sağa açılır).
    if (!innerWalls(win.widthSegments).some((segment) => segment.id === segmentId)) return win;
    return { ...win, productLayers: [...win.productLayers, createFon('right', segmentId), createFon('left', segmentId)] };
  });
}

export function addGuneslikInRooms(rooms: Room[], windowId: string, catalog: LayerEditCatalog): Room[] {
  return recomputeWindowQuantities(
    rooms,
    updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createGuneslik()]),
    windowId,
    catalog
  );
}

export function addWallpaperInRooms(rooms: Room[], windowId: string, catalog: LayerEditCatalog): Room[] {
  return recomputeWindowQuantities(
    rooms,
    updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createWallpaper()]),
    windowId,
    catalog
  );
}

/** Rustik ekle (H2): atanabilir = bu penceredeki tül/fon, başka rustikte olmayan; gerisi sessizce düşer. */
export function addRustikInRooms(rooms: Room[], windowId: string, attachedLayerIds: readonly string[], catalog: LayerEditCatalog): Room[] {
  return recomputeWindowQuantities(
    rooms,
    updateWindowProductLayers(rooms, windowId, (layers) => [...layers, createRustik(validRustikAttachments(layers, attachedLayerIds))]),
    windowId,
    catalog
  );
}

export function setRustikAttachmentsInRooms(rooms: Room[], windowId: string, rustikId: string, attachedLayerIds: readonly string[]): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) =>
    preserveIdentity(
      layers,
      layers.map((layer) => {
        if (layer.id !== rustikId || layer.type !== 'rustik') return layer;
        const next = validRustikAttachments(layers, attachedLayerIds, rustikId);
        const same = next.length === layer.attachedLayerIds.length && next.every((id) => layer.attachedLayerIds.includes(id));
        return same ? layer : { ...layer, attachedLayerIds: next };
      })
    )
  );
}

export function addMechanicalInRooms(rooms: Room[], windowId: string, type: MechanicalProductType): Room[] {
  return updateWindow(rooms, windowId, (win) => ({
    ...win,
    productLayers: [...win.productLayers, ...newMechanicals(type, nextMechanicalSegmentId(win.widthSegments, win.productLayers, type))],
  }));
}

export function addMechanicalToEmptyGlassesInRooms(rooms: Room[], windowId: string, type: MechanicalProductType): Room[] {
  return updateWindow(rooms, windowId, (win) => {
    const glassIds = emptyGlassIds(win.widthSegments, win.productLayers, type);
    if (glassIds.length === 0) return win;
    return { ...win, productLayers: [...win.productLayers, ...glassIds.flatMap((id) => newMechanicals(type, id))] };
  });
}

// --- fiyat ------------------------------------------------------------------------------------------

/** `applied` = kumaş gerçekten uygulandı (çağıran `markFabricUsed` yapar). Katalogda yok / arşivli kumaş: rooms aynen, `applied` false. */
export function setLayerFabricInRooms(
  rooms: Room[],
  windowId: string,
  layerId: string,
  fabricId: string | null,
  catalog: LayerEditCatalog
): { rooms: Room[]; applied: boolean } {
  const fabric = fabricId === null ? null : catalog.fabrics.find((candidate) => candidate.id === fabricId);
  if (fabric === undefined) return { rooms, applied: false }; // katalogda yok
  if (fabric !== null && fabric.archivedAt !== null) return { rooms, applied: false }; // arşivli kumaş seçilemez (F7)

  let applied = false;
  const next = updatePricing(rooms, windowId, layerId, catalog, (pricing, layer) => {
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
  });
  return { rooms: next, applied };
}

/** Tür katalog fiyatının yerine geçmez (Revize AN): birim fiyata ve birime dokunulmaz, fark ayrı ek kalem olur. */
export function setLayerVariantInRooms(rooms: Room[], windowId: string, layerId: string, variantId: string | null, catalog: LayerEditCatalog): Room[] {
  const variant = variantId === null ? null : catalog.productVariants.find((candidate) => candidate.id === variantId);
  if (variant === undefined) return rooms; // katalogda yok
  if (variant !== null && variant.archivedAt !== null) return rooms; // arşivli tür seçilemez (F7)
  return updateWindowProductLayers(rooms, windowId, (layers) =>
    layers.map((layer) => (layer.id === layerId ? withVariantSelected(layer, variantId, catalog.productVariants) : layer))
  );
}

/** Hepsine Uygula (AV2): bütün eşler tek adımda güncellenir. `count` güncellenen eş sayısı; `fabricId` kaynağın kumaşı. */
export function applyPricingToPeersInRooms(
  rooms: Room[],
  windowId: string,
  layerId: string,
  catalog: LayerEditCatalog
): { rooms: Room[]; count: number; fabricId: string | null } {
  let count = 0;
  let fabricId: string | null = null;
  const next = recomputeWindowQuantities(
    rooms,
    updateWindowProductLayers(rooms, windowId, (layers) => {
      const source = layers.find((layer) => layer.id === layerId);
      if (source === undefined || !hasPricingToCopy(source)) return layers;
      const peers = pricingPeers({ productLayers: layers }, layerId);
      if (peers.length === 0) return layers;
      count = peers.length;
      fabricId = source.pricing.fabricId;
      const peerIds = new Set(peers.map((peer) => peer.id));
      return preserveIdentity(
        layers,
        layers.map((layer) => (peerIds.has(layer.id) ? pricingFromPeer(layer, source, catalog.productVariants) : layer))
      );
    }),
    windowId,
    catalog
  );
  return { rooms: next, count, fabricId };
}

export function setLayerPleatInRooms(rooms: Room[], windowId: string, layerId: string, pleatTypeId: string | null, catalog: LayerEditCatalog): Room[] {
  const known = pleatTypeId === null || catalog.pleatTypes.some((p) => p.id === pleatTypeId && p.archivedAt === null);
  if (!known) return rooms;
  return updatePricing(rooms, windowId, layerId, catalog, (pricing, layer) =>
    (layer.type === 'tul' || layer.type === 'fon' || layer.type === 'guneslik') && pricing.pleatTypeId !== pleatTypeId
      ? { ...pricing, pleatTypeId }
      : pricing
  );
}

export function setLayerQuantityInRooms(rooms: Room[], windowId: string, layerId: string, quantity: number | null, catalog: LayerEditCatalog): Room[] {
  if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) return rooms;
  return updatePricing(rooms, windowId, layerId, catalog, (pricing) =>
    pricing.quantityManual && pricing.quantity === quantity ? pricing : { ...pricing, quantity, quantityManual: true }
  );
}

/** "Önerilene dön": katmanı otomatik moda alır, miktarı pileden/ölçüden yeniden önerir. */
export function resetLayerQuantityInRooms(rooms: Room[], windowId: string, layerId: string, catalog: LayerEditCatalog): Room[] {
  return updateWindow(rooms, windowId, (win) => {
    const productLayers = win.productLayers.map((layer) => {
      if (layer.id !== layerId) return layer;
      const quantity = suggestedQuantity(layer, win, catalog.pleatTypes, catalog.settings);
      if (!layer.pricing.quantityManual && layer.pricing.quantity === quantity) return layer;
      return { ...layer, pricing: { ...layer.pricing, quantity, quantityManual: false } } as ProductLayer;
    });
    const next = preserveIdentity(win.productLayers, productLayers);
    return next === win.productLayers ? win : { ...win, productLayers: next };
  });
}

export function setLayerUnitPriceInRooms(rooms: Room[], windowId: string, layerId: string, unitPrice: number | null, catalog: LayerEditCatalog): Room[] {
  if (unitPrice !== null && (!Number.isFinite(unitPrice) || unitPrice < 0)) return rooms;
  return updatePricing(rooms, windowId, layerId, catalog, (pricing) => (pricing.unitPrice === unitPrice ? pricing : { ...pricing, unitPrice }));
}

// --- ayarlar ----------------------------------------------------------------------------------------

export function setMechanicalSegmentInRooms(rooms: Room[], windowId: string, layerId: string, segmentId: string | null): Room[] {
  return updateWindow(rooms, windowId, (win) => {
    // Cam varken `null` geçersiz, dolu id bu penceredeki bir cam olmalı (§3j/1, §3j/4).
    if (segmentId === null || !win.widthSegments.some((s) => s.id === segmentId && s.kind === 'glass')) return win;
    // Çift (L3) cama birlikte taşınır: iki bölme aynı camda kalır.
    const moving = pairGroupIds(win.productLayers, layerId);
    const productLayers = preserveIdentity(
      win.productLayers,
      win.productLayers.map((layer) =>
        moving.has(layer.id) && isMechanicalLayer(layer) && layer.segmentId !== segmentId ? { ...layer, segmentId } : layer
      )
    );
    return productLayers === win.productLayers ? win : { ...win, productLayers };
  });
}

export function setProductSizeInRooms(
  rooms: Room[],
  windowId: string,
  layerId: string,
  axis: 'width' | 'height',
  value: Measurement,
  catalog: LayerEditCatalog
): Room[] {
  return recomputeWindowQuantities(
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
    windowId,
    catalog
  );
}

/** Zincir yönü (B-f): yalnız mekanikte; aynı değer no-op. */
export function setLayerChainSideInRooms(rooms: Room[], windowId: string, layerId: string, side: CurtainSide | null): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) =>
    preserveIdentity(
      layers,
      layers.map((layer) =>
        layer.id === layerId && isMechanicalLayer(layer) && hasChain(layer.type) && layer.chainSide !== side ? { ...layer, chainSide: side } : layer
      )
    )
  );
}

/** Ürün seçenekleri (L4): kural `applyOptionsPatch`te; değişmeyen yama aynı diziyi döner (no-op). */
export function setLayerOptionsInRooms(rooms: Room[], windowId: string, layerId: string, patch: OptionsPatch, catalog: LayerEditCatalog): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) => applyOptionsPatch(layers, layerId, patch, catalog.productVariants));
}

/** Bileşen ekle (Teslim Revize AH): kural `applyLayerComponent`te; uygunsuz hedef aynı diziyi döner (no-op). */
export function addLayerComponentInRooms(
  rooms: Room[],
  windowId: string,
  layerId: string,
  component: LayerComponent,
  detail: ComponentDetail,
  pick: ComponentPick | null
): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) => applyLayerComponent(layers, layerId, component, detail, pick));
}

/** Ek kalemler (L6): kural `layerAddons`ta; değişmeyen katman aynı referanstır (no-op). */
export function addLayerAddonInRooms(rooms: Room[], windowId: string, layerId: string, input: LayerAddonInput): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) => layers.map((layer) => (layer.id === layerId ? withAddonAdded(layer, input) : layer)));
}

export function updateLayerAddonInRooms(rooms: Room[], windowId: string, layerId: string, addonId: string, input: LayerAddonInput): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) =>
    layers.map((layer) => (layer.id === layerId ? withAddonUpdated(layer, addonId, input) : layer))
  );
}

export function removeLayerAddonInRooms(rooms: Room[], windowId: string, layerId: string, addonId: string): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) =>
    layers.map((layer) => (layer.id === layerId ? withAddonRemoved(layer, addonId) : layer))
  );
}

/** Siparişe dahil (B-g): aynı değer no-op. */
export function setLayerIncludedInRooms(rooms: Room[], windowId: string, layerId: string, included: boolean): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) =>
    preserveIdentity(layers, layers.map((layer) => (layer.id === layerId && layer.included !== included ? { ...layer, included } : layer)))
  );
}

/**
 * Silinen tül/fon rustiklerin atamasından düşer, rustik kalır (H2/7); aynı adımda. Çifte ait bölme tek
 * başına silinemez: silme iki bölmeyi (ek kalemleriyle) birlikte götürür (L3).
 */
export function removeProductLayerInRooms(rooms: Room[], windowId: string, layerId: string): Room[] {
  return updateWindowProductLayers(rooms, windowId, (layers) => {
    const removed = pairGroupIds(layers, layerId);
    return detachFromRustiks(layers, layerId).filter((layer) => !removed.has(layer.id));
  });
}

/** Ölçü notu: boş metin notu siler (`null`). Hedef pencere, parça ya da ürün katmanı. */
export function setNoteInRooms(rooms: Room[], windowId: string, target: NoteTarget, text: string): Room[] {
  const note = normalizeOptionalText(text);
  return updateWindow(rooms, windowId, (win) => {
    if (target.kind === 'window') return win.note === note ? win : { ...win, note };

    if (target.kind === 'segment') {
      const widthSegments = preserveIdentity(
        win.widthSegments,
        win.widthSegments.map((segment) => (segment.id === target.segmentId && segment.note !== note ? { ...segment, note } : segment))
      );
      return widthSegments === win.widthSegments ? win : { ...win, widthSegments };
    }

    const productLayers = preserveIdentity(
      win.productLayers,
      win.productLayers.map((layer) => (layer.id === target.layerId && layer.note !== note ? { ...layer, note } : layer))
    );
    return productLayers === win.productLayers ? win : { ...win, productLayers };
  });
}
