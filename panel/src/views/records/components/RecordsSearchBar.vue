<script setup lang="ts">
import { Search, X } from 'lucide-vue-next'
import {
  formatDateRangeLabel,
  normalizeDateRange,
  type DateRange,
} from '@shared/domain/archiveSearch'
import type { CustomerFilter } from '@shared/domain/customer'
import { CUSTOMER_STATUS_FILTERS, type CustomerStatusFilter } from '@shared/domain/customerStatus'

defineProps<{
  /** Verilmezse "Tümü / Bu ay" seçimi çizilmez (Arşiv ekranı). */
  showFilter?: boolean
  /** Durum çipleri (Teslim Revize BE): verilirse (`v-model:status`) çizilir. */
  showStatus?: boolean
}>()

const query = defineModel<string>('query', { required: true })
const filter = defineModel<CustomerFilter>('filter', { default: 'all' })
const status = defineModel<CustomerStatusFilter>('status', { default: 'all' })
const range = defineModel<DateRange | null>('range', { required: true })

// Aralık iki ucu da doluyken kurulur; sırası fark etmez (`normalizeDateRange`). Tek uç doluysa aralık yoktur.
const fromDay = ref('')
const toDay = ref('')

watch([fromDay, toDay], ([from, to]) => {
  range.value = from && to ? normalizeDateRange(from, to) : null
})

function clearRange(): void {
  fromDay.value = ''
  toDay.value = ''
}

const FILTERS: { value: CustomerFilter; labelKey: string }[] = [
  { value: 'all', labelKey: 'records.filter.all' },
  { value: 'thisMonth', labelKey: 'records.filter.thisMonth' },
]
</script>

<template>
  <div class="space-y-3">
    <div class="relative">
      <Search
        class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        v-model="query"
        type="search"
        class="pl-9"
        :placeholder="$t('records.searchPlaceholder')"
        :aria-label="$t('records.searchLabel')"
      />
    </div>

    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div
        v-if="showFilter"
        class="flex gap-2"
        role="group"
        :aria-label="$t('records.filter.label')"
      >
        <Button
          v-for="option in FILTERS"
          :key="option.value"
          type="button"
          size="sm"
          :variant="filter === option.value ? 'default' : 'outline'"
          :aria-pressed="filter === option.value"
          @click="filter = option.value"
        >
          {{ $t(option.labelKey) }}
        </Button>
      </div>

      <div
        v-if="showStatus"
        class="flex flex-wrap gap-2"
        role="group"
        :aria-label="$t('records.statusFilter.label')"
      >
        <Button
          v-for="option in CUSTOMER_STATUS_FILTERS"
          :key="option.value"
          type="button"
          size="sm"
          :variant="status === option.value ? 'default' : 'outline'"
          :aria-pressed="status === option.value"
          @click="status = option.value"
        >
          {{ option.label }}
        </Button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <label class="text-muted-foreground text-sm" for="records-from">{{
          $t('records.range.from')
        }}</label>
        <Input id="records-from" v-model="fromDay" type="date" class="w-auto" />
        <label class="text-muted-foreground text-sm" for="records-to">{{
          $t('records.range.to')
        }}</label>
        <Input id="records-to" v-model="toDay" type="date" class="w-auto" />
        <Button
          v-if="range"
          type="button"
          size="sm"
          variant="secondary"
          :aria-label="$t('records.range.clear')"
          @click="clearRange"
        >
          {{ formatDateRangeLabel(range) }}
          <X class="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  </div>
</template>
