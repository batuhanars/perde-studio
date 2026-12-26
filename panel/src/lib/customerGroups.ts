import { ref } from 'vue'
import type { CustomerGroupKey } from '@shared/domain/customerStatus'

/**
 * Müşteri listesinde kapatılan gruplar (Müşteri Gruplama §2). Modül düzeyinde: müşteriye girip dönünce korunur,
 * sayfa yeniden açılınca hepsi açılır; kalıcı kayıt yok.
 */
export const collapsedCustomerGroups = ref<readonly CustomerGroupKey[]>([])

/** Grupta "Daha Fazla Göster" ile açılan kart sayısı; kapatılan gruplar gibi dönüşte korunur. */
export const customerGroupLimits = ref<Partial<Record<CustomerGroupKey, number>>>({})

export function toggleCustomerGroup(key: CustomerGroupKey): void {
  const list = collapsedCustomerGroups.value
  collapsedCustomerGroups.value = list.includes(key)
    ? list.filter((item) => item !== key)
    : [...list, key]
}
