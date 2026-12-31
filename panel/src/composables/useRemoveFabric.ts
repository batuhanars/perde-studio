import { fabricLabel, type Fabric } from '@shared/domain/catalog'
import { archiveFabricAt } from '@shared/domain/catalogWrite'
import { fabricWriteEntries } from '@shared/sync/catalogWrite'
import { notifySuccess } from '@/lib/notify'

/** Katalog kaydını onayla kaldırır (= arşiv). `true`: kaldırıldı. */
export function useRemoveFabric() {
  const { confirm } = useConfirm()
  const write = useCompanyWrite()
  const { t } = useI18n()

  return async function remove(fabric: Fabric): Promise<boolean> {
    const ok = await confirm({
      title: t('catalog.remove.title'),
      description: t('catalog.remove.description', { label: fabricLabel(fabric) }),
      confirmLabel: t('catalog.remove.confirm'),
      cancelLabel: t('catalog.remove.cancel'),
      variant: 'destructive',
    })
    if (!ok) return false
    try {
      await write.mutateAsync(
        fabricWriteEntries(archiveFabricAt(fabric, new Date().toISOString()), fabric),
      )
    } catch {
      return false // hata bildirimle söylenir (`useCompanyWrite`)
    }
    notifySuccess(t('feedback.productRemoved'))
    return true
  }
}
