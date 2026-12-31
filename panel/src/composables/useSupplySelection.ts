import type { SupplyMarkTarget } from '@shared/domain/supplyMarking'
import { supplySheetBlockedReason, supplySheetSelection } from '@shared/domain/supplySheet'
import type { SupplyStatus } from '@shared/domain/supplyStatus'
import type { SupplyTrackingGroup, SupplyTrackingRow } from '@shared/domain/supplyTracking'
import type { useSupplyMarking } from '@/composables/useSupplyMarking'
import type { useSupplyTracking } from '@/composables/useSupplyTracking'
import { rememberSheetSelection } from '@/lib/supplySheetHandoff'

type Source = Pick<ReturnType<typeof useSupplyTracking>, 'companyData' | 'filtered'> &
  Pick<ReturnType<typeof useSupplyMarking>, 'mark'>

/** Ürün Takibi'nde satır seçimi, toplu işaretleme ve Sipariş Föyü'ne geçiş; tam ve sade ekran aynısını kullanır. */
export function useSupplySelection({ companyData, filtered, mark }: Source) {
  const route = useRoute()
  const router = useRouter()
  const { t } = useI18n()
  const { isLight } = usePanelView()

  // Seçim: süzgeçle görünmez olan satır seçili kalmaz.
  const selected = ref<ReadonlySet<string>>(new Set())
  const visibleRows = computed<SupplyTrackingRow[]>(
    () => filtered.value?.groups.flatMap((group) => group.rows) ?? [],
  )
  watch(visibleRows, (rows) => {
    if (selected.value.size === 0) return
    const visible = new Set(rows.map((row) => row.key))
    selected.value = new Set([...selected.value].filter((key) => visible.has(key)))
  })

  function setSelected(keys: readonly string[], on: boolean): void {
    const next = new Set(selected.value)
    for (const key of keys) {
      if (on) next.add(key)
      else next.delete(key)
    }
    selected.value = next
  }

  const groupState = (rows: readonly SupplyTrackingRow[]): boolean | 'indeterminate' => {
    const count = rows.filter((row) => selected.value.has(row.key)).length
    if (count === 0) return false
    return count === rows.length ? true : 'indeterminate'
  }

  // Sipariş Geç (SG2): firma adı yoksa ya da karttan föye girecek satır yoksa düğme pasif.
  const shopNameMissing = computed(() => companyData.data.value?.settings.shopName === null)

  const canOrder = (group: SupplyTrackingGroup): boolean =>
    !shopNameMissing.value &&
    supplySheetSelection(group, selected.value, companyData.data.value?.orders ?? []).layers
      .length > 0

  /** Pasif düğmenin nedeni (`title` + ekran okuyucu); firma adı eksikse sayfadaki uyarı metni. */
  const blockedReason = (group: SupplyTrackingGroup): string | null =>
    shopNameMissing.value
      ? t(isLight.value ? 'light.settings.shopName.missing' : 'records.document.shopNameMissing')
      : supplySheetBlockedReason(group, selected.value, companyData.data.value?.orders ?? [])

  function openSheet(group: SupplyTrackingGroup): void {
    rememberSheetSelection(group.key, selected.value)
    void router.push({ name: 'supply-sheet', params: { brandKey: group.key }, query: route.query })
  }

  const targetOf = (row: SupplyTrackingRow): SupplyMarkTarget => ({
    orderId: row.orderId,
    target: row.target,
  })

  async function markSelected(status: SupplyStatus): Promise<void> {
    const rows = visibleRows.value.filter((row) => selected.value.has(row.key))
    const skipped = await mark(rows.map(targetOf), status)
    // Yazılamayanlar seçili kalır; istek bütün olarak düştüyse seçim olduğu gibi durur.
    if (skipped !== null) selected.value = new Set(skipped)
  }

  function clearSelected(): void {
    selected.value = new Set()
  }

  return {
    selected,
    setSelected,
    clearSelected,
    groupState,
    shopNameMissing,
    canOrder,
    blockedReason,
    openSheet,
    targetOf,
    markSelected,
  }
}
