<script setup lang="ts">
import { contractStatus, isContractComplete } from '@shared/domain/contract'
import type { Order } from '@shared/domain/order'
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

const available = computed(() => documentsAvailable(props.order))
const hasShopName = computed(() => props.shopName !== null)
const contractReady = computed(() => isContractComplete(props.order.contract))
const statusText = computed(() => contractStatus(props.order.contract).text)

function disabled(kind: PanelDocumentKind): boolean {
  return !hasShopName.value || (kind === 'contract' && !contractReady.value)
}
</script>

<template>
  <p v-if="!available" class="text-muted-foreground text-sm">
    {{ $t('records.document.notLocked') }}
  </p>
  <section v-else :aria-label="$t('records.document.label')" class="space-y-2">
    <div class="flex flex-wrap gap-2">
      <div v-for="kind in PANEL_DOCUMENT_KINDS" :key="kind" class="flex flex-col gap-1">
        <Button v-if="disabled(kind)" variant="outline" disabled>
          {{ panelDocumentTitle(kind) }}
        </Button>
        <Button v-else variant="outline" as-child>
          <RouterLink :to="{ name: 'order-document', params: { id: order.id, kind } }">
            {{ panelDocumentTitle(kind) }}
          </RouterLink>
        </Button>
        <p
          v-if="kind === 'contract' && hasShopName && !contractReady"
          class="text-muted-foreground text-xs"
        >
          {{ statusText }}
        </p>
      </div>
      <Button variant="outline" :disabled="!hasShopName" @click="pickerOpen = true">
        {{ $t('records.document.supplier.button') }}
      </Button>
    </div>
    <OrderSupplierPicker
      :open="pickerOpen"
      :order="order"
      :state="state"
      @close="pickerOpen = false"
    />
    <p v-if="!hasShopName" class="text-muted-foreground text-sm">
      {{ $t('records.document.shopNameMissing') }}
    </p>
  </section>
</template>
