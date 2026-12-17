import { ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

/** Yol kırıntısının son halkası için ekranın verdiği ad (ör. müşteri adı). `null` ise rotanın sabit başlığı kalır. */
export const crumbOverride = ref<string | null>(null)

export interface CrumbTrailItem {
  label: string
  to: RouteLocationRaw
}

/** Rotanın üst halkaları ile son halka arasına eklenen bağlantılı halkalar (ör. Müşteriler › <müşteri> › <sipariş>). */
export const crumbTrail = ref<CrumbTrailItem[]>([])
