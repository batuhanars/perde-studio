<script setup lang="ts">
import { isContractComplete } from '@shared/domain/contract'
import { isOrderCancelled, type Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import OrderSupplierPicker from './OrderSupplierPicker.vue'
import {
  documentsAvailable,
  panelDocumentTitle,
  PANEL_DOCUMENT_KINDS,
  type PanelDocumentKind,
} from '@/lib/orderDocument'

const props = defineProps<{ order: Order; shopName: string | null; state: PersistedState }>()

const pickerOpen = ref(false)
const { t } = useI18n()

function label(kind: PanelDocumentKind): string {
  return kind === 'contract' ? t('records.document.signedContract') : panelDocumentTitle(kind)
}

const available = computed(() => documentsAvailable(props.order))
const cancelled = computed(() => isOrderCancelled(props.order))
const hasShopName = computed(() => props.shopName !== null)
// Panelde imza yok: sözleşme düğmesi yalnız iki imza da varsa çizilir.
const kinds = computed(() =>
  PANEL_DOCUMENT_KINDS.filter(
    (kind) => kind !== 'contract' || (available.value && isContractComplete(props.order.contract)),
  ),
)
const enabled = computed(() => available.value && hasShopName.value)
</script>

<template>
  <p v-if="cancelled" class="text-muted-foreground text-sm">
    {{ $t('records.document.notLocked') }}
  </p>
  <section v-else :aria-label="$t('records.document.label')" class="space-y-2">
    <div class="grid gap-2">
      <template v-for="kind in kinds" :key="kind">
        <Button v-if="!enabled" variant="outline" disabled>{{ label(kind) }}</Button>
        <Button v-else variant="outline" as-child>
          <RouterLink :to="{ name: 'order-document', params: { id: order.id, kind } }">
            {{ label(kind) }}
          </RouterLink>
        </Button>
      </template>
      <Button variant="outline" :disabled="!enabled" @click="pickerOpen = true">
        {{ $t('records.document.supplier.button') }}
      </Button>
    </div>
    <OrderSupplierPicker
      :open="pickerOpen"
      :order="order"
      :state="state"
      @close="pickerOpen = false"
    />
    <p v-if="!available" class="text-muted-foreground text-sm">
      {{ $t('records.document.notLocked') }}
    </p>
    <p v-else-if="!hasShopName" class="text-muted-foreground text-sm">
      {{ $t('records.document.shopNameMissing') }}
    </p>
  </section>
</template>
