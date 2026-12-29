<script setup lang="ts">
import { supplyStatusLabel } from '@shared/domain/supplyStatus'
import type { PendingSupplyStatus } from '@shared/domain/supplyTracking'
import type { useSupplyTracking } from '@/composables/useSupplyTracking'

const PENDING: readonly PendingSupplyStatus[] = ['not_ordered', 'ordered', 'in_production']

/** Arama, durum çipleri, yaklaşan teslim çipi ve "açık işlerdekiler" satırı; hepsi adres sorgusunda. */
const props = defineProps<{ source: ReturnType<typeof useSupplyTracking> }>()
const { filter, filtered, tracking, includeOpen, setFilter } = props.source
const { t } = useI18n()

const chips = computed(() => [
  { value: null, label: t('supply.statusAll'), count: filtered.value?.countAll ?? 0 },
  ...PENDING.map((status) => ({
    value: status,
    label: supplyStatusLabel(status),
    count: filtered.value?.counts[status] ?? 0,
  })),
])
</script>

<template>
  <div class="space-y-3">
    <Input
      type="search"
      class="h-11"
      autocomplete="off"
      :model-value="filter.query"
      :placeholder="t('supply.search')"
      :aria-label="t('supply.search')"
      @update:model-value="setFilter({ q: String($event) })"
    />
    <!-- Tek satır, yana kayar; ekran kenarına kadar uzanır ki devamı olduğu görülsün. -->
    <div
      class="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1"
      role="group"
      :aria-label="t('supply.statusLabel')"
    >
      <Button
        v-for="chip in chips"
        :key="chip.value ?? 'all'"
        :variant="filter.status === chip.value ? 'default' : 'outline'"
        :aria-pressed="filter.status === chip.value"
        class="h-11 shrink-0 rounded-full px-3.5"
        @click="setFilter({ status: chip.value })"
      >
        {{ chip.label }} <span class="tabular-nums opacity-70">{{ chip.count }}</span>
      </Button>
      <Button
        :variant="filter.urgentOnly ? 'default' : 'outline'"
        :aria-pressed="filter.urgentOnly"
        class="h-11 shrink-0 rounded-full px-3.5"
        @click="setFilter({ urgent: filter.urgentOnly ? null : '1' })"
      >
        {{ t('light.supply.urgent') }}
      </Button>
    </div>
    <div
      v-if="tracking && tracking.openUnorderedCount > 0"
      class="bg-accent text-accent-foreground flex items-center justify-between gap-3 rounded-xl p-3 text-sm"
    >
      <span class="min-w-0">
        {{
          t(includeOpen ? 'supply.openShown' : 'supply.openHidden', {
            count: tracking.openUnorderedCount,
          })
        }}
      </span>
      <Button variant="outline" class="h-11" @click="setFilter({ open: includeOpen ? null : '1' })">
        {{ t(includeOpen ? 'supply.hide' : 'supply.show') }}
      </Button>
    </div>
  </div>
</template>
