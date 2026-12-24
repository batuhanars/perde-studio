import type { Ref } from 'vue'
import type { DateRange } from '@shared/domain/archiveSearch'
import type { Order } from '@shared/domain/order'
import { buildReport, percentChange, reportComparison } from '@shared/domain/report'

/** Ciro ve alınan ödemenin önceki döneme göre değişimi. Elle seçilen aralıkta ya da önceki dönem boşsa `null`. */
export function useReportDelta(
  orders: Ref<readonly Order[]>,
  range: Ref<DateRange>,
  today: Ref<string>,
) {
  const { t } = useI18n()
  const comparison = computed(() => reportComparison(range.value, today.value))
  const previous = computed(() =>
    comparison.value
      ? buildReport({ orders: orders.value, range: comparison.value.range, today: today.value })
      : null,
  )
  const label = computed(() =>
    comparison.value ? t(`report.compare.${comparison.value.preset}`) : '',
  )
  const revenueDelta = (current: number) =>
    previous.value ? percentChange(current, previous.value.revenue.total) : null
  const receivedDelta = (current: number) =>
    previous.value ? percentChange(current, previous.value.received.total) : null
  return { label, revenueDelta, receivedDelta }
}
