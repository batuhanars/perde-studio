import type { MaybeRefOrGetter, WatchSource } from 'vue'

/** Uzun listelerde bir seferde çizilen kayıt. Veri zaten bellekte: sayfalama yalnız çizimi böler, arama hepsinde çalışır. */
export const LIST_PAGE_SIZE = 50

/**
 * Bellekteki listeyi sayfalara böler. `resetOn` (arama, süzgeç, sekme) değişince ilk sayfaya döner; veri yenilenmesi
 * sayfayı değiştirmez, liste kısalırsa son sayfaya iner.
 */
export function usePagedList<T>(
  rows: MaybeRefOrGetter<readonly T[]>,
  resetOn?: WatchSource | WatchSource[],
) {
  const requested = ref(0)
  const pageCount = computed(() => Math.max(1, Math.ceil(toValue(rows).length / LIST_PAGE_SIZE)))
  const page = computed({
    get: () => Math.min(requested.value, pageCount.value - 1),
    set: (value: number) => (requested.value = value),
  })
  const visible = computed(() =>
    toValue(rows).slice(page.value * LIST_PAGE_SIZE, (page.value + 1) * LIST_PAGE_SIZE),
  )
  if (resetOn) watch(resetOn, () => (requested.value = 0))
  return { page, pageCount, visible }
}
