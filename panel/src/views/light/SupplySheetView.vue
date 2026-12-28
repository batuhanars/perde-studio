<script setup lang="ts">
import { useSupplySheet } from '@/composables/useSupplySheet'
import LightDocument from './components/LightDocument.vue'

/** Ürünler'den Sipariş Föyü: bir markanın bütün işleri tek föyde. */
const route = useRoute()
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const goBack = useGoBack()
const list = computed(() => ({ name: 'supply', query: route.query }))
const {
  companyData,
  canWrite,
  shopName,
  group,
  excluded,
  html,
  subject,
  body,
  busy,
  error,
  print,
  pdf,
  sent,
} = useSupplySheet(() => goBack(list.value))
</script>

<template>
  <LightDocument
    ref="page"
    :title="t('records.document.supplier.title')"
    :subtitle="group?.name"
    :back="list"
    :html="html"
  >
    <template v-if="error || (html && excluded)" #notice>
      <div class="space-y-2 px-4 py-2">
        <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
        <AlertMessage v-if="html && excluded" variant="warning">{{ excluded }}</AlertMessage>
      </div>
    </template>
    <QueryState
      skeleton="rows"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <ShopNameMissingNotice v-if="canWrite && shopName === null" />
      <template v-else>{{ t('records.document.supplier.empty') }}</template>
    </QueryState>
    <template #actions>
      <Button :disabled="busy" @click="print">{{ t('records.document.print') }}</Button>
      <DocumentSendMenu
        :pdf="pdf"
        :phone="group?.brand?.phone ?? null"
        :email="group?.brand?.email ?? null"
        :subject="subject"
        :body="body"
        :disabled="busy"
        @sent="sent"
      />
    </template>
  </LightDocument>
</template>
