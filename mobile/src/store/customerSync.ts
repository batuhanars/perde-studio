import { getAppDb } from '../persistence/startPersistence';
import { isBrandPending, isCustomerPending } from '../persistence/syncState';
import { syncWithTimeout as sync } from './syncWithTimeout';

/** Sunucuya müşteri ya da marka kimliğiyle yazmadan önce (randevu, tedarikçi) kullanılan sorular. */

export function isCustomerUnsent(customerId: string): boolean {
  return isCustomerPending(getAppDb(), customerId);
}

export function isBrandUnsent(brandId: string): boolean {
  return isBrandPending(getAppDb(), brandId);
}

const WAIT_MS = 10_000;

export function syncWithTimeout(): Promise<void> {
  return sync(WAIT_MS);
}
