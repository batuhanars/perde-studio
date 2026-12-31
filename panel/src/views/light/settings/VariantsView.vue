<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import {
  activeVariantsOf,
  findPliseKindVariant,
  isPaidVariant,
  VARIANT_PRODUCT_TYPES,
  type ProductVariant,
} from '@shared/domain/catalog'
import { variantPriceText } from '@shared/domain/pricing'
import { OPTION_LABELS, PLISE_KINDS, type PliseKind } from '@shared/domain/productOptions'
import { productTypeLabel } from '@shared/domain/productTypes'
import type { FabricUnit, ProductType } from '@shared/domain/types'
import VariantFormSheet from '@/views/settings/components/VariantFormSheet.vue'
import VariantRow from '@/views/settings/components/VariantRow.vue'
import BottomSheet from '../components/BottomSheet.vue'
import LightPage from '../components/LightPage.vue'
import SettingsRow from '../components/SettingsRow.vue'

/** Perde türleri: jaluzi listesi perdecinin, plisede altı sabit tür. Düzenleme alttan açılan pencerede. */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { canWrite } = useLightSettingsWrite()
const { t } = useI18n()

const variants = computed(() => companyData.data.value?.productVariants ?? [])
const { saveFreeRow, savePliseRow, remove } = useVariantEdits(() => variants.value)

const product = useQueryTab<ProductType>(['jaluzi', ...VARIANT_PRODUCT_TYPES], 'type')
const formOpen = ref(false)
const editingId = ref<string | null>(null)
const kind = ref<PliseKind | null>(null)
const row = ref<InstanceType<typeof VariantRow> | null>(null)

const jaluzi = computed(() => activeVariantsOf(variants.value, 'jaluzi'))
// Kaldırılan tür listeden düşünce penceresi de kapanır.
const editing = computed(() => jaluzi.value.find((v) => v.id === editingId.value) ?? null)
const pliseVariant = computed(() =>
  kind.value === null ? undefined : findPliseKindVariant(variants.value, kind.value),
)

const diffText = (variant: ProductVariant | undefined) =>
  variant !== undefined && isPaidVariant(variant)
    ? `+ ${variantPriceText(variant)}`
    : t('settings.variants.free')

/*
 * Kayıt işlevi kaydedilecek türü içinde tutar: pencere kapanırken sıraya giren kayıt, seçim boşaldıktan sonra çalışır.
 */
const saveJaluzi = computed(() => {
  const variant = editing.value
  return (name: string, price: string, unit: FabricUnit) => saveFreeRow(variant!, name, price, unit)
})
const savePlise = computed(() => {
  const option = kind.value
  return (_name: string, price: string, unit: FabricUnit) => savePliseRow(option!, price, unit)
})

/** Yazılan alan, pencere kapanırken de kaydedilir (geri hareketinde alandan çıkış olmayabilir). */
function close(): void {
  row.value?.commit()
  editingId.value = null
  kind.value = null
}
</script>

<template>
  <LightPage :title="t('light.settings.variants.title')" :back="{ name: 'settings-rates' }">
    <div class="flex gap-2" role="group" :aria-label="t('light.settings.variants.title')">
      <Button
        v-for="type in VARIANT_PRODUCT_TYPES"
        :key="type"
        :variant="type === product ? 'default' : 'outline'"
        class="h-11 rounded-full px-5"
        :aria-pressed="type === product"
        @click="product = type"
      >
        {{ productTypeLabel(type) }}
      </Button>
    </div>
    <p class="text-muted-foreground text-sm">{{ t('light.settings.variants.note') }}</p>
    <QueryState
      skeleton="card"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <p v-if="product === 'jaluzi' && jaluzi.length === 0" class="text-muted-foreground text-sm">
        {{ t('light.settings.variants.empty') }}
      </p>
      <div v-else class="bg-card divide-y overflow-hidden rounded-xl border">
        <template v-if="product === 'jaluzi'">
          <SettingsRow
            v-for="variant in jaluzi"
            :key="variant.id"
            :label="variant.name"
            :value="diffText(variant)"
            :action="canWrite"
            @press="canWrite && (editingId = variant.id)"
          />
        </template>
        <template v-else>
          <SettingsRow
            v-for="option in PLISE_KINDS"
            :key="option"
            :label="OPTION_LABELS.pliseKind[option]"
            :value="diffText(findPliseKindVariant(variants, option))"
            :action="canWrite"
            @press="canWrite && (kind = option)"
          />
        </template>
      </div>
    </QueryState>

    <BottomSheet
      :open="editing !== null || kind !== null"
      :title="editing?.name ?? (kind ? OPTION_LABELS.pliseKind[kind] : '')"
      @close="close"
    >
      <div data-light-wrapped class="space-y-3">
        <VariantRow
          v-if="editing"
          :key="editing.id"
          ref="row"
          :label="editing.name"
          editable-name
          removable
          :name="editing.name"
          :unit="editing.unit"
          :unit-price="editing.unitPrice"
          :can-write="canWrite"
          :on-save="saveJaluzi"
          @remove="remove(editing!)"
        />
        <VariantRow
          v-else-if="kind"
          :key="kind"
          ref="row"
          :label="OPTION_LABELS.pliseKind[kind]"
          :editable-name="false"
          :name="OPTION_LABELS.pliseKind[kind]"
          :unit="pliseVariant?.unit ?? 'm2'"
          :unit-price="pliseVariant?.unitPrice ?? null"
          :can-write="canWrite"
          :on-save="savePlise"
        />
        <Button class="h-12 w-full" @click="close">{{ t('light.measure.item.ok') }}</Button>
      </div>
    </BottomSheet>
    <VariantFormSheet v-model:open="formOpen" product-type="jaluzi" :existing="variants" />

    <template v-if="product === 'jaluzi' && canWrite && companyData.data.value" #footer>
      <Button class="h-12 w-full" @click="formOpen = true">
        <Plus aria-hidden="true" />{{ t('settings.variants.add') }}
      </Button>
    </template>
  </LightPage>
</template>
