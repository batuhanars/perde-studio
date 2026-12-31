import { useState } from 'react';

import { formatMeasurement, parseNum } from '@shared/domain/measurement';
import { layerQuantityUnit, quantityBoxState, quantityFormula, suggestedQuantity, suggestedQuantityMissing } from '@shared/domain/pricing';
import { hasPricingToCopy } from '@shared/domain/pricingPeers';
import { isPaired, PAIR_PART_LABELS, productSizeChips } from '@shared/domain/product';
import { AMOUNT_LIMITS, SIZE_LIMITS } from '@shared/domain/quickMeasure';
import { quickProductRows, type QuickProductRow } from '@shared/domain/quickProductRows';
import { jobPricingPeerIds, nextProductField, type ProductField, type QuickSizeSuggestion } from '@shared/domain/quickProducts';
import type { ProductLayer, Room, Window } from '@shared/domain/types';
import { useCatalogStore } from '../../../../store/catalogStore';
import { useMeasurementStore } from '../../../../store/measurementStore';
import { useKeypadSession } from '../useKeypadSession';

export interface ProductPlace {
  room: Room;
  win: Window;
  number: number;
}

/** Ürünün bulunduğu oda ve pencere; ürün silinmişse `null`. */
export function findProductPlace(rooms: readonly Room[], layerId: string): ProductPlace | null {
  for (const room of rooms) {
    const index = room.windows.findIndex((win) => win.productLayers.some((layer) => layer.id === layerId));
    if (index !== -1) return { room, win: room.windows[index], number: index + 1 };
  }
  return null;
}

const store = () => useMeasurementStore.getState();

function findRow(win: Window, layerId: string): QuickProductRow {
  const rows = quickProductRows(win);
  return rows.find((row) => row.layers.some((layer) => layer.id === layerId)) ?? rows[0];
}

/** Store'daki güncel kayıt: art arda alanlarda çizimden kalan eski değer okunmasın. */
function freshProduct(layerId: string): { win: Window; main: ProductLayer; layer: ProductLayer } | null {
  const place = findProductPlace(store().rooms, layerId);
  if (place === null) return null;
  const main = findRow(place.win, layerId).layers[0];
  const layer = place.win.productLayers.find((candidate) => candidate.id === layerId) ?? main;
  return { win: place.win, main, layer };
}

const plain = (value: number | null) => (value === null ? '' : formatMeasurement(value));

/**
 * Ürün sayfasının işleri: ölçü, kumaş, pile ve fiyat. Ölçü çiftte tektir (ilk bölme), kumaş ve fiyat seçili bölmeye
 * yazılır. Yazım yalnız store eylemleriyle.
 */
export function useQuickProduct(place: ProductPlace, layerId: string, readOnly: boolean) {
  const rooms = useMeasurementStore((state) => state.rooms);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const settings = useCatalogStore((state) => state.settings);
  const [partId, setPartId] = useState(layerId);

  const { win } = place;
  const row = findRow(win, layerId);
  const main = row.layers[0];
  const layer = row.layers.find((candidate) => candidate.id === partId) ?? main;
  const parts = row.layers.length < 2 ? [] : row.layers.map((part) => ({ id: part.id, label: isPaired(part) ? PAIR_PART_LABELS[part.pairPart] : '' }));
  const sizes = productSizeChips(main, win);

  function saved(field: ProductField): string | null {
    const fresh = freshProduct(layer.id);
    if (fresh === null) return null;
    if (field === 'width') return plain(productSizeChips(fresh.main, fresh.win).width.value);
    if (field === 'height') return plain(productSizeChips(fresh.main, fresh.win).height?.value ?? null);
    return plain(field === 'quantity' ? fresh.layer.pricing.quantity : fresh.layer.pricing.unitPrice);
  }

  function write(field: ProductField, text: string): void {
    const value = parseNum(text);
    if (field === 'width' || field === 'height') store().setProductSize(win.id, main.id, field, value);
    else if (field === 'price') store().setLayerUnitPrice(win.id, layer.id, value);
    // Boş bırakılan miktar öneriye döner.
    else if (value === null) store().resetLayerQuantity(win.id, layer.id);
    else store().setLayerQuantity(win.id, layer.id, value);
  }

  const keypad = useKeypadSession<ProductField>({
    disabled: readOnly,
    limits: (field) => (field === 'width' || field === 'height' ? SIZE_LIMITS : AMOUNT_LIMITS),
    saved,
    write,
  });

  function next(): void {
    keypad.commit();
    const { target } = keypad.current();
    if (target === null) return;
    const following = nextProductField(main.type, target);
    if (following === null) keypad.close();
    else keypad.open(following);
  }

  /** "Boş geç": alan boş kalır, sonrakine geçilir. */
  function skip(): void {
    keypad.clear();
    next();
  }

  function selectPart(id: string): void {
    keypad.close();
    setPartId(id);
  }

  function useSuggestion({ width, height }: QuickSizeSuggestion): void {
    keypad.close();
    if (width !== null) store().setProductSize(win.id, main.id, 'width', width);
    if (height !== null) store().setProductSize(win.id, main.id, 'height', height);
  }

  const missing = suggestedQuantityMissing(layer, win, pleatTypes, settings);
  const suggested = suggestedQuantity(layer, win, pleatTypes, settings);
  const quantity = {
    unit: layerQuantityUnit(layer),
    suggested,
    missing,
    ...quantityBoxState(layer.pricing, missing, suggested, quantityFormula(layer, win, pleatTypes, settings)),
  };

  const peerCount = readOnly || !hasPricingToCopy(layer) ? 0 : jobPricingPeerIds(rooms, layer.id).size;

  /** Pay burada girilince öneri hemen yazılır (elle yazılmış miktar kalır). */
  function suggestAfterAllowance(): void {
    for (const part of row.layers) {
      const fresh = freshProduct(part.id);
      if (fresh !== null && !fresh.layer.pricing.quantityManual) store().resetLayerQuantity(fresh.win.id, part.id);
    }
  }

  return { row, main, layer, parts, sizes, quantity, peerCount, keypad, next, skip, selectPart, useSuggestion, suggestAfterAllowance };
}
