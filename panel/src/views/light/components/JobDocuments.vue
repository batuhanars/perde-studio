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

/** Uygulamadaki eylem ikonları (`actionIcons`). */
const ICONS = { quote: FileText, production: Hammer, contract: PenLine }

function label(kind: PanelDocumentKind): string {
  return kind === 'contract' ? t('records.document.signedContract') : panelDocumentTitle(kind)
}
</script>

<template>
  <LightSection :title="t('records.document.label')">
    <p v-if="!available" class="text-muted-foreground text-sm">
      {{
        isOrderCancelled(order) ? t('light.job.documentsCancelled') : t('light.job.documentsLocked')
      }}
    </p>
    <ShopNameMissingNotice v-else-if="shopName === null" />
    <template v-else>
      <RouterLink
        v-for="kind in kinds"
        :key="kind"
        :to="{ name: 'order-document', params: { id: order.id, kind } }"
        class="light-row"
      >
        <component :is="ICONS[kind]" class="text-primary size-5 shrink-0" aria-hidden="true" />
        <span class="text-foreground min-w-0 flex-1 font-semibold">{{ label(kind) }}</span>
        <ChevronRight class="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
      </RouterLink>
      <button type="button" class="light-row" @click="pickerOpen = true">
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
