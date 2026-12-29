import type { Order } from '@shared/domain/order'
import { useOrderHeaderEdit } from '@/composables/useOrderHeaderEdit'

/**
 * iPhone'un tarih seçicisi tekerlek her döndüğünde değer bildirir: yazma, alandan çıkılınca ya da değer bu kadar süre
 * değişmeyince yapılır.
 */
const SETTLE_MS = 1500

/** Satır içi teslim tarihi: seçilen değer beklemede tutulur, tek yazımla kaydedilir (`useOrderHeaderEdit.saveDelivery`). */
export function useDeliveryDateField(order: () => Order) {
  const header = useOrderHeaderEdit(order)
  /** `undefined`: bekleyen değişiklik yok. */
  const pending = ref<string | null | undefined>(undefined)
  const errorText = ref<string | null>(null)
  const value = computed(() => (pending.value === undefined ? order().deliveryDate : pending.value))

  let timer: ReturnType<typeof setTimeout> | undefined
  let writing = false
  /** Yazma sürerken alandan çıkıldı ya da süre doldu: bitince son değer de yazılır. */
  let again = false

  function pick(next: string): void {
    // Klavyeyle yazarken yıl yarım gelir (0002-...).
    if (next !== '' && next < '2000') return
    pending.value = next === '' ? null : next
    errorText.value = null
    clearTimeout(timer)
    timer = setTimeout(flush, SETTLE_MS)
  }

  async function flush(): Promise<void> {
    clearTimeout(timer)
    if (writing) {
      again = true
      return
    }
    const next = pending.value
    if (next === undefined) return
    writing = true
    if (next !== order().deliveryDate) errorText.value = await header.saveDelivery(next)
    const failed = errorText.value !== null
    writing = false
    // Hatada satır eski tarihe döner; yazma sırasında seçilen yeni değer beklemede kalır.
    if (failed || pending.value === next) pending.value = undefined
    if (!again) return
    again = false
    await flush()
  }

  function clear(): void {
    pick('')
    void flush()
  }

  onBeforeUnmount(() => void flush())

  return { value, errorText, pick, flush, clear }
}
