import { isArchived } from './customer';
import { hasJobContent } from './jobPage';
import { isOrderCancelled, isOrderCompleted, type Order } from './order';
import { notInShopCount, orderSupplyCounts } from './supplyStatus';

/**
 * İş özetindeki montaj bölümünün hâli (MONTAJ_VE_TAMAMLANDI §5); tablet, telefon ve panel aynı fonksiyonu kullanır.
 * `ready` = tarih yok, ürünlerin hepsi mağazada · `unplanned` = tarih yok, ürünler tam değil · `scheduled` = gün
 * gelmedi · `due` = gün geldi ya da geçti · `completed` · `readonly` = yazılamaz, yalnız montaj günü gösterilir ·
 * `none` = bölüm çizilmez.
 */
export type InstallationState = 'ready' | 'unplanned' | 'scheduled' | 'due' | 'completed' | 'readonly' | 'none';

export interface InstallationSection {
  state: InstallationState;
  /** Yazma düğmeleri çizilir mi: hesap yazabiliyor, iş arşivde ve iptal değil. */
  writable: boolean;
}

export function installationSection(order: Order, today: string, canWrite: boolean): InstallationSection {
  const writable = canWrite && !isArchived(order) && !isOrderCancelled(order);
  return { state: installationState(order, today, writable), writable };
}

function installationState(order: Order, today: string, writable: boolean): InstallationState {
  if (isOrderCompleted(order)) return 'completed';
  if (!writable) return order.installationOn === null || isOrderCancelled(order) ? 'none' : 'readonly';
  if (order.installationOn !== null) return order.installationOn <= today ? 'due' : 'scheduled';
  if (!hasJobContent(order)) return 'none';
  const counts = orderSupplyCounts(order);
  return counts.total > 0 && notInShopCount(counts) === 0 ? 'ready' : 'unplanned';
}

/** "Montaj yapıldı mı?" bekleyen işler: günü gelmiş, bitmemiş, arşivde ve iptal değil; eski gün üstte. */
export function pendingInstallations(orders: readonly Order[], today: string): Order[] {
  return orders
    .filter(
      (order) =>
        !isArchived(order) && !isOrderCancelled(order) && !isOrderCompleted(order) && order.installationOn !== null && order.installationOn <= today
    )
    .sort((a, b) => (a.installationOn as string).localeCompare(b.installationOn as string) || a.number - b.number);
}
