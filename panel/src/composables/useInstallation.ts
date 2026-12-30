import { installationSection } from '@shared/domain/installation'
import {
  completedOrder,
  formatOrderNumber,
  installationSet,
  reopenedCompletion,
  type CompletionKind,
  type Order,
} from '@shared/domain/order'
import { orderWarningText } from '@shared/domain/orderSummary'
import type { PersistedState } from '@shared/persistence/buildState'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/**
 * Montaj bölümünün eylemleri (§5). Kural `shared/`da; yazım `useOrderEdit` üzerinden gider: açık işte tutuş alınır,
 * onaylanmış işte alınmaz, yalnız değişen sütunlar yollanır.
 */
export function useInstallation(
  source: () => { order: Order; state: PersistedState; edit: ReturnType<typeof useOrderEdit> },
) {
  const today = useToday()
  const { canWrite } = useOwnerWrite()
  const { confirm } = useConfirm()
  const { t } = useI18n()

  const section = computed(() => {
    const { order, state } = source()
    const customerArchived = state.customers.some(
      (c) => c.id === order.customerId && c.archivedAt !== null,
    )
    return installationSection(order, today.value, canWrite.value, customerArchived)
  })
  const disabled = computed(() => source().edit.lockedByOther.value || source().edit.busy.value)
  const number = () => formatOrderNumber(source().order.number)

  const pickerOpen = ref(false)
  const day = ref('')
  const time = ref('')

  /** Tarih penceresi: açık işte tutuş pencereyle birlikte alınır. */
  async function openPicker(initialDay = '', initialTime = ''): Promise<void> {
    if (!(await source().edit.begin())) return
    day.value = initialDay
    time.value = initialTime
    pickerOpen.value = true
  }

  /** Seçmeden kapatma: hiçbir şey değişmez. */
  async function closePicker(): Promise<void> {
    pickerOpen.value = false
    await source().edit.cancel()
  }

  async function saveDay(next: string | null): Promise<void> {
    const { order, edit } = source()
    const message = t(next === null ? 'feedback.installationCleared' : 'feedback.installationSet')
    const after = installationSet(order, next, next === null ? null : time.value || null)
    if (await edit.save(after, message)) pickerOpen.value = false
  }

  async function write(after: (order: Order) => Order, message: string): Promise<void> {
    // Onay beklerken veri tazelenmiş olabilir: en güncel işten yazılır.
    await source().edit.quick(after(source().order), message)
  }

  async function ask(title: string, description: string, confirmLabel: string): Promise<boolean> {
    return confirm({
      title,
      description,
      confirmLabel,
      cancelLabel: t('records.order.installation.cancel'),
    })
  }

  /** `asked`: düğmenin kendisi cevap ("Evet, Yapıldı") ise yalnız eksik varken onay istenir. */
  async function complete(kind: CompletionKind, asked: boolean): Promise<void> {
    const warning = orderWarningText(source().order)
    if (warning !== null || !asked) {
      const ok = await ask(
        t(`records.order.installation.${kind}Title`),
        warning ?? t(`records.order.installation.${kind}Body`),
        t(
          warning === null
            ? 'records.order.installation.complete'
            : 'records.order.installation.completeAnyway',
        ),
      )
      if (!ok) return
    }
    await write(
      (order) => completedOrder(order, new Date().toISOString(), kind),
      t(kind === 'installed' ? 'feedback.jobCompleted' : 'feedback.jobDelivered', {
        number: number(),
      }),
    )
  }

  async function reopen(): Promise<void> {
    const ok = await ask(
      t('records.order.installation.reopenTitle'),
      t('records.order.installation.reopenBody'),
      t('records.order.installation.reopenConfirm'),
    )
    if (!ok) return
    await write(reopenedCompletion, t('feedback.completionUndone', { number: number() }))
  }

  return {
    section,
    disabled,
    pickerOpen,
    day,
    time,
    openPicker,
    closePicker,
    saveDay,
    complete,
    reopen,
  }
}
