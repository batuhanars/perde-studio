import { ref } from 'vue'

/** Yol kırıntısının son halkası için ekranın verdiği ad (ör. müşteri adı). `null` ise rotanın sabit başlığı kalır. */
export const crumbOverride = ref<string | null>(null)
