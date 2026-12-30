import { useQuery } from '@tanstack/vue-query'
import { supplierDataFromPull } from '@shared/sync/supplierWrite'
import { companyQueryOptions } from '@/composables/useCompanyData'

/** Tedarikçiler ve marka bağları (TD): firma verisiyle aynı indirmeden, ayrı ek istek yok. */
export function useSupplierData() {
  return useQuery({ ...companyQueryOptions, select: supplierDataFromPull })
}
