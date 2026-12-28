import { formatMeasurement } from '@shared/domain/measurement'
import { layerMissingSizes } from '@shared/domain/missing'
import { layerTotal } from '@shared/domain/pricing'
import {
  isPaired,
  PAIR_PART_LABELS,
  productLayerLabels,
  productSizeChips,
} from '@shared/domain/product'
import { panelUnits } from '@shared/domain/productPanel'
import type { ProductLayer, Window } from '@shared/domain/types'

/** Telefondaki perde listesinin satırı: tek ürün ya da bitişik çift (çiftli plise, tül stor). */
export interface QuickProductRow {
  /** Ürünün (çiftte ilk bölmenin) kimliği. */
  id: string
  label: string
  /** Çiftte iki bölme, sırasıyla; tek üründe bir. */
  layers: ProductLayer[]
  included: boolean
  missing: boolean
  /** "120 × 260"; rustikte yalnız uzunluk. */
  size: string
  total: number
}

/** Satırlar ekleniş sırasıyla (özet ve föy sırası). */
export function quickProductRows(win: Window): QuickProductRow[] {
  const labels = productLayerLabels(win.productLayers)
  return [...panelUnits(win.productLayers)].reverse().map((unit) => {
    const first = unit[0].layer
    const label = labels[unit[0].index]
    const { width, height } = productSizeChips(first, win)
    const layers = unit.map((item) => item.layer)
    const counted = layers.filter((layer) => layer.included)
    return {
      id: first.id,
      label:
        unit.length > 1 && isPaired(first)
          ? label.replace(` · ${PAIR_PART_LABELS[first.pairPart]}`, '')
          : label,
      layers,
      included: counted.length > 0,
      missing: counted.some((layer) => layerMissingSizes(layer, win.productLayers) > 0),
      size: [width, height]
        .flatMap((chip) => (chip === null ? [] : formatMeasurement(chip.value)))
        .join(' × '),
      total: counted.reduce((sum, layer) => sum + layerTotal(layer), 0),
    }
  })
}
