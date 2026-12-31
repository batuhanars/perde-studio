<script setup lang="ts">
import NumberSettingField from '@/views/settings/components/NumberSettingField.vue'
import LightPage from '../components/LightPage.vue'
import { rulesExampleRows } from './rulesExample'

/** En az m² ve yuvarlama: ayar alanları (alandan çıkınca kaydeder) ve kayıtlı kurallarla örnek. */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { canWrite } = useLightSettingsWrite()
const { t } = useI18n()

const settings = computed(() => companyData.data.value?.settings)
const rows = computed(() => (settings.value ? rulesExampleRows(settings.value) : []))
</script>

<template>
  <LightPage :title="t('light.settings.rules.title')" :back="{ name: 'settings-rates' }">
    <p class="text-muted-foreground text-sm">{{ t('light.settings.rules.intro') }}</p>
    <QueryState
      skeleton="card"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div v-if="settings" data-light-wrapped class="space-y-4">
        <NumberSettingField
          id="min-plise"
          setting-key="minPliseM2"
          :settings="settings"
          :read-only="!canWrite"
          :label="t('light.settings.rules.minPlise')"
          :unit="t('settings.allowance.m2')"
          :invalid-text="t('settings.allowance.ruleInvalid')"
        />
        <div class="space-y-1">
          <NumberSettingField
            id="min-mechanical"
            setting-key="minMechanicalM2"
            :settings="settings"
            :read-only="!canWrite"
            :label="t('light.settings.rules.minMechanical')"
            :unit="t('settings.allowance.m2')"
            :invalid-text="t('settings.allowance.ruleInvalid')"
          />
          <p class="text-muted-foreground text-sm">
            {{ t('light.settings.rules.mechanicalNote') }}
          </p>
        </div>
        <div class="space-y-1">
          <NumberSettingField
            id="round-step"
            setting-key="quantityRoundStep"
            :settings="settings"
            :read-only="!canWrite"
            :min-decimals="2"
            :label="t('light.settings.rules.roundStep')"
            :unit="t('settings.allowance.stepUnit')"
            :invalid-text="t('settings.allowance.ruleInvalid')"
          />
          <p class="text-muted-foreground text-sm">{{ t('light.settings.rules.stepNote') }}</p>
        </div>
        <section class="bg-card space-y-1.5 rounded-xl border p-3">
          <h2 class="text-sm font-semibold">{{ t('light.settings.rules.example') }}</h2>
          <p
            v-for="row in rows"
            :key="row.label"
            class="flex flex-wrap justify-between gap-x-3 text-sm"
          >
            <span class="text-muted-foreground">{{ row.label }}</span>
            <b class="tabular-nums">{{ row.text }}</b>
          </p>
        </section>
      </div>
    </QueryState>
  </LightPage>
</template>
