import { useEditHoldStore } from './editHoldStore';
import { useMeasurementStore } from './measurementStore';
import { useSyncStore } from './syncStore';

/**
 * Önce eşitle, sonra açık siparişin tutuşunu tazele (Tablet Canlı B2 §2.3): panel işi bıraktığında tablet eski veriyle
 * düzenlemeye başlamasın. Eşitleme başarısız olsa da tutuş bugünkü kurala göre denenir. Eşitleme sırasında açık
 * sipariş değiştiyse hiçbir şey yapılmaz. Canlı sinyal (`liveTriggers`) ve öne geliş (`editHoldTriggers`) kullanır.
 */
export async function syncThenReclaim(orderId: string): Promise<void> {
  await useSyncStore.getState().syncNow().catch(() => {});
  if (useMeasurementStore.getState().selectedOrderId !== orderId) return;
  await useEditHoldStore.getState().reclaim(orderId);
}
