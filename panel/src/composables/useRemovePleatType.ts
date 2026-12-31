import type { PleatType } from '@shared/domain/catalog'
import { archivePleatTypeAt } from '@shared/domain/catalogSettingsWrite'
import { pleatTypeWriteEntries } from '@shared/sync/catalogSettingsWrite'
import { notifySuccess } from '@/lib/notify'

/** Pile türünü onayla kaldırır (= arşiv). `true`: kaldırıldı. */
export function useRemovePleatType() {
  const { confirm } = useConfirm()
  const write = useCompanyWrite()
  const { t } = useI18n()

  return async function remove(pleat: PleatType): Promise<boolean> {
    const ok = await confirm({
      title: t('settings.pleat.remove.title'),
      description: t('settings.pleat.remove.description', { name: pleat.name }),
      confirmLabel: t('settings.pleat.remove.confirm'),
      cancelLabel: t('settings.pleat.remove.cancel'),
      variant: 'destructive',
    })
    if (!ok) return false
    try {
      await write.mutateAsync(
        pleatTypeWriteEntries(archivePleatTypeAt(pleat, new Date().toISOString()), pleat),
      )
    } catch {
      return false // hata bildirimle söylenir (`useCompanyWrite`)
    }
    notifySuccess(t('feedback.pleatDeleted'))
    return true
  }
}
