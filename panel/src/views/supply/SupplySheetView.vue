<script setup lang="ts">
import { sendMessage, sendSubject } from '@shared/documents/sendLinks'
import { renderSupplierSheetHtml } from '@shared/documents/renderSupplierSheetHtml'
import { formatOrderDate } from '@shared/domain/order'
import {
  buildSupplySheet,
  supplySheetExcludedMessage,
  supplySheetSelection,
} from '@shared/domain/supplySheet'
import { useSupplyMarking } from '@/composables/useSupplyMarking'
import { useSupplyTracking } from '@/composables/useSupplyTracking'
import { DOCUMENT_FONT_CSS } from '@/lib/orderDocument'
import { sheetSelectionFor } from '@/lib/supplySheetHandoff'

/**
 * Ürün Takibi'nden Sipariş Föyü (`/supply/sheet/:brandKey`, SG2): tek markanın birden çok işi tek föyde. Özet'teki föy
 * sayfasıyla aynı desen (A4 önizleme, Yazdır, Gönder, "gönderdiniz mi?"). Süzgeçler adres sorgusundan, seçim bellekten.
 */
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { confirm } = useConfirm()
const { canWrite } = useOwnerWrite()
const { messageFor } = useErrorMessage()
const { companyData, state, filtered } = useSupplyTracking()
const { busy, error, markSheet } = useSupplyMarking()

const brandKey = computed(() => String(route.params.brandKey))
const group = computed(
  () => filtered.value?.groups.find((candidate) => candidate.key === brandKey.value) ?? null,
)
const selection = computed(() =>
  group.value && state.value
    ? supplySheetSelection(group.value, sheetSelectionFor(brandKey.value), state.value.orders)
    : null,
)
const excluded = computed(() => supplySheetExcludedMessage(selection.value?.excludedOpen ?? 0))
const shopName = computed(() => state.value?.settings.shopName ?? null)

const sheet = computed(() => {
  if (!canWrite.value || !state.value || !group.value || shopName.value === null) return null
  if (!selection.value || selection.value.layers.length === 0) return null
  return buildSupplySheet({
    orders: state.value.orders,
    group: group.value,
    layers: selection.value.layers,
    fabrics: state.value.fabrics,
    pleatTypes: state.value.pleatTypes,
    variants: state.value.productVariants,
    shop: state.value.settings,
    at: new Date().toISOString(),
  })
})
const html = computed(() =>
  sheet.value && state.value
    ? renderSupplierSheetHtml(sheet.value, DOCUMENT_FONT_CSS, state.value.settings.shopLogo)
    : null,
)

const page = ref<{ print: (fileName: string) => Promise<void> } | null>(null)

// Alıcı: markanın tedarikçi telefonu ve e-postası (yoksa numarasız / adressiz açılır).
const date = computed(() => formatOrderDate(new Date().toISOString()))
const title = computed(() => sheet.value?.title ?? '')
const subject = computed(() => sendSubject(title.value, date.value))
const body = computed(() => sendMessage(title.value, date.value, shopName.value))

/** Sorulan föy: yazdırma ya da gönderme anındaki satırlar (arada veri yenilense de değişmez). */
function snapshot() {
  return sheet.value && selection.value
    ? {
        fileName: sheet.value.fileName,
        brand: sheet.value.supplier.brandName,
        layers: selection.value.layers,
      }
    : null
}

async function print(): Promise<void> {
  const current = snapshot()
  if (!current) return
  await page.value?.print(current.fileName)
  await askSent(current)
}

async function sent(): Promise<void> {
  const current = snapshot()
  if (current) await askSent(current)
}

async function askSent(current: NonNullable<ReturnType<typeof snapshot>>): Promise<void> {
  const ok = await confirm({
    title: t('records.document.supplier.sentTitle'),
    description: t('records.document.supplier.sentBody', { brand: current.brand }),
    confirmLabel: t('records.document.supplier.sentYes'),
    cancelLabel: t('records.document.supplier.sentNo'),
  })
  if (!ok) return
  if (await markSheet(current.layers)) {
    await router.push({ name: 'supply', query: route.query })
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <RouterLink
        :to="{ name: 'supply', query: route.query }"
        class="text-muted-foreground text-sm hover:underline"
      >
        {{ $t('supply.back') }}
      </RouterLink>
      <div v-if="sheet" class="flex flex-wrap items-center gap-4">
        <Button :disabled="busy" @click="print">{{ $t('records.document.print') }}</Button>
        <DocumentSendMenu
          :phone="group?.brand?.phone ?? null"
          :email="group?.brand?.email ?? null"
          :subject="subject"
          :body="body"
          :disabled="busy"
          @sent="sent"
        />
      </div>
    </div>
    <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
    <AlertMessage v-if="sheet && excluded" variant="warning">{{ excluded }}</AlertMessage>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <DocumentPage v-if="sheet && html" ref="page" :html="html" :title="title" />
      <p v-else class="text-muted-foreground text-sm">
        {{
          $t(
            canWrite && shopName === null
              ? 'records.document.shopNameMissing'
              : 'records.document.supplier.empty',
          )
        }}
      </p>
    </QueryState>
  </div>
</template>
