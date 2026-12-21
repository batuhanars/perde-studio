<script setup lang="ts">
import AllowancePanel from './components/AllowancePanel.vue'
import ContractClausesPanel from './components/ContractClausesPanel.vue'
import NotificationsPanel from './components/NotificationsPanel.vue'
import PleatTypesPanel from './components/PleatTypesPanel.vue'
import ShopInfoCard from './components/ShopInfoCard.vue'
import VariantTypesPanel from './components/VariantTypesPanel.vue'
import { resolveSettingsTab, SETTINGS_TABS, type SettingsTabId } from './settingsTabs'

/**
 * Ayarlar (Web D10a): tabletteki Ayarlar ekranının panel karşılığı. Üstte firma kartı (her sekmede), kartın içinde
 * ayırıcı çizginin altında sekme şeridi (`?tab=`, tablet sırasıyla: Pile Türleri · Türler · Kumaş Payı · Sözleşme Metni · Bildirimler). Firmadaki herkes
 * görür, yazma `useSettingsWrite`.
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
  <div class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('settings.title') }}</h1>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div v-if="companyData.data.value" class="space-y-4">
        <ShopInfoCard :settings="companyData.data.value.settings">
          <Tabs v-model="tab">
            <TabsList class="h-auto flex-wrap">
              <TabsTrigger v-for="item in SETTINGS_TABS" :key="item.id" :value="item.id">
                {{ $t(item.labelKey) }}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </ShopInfoCard>

        <PleatTypesPanel v-if="tab === 'pleat'" :pleat-types="companyData.data.value.pleatTypes" />
        <VariantTypesPanel
          v-else-if="tab === 'variants'"
          :variants="companyData.data.value.productVariants"
        />
        <AllowancePanel
          v-else-if="tab === 'allowance'"
          :settings="companyData.data.value.settings"
        />
        <ContractClausesPanel
          v-else-if="tab === 'contract'"
          :clauses="companyData.data.value.contractClauses"
        />
        <NotificationsPanel
          v-else-if="tab === 'notifications'"
          :settings="companyData.data.value.settings"
        />
      </div>
    </QueryState>
  </div>
</template>
