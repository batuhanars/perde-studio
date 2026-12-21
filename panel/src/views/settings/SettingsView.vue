<script setup lang="ts">
import NotificationsPanel from './components/NotificationsPanel.vue'
import ShopInfoCard from './components/ShopInfoCard.vue'
import { resolveSettingsTab, SETTINGS_TABS, type SettingsTabId } from './settingsTabs'

/**
 * Ayarlar (Web D10a): tabletteki Ayarlar ekranının panel karşılığı. Üstte firma kartı (her sekmede), altında sekme
 * şeridi (`?tab=`). Bu turda tek sekme Bildirimler; diğerleri D10b. Firmadaki herkes görür, yazma `useSettingsWrite`.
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
        <ShopInfoCard :settings="companyData.data.value.settings" />

        <Tabs v-model="tab">
          <TabsList class="h-auto flex-wrap">
            <TabsTrigger v-for="item in SETTINGS_TABS" :key="item.id" :value="item.id">
              {{ $t(item.labelKey) }}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <NotificationsPanel
          v-if="tab === 'notifications'"
          :settings="companyData.data.value.settings"
        />
      </div>
    </QueryState>
  </div>
</template>
