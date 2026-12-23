import type { DateRange } from '@shared/domain/archiveSearch'
import { reportPresetRange } from '@shared/domain/report'
import {
  accountingFileName,
  accountingSheets,
  type AccountingReport,
  type AccountingShop,
} from '@shared/documents/accountingExport'
import type { PersistedState } from '@shared/persistence/buildState'

/** Firma bilgisi ayarlardan; ayarda ad yoksa hesaptaki firma adı. */
export function accountingShop(
  state: PersistedState,
  companyName: string | null,
): AccountingShop & { shopLogo: string | null } {
  return { ...state.settings, shopName: state.settings.shopName ?? companyName }
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** Adres çubuğundaki `?from&to`; eksik ya da bozuksa bu ay. */
export function rangeFromQuery(query: Record<string, unknown>, today: string): DateRange {
  const { from, to } = query
  if (
    typeof from === 'string' &&
    typeof to === 'string' &&
    DAY_PATTERN.test(from) &&
    DAY_PATTERN.test(to) &&
    from <= to
  )
    return { from, to }
  return reportPresetRange('thisMonth', today)
}

/** Excel'i indirir; kütüphane yalnız burada, düğmeye basınca yüklenir. */
export async function downloadAccountingExcel(report: AccountingReport): Promise<void> {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  await writeExcelFile(accountingSheets(report)).toFile(
    accountingFileName(report.shop.shopName, report.range, 'xlsx'),
  )
}
