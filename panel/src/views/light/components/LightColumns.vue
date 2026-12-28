<script setup lang="ts">
import { formatMoney } from '@shared/domain/pricing'

const THOUSAND = 1000
/** Tutarı olan ay görünmez kalmasın. */
const MIN_VISIBLE_PERCENT = 2

/** Aylık sütunlar (HTML): en yüksek ay tam boy, seçili ay koyu; üstte kısa tutar (`5,3 B` = bin TL). */
const props = defineProps<{
  rows: { key: string; label: string; amount: number; strong: boolean }[]
}>()
const max = computed(() => Math.max(1, ...props.rows.map((r) => r.amount)))
const short = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })

function compact(amount: number): string {
  if (amount < THOUSAND) return short.format(Math.round(amount))
  return `${short.format(amount / THOUSAND)} B`
}
function height(amount: number): string {
  return amount <= 0 ? '0' : `${Math.max(MIN_VISIBLE_PERCENT, (amount / max.value) * 100)}%`
}
</script>

<template>
  <div class="pt-2">
    <ul class="flex gap-2">
      <li v-for="row in rows" :key="row.key" class="min-w-0 flex-1 text-center">
        <span class="sr-only">{{ row.label }}: {{ formatMoney(row.amount) }}</span>
        <div aria-hidden="true">
          <div class="flex h-40 flex-col justify-end">
            <span class="text-foreground text-xs font-semibold whitespace-nowrap tabular-nums">
              {{ compact(row.amount) }}
            </span>
            <div class="min-h-0" :style="{ flexBasis: height(row.amount) }">
              <div
                class="mt-1 h-[calc(100%-0.25rem)] rounded-t-md"
                :class="row.strong ? 'bg-primary' : 'bg-primary/30'"
              />
            </div>
          </div>
          <span
            class="mt-1 block border-t pt-1 text-xs"
            :class="row.strong ? 'text-foreground font-bold' : 'text-muted-foreground'"
          >
            {{ row.label }}
          </span>
        </div>
      </li>
    </ul>
    <p class="text-muted-foreground mt-2 text-xs">{{ $t('light.report.thousand') }}</p>
  </div>
</template>
