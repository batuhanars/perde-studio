import type { OrderPayment, PaymentMethod } from '@shared/domain/order';

/**
 * Ödeme penceresi taslağı (Teslim Revize AU): saf mantık, ekran bileşeni yalnız çizer.
 * `payment` doluysa düzeltme kipi (taslak ödemeden), `null` ise yeni ödeme kipi (tutar boş, tarih bugün, tür boş).
 */
export interface PaymentDraft {
  amount: number | null;
  paidOn: string;
  method: PaymentMethod | null;
}

export function initialPaymentDraft(payment: OrderPayment | null, today: string): PaymentDraft {
  return payment === null
    ? { amount: null, paidOn: today, method: null }
    : { amount: payment.amount, paidOn: payment.paidOn, method: payment.method };
}

/** Tutar sonlu ve > 0 olmadan Kaydet pasif (yeni ve düzeltme kipinde aynı). */
export function canSavePayment(draft: PaymentDraft): boolean {
  return draft.amount !== null && Number.isFinite(draft.amount) && draft.amount > 0;
}

/** Seçili türe tekrar dokunmak seçimi kaldırır (`null`). */
export function toggleMethod(current: PaymentMethod | null, tapped: PaymentMethod): PaymentMethod | null {
  return current === tapped ? null : tapped;
}
