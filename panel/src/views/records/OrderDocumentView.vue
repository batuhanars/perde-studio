<script setup lang="ts">
import { formatOrderNumber } from '@shared/domain/order'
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

/** Belge sayfa genişliği (A4 @ 96 dpi, yaklaşık); belgenin kendi yerleşimi bu genişliğe göre kurulu. */
const DOCUMENT_WIDTH_PX = 595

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

const backTo = computed(() => ({ name: 'order', params: { id: orderId.value } }))

const frame = ref<HTMLIFrameElement | null>(null)
const frameHeight = ref(0)

function fitHeight() {
  const el = frame.value
  const root = el?.contentDocument?.documentElement
  if (!el || !root) return
  // scrollHeight en az görünür alan kadardır; önce daraltıp içeriğin gerçek yüksekliğini ölçeriz.
  el.style.height = '0px'
  frameHeight.value = root.scrollHeight
  el.style.height = `${frameHeight.value}px`
}

async function onFrameLoad() {
  fitHeight()
  // Yazı tipi gelince satırlar değişebilir; yükseklik yeniden ölçülür.
  await frame.value?.contentDocument?.fonts.ready
  fitHeight()
}

async function print() {
  const win = frame.value?.contentWindow
  const inner = frame.value?.contentDocument
  if (!win || !inner || !doc.value) return
  await inner.fonts.ready
  // Chrome önerilen PDF adını belge başlığından türetir: dosya adı uzantısız yazılır.
  const suggestedName = doc.value.fileName.replace(/\.pdf$/i, '')
  const previousTitle = document.title
  inner.title = suggestedName
  document.title = suggestedName
  try {
    win.print()
  } finally {
    document.title = previousTitle
  }
}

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
  <div class="mx-auto w-full max-w-6xl space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <RouterLink :to="backTo" class="text-muted-foreground text-sm hover:underline">
        {{ $t('records.document.backToOrder') }}
      </RouterLink>
      <Button v-if="doc" @click="print">{{ $t('records.document.print') }}</Button>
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
      <div v-else class="bg-muted/50 overflow-x-auto rounded-lg border p-4">
        <iframe
          ref="frame"
          :key="`${orderId}-${kind}`"
          :srcdoc="doc.html"
          sandbox="allow-same-origin allow-modals"
          :title="doc.title"
          scrolling="no"
          class="mx-auto block border-0 bg-white shadow-sm"
          :style="{ width: `${DOCUMENT_WIDTH_PX}px`, height: `${frameHeight}px` }"
          @load="onFrameLoad"
        />
      </div>
    </QueryState>
  </div>
</template>
