<script setup lang="ts">
import type { Order } from '@shared/domain/order'
import { withLayersOrdered } from '@shared/domain/orderMoney'
import type { PersistedState } from '@shared/persistence/buildState'
import { buildPanelSupplierSheet } from '@/lib/supplierSheet'

/**
 * Sipariş Föyü önizlemesi (Teslim Revize BH2): belge sayfasıyla aynı iframe + Yazdır deseni. Yazdır penceresi kapanınca
 * (`print()` tarayıcıda eşzamanlıdır, döndüğünde kapanmıştır) her seferinde "gönderdiniz mi?" sorulur; panel kaydedileni
 * iptal edilenden ayırt edemez. Evet = `quick(withLayersOrdered)` (tek tık yolu) ve siparişin Özet sekmesine dönüş.
 */
const props = defineProps<{ order: Order; state: PersistedState; brandKey: string }>()

const DOCUMENT_WIDTH_PX = 595

const router = useRouter()
const { t } = useI18n()
const { confirm } = useConfirm()
const edit = useOrderEdit(() => props.order)

const includeSent = ref(false)
const sheet = computed(() =>
  buildPanelSupplierSheet(props.order, props.state, props.brandKey, includeSent.value),
)

const frame = ref<HTMLIFrameElement | null>(null)
const frameHeight = ref(0)

function fitHeight() {
  const el = frame.value
  const root = el?.contentDocument?.documentElement
  if (!el || !root) return
  el.style.height = '0px'
  frameHeight.value = root.scrollHeight
  el.style.height = `${frameHeight.value}px`
}

async function onFrameLoad() {
  fitHeight()
  await frame.value?.contentDocument?.fonts.ready
  fitHeight()
}

async function print() {
  const win = frame.value?.contentWindow
  const inner = frame.value?.contentDocument
  const current = sheet.value
  if (!win || !inner || !current || current.empty) return
  await inner.fonts.ready
  const suggestedName = current.fileName.replace(/\.pdf$/i, '')
  const previousTitle = document.title
  inner.title = suggestedName
  document.title = suggestedName
  try {
    win.print()
  } finally {
    document.title = previousTitle
  }
  await askSent(current.group.name, current.layerIds)
}

async function askSent(brandName: string, layerIds: string[]) {
  const ok = await confirm({
    title: t('records.document.supplier.sentTitle'),
    description: t('records.document.supplier.sentBody', { brand: brandName }),
    confirmLabel: t('records.document.supplier.sentYes'),
    cancelLabel: t('records.document.supplier.sentNo'),
  })
  if (!ok) return
  // Hata `edit.errorText`te gösterilir, durum değişmez; başarıda Özet'e dön.
  if (await edit.quick(withLayersOrdered(props.order, layerIds))) {
    await router.push({ name: 'order', params: { id: props.order.id }, query: { tab: 'summary' } })
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <RouterLink
        :to="{ name: 'order', params: { id: order.id }, query: { tab: 'summary' } }"
        class="text-muted-foreground text-sm hover:underline"
      >
        {{ $t('records.document.backToOrder') }}
      </RouterLink>
      <div class="flex items-center gap-4">
        <div class="flex items-center gap-2">
          <Switch id="supplier-include-sent" v-model="includeSent" />
          <Label for="supplier-include-sent">{{
            $t('records.document.supplier.includeSent')
          }}</Label>
        </div>
        <Button v-if="sheet" :disabled="sheet.empty || edit.busy.value" @click="print">
          {{ $t('records.document.print') }}
        </Button>
      </div>
    </div>
    <AlertMessage v-if="edit.errorText.value" variant="error">{{
      edit.errorText.value
    }}</AlertMessage>

    <p v-if="!sheet" class="text-muted-foreground text-sm">
      {{ $t('records.document.unavailable') }}
    </p>
    <p v-else-if="sheet.empty" class="text-muted-foreground text-sm">
      {{ $t('records.document.supplier.empty') }}
    </p>
    <div v-else class="bg-muted/50 overflow-x-auto rounded-lg border p-4">
      <iframe
        ref="frame"
        :key="`${order.id}-${brandKey}-${includeSent}`"
        :srcdoc="sheet.html"
        sandbox="allow-same-origin allow-modals"
        :title="sheet.title"
        scrolling="no"
        class="mx-auto block border-0 bg-white shadow-sm"
        :style="{ width: `${DOCUMENT_WIDTH_PX}px`, height: `${frameHeight}px` }"
        @load="onFrameLoad"
      />
    </div>
  </div>
</template>
