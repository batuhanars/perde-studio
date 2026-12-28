<script setup lang="ts">
import { formatOrderNumber } from '@shared/domain/order'
import { crumbOverride, crumbTrail } from '@/lib/breadcrumb'
import { panelDocumentTitle } from '@/lib/orderDocument'
import { pdfOf, type DocumentPageHandle } from '@/lib/documentPage'

const { t } = useI18n()
const { messageFor } = useErrorMessage()
const { companyData, orderId, kind, order, customer, doc, phone, subject, body } =
  useOrderDocument()

// Belgeler Özet sekmesinden açılır: dönüş de oraya.
const backTo = computed(() => ({
  name: 'order',
  params: { id: orderId.value },
  query: { tab: 'summary' },
}))

const page = ref<DocumentPageHandle | null>(null)

async function print() {
  if (doc.value) await page.value?.print(doc.value.fileName)
}
const pdf = () => pdfOf(page.value, doc.value?.fileName)

watchEffect(() => {
  if (!order.value || !kind.value) {
    crumbOverride.value = null
    crumbTrail.value = []
    return
  }
  crumbOverride.value = panelDocumentTitle(kind.value)
  crumbTrail.value = [
    { label: t('nav.customers'), to: { name: 'customers' } },
    ...(customer.value
      ? [
          {
            label: customer.value.name,
            to: { name: 'customer', params: { id: customer.value.id } },
          },
        ]
      : []),
    { label: formatOrderNumber(order.value.number), to: backTo.value },
  ]
})
onBeforeUnmount(() => {
  crumbOverride.value = null
  crumbTrail.value = []
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <BackLink :to="backTo">
        {{ $t('records.document.backToOrder') }}
      </BackLink>
      <div v-if="doc" class="flex items-center gap-2">
        <Button @click="print">{{ $t('records.document.print') }}</Button>
        <DocumentSendMenu :pdf="pdf" :phone="phone" :email="null" :subject="subject" :body="body" />
      </div>
    </div>

    <QueryState
      skeleton="document"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <p v-if="!doc" class="text-muted-foreground text-sm">
        {{ $t('records.document.unavailable') }}
      </p>
      <DocumentPage
        v-else
        :key="`${orderId}-${kind}`"
        ref="page"
        :html="doc.html"
        :title="doc.title"
      />
    </QueryState>
  </div>
</template>
