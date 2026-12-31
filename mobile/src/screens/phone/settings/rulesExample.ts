import { defaultShopSettings, type ShopSettings } from '@shared/domain/catalog';
import { parseNum } from '@shared/domain/measurement';
import { applyQuantityRules, formatQuantity, roundUpToStep } from '@shared/domain/pricing';
import type { ProductType } from '@shared/domain/types';

/** "En az m² ve yuvarlama" ekranının taslağı ve canlı örneği. Hesap `shared/`dan; örnek pencereler sabit. */

export interface RulesDraft {
  minPlise: string;
  minMechanical: string;
  roundStep: string;
}

export type RuleValues = Pick<ShopSettings, 'minPliseM2' | 'minMechanicalM2' | 'quantityRoundStep'>;

/** Boş = kural yok (`null`); sıfır, negatif ya da okunamayan metin geçersiz (`undefined`). */
export function parseRule(text: string): number | null | undefined {
  if (text.trim() === '') return null;
  const value = parseNum(text);
  return value === null || value <= 0 ? undefined : value;
}

export function parseRules(draft: RulesDraft): RuleValues | null {
  const minPliseM2 = parseRule(draft.minPlise);
  const minMechanicalM2 = parseRule(draft.minMechanical);
  const quantityRoundStep = parseRule(draft.roundStep);
  if (minPliseM2 === undefined || minMechanicalM2 === undefined || quantityRoundStep === undefined) return null;
  return { minPliseM2, minMechanicalM2, quantityRoundStep };
}

const EXAMPLES: readonly { label: string; type: ProductType; raw: number; unit: 'm2' | 'mt' }[] = [
  { label: 'Plise 45 × 87 cm', type: 'plise', raw: (45 * 87) / 10000, unit: 'm2' },
  { label: 'Stor 100 × 121 cm', type: 'stor', raw: (100 * 121) / 10000, unit: 'm2' },
  { label: 'Tül 200 cm, 2,5 kat, 23 cm pay', type: 'tul', raw: (200 * 2.5 + 23) / 100, unit: 'mt' },
];

export function rulesExampleRows(values: RuleValues): { label: string; text: string }[] {
  const settings: ShopSettings = { ...defaultShopSettings(), ...values };
  return EXAMPLES.map(({ label, type, raw, unit }) => {
    const { final } = applyQuantityRules(raw, type, settings);
    const before = formatQuantity(roundUpToStep(raw, null), unit);
    const after = formatQuantity(final, unit);
    return { label, text: before === after ? after : `${before} → ${after}` };
  });
}
