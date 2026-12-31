import { validatePleatType } from '@shared/domain/catalog';
import { parseMoney, parseNum } from '@shared/domain/measurement';
import { MESSAGES, PHONE_MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { useCatalogStore } from '../../store/catalogStore';
import type { ExampleDraft } from '@shared/domain/setupExample';

/**
 * Kurulum adımlarının sırası ve kaydetme kuralı. Her "Devam" hemen yazar; geri dönülünce kayıtlı olan görünür,
 * boş formla geçmek yeni kayıt açmaz.
 */
export type SetupStep = 'welcome' | 'pleat' | 'allowance' | 'product' | 'done';

const ORDER: readonly SetupStep[] = ['welcome', 'pleat', 'allowance', 'product', 'done'];

export const nextStep = (step: SetupStep): SetupStep => ORDER[Math.min(ORDER.indexOf(step) + 1, ORDER.length - 1)];
/** `null`: ilk sayfa, geri çıkış demektir. */
export const previousStep = (step: SetupStep): SetupStep | null => ORDER[ORDER.indexOf(step) - 1] ?? null;

export interface PleatDraft {
  name: string;
  ratio: string;
}

export const EMPTY_PLEAT_DRAFT: PleatDraft = { name: '', ratio: '' };

export const isPleatDraftEmpty = (draft: PleatDraft) => draft.name.trim() === '' && draft.ratio.trim() === '';

/** Pile adımında "Devam": form geçerli, ya da kayıtlı pile var ve hiçbir şey yazılmamış. */
export function canContinuePleat(draft: PleatDraft): boolean {
  const { pleatTypes } = useCatalogStore.getState();
  if (isPleatDraftEmpty(draft)) return pleatTypes.some((pleat) => pleat.archivedAt === null);
  return validatePleatType(draft.name, draft.ratio, pleatTypes).ok;
}

/** Yazılanı kaydeder; boş form kayıt açmaz. `false`: kaydedilemedi. */
export function savePleatDraft(draft: PleatDraft): boolean {
  if (isPleatDraftEmpty(draft)) return true;
  return withCatalogMessage('pleatTypes', MESSAGES.pleatAdded, () => useCatalogStore.getState().addPleatType(draft.name, draft.ratio)) !== null;
}

/** Pay metni okunabiliyor mu (boş geçilmez: "Sonra" bunun içindir; `0` geçerli). */
export const isAllowanceText = (text: string) => parseNum(text) !== null;

export function saveAllowanceText(text: string): void {
  const value = parseNum(text);
  if (value === null) return;
  withCatalogMessage('settings', PHONE_MESSAGES.allowanceSaved, () => useCatalogStore.getState().setFabricAllowance(value));
}

/** Örnek hesaba giren taslak: yalnız açık adımın geçerli yazılanı; okunamayan alan eksik sayılır. */
export function exampleDraft(input: {
  step: SetupStep;
  pleat: PleatDraft;
  allowance: string;
  /** `null`: ürün zaten kayıtlı, taslak hesaba girmez. */
  product: { category: 'fabric' | 'mechanical'; brand: string; model: string; color: string; priceText: string } | null;
}): ExampleDraft {
  if (input.step === 'pleat') {
    const ratio = parseNum(input.pleat.ratio);
    return ratio !== null && ratio > 0 ? { pleat: { name: input.pleat.name.trim(), ratio } } : {};
  }
  if (input.step === 'allowance') {
    const allowance = parseNum(input.allowance);
    return { allowanceCm: allowance !== null && allowance >= 0 ? allowance : null };
  }
  if (input.step === 'product' && input.product !== null) {
    const { category, brand, model, color, priceText } = input.product;
    return {
      product: { category, brand, model, color, unit: category === 'mechanical' ? 'm2' : 'mt', unitPrice: parseMoney(priceText) },
    };
  }
  return {};
}
