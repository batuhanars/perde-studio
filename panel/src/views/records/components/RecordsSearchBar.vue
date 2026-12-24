<script setup lang="ts">
import { Search } from 'lucide-vue-next'
import type { DateRange } from '@shared/domain/archiveSearch'
import type { CustomerFilter } from '@shared/domain/customer'
import { CUSTOMER_STATUS_FILTERS, type CustomerStatusFilter } from '@shared/domain/customerStatus'

defineProps<{
  /** Verilmezse "Tümü / Bu ay" seçimi çizilmez (Arşiv ekranı). */
  showFilter?: boolean
  /** Durum çipleri (Teslim Revize BE): verilirse (`v-model:status`) çizilir. */
  showStatus?: boolean
  /** Tarih aralığı yok (müşteri detayındaki iş araması). */
  hideRange?: boolean
  /** Verilmezse kayıt aramasının metni; verilirse erişilebilir ad da odur. */
  placeholder?: string
}>()

const query = defineModel<string>('query', { required: true })
const filter = defineModel<CustomerFilter>('filter', { default: 'all' })
const status = defineModel<CustomerStatusFilter>('status', { default: 'all' })
const range = defineModel<DateRange | null>('range', { default: null })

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
        :placeholder="placeholder ?? $t('records.searchPlaceholder')"
        :aria-label="placeholder ?? $t('records.searchLabel')"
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

      <DateRangePicker v-if="!hideRange" v-model:range="range" size="sm" clearable />
    </div>
  </div>
</template>
