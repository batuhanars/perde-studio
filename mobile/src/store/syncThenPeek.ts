import { useEditHoldStore } from './editHoldStore';
import { useMeasurementStore } from './measurementStore';
import { useSyncStore } from './syncStore';

const pull = (): Promise<void> => useSyncStore.getState().syncNow().catch(() => {});

const refreshing = new Map<string, Promise<void>>();

/**
 * Şeritteki "Yenile" (B2-4): önce eşitle, sonra `claim`. Kullanıcı eylemi olduğu için bırakılmış siparişte de tutuş
 * alınır ve seçime bakılmaz (Özet'teki sipariş seçili olmayabilir). Beklerken yeniden basmak aynı tura katılır.
 */
export function syncThenClaim(orderId: string): Promise<void> {
  const running = refreshing.get(orderId);
  if (running !== undefined) return running;
  const run = pull()
    .then(() => useEditHoldStore.getState().claim(orderId))
    .finally(() => refreshing.delete(orderId));
  refreshing.set(orderId, run);
  return run;
}

/**
 * Önce eşitle, sonra açık siparişin tutuş durumunu OKU (Tablet Canlı B2 §2.3): panel işi bıraktığında tablet eski veriyle
 * düzenlemeye başlamasın. Eşitleme başarısız olsa da okuma denenir. Eşitleme sırasında açık
 * sipariş değiştiyse hiçbir şey yapılmaz. Canlı sinyal (`liveTriggers`) ve öne geliş (`editHoldTriggers`) kullanır.
 */
export async function syncThenPeek(orderId: string): Promise<void> {
  await pull();
  if (useMeasurementStore.getState().selectedOrderId !== orderId) return;
  await useEditHoldStore.getState().peek(orderId);
}
