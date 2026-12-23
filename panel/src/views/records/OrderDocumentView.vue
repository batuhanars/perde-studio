<script setup lang="ts">
import { formatOrderNumber } from '@shared/domain/order'
import { sendMessage, sendSubject } from '@shared/documents/sendLinks'
import { crumbOverride, crumbTrail } from '@/lib/breadcrumb'
import {
  buildPanelDocument,
  isPanelDocumentKind,
  panelDocumentTitle,
  type PanelDocumentKind,
} from '@/lib/orderDocument'

const route = useRoute()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const orderId = computed(() => String(route.params.id))
const rawKind = computed(() => String(route.params.kind))
const kind = computed<PanelDocumentKind | null>(() =>
  isPanelDocumentKind(rawKind.value) ? rawKind.value : null,
)
const state = computed(() => companyData.data.value)
const order = computed(() => state.value?.orders.find((o) => o.id === orderId.value) ?? null)
const customer = computed(
  () => state.value?.customers.find((c) => c.id === order.value?.customerId) ?? null,
)
const doc = computed(() =>
  kind.value && order.value && state.value
    ? buildPanelDocument(kind.value, order.value, state.value)
    : null,
)

// Belgeler Özet sekmesinden açılır: dönüş de oraya.
const backTo = computed(() => ({
  name: 'order',
  params: { id: orderId.value },
  query: { tab: 'summary' },
}))

const page = ref<{ print: (fileName: string) => Promise<void> } | null>(null)

async function print() {
  if (doc.value) await page.value?.print(doc.value.fileName)
}

// Alıcı: teklif ve sözleşmede müşterinin telefonu; imalat föyünde numara yok (WhatsApp kişi seçtirir). E-posta adresi yok.
const phone = computed(() => (kind.value === 'production' ? null : (customer.value?.phone ?? null)))
const subject = computed(() =>
  doc.value && order.value
    ? sendSubject(doc.value.title, formatOrderNumber(order.value.number))
    : '',
)
const body = computed(() =>
  doc.value && order.value
    ? sendMessage(
        doc.value.title,
        formatOrderNumber(order.value.number),
        state.value?.settings.shopName ?? null,
      )
    : '',
)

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
      <RouterLink :to="backTo" class="text-muted-foreground text-sm hover:underline">
        {{ $t('records.document.backToOrder') }}
      </RouterLink>
      <div v-if="doc" class="flex items-center gap-2">
        <Button @click="print">{{ $t('records.document.print') }}</Button>
        <DocumentSendMenu :phone="phone" :email="null" :subject="subject" :body="body" />
      </div>
    </div>

    <QueryState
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
