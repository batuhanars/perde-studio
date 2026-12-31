import type { ProductVariant } from '@shared/domain/catalog'
import {
  archiveProductVariantAt,
  editProductVariant,
  writePliseKindPrice,
} from '@shared/domain/catalogSettingsWrite'
import type { PliseKind } from '@shared/domain/productOptions'
import type { FabricUnit } from '@shared/domain/types'
import { newId } from '@shared/lib/id'
import { variantWriteEntries } from '@shared/sync/catalogSettingsWrite'
import { notifySuccess } from '@/lib/notify'

/** Tür satırlarının kayıt ve kaldırma yolu (tam paneldeki sekme ve telefondaki sayfa). Kayıtlar hata metni döner. */
export function useVariantEdits(variants: () => readonly ProductVariant[]) {
  const { confirm } = useConfirm()
  const write = useCompanyWrite()
  const { writeErrorText } = useWriteError()
  const { t } = useI18n()

  async function writeRows(
    entries: ReturnType<typeof variantWriteEntries>,
    message = t('feedback.variantSaved'),
  ): Promise<string | null> {
    try {
      await write.mutateAsync(entries)
      notifySuccess(message)
      return null
    } catch (error) {
      return writeErrorText(error)
    }
  }

  /** Mevcut türü günceller (jaluzi satırı): doğrula, değişiklik yoksa yazma, yoksa yalnız değişen sütunlar. */
  async function saveFreeRow(
    variant: ProductVariant,
    name: string,
    priceText: string,
    unit: FabricUnit,
  ): Promise<string | null> {
    const result = editProductVariant(variant, name, priceText, unit, variants())
    if (!result.ok) return result.error
    if (result.variant === variant) return null
    return writeRows(variantWriteEntries(result.variant, variant))
  }

  /** Plise türü satırı: ilk birim/tutar girişinde oluşur (upsert), sonra güncellenir. */
  async function savePliseRow(
    kind: PliseKind,
    priceText: string,
    unit: FabricUnit,
  ): Promise<string | null> {
    const result = writePliseKindPrice(kind, priceText, unit, variants(), newId())
    if (!result.ok) return result.error
    if (result.change === 'none') return null
    return writeRows(variantWriteEntries(result.variant, result.previous ?? undefined))
  }

  async function remove(variant: ProductVariant): Promise<boolean> {
    const ok = await confirm({
      title: t('settings.variants.remove.title'),
      description: t('settings.variants.remove.description', { name: variant.name }),
      confirmLabel: t('settings.variants.remove.confirm'),
      cancelLabel: t('settings.variants.remove.cancel'),
      variant: 'destructive',
    })
    if (!ok) return false
    const failure = await writeRows(
      variantWriteEntries(archiveProductVariantAt(variant, new Date().toISOString()), variant),
      t('feedback.variantDeleted'),
    )
    return failure === null
  }

  return { saveFreeRow, savePliseRow, remove }
}
