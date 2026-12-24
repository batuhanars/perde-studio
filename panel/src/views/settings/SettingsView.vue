<script setup lang="ts">
import AllowancePanel from './components/AllowancePanel.vue'
import ContractClausesPanel from './components/ContractClausesPanel.vue'
import PleatTypesPanel from './components/PleatTypesPanel.vue'
import VariantTypesPanel from './components/VariantTypesPanel.vue'
import { resolveSettingsTab, SETTINGS_TABS, type SettingsTabId } from './settingsTabs'

/**
 * Ayarlar (Web D10a): tabletteki Ayarlar ekranının panel karşılığı. Sekme şeridi kendi kartında (`?tab=`, tablet
 * sırasıyla: Pile Türleri · Türler · Kumaş Payı · Sözleşme Metni). Firma bilgileri ve bildirim tercihleri Hesabım'da.
 * Firmadaki herkes görür, yazma `useSettingsWrite`.
 */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const route = useRoute()
const router = useRouter()

const tab = computed<SettingsTabId>({
  get: () => resolveSettingsTab(route.query.tab),
  set: (value) => void router.replace({ query: { ...route.query, tab: value } }),
})
</script>

<template>
  <div class="max-w-5xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('settings.title') }}</h1>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div v-if="companyData.data.value" class="space-y-4">
        <Card class="p-3">
          <Tabs v-model="tab">
            <TabsList class="h-auto flex-wrap">
              <TabsTrigger v-for="item in SETTINGS_TABS" :key="item.id" :value="item.id">
                {{ $t(item.labelKey) }}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </Card>

        <PleatTypesPanel v-if="tab === 'pleat'" :pleat-types="companyData.data.value.pleatTypes" />
        <VariantTypesPanel
          v-else-if="tab === 'variants'"
          :variants="companyData.data.value.productVariants"
        />
        <AllowancePanel
          v-else-if="tab === 'allowance'"
          :settings="companyData.data.value.settings"
        />
        <ContractClausesPanel v-else :clauses="companyData.data.value.contractClauses" />
      </div>
    </QueryState>
  </div>
</template>
