import { useQueryClient } from '@tanstack/vue-query'
import { isOrderLocked, type Order } from '@shared/domain/order'
import { planSupplySheetMarks, type SupplySheetSelection } from '@shared/domain/supplySheet'
import {
  planSupplyMarks,
  planSupplyUndo,
  type SupplyMark,
  type SupplyMarkTarget,
} from '@shared/domain/supplyMarking'
import { supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus'
import { buildPushPayloadFromRows } from '@shared/sync/pushPayload'
import {
  splitSupplyWrite,
  supplyChangedElsewhereMessage,
  supplyDoneMessage,
  supplyMarkRows,
  supplyRowCount,
  supplySkippedMessage,
  supplyUndoneMessage,
  type SupplyRejection,
} from '@shared/sync/supplyWrite'
import { useCancelledGuard } from '@/composables/useCancelledGuard'
import { COMPANY_DATA_KEY, useCompanyData } from '@/composables/useCompanyData'
import { useWriteError } from '@/composables/useWriteError'
import { api } from '@/lib/api'
import { ApiError } from '@/lib/errors'

export interface SupplyOutcome {
  /** Yapılanın özeti; hiçbir şey yazılmadıysa `null`. */
  done: string | null
  /** Atlanan işler ve geri alınamayanlar. */
  warnings: string[]
  /** Geri Al için yazılmış değişiklikler (geri alma sonucunda boş). */
  written: SupplyMark[]
}

/** Föy sayfasında yazılan sonucun listeye taşınması (SG2): mesaj ve Geri Al listede görünür. */
let carried: SupplyOutcome | null = null

/**
 * Ürün Takibi işaretlemesi: tutuş al (açık işte) → bütün işleri tek push'ta yaz → tutuşları her durumda bırak.
 * Kurallar ve metinler `shared/`da; burada yalnız tutuş, ağ ve sonuç durumu var.
 */
export function useSupplyMarking() {
  const companyData = useCompanyData()
  const queryClient = useQueryClient()
  const assertNotCancelled = useCancelledGuard()
  const { writeErrorText } = useWriteError()
  const { t } = useI18n()

  const busy = ref(false)
  const error = ref<string | null>(null)
  const outcome = ref<SupplyOutcome | null>(carried)
  carried = null

  /** Yazar; dönen `skipped` satır kimlikleri seçili kalır. */
  async function write(orders: readonly Order[], marks: readonly SupplyMark[]) {
    const held: string[] = []
    const blocked = new Set<string>()
    let rejected: SupplyRejection[] = []
    try {
      const ids = new Set(marks.map((mark) => mark.orderId))
      // Sırayla: her tutuş hemen `held`e girer, yarıda hata olursa alınanlar bırakılır.
      for (const order of orders) {
        if (!ids.has(order.id) || isOrderLocked(order)) continue
        const claim = await api.editHold.claim(order.id, false)
        if (claim.heldByMe) held.push(order.id)
        else if (claim.holder !== null) blocked.add(order.id)
      }
      const allowed = marks.filter((mark) => !blocked.has(mark.orderId))
      const rows = supplyMarkRows(orders, allowed)
      if (rows.length > 0) {
        assertNotCancelled(rows)
        const built = buildPushPayloadFromRows(rows)
        if (!built.ok) throw new ApiError('write_rejected', built.detail)
        rejected = await api.companyData.pushPartial(built.payload)
      }
    } finally {
      await Promise.all(held.map((id) => api.editHold.release(id).catch(() => undefined)))
      await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
      for (const id of held) {
        void queryClient.invalidateQueries({ queryKey: ['order-edit-hold', id] })
      }
    }
    return splitSupplyWrite(marks, blocked, rejected)
  }

  function skippedMessages(skipped: ReturnType<typeof splitSupplyWrite>['skipped']): string[] {
    const state = companyData.data.value
    return skipped.map((skip) => {
      const order = state?.orders.find((candidate) => candidate.id === skip.orderId)
      const customer = state?.customers.find((candidate) => candidate.id === order?.customerId)
      return supplySkippedMessage(order?.number ?? 0, customer?.name ?? '', skip)
    })
  }

  async function run<T>(action: () => Promise<T>): Promise<T | null> {
    if (busy.value) return null
    busy.value = true
    error.value = null
    outcome.value = null
    try {
      return await action()
    } catch (caught) {
      error.value = writeErrorText(caught)
      return null
    } finally {
      busy.value = false
    }
  }

  /** Planlanmış değişiklikleri yazar ve sonucu kurar; yazılamayan satır kimliklerini döner. */
  async function apply(
    orders: readonly Order[],
    marks: readonly SupplyMark[],
    status: SupplyStatus,
  ): Promise<string[]> {
    if (marks.length === 0) {
      outcome.value = {
        done: t('supply.nothing', { status: supplyStatusLabel(status) }),
        warnings: [],
        written: [],
      }
      return []
    }
    const { written, skipped } = await write(orders, marks)
    outcome.value = {
      done: written.length > 0 ? supplyDoneMessage(supplyRowCount(written), status) : null,
      warnings: skippedMessages(skipped),
      written,
    }
    return skipped.flatMap((skip) => skip.rows)
  }

  /**
   * Föyde "Evet, sipariş verildi" (SG2): güncel veri okunur, föydeki hâlâ bekleyen satırlar "Sipariş verildi" olur.
   * `true` dönerse sonuç listeye taşınmıştır; istek düştüyse `false` (hata bu sayfada kalır).
   */
  async function markSheet(layers: SupplySheetSelection['layers']): Promise<boolean> {
    const done = await run(async () => {
      const fresh = await companyData.refetch({ throwOnError: true })
      const orders = fresh.data?.orders ?? []
      await apply(orders, planSupplySheetMarks(orders, layers), 'ordered')
      return true
    })
    if (done) carried = outcome.value
    return done === true
  }

  /** İşaretler; yazılamayan seçili satırların kimliklerini döner (istek bütün olarak düştüyse `null`). */
  function mark(
    selection: readonly SupplyMarkTarget[],
    status: SupplyStatus,
  ): Promise<string[] | null> {
    return run(async () => {
      const orders = companyData.data.value?.orders ?? []
      return apply(orders, planSupplyMarks(orders, selection, status), status)
    })
  }

  /** Son işaretlemeyi geri alır; arada başkasının değiştirdiği satıra dokunmaz (önce veri tazelenir). */
  async function undo(): Promise<void> {
    const previous = outcome.value?.written ?? []
    if (previous.length === 0) return
    await run(async () => {
      const fresh = await companyData.refetch({ throwOnError: true })
      const orders = fresh.data?.orders ?? []
      const marks = planSupplyUndo(orders, previous)
      const changed = supplyRowCount(previous) - supplyRowCount(marks)
      const { written, skipped } = marks.length
        ? await write(orders, marks)
        : { written: [], skipped: [] }
      outcome.value = {
        done: written.length > 0 ? supplyUndoneMessage(supplyRowCount(written)) : null,
        warnings: [
          ...skippedMessages(skipped),
          ...(changed > 0 ? [supplyChangedElsewhereMessage(changed)] : []),
        ],
        written: [],
      }
    })
  }

  function dismiss(): void {
    outcome.value = null
    error.value = null
  }

  return { busy, error, outcome, mark, markSheet, undo, dismiss }
}
