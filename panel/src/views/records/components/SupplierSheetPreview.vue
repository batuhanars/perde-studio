<script setup lang="ts">
import { formatOrderNumber, type Order } from '@shared/domain/order'
import { sendMessage, sendSubject } from '@shared/documents/sendLinks'
import { withLayersOrdered } from '@shared/domain/orderMoney'
import type { PersistedState } from '@shared/persistence/buildState'
import { buildPanelSupplierSheet } from '@/lib/supplierSheet'

/**
 * Sipariş Föyü önizlemesi (Teslim Revize BH2): belge sayfasıyla aynı iframe + Yazdır deseni. Yazdır penceresi kapanınca
 * (`print()` tarayıcıda eşzamanlıdır, döndüğünde kapanmıştır) her seferinde "gönderdiniz mi?" sorulur; panel kaydedileni
 * iptal edilenden ayırt edemez. Evet = `quick(withLayersOrdered)` (tek tık yolu) ve siparişin Özet sekmesine dönüş.
 */
const props = defineProps<{ order: Order; state: PersistedState; brandKey: string }>()

const router = useRouter()
const { t } = useI18n()
const { confirm } = useConfirm()
const edit = useOrderEdit(() => props.order)

const includeSent = ref(false)
const sheet = computed(() =>
  buildPanelSupplierSheet(props.order, props.state, props.brandKey, includeSent.value),
)

const page = ref<{ print: (fileName: string) => Promise<void> } | null>(null)

async function print() {
  const current = sheet.value
  if (!current || current.empty) return
  await page.value?.print(current.fileName)
  await askSent(current.group.name, current.layerIds)
}

// Gönder (WhatsApp / e-posta açıldıktan hemen sonra) da aynı "gönderdiniz mi?" sorusunu sorar.
async function sent() {
  const current = sheet.value
  if (!current || current.empty) return
  await askSent(current.group.name, current.layerIds)
}

// Alıcı: markanın tedarikçi telefonu ve e-postası (yoksa numarasız / adressiz açılır).
const orderLabel = computed(() => formatOrderNumber(props.order.number))
const subject = computed(() => sendSubject(sheet.value?.title ?? '', orderLabel.value))
const body = computed(() =>
  sendMessage(sheet.value?.title ?? '', orderLabel.value, props.state.settings.shopName),
)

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
        <template v-if="sheet">
          <Button :disabled="sheet.empty || edit.busy.value" @click="print">
            {{ $t('records.document.print') }}
          </Button>
          <DocumentSendMenu
            :phone="sheet.group.brand?.phone ?? null"
            :email="sheet.group.brand?.email ?? null"
            :subject="subject"
            :body="body"
            :disabled="sheet.empty || edit.busy.value"
            @sent="sent"
          />
        </template>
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
    <DocumentPage
      v-else
      :key="`${order.id}-${brandKey}-${includeSent}`"
      ref="page"
      :html="sheet.html"
      :title="sheet.title"
    />
  </div>
</template>
