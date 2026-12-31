import { useState } from 'react';

import { buildFabricInput } from '@shared/domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { saveFabric } from '../catalog/saveFabric';
import { firstProduct } from '@shared/domain/setupExample';
import {
  canContinuePleat,
  EMPTY_PLEAT_DRAFT,
  isAllowanceText,
  nextStep,
  previousStep,
  saveAllowanceText,
  savePleatDraft,
  type PleatDraft,
  type SetupStep,
} from './setupSteps';

export type ProductCategory = 'fabric' | 'mechanical';

const EMPTY_PRODUCT = { category: 'fabric' as ProductCategory, brand: '', model: '', color: '', priceText: '' };

export type ProductDraft = typeof EMPTY_PRODUCT;

export const productUnit = (category: ProductCategory) => (category === 'mechanical' ? 'm2' : 'mt');

/** Kurulum akışının durumu: adım, taslaklar ve "Devam"ın kaydetmesi. Görünümden bağımsız. */
export function useSetupFlow() {
  const [step, setStep] = useState<SetupStep>('welcome');
  const [pleat, setPleat] = useState<PleatDraft>(EMPTY_PLEAT_DRAFT);
  const [allowanceDraft, setAllowance] = useState<string | null>(null);
  const [product, setProductDraft] = useState<ProductDraft>(EMPTY_PRODUCT);
  const [error, setError] = useState<string | null>(null);
  const savedAllowance = useCatalogStore((state) => state.settings.fabricAllowanceCm);
  const savedProduct = useCatalogStore((state) => firstProduct(state.fabrics));
  useCatalogStore((state) => state.pleatTypes); // "Devam" kayıtlı pileye bakar.

  const allowance = allowanceDraft ?? (savedAllowance === null ? '' : String(savedAllowance).replace('.', ','));
  const built = buildFabricInput({ ...product, unit: productUnit(product.category) });
  const canContinue =
    step === 'pleat'
      ? canContinuePleat(pleat)
      : step === 'allowance'
        ? isAllowanceText(allowance)
        : step === 'product'
          ? savedProduct !== null || built.ok
          : true;

  function go(next: SetupStep) {
    setError(null);
    setStep(next);
  }

  /** "Devam": yazılanı hemen kaydeder, sonra ilerler. */
  function submit() {
    if (!canContinue) return;
    if (step === 'pleat') {
      if (!savePleatDraft(pleat)) return;
      setPleat(EMPTY_PLEAT_DRAFT);
    }
    if (step === 'allowance') saveAllowanceText(allowance);
    if (step === 'product' && savedProduct === null) {
      if (!built.ok) return;
      const result = saveFabric(built.input);
      if (!result.ok) {
        setError(result.error);
        return;
      }
    }
    go(nextStep(step));
  }

  return {
    step,
    pleat,
    allowance,
    product,
    error,
    savedProduct,
    canContinue,
    setPleat,
    setAllowance,
    setProduct: (change: Partial<ProductDraft>) => {
      setError(null);
      setProductDraft((current) => ({ ...current, ...change }));
    },
    /** "Bir Pile Daha Ekle": kaydeder, formu boşaltır. */
    addPleat: () => {
      if (savePleatDraft(pleat)) setPleat(EMPTY_PLEAT_DRAFT);
    },
    submit,
    /** "Sonra" ve "Başla": kaydetmeden ilerler. */
    skip: () => go(nextStep(step)),
    /** `false`: ilk sayfadayız. */
    back: () => {
      const previous = previousStep(step);
      if (previous !== null) go(previous);
      return previous !== null;
    },
  };
}
