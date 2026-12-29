import type { Order } from '@shared/domain/order'

/**
 * İşe yazılabilir mi, tek yerde: yönetici ve aboneliği yazılabilir hesap (`useOwnerWrite`), iş arşivde değil.
 * Yazılamayan işte yazma düğmesi çizilmez, bilgi okunur kalır. Tutuş ve kilit ayrı kurallardır.
 */
export function useOrderWritable() {
  const { canWrite } = useOwnerWrite()
  return (order: Pick<Order, 'archivedAt'>) => canWrite.value && order.archivedAt === null
}
