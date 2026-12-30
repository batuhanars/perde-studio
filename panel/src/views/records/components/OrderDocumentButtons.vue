<script setup lang="ts">
import { isOrderCancelled, type Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import OrderSupplierPicker from './OrderSupplierPicker.vue'
import {
  documentKinds,
  documentsAvailable,
  panelDocumentTitle,
  type PanelDocumentKind,
} from '@/lib/orderDocument'

const props = defineProps<{ order: Order; shopName: string | null; state: PersistedState }>()

const pickerOpen = ref(false)
const { t } = useI18n()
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

function label(kind: PanelDocumentKind): string {
  return kind === 'contract' ? t('records.document.signedContract') : panelDocumentTitle(kind)
}

const available = computed(() => documentsAvailable(props.order))
const cancelled = computed(() => isOrderCancelled(props.order))
const hasShopName = computed(() => props.shopName !== null)
const kinds = computed(() => documentKinds(props.order))
</script>

<template>
  <p v-if="!available" class="text-muted-foreground text-sm">
    {{ $t(cancelled ? 'records.document.cancelled' : 'records.document.empty') }}
  </p>
  <Card v-else class="gap-3 p-4">
    <h3 class="text-foreground text-sm font-bold tracking-wide uppercase">
      {{ $t('records.document.label') }}
    </h3>
    <div class="grid gap-2">
      <Button
        v-for="kind in kinds"
        :key="kind"
        variant="outline"
        :disabled="!hasShopName"
        @click="openDocument(kind)"
      >
        {{ label(kind) }}
      </Button>
      <Button variant="outline" :disabled="!hasShopName" @click="openPicker">
        {{ $t('records.document.supplier.button') }}
      </Button>
    </div>
    <OrderSupplierPicker
      :open="pickerOpen"
      :order="order"
      :state="state"
      @close="pickerOpen = false"
    />
    <ShopNameMissingNotice v-if="!hasShopName" />
  </Card>
</template>
