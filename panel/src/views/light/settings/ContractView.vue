<script setup lang="ts">
import ContractClausesPanel from '@/views/settings/components/ContractClausesPanel.vue'
import LightPage from '../components/LightPage.vue'

/** Sözleşme Metni: tam paneldeki maddeler ve form. */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { canWrite } = useLightSettingsWrite()
</script>

<template>
  <LightPage :title="$t('settings.tabs.contract')" :back="{ name: 'settings' }">
    <div data-light-wrapped class="[&_[data-slot=button]]:min-w-11">
      <QueryState
        skeleton="card"
        :pending="companyData.isPending.value"
        :failed="companyData.isError.value"
        :error-text="messageFor(companyData.error.value, 'records.errors')"
        @retry="companyData.refetch()"
      >
        <ContractClausesPanel
          v-if="companyData.data.value"
          :clauses="companyData.data.value.contractClauses"
          :read-only="!canWrite"
        />
      </QueryState>
    </div>
  </LightPage>
</template>
