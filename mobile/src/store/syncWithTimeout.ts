import { useSyncStore } from './syncStore';

/** Senkron turunu en çok `waitMs` bekler (ağ yoksa tur beklemeden döner). */
export async function syncWithTimeout(waitMs: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, waitMs);
  });
  try {
    await Promise.race([useSyncStore.getState().syncNow().catch(() => {}), timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
