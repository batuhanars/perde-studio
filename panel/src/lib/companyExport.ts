import { istanbulDayKey } from '@shared/domain/accountAccess'
import { companyExportFileName, companyExportSheets } from '@shared/documents/companyExport'
import { stateFromPull } from '@shared/sync/pulledState'
import { supplierDataFromPull } from '@shared/sync/supplierWrite'
import { api } from '@/lib/api'

/**
 * Firmanın bütün verisini Excel olarak indirir (Dışa Aktar DA1). Veri her tıklamada taze çekilir (`useCompanyData`
 * ile aynı indirme); çekme düşerse hata fırlar ve dosya üretilmez: eski önbellekten eksik dosya çıkmaz.
 */
export async function downloadCompanyExcel(companyName: string | null): Promise<void> {
  const pulled = await api.companyData.pull()
  const state = stateFromPull(pulled)
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  await writeExcelFile(companyExportSheets(state, supplierDataFromPull(pulled))).toFile(
    companyExportFileName(state.settings.shopName ?? companyName, istanbulDayKey(Date.now())),
  )
}
