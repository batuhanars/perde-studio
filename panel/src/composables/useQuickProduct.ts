import {
  resetLayerQuantityInRooms,
  setLayerFabricInRooms,
  setLayerPleatInRooms,
  setLayerQuantityInRooms,
  setLayerUnitPriceInRooms,
  setProductSizeInRooms,
} from '@shared/domain/layerEdits'
import { formatMeasurement, parseNum } from '@shared/domain/measurement'
import {
  layerQuantityUnit,
  quantityBoxState,
  quantityFormula,
  suggestedQuantity,
  suggestedQuantityMissing,
} from '@shared/domain/pricing'
import { hasPricingToCopy } from '@shared/domain/pricingPeers'
import { isPaired, PAIR_PART_LABELS, productSizeChips } from '@shared/domain/product'
import { AMOUNT_LIMITS, SIZE_LIMITS } from '@shared/domain/quickMeasure'
import {
  applyPricingInJob,
  jobPricingPeerIds,
  nextProductField,
  type ProductField,
  type QuickSizeSuggestion,
} from '@shared/domain/quickProducts'
import type { ProductLayer, Room, Window } from '@shared/domain/types'
import type { LayerEditCatalog } from '@shared/domain/layerEdits'
import { useKeypad } from '@/composables/useKeypad'
import type { useQuickMeasure } from '@/composables/useQuickMeasure'
import { quickProductRows } from '@shared/domain/quickProductRows'

export interface QuickProductPlace {
  room: Room
  win: Window
  number: number
}

/** Ürünün bulunduğu oda ve pencere; ürün silinmişse `null`. */
export function findProductPlace(
  rooms: readonly Room[],
  layerId: string,
): QuickProductPlace | null {
  for (const room of rooms) {
    const index = room.windows.findIndex((win) =>
      win.productLayers.some((layer) => layer.id === layerId),
    )
    if (index !== -1) return { room, win: room.windows[index], number: index + 1 }
  }
  return null
}

/**
 * Ürün sayfasının (telefon) işleri: ölçü, kumaş, pile ve fiyat. Ölçü çiftte tektir, kumaş ve fiyat seçili bölmeye yazılır.
 * Kayıt yolu ve geri al `useQuickMeasure` üzerinden; kurallar `shared/domain`de.
 */
