<script setup lang="ts">
import ShopInfoCard from './ShopInfoCard.vue'

/** Firma bilgileri (Ayarlar'dan taşındı). Firma verisi gelmezse yalnız bu bölüm hata gösterir. */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
</script>

<template>
  <QueryState
    skeleton="card"
    :pending="companyData.isPending.value"
    :failed="companyData.isError.value"
    :error-text="messageFor(companyData.error.value, 'records.errors')"
    @retry="companyData.refetch()"
  >
    <ShopInfoCard v-if="companyData.data.value" :settings="companyData.data.value.settings" />
  </QueryState>
</template>
