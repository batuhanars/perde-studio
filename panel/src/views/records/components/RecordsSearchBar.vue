<script setup lang="ts">
import { Search } from 'lucide-vue-next'
import type { DateRange } from '@shared/domain/archiveSearch'
import type { CustomerFilter } from '@shared/domain/customer'
import { CUSTOMER_STATUS_FILTERS, type CustomerStatusFilter } from '@shared/domain/customerStatus'

defineProps<{
  /** "Bu ay" aç/kapa düğmesi (Müşteriler); verilmezse çizilmez. */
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
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <div class="relative w-full sm:w-72 xl:w-80">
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

    <!-- Çizgi durum süzgecini tarih süzgecinden ayırır. -->
    <Separator
      v-if="showFilter && showStatus"
      orientation="vertical"
      class="hidden !h-6 sm:block"
    />

    <Button
      v-if="showFilter"
      type="button"
      size="sm"
      :variant="filter === 'thisMonth' ? 'default' : 'outline'"
      :aria-pressed="filter === 'thisMonth'"
      @click="filter = filter === 'thisMonth' ? 'all' : 'thisMonth'"
    >
      {{ $t('records.filter.thisMonth') }}
    </Button>

    <DateRangePicker v-if="!hideRange" v-model:range="range" size="sm" clearable />
  </div>
</template>
