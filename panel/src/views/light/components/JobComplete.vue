<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { hasJobContent } from '@shared/domain/jobPage'
import type { Order } from '@shared/domain/order'
import { orderMissingRows, type OrderMissingRow } from '@shared/domain/orderMissing'
import type { PersistedState } from '@shared/persistence/buildState'
import { useOrderComplete } from '@/composables/useOrderComplete'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import { usePendingMeasures } from '@/composables/usePendingMeasures'
import BottomSheet from './BottomSheet.vue'

/**
 * İşi Tamamla ve Teklifi Gönder: eksik varsa önce yeriyle gösterilir (dokununca oraya gider), sonra iş tamamlanır ve
 * teklif açılır; gönderme teklif sayfasındadır.
 */
const props = defineProps<{
  order: Order
  state: PersistedState
  edit: ReturnType<typeof useOrderEdit>
}>()

const router = useRouter()
const { t } = useI18n()
const { orderIds } = usePendingMeasures()
const { visible, heldByOther, working, disabled, complete } = useOrderComplete(() => props)

/** Tamamlanan işe ölçü yazılamaz: telefonda bekleyen önce gitmeli. */
const waiting = computed(() => orderIds.value.includes(props.order.id))
const hasContent = computed(() => hasJobContent(props.order))
const missing = computed(() => orderMissingRows(props.order))
const listOpen = ref(false)

function rowTitle({ place, label }: OrderMissingRow): string {
  return label ?? t('light.complete.window', { n: place?.windowNumber ?? '' })
}
function rowPlace({ place, label }: OrderMissingRow): string {
  if (place === null) return t('light.complete.accessory')
  return label === null
    ? place.roomName
    : t('light.measure.item.place', { room: place.roomName, n: place.windowNumber })
}
function rowText({ sizes, prices }: OrderMissingRow): string {
  if (sizes > 0 && prices > 0) return t('light.complete.both')
  return t(sizes > 0 ? 'light.complete.size' : 'light.complete.price')
}
function openRow({ place, layerId }: OrderMissingRow): void {
  if (place === null) return
  void router.push({
    name: 'order-measure',
    params: { id: props.order.id },
    query: layerId === null ? { window: place.windowId } : { product: layerId },
  })
}

async function finish(): Promise<void> {
  const { id } = props.order
  if (!(await complete())) return
  if (props.state.settings.shopName === null) {
    listOpen.value = false // belge için firma adı gerekir; iş sayfası uyarıyı gösterir
    return
  }
  await router.push({ name: 'order-document', params: { id, kind: 'quote' } })
}
function ask(): void {
  if (missing.value.length > 0) listOpen.value = true
  else void finish()
}
</script>

<template>
  <div class="space-y-2 empty:hidden">
    <template v-if="visible && hasContent">
      <Button
        class="h-auto min-h-12 w-full whitespace-normal"
        :disabled="disabled || waiting"
        @click="ask"
      >
        {{ working ? t('records.order.complete.working') : t('light.complete.button') }}
      </Button>
      <p v-if="heldByOther || waiting" class="text-muted-foreground text-sm">
        {{ t(heldByOther ? 'records.order.money.heldHint' : 'light.complete.waiting') }}
      </p>
    </template>
    <BottomSheet
      :open="listOpen"
      :title="t('light.complete.title')"
      :description="t('light.complete.description')"
      @close="listOpen = false"
    >
      <ul class="divide-y border-y">
        <li v-for="row in missing" :key="row.key">
          <component
            :is="row.place ? 'button' : 'div'"
            :type="row.place ? 'button' : undefined"
            class="focus-visible:ring-ring flex min-h-14 w-full items-center gap-3 py-2 text-left outline-none focus-visible:ring-3"
            data-testid="missing-row"
            @click="openRow(row)"
          >
            <span class="min-w-0 flex-1 break-words">
              <span class="block font-semibold">{{ rowTitle(row) }}</span>
              <span class="text-muted-foreground block text-sm">{{ rowPlace(row) }}</span>
            </span>
            <span class="shrink-0 text-sm font-semibold text-amber-700 dark:text-amber-400">
              {{ rowText(row) }}
            </span>
            <ChevronRight
              v-if="row.place"
              class="text-muted-foreground size-5 shrink-0"
              aria-hidden="true"
            />
          </component>
        </li>
      </ul>
      <Button class="h-12 w-full" :disabled="disabled || waiting" @click="finish">
        {{ working ? t('records.order.complete.working') : t('records.order.complete.confirm') }}
      </Button>
    </BottomSheet>
  </div>
</template>
