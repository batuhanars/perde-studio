<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { isOrderCancelled, type Order } from '@shared/domain/order'
import {
  documentKinds,
  documentsAvailable,
  panelDocumentTitle,
  type PanelDocumentKind,
} from '@/lib/orderDocument'
import LightSection from './LightSection.vue'

/** Belge satırları; açılma koşulu tam panelle aynı (`documentsAvailable` + firma adı). */
const props = defineProps<{ order: Order; shopName: string | null }>()
const { t } = useI18n()

const available = computed(() => documentsAvailable(props.order))
const kinds = computed(() => documentKinds(props.order))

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
        <span class="text-foreground min-w-0 flex-1 font-semibold">{{ label(kind) }}</span>
        <ChevronRight class="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
      </RouterLink>
    </template>
  </LightSection>
</template>
