<script setup lang="ts">
import { formatOrderNumber } from '@shared/domain/order'
import { panelDocumentTitle } from '@/lib/orderDocument'
import { pdfOf, type DocumentPageHandle } from '@/lib/documentPage'
import LightDocument from './components/LightDocument.vue'

/** Teklif, imalat föyü ve imzalı sözleşme: Yazdır ve Gönder. */
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const { companyData, orderId, kind, order, customer, doc, phone, subject, body } =
  useOrderDocument()

const title = computed(() =>
  kind.value ? panelDocumentTitle(kind.value) : t('records.document.label'),
)
const subtitle = computed(() =>
  order.value
    ? `${customer.value?.name ?? '—'} · ${t('light.jobs.number', { number: formatOrderNumber(order.value.number) })}`
    : undefined,
)

const page = ref<DocumentPageHandle | null>(null)
async function print(): Promise<void> {
  if (doc.value) await page.value?.print(doc.value.fileName)
}
const pdf = () => pdfOf(page.value, doc.value?.fileName)
</script>

<template>
  <LightDocument
    ref="page"
    :title="title"
    :subtitle="subtitle"
    :back="{ name: 'order', params: { id: orderId } }"
    :html="doc?.html ?? null"
  >
    <QueryState
      skeleton="rows"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      {{ t('records.document.unavailable') }}
    </QueryState>
    <template #actions>
      <Button @click="print">{{ t('records.document.print') }}</Button>
      <DocumentSendMenu :pdf="pdf" :phone="phone" :email="null" :subject="subject" :body="body" />
    </template>
  </LightDocument>
</template>
