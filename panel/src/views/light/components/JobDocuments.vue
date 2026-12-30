<script setup lang="ts">
import { ChevronRight, FileText, Hammer, PenLine, Send } from 'lucide-vue-next'
import { documentsAvailable } from '@shared/domain/jobPage'
import { isOrderCancelled, type Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import { documentKinds, panelDocumentTitle, type PanelDocumentKind } from '@/lib/orderDocument'
import OrderSupplierPicker from '@/views/records/components/OrderSupplierPicker.vue'
import LightSection from './LightSection.vue'

/** Belge satırları; açılma koşulu tam panelle aynı (`documentsAvailable` + firma adı). */
const props = defineProps<{ order: Order; state: PersistedState }>()
const { t } = useI18n()

const available = computed(() => documentsAvailable(props.order))
const shopName = computed(() => props.state.settings.shopName)
const pickerOpen = ref(false)
const kinds = computed(() => documentKinds(props.order))
const router = useRouter()
const passWarning = useDocumentWarning()

/** Sözleşme imzalıdır; eksik uyarısı yalnız teklif ve föylerde. */
async function openDocument(kind: PanelDocumentKind): Promise<void> {
  if (kind !== 'contract' && !(await passWarning(props.order))) return
  await router.push({ name: 'order-document', params: { id: props.order.id, kind } })
}
async function openPicker(): Promise<void> {
  if (await passWarning(props.order)) pickerOpen.value = true
}

/** Uygulamadaki eylem ikonları (`actionIcons`). */
const ICONS = { quote: FileText, production: Hammer, contract: PenLine }

function label(kind: PanelDocumentKind): string {
  return kind === 'contract' ? t('records.document.signedContract') : panelDocumentTitle(kind)
}
</script>

<template>
  <LightSection :title="t('records.document.label')">
    <p v-if="!available" class="text-muted-foreground text-sm">
      {{ isOrderCancelled(order) ? t('records.document.cancelled') : t('records.document.empty') }}
    </p>
    <ShopNameMissingNotice v-else-if="shopName === null" />
    <template v-else>
      <button
        v-for="kind in kinds"
        :key="kind"
        type="button"
        class="light-row"
        @click="openDocument(kind)"
      >
        <component :is="ICONS[kind]" class="text-primary size-5 shrink-0" aria-hidden="true" />
        <span class="text-foreground min-w-0 flex-1 font-semibold">{{ label(kind) }}</span>
        <ChevronRight class="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
      </button>
      <button type="button" class="light-row" @click="openPicker">
        <Send class="text-primary size-5 shrink-0" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="text-foreground block font-semibold">
            {{ t('records.document.supplier.title') }}
          </span>
          <span class="text-muted-foreground block text-sm">{{ t('light.job.supplierHint') }}</span>
        </span>
        <ChevronRight class="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
      </button>
      <OrderSupplierPicker
        :open="pickerOpen"
        :order="order"
        :state="state"
        @close="pickerOpen = false"
      />
    </template>
  </LightSection>
</template>
