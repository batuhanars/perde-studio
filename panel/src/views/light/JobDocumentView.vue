<script setup lang="ts">
import { formatOrderNumber } from '@shared/domain/order'
import { panelDocumentTitle } from '@/lib/orderDocument'
import LightHeader from './components/LightHeader.vue'
import PinchZoom from './components/PinchZoom.vue'

const DOCUMENT_WIDTH_PX = 595

/** Sade belge ekranı: ekrana sığmış kâğıt, altta Yazdır ve Gönder; sekme yok. */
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

const page = ref<{ print: (fileName: string) => Promise<void> } | null>(null)
async function print(): Promise<void> {
  if (doc.value) await page.value?.print(doc.value.fileName)
}
</script>

<template>
  <div class="flex h-full flex-col">
    <LightHeader
      :title="title"
      :subtitle="subtitle"
      :back="{ name: 'order', params: { id: orderId } }"
    />

    <div class="bg-muted/50 min-h-0 flex-1">
      <QueryState
        skeleton="rows"
        :pending="companyData.isPending.value"
        :failed="companyData.isError.value"
        :error-text="messageFor(companyData.error.value, 'records.errors')"
        @retry="companyData.refetch()"
      >
        <p v-if="!doc" class="text-muted-foreground p-4 text-sm">
          {{ t('records.document.unavailable') }}
        </p>
        <PinchZoom v-else :key="`${orderId}-${kind}`" :content-width="DOCUMENT_WIDTH_PX">
          <DocumentPage ref="page" bare :html="doc.html" :title="doc.title" />
        </PinchZoom>
      </QueryState>
    </div>

    <div
      v-if="doc"
      class="bg-card flex shrink-0 gap-2 border-t p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] [&_button]:h-12 [&>*]:min-w-0 [&>*]:flex-1"
    >
      <Button @click="print">{{ t('records.document.print') }}</Button>
      <DocumentSendMenu :phone="phone" :email="null" :subject="subject" :body="body" />
    </div>
  </div>
</template>
