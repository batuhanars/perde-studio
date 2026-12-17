import { toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import {
  buildFabricLabelMap,
  searchArchive,
  type ArchiveSearchResult,
  type ArchiveView,
  type DateRange,
} from '@shared/domain/archiveSearch'
import type { PersistedState } from '@shared/persistence/buildState'

/** Müşteriler ve Arşiv ekranlarının ortak araması: bellekte, her değişimde bir kez `searchArchive` (tabletle aynı çağrı). */
export function useArchiveSearch(
  state: Ref<PersistedState | undefined>,
  view: MaybeRefOrGetter<ArchiveView>,
  query: Ref<string>,
  range: Ref<DateRange | null>,
): ComputedRef<ArchiveSearchResult | null> {
  const fabricLabels = computed(() => buildFabricLabelMap(state.value?.fabrics ?? []))
  return computed(() => {
    if (!state.value) return null
    return searchArchive({
      customers: state.value.customers,
      orders: state.value.orders,
      fabricLabels: fabricLabels.value,
      query: query.value,
      range: range.value,
      view: toValue(view),
    })
  })
}
