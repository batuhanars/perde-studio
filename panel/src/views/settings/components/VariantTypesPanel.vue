<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { Plus } from 'lucide-vue-next'
import {
  activeVariantsOf,
  findPliseKindVariant,
  FREE_LIST_VARIANT_TYPES,
  VARIANT_PRODUCT_TYPES,
  type ProductVariant,
} from '@shared/domain/catalog'
import {
  archiveProductVariantAt,
  editProductVariant,
  writePliseKindPrice,
} from '@shared/domain/catalogSettingsWrite'
import { OPTION_LABELS, PLISE_KINDS, type PliseKind } from '@shared/domain/productOptions'
import { productTypeLabel } from '@shared/domain/productTypes'
import type { FabricUnit, ProductType } from '@shared/domain/types'
import { newId } from '@shared/lib/id'
import { variantWriteEntries } from '@shared/sync/catalogSettingsWrite'
import VariantFormSheet from './VariantFormSheet.vue'
import VariantRow from './VariantRow.vue'

/**
 * Türler sekmesi (Web D10b §3.3, tabletteki `VariantTypesCard`): Jaluzi | Plise seçimi, satır başına Ad · Birim ·
 * Tutar. Tutar tür seçilince katalog fiyatının ÜSTÜNE eklenen farktır (ayrı ek kalem; seçim anında siparişe
 * kopyalanır, sonraki fiyat değişikliği mevcut kalemleri etkilemez). Jaluzide liste perdecinin (ekle, adlandır,
 * kaldır = arşiv); plisede liste koddan, perdeci yalnız birim ve tutar girer (satır ilk girişte oluşur).
 */
const props = defineProps<{ variants: readonly ProductVariant[] }>()
const { canWrite } = useSettingsWrite()
const { confirm } = useConfirm()
const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { t } = useI18n()

const product = useQueryTab<ProductType>(['jaluzi', ...VARIANT_PRODUCT_TYPES], 'type')
const formOpen = ref(false)

const freeList = computed(() =>
  FREE_LIST_VARIANT_TYPES.includes(product.value)
    ? activeVariantsOf(props.variants, product.value)
    : [],
)
const isFreeList = computed(() => FREE_LIST_VARIANT_TYPES.includes(product.value))

/** Mevcut türü günceller (jaluzi satırı): doğrula, değişiklik yoksa yazma, yoksa yalnız değişen sütunlar. */
async function saveFreeRow(
  variant: ProductVariant,
  name: string,
  priceText: string,
  unit: FabricUnit,
): Promise<string | null> {
  const result = editProductVariant(variant, name, priceText, unit, props.variants)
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
  const result = writePliseKindPrice(kind, priceText, unit, props.variants, newId())
  if (!result.ok) return result.error
  if (result.change === 'none') return null
  return writeRows(variantWriteEntries(result.variant, result.previous ?? undefined))
}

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

function pliseRow(kind: PliseKind): ProductVariant | undefined {
  return findPliseKindVariant(props.variants, kind)
}

async function remove(variant: ProductVariant): Promise<void> {
  const ok = await confirm({
    title: t('settings.variants.remove.title'),
    description: t('settings.variants.remove.description', { name: variant.name }),
    confirmLabel: t('settings.variants.remove.confirm'),
    cancelLabel: t('settings.variants.remove.cancel'),
    variant: 'destructive',
  })
  if (!ok) return
  await writeRows(
    variantWriteEntries(archiveProductVariantAt(variant, new Date().toISOString()), variant),
    t('feedback.variantDeleted'),
  )
}
</script>

<template>
  <Card class="space-y-3 p-5">
    <h3 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
      {{ $t('settings.variants.title') }}
    </h3>

    <div class="bg-muted relative flex w-fit gap-1 rounded-xl border p-1" role="tablist">
      <ActiveIndicator class="bg-primary dark:bg-primary" />
      <Button
        v-for="type in VARIANT_PRODUCT_TYPES"
        :key="type"
        type="button"
        size="sm"
        role="tab"
        variant="ghost"
        class="relative"
        :class="
          type === product &&
          'text-primary-foreground hover:text-primary-foreground hover:bg-transparent dark:hover:bg-transparent'
        "
        :data-state="type === product ? 'active' : 'inactive'"
        :aria-selected="type === product"
        @click="product = type"
      >
        {{ productTypeLabel(type) }}
      </Button>
    </div>

    <p class="text-muted-foreground text-sm">{{ $t('settings.variants.note') }}</p>

    <template v-if="isFreeList">
      <p v-if="freeList.length === 0" class="text-muted-foreground text-sm">
        {{ $t('settings.variants.empty') }}
      </p>
      <VariantRow
        v-for="variant in freeList"
        :key="variant.id"
        :label="variant.name"
        editable-name
        removable
        :name="variant.name"
        :unit="variant.unit"
        :unit-price="variant.unitPrice"
        :can-write="canWrite"
        :on-save="(name, price, unit) => saveFreeRow(variant, name, price, unit)"
        @remove="remove(variant)"
      />
      <Button
        v-if="canWrite"
        variant="outline"
        class="w-full border-dashed"
        @click="formOpen = true"
      >
        <Plus aria-hidden="true" />{{ $t('settings.variants.add') }}
      </Button>
    </template>
    <template v-else>
      <VariantRow
        v-for="kind in PLISE_KINDS"
        :key="kind"
        :label="OPTION_LABELS.pliseKind[kind]"
        :editable-name="false"
        :name="OPTION_LABELS.pliseKind[kind]"
        :unit="pliseRow(kind)?.unit ?? 'm2'"
        :unit-price="pliseRow(kind)?.unitPrice ?? null"
        :can-write="canWrite"
        :on-save="(_name, price, unit) => savePliseRow(kind, price, unit)"
      />
    </template>

    <VariantFormSheet v-model:open="formOpen" :product-type="product" :existing="variants" />
  </Card>
</template>