export function useQuickProduct(
  quick: ReturnType<typeof useQuickMeasure>,
  place: () => QuickProductPlace,
  catalog: () => LayerEditCatalog,
  layerId: () => string,
  readOnly: () => boolean,
) {
  const { t } = useI18n()
  const win = computed(() => place().win)
  const row = computed(() => {
    const rows = quickProductRows(win.value)
    return rows.find((r) => r.layers.some((layer) => layer.id === layerId())) ?? rows[0]
  })
  /** Ölçü ve seçenekler çiftin ilk bölmesindedir. */
  const main = computed(() => row.value.layers[0])
  const partId = ref<string | null>(layerId())
  const layer = computed(
    () => row.value.layers.find((candidate) => candidate.id === partId.value) ?? main.value,
  )
  const parts = computed(() =>
    row.value.layers.length < 2
      ? []
      : row.value.layers.map((part) => ({
          id: part.id,
          label: isPaired(part) ? PAIR_PART_LABELS[part.pairPart] : '',
        })),
  )
  const sizes = computed(() => productSizeChips(main.value, win.value))

  const change = (
    updater: (rooms: Room[], windowId: string, target: ProductLayer) => Room[],
    target = layer.value,
  ): void => quick.editRooms((rooms) => updater(rooms, win.value.id, target))

  const plain = (value: number | null) => (value === null ? '' : formatMeasurement(value))
  const keypad = useKeypad<{ field: ProductField }>({
    disabled: readOnly,
    limits: ({ field }) => (field === 'width' || field === 'height' ? SIZE_LIMITS : AMOUNT_LIMITS),
    saved: ({ field }) => {
      if (field === 'width') return plain(sizes.value.width.value)
      if (field === 'height') return plain(sizes.value.height?.value ?? null)
      return plain(
        field === 'quantity' ? layer.value.pricing.quantity : layer.value.pricing.unitPrice,
      )
    },
    write: ({ field }, text) => {
      const value = parseNum(text)
      if (field === 'width' || field === 'height')
        change(
          (rooms, w, target) => setProductSizeInRooms(rooms, w, target.id, field, value, catalog()),
          main.value,
        )
      else if (field === 'price')
        change((rooms, w, l) => setLayerUnitPriceInRooms(rooms, w, l.id, value, catalog()))
      // Boş bırakılan miktar öneriye döner.
      else if (value === null) resetQuantity()
      else change((rooms, w, l) => setLayerQuantityInRooms(rooms, w, l.id, value, catalog()))
    },
  })

  function openField(field: ProductField): void {
    keypad.open({ field })
  }
  function next(): void {
    const field = keypad.active.value?.field
    if (field === undefined) return
    const following = nextProductField(main.value.type, field)
    if (following === null) keypad.close()
    else openField(following)
  }
  function skip(): void {
    keypad.clear()
    next()
  }
  function selectPart(id: string): void {
    keypad.close()
    partId.value = id
  }

  function useSuggestion({ width, height }: QuickSizeSuggestion): void {
    keypad.close()
    change((rooms, w, target) => {
      const wide =
        width === null
          ? rooms
          : setProductSizeInRooms(rooms, w, target.id, 'width', width, catalog())
      return height === null
        ? wide
        : setProductSizeInRooms(wide, w, target.id, 'height', height, catalog())
    }, main.value)
  }

  function setFabric(fabricId: string | null): void {
    change((rooms, w, l) => setLayerFabricInRooms(rooms, w, l.id, fabricId, catalog()).rooms)
  }
  function setPleat(pleatTypeId: string | null): void {
    change((rooms, w, l) => setLayerPleatInRooms(rooms, w, l.id, pleatTypeId, catalog()))
  }
  function resetQuantity(): void {
    change((rooms, w, l) => resetLayerQuantityInRooms(rooms, w, l.id, catalog()))
  }

  const quantity = computed(() => {
    const { pleatTypes, settings } = catalog()
    const args = [layer.value, win.value, pleatTypes, settings] as const
    const suggested = suggestedQuantity(...args)
    const missing = suggestedQuantityMissing(...args)
    return {
      missing,
      unit: layerQuantityUnit(layer.value),
      suggested,
      ...quantityBoxState(layer.value.pricing, missing, suggested, quantityFormula(...args)),
    }
  })

  /** Pay girildikten sonra: elle yazılmamış miktarlar yeniden önerilir. */
  function suggestAfterAllowance(): void {
    change((rooms, w) =>
      row.value.layers
        .filter((part) => !part.pricing.quantityManual)
        .reduce((next, part) => resetLayerQuantityInRooms(next, w, part.id, catalog()), rooms),
    )
  }

  const peerCount = computed(() =>
    readOnly() || !hasPricingToCopy(layer.value)
      ? 0
      : jobPricingPeerIds(quick.rooms.value, layer.value.id).size,
  )
  function applyToPeers(): void {
    keypad.close()
    const before = quick.rooms.value
    const applied = applyPricingInJob(before, layer.value.id, catalog())
    if (applied.count === 0) return
    quick.editRooms(() => applied.rooms)
    const touched = applied.rooms.filter((room, index) => room !== before[index])
    quick.offerUndo(
      t('light.measure.item.applied', { n: applied.count }),
      touched.map((room) => room.id),
    )
  }

  return {
    row,
    main,
    layer,
    parts,
    sizes,
    change,
    keypad,
    openField,
    next,
    skip,
    selectPart,
    useSuggestion,
    setFabric,
    setPleat,
    resetQuantity,
    suggestAfterAllowance,
    quantity,
    peerCount,
    applyToPeers,
  }
}
