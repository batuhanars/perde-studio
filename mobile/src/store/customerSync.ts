import { getAppDb } from '../persistence/startPersistence';
import { isCustomerPending } from '../persistence/syncState';
import { syncWithTimeout as sync } from './syncWithTimeout';

/** Sunucuya müşteri kimliğiyle yazmadan önce (randevu) kullanılan iki soru. */

export function isCustomerUnsent(customerId: string): boolean {
  return isCustomerPending(getAppDb(), customerId);
}

const WAIT_MS = 10_000;

export function syncWithTimeout(): Promise<void> {
  return sync(WAIT_MS);
}
