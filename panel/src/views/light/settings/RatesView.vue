<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { isPaidVariant, pleatTypesNewestFirst, type PleatType } from '@shared/domain/catalog'
import { formatMeasurement } from '@shared/domain/measurement'
import PleatTypeFormSheet from '@/views/settings/components/PleatTypeFormSheet.vue'
import AllowanceSheet from '../components/AllowanceSheet.vue'
import LightPage from '../components/LightPage.vue'
import SettingsGroup from '../components/SettingsGroup.vue'
import SettingsRow from '../components/SettingsRow.vue'

/** Pile, Pay ve Türler: pile türleri, kumaş payı, perde türleri, en az m² ve yuvarlama. */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { canWrite } = useLightSettingsWrite()
const { t } = useI18n()

const formOpen = ref(false)
const editing = ref<PleatType | null>(null)
const allowanceOpen = ref(false)

const data = computed(() => companyData.data.value)
const pleats = computed(() =>
  pleatTypesNewestFirst(
    (data.value?.pleatTypes ?? []).filter((pleat) => pleat.archivedAt === null),
  ),
)
const summary = computed(() => {
  const settings = data.value?.settings
  const variants = (data.value?.productVariants ?? []).filter(
    (variant) =>
      variant.archivedAt === null &&
      (variant.productType === 'jaluzi' ||
        (variant.productType === 'plise' && isPaidVariant(variant))),
  ).length
  const allowance = settings?.fabricAllowanceCm ?? null
  const hasRule =
    !!settings &&
    (settings.minPliseM2 !== null ||
      settings.minMechanicalM2 !== null ||
      settings.quantityRoundStep !== null)
  return {
    allowance:
      allowance === null
        ? t('light.settings.notEntered')
        : `${formatMeasurement(allowance)} ${t('settings.allowance.cm')}`,
    variants: variants === 0 ? null : t('light.settings.kinds', { n: variants }),
    rules: hasRule ? t('light.settings.rates.hasRule') : t('light.settings.rates.noRule'),
  }
})

function open(pleat: PleatType | null): void {
  editing.value = pleat
  formOpen.value = true
}
</script>

<template>
  <LightPage :title="t('light.settings.rates.title')" :back="{ name: 'settings' }">
    <QueryState
      skeleton="card"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div v-if="data" class="space-y-4">
        <SettingsGroup v-if="pleats.length > 0" :title="t('light.settings.rates.pleats')">
          <SettingsRow
            v-for="pleat in pleats"
            :key="pleat.id"
            :label="pleat.name"
            :value="t('light.settings.rates.ratio', { ratio: formatMeasurement(pleat.ratio) })"
            :action="canWrite"
            @press="canWrite && open(pleat)"
          />
        </SettingsGroup>
        <div v-else class="space-y-1.5">
          <h2 class="text-muted-foreground text-sm font-semibold">
            {{ t('light.settings.rates.pleats') }}
          </h2>
          <p class="text-muted-foreground text-sm">{{ t('light.settings.rates.noPleat') }}</p>
        </div>
        <Button
          v-if="canWrite"
          variant="outline"
          class="h-12 w-full border-dashed"
          @click="open(null)"
        >
          <Plus aria-hidden="true" />{{ t('settings.pleat.add') }}
        </Button>

        <SettingsGroup :title="t('light.settings.rates.calculation')">
          <SettingsRow
            :label="t('light.settings.allowance.short')"
            :sub="t('light.settings.rates.allowanceSub')"
            :value="summary.allowance"
            :action="canWrite"
            @press="canWrite && (allowanceOpen = true)"
          />
          <SettingsRow
            :label="t('light.settings.variants.short')"
            :sub="t('light.settings.rates.variantsSub')"
            :value="summary.variants"
            :to="{ name: 'settings-variants' }"
          />
          <SettingsRow
            :label="t('light.settings.rules.short')"
            :sub="t('light.settings.rates.rulesSub')"
            :value="summary.rules"
            :to="{ name: 'settings-rules' }"
          />
        </SettingsGroup>
      </div>
    </QueryState>
    <PleatTypeFormSheet
      v-model:open="formOpen"
      :pleat="editing"
      :existing="data?.pleatTypes ?? []"
      removable
    />
    <AllowanceSheet
      v-if="allowanceOpen && data"
      :settings="data.settings"
      @close="allowanceOpen = false"
    />
  </LightPage>
</template>
