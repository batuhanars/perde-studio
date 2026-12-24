import { useDocumentVisibility } from '@vueuse/core'
import { onScopeDispose, ref, watch } from 'vue'

/** Vurgunun ekranda kalma süresi; `style.css`teki `support-fresh` ile aynı. */
const FRESH_MS = 3000

/** `new`: listede yoktu. `changed`: vardı, damgası ilerledi. */
export type Arrival = 'new' | 'changed'

export interface ArrivalOptions<T> {
  id: (item: T) => string
  /** Verilirse damgası büyüyen öğe de yeni sayılır. */
  stamp?: (item: T) => string
  /**
   * Sorgu bu açılışta bir kez çekildi mi. Ondan önceki her şey (önbellek dahil) "zaten vardı" sayılır:
   * ilk açılışta, süzgeç ve sayfa değişiminde vurgu olmaz.
   */
  settled: () => boolean
  /** DOM güncellenmeden ÖNCE çağrılır (kaydırma ölçümü için). */
  onArrive?: (arrived: T[]) => void
}

/** Açık sayfaya sonradan gelen öğeleri kimliğe göre bulur ve kısa süre `fresh` olarak işaretler. */
export function useArrivals<T>(items: () => T[], options: ArrivalOptions<T>) {
  const fresh = ref<ReadonlyMap<string, Arrival>>(new Map())
  const seen = new Map<string, string>()
  const waiting = new Map<string, Arrival>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  const visibility = useDocumentVisibility()

  const stampOf = (item: T) => options.stamp?.(item) ?? ''

  function unmark(id: string): void {
    const next = new Map(fresh.value)
    next.delete(id)
    fresh.value = next
    timers.delete(id)
  }

  /** Arka plandaki sekmede vurgu harcanmaz: görünür olunca başlar. */
  function mark(): void {
    if (visibility.value !== 'visible' || waiting.size === 0) return
    fresh.value = new Map([...fresh.value, ...waiting])
    for (const id of waiting.keys()) {
      clearTimeout(timers.get(id))
      timers.set(
        id,
        setTimeout(() => unmark(id), FRESH_MS),
      )
    }
    waiting.clear()
  }

  watch(
    [
      () =>
        items()
          .map((i) => `${options.id(i)}|${stampOf(i)}`)
          .join('\n'),
      options.settled,
    ],
    (_, previous) => {
      const wasSettled = previous[1] === true
      const arrived: T[] = []
      for (const item of items()) {
        const id = options.id(item)
        const before = seen.get(id)
        if (wasSettled && (before === undefined || stampOf(item) > before)) {
          arrived.push(item)
          waiting.set(id, before === undefined ? 'new' : 'changed')
        }
        seen.set(id, stampOf(item))
      }
      if (arrived.length === 0) return
      options.onArrive?.(arrived)
      mark()
    },
    { immediate: true },
  )

  watch(visibility, mark)
  onScopeDispose(() => timers.forEach(clearTimeout))

  return { fresh }
}
