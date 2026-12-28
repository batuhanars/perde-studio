<script setup lang="ts">
import type { Order } from '@shared/domain/order'
import {
  brandGroupLabel,
  isBrandGroupAllSent,
  noProductWarning,
} from '@shared/domain/supplierSheet'
import type { PersistedState } from '@shared/persistence/buildState'
import { panelSupplierSummary } from '@/lib/supplierSheet'

/** "Sipariş Geç" marka seçimi (tablet `SupplierSheetFlow` ile aynı metin ve sayılar, `shared/`dan). */
const props = defineProps<{ open: boolean; order: Order; state: PersistedState }>()
const emit = defineEmits<{ close: [] }>()

const router = useRouter()
// Sade görünümde alttan açılır (`OrderEditSheet` gibi).
const { isLight } = usePanelView()
const summary = computed(() => panelSupplierSummary(props.order, props.state))
const warning = computed(() => noProductWarning(summary.value.noProductCount))

// Önce geçiş, sonra kapanış: sade görünümde kapanan pencere "geri" çalıştırır ve geçişi iptal ederdi.
async function pick(key: string): Promise<void> {
  await router.push({ name: 'order-supplier-sheet', params: { id: props.order.id, brandKey: key } })
  emit('close')
}
</script>

<template>
  <Sheet :open="open" @update:open="(value) => !value && emit('close')">
    <SheetContent
      :side="isLight ? 'bottom' : 'right'"
      class="gap-0 p-0"
      :class="isLight && 'max-h-[85dvh] rounded-t-2xl'"
    >
      <SheetHeader class="border-b p-6">
        <SheetTitle>{{ $t('records.document.supplier.title') }}</SheetTitle>
        <SheetDescription>{{ $t('records.document.supplier.pick') }}</SheetDescription>
      </SheetHeader>
      <div class="flex-1 space-y-3 overflow-y-auto p-6">
        <AlertMessage v-if="warning" variant="warning">{{ warning }}</AlertMessage>
        <p v-if="summary.groups.length === 0" class="text-muted-foreground text-sm">
          {{ $t('records.document.supplier.noBrands') }}
        </p>
        <button
          v-for="group in summary.groups"
          :key="group.key"
          type="button"
          class="hover:bg-muted/50 w-full rounded-lg border px-4 py-3 text-left"
          :class="{ 'opacity-60': isBrandGroupAllSent(group) }"
          @click="pick(group.key)"
        >
          <span class="block font-medium">{{ brandGroupLabel(group) }}</span>
          <span v-if="isBrandGroupAllSent(group)" class="text-muted-foreground block text-sm">
            {{ $t('records.document.supplier.allSent') }}
          </span>
        </button>
      </div>
    </SheetContent>
  </Sheet>
</template>
