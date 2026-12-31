import { defaultShopSettings, type ShopSettings } from '@shared/domain/catalog'
import { applyQuantityRules, formatQuantity, roundUpToStep } from '@shared/domain/pricing'
import type { ProductType } from '@shared/domain/types'

/** "En az m² ve yuvarlama" sayfasının örneği: pencereler uygulamadakiyle aynı, hesap `shared/`dan. */
const EXAMPLES: readonly { label: string; type: ProductType; raw: number; unit: 'm2' | 'mt' }[] = [
  { label: 'Plise 45 × 87 cm', type: 'plise', raw: (45 * 87) / 10000, unit: 'm2' },
  { label: 'Stor 100 × 121 cm', type: 'stor', raw: (100 * 121) / 10000, unit: 'm2' },
  { label: 'Tül 200 cm, 2,5 kat, 23 cm pay', type: 'tul', raw: (200 * 2.5 + 23) / 100, unit: 'mt' },
]

export function rulesExampleRows(settings: ShopSettings): { label: string; text: string }[] {
  const rules: ShopSettings = {
    ...defaultShopSettings(),
    minPliseM2: settings.minPliseM2,
    minMechanicalM2: settings.minMechanicalM2,
    quantityRoundStep: settings.quantityRoundStep,
  }
  return EXAMPLES.map(({ label, type, raw, unit }) => {
    const before = formatQuantity(roundUpToStep(raw, null), unit)
    const after = formatQuantity(applyQuantityRules(raw, type, rules).final, unit)
    return { label, text: before === after ? after : `${before} → ${after}` }
  })
}
