<script setup lang="ts">
import { formatMoney } from '@shared/domain/pricing'

/** Yatay çubuklar (HTML): en büyük tutar tam genişlik. */
const props = defineProps<{
  rows: { key: string; label: string; amount: number; strong: boolean }[]
}>()
const max = computed(() => Math.max(1, ...props.rows.map((r) => r.amount)))
</script>

<template>
  <ul class="space-y-3">
    <li v-for="row in rows" :key="row.key" class="space-y-1">
      <div class="flex justify-between gap-3 text-sm">
        <span :class="row.strong ? 'text-foreground font-semibold' : 'text-muted-foreground'">
          {{ row.label }}
        </span>
        <span class="text-foreground font-semibold tabular-nums">{{
          formatMoney(row.amount)
        }}</span>
      </div>
      <div class="bg-accent h-2 overflow-hidden rounded-full" aria-hidden="true">
        <div
          class="bg-primary h-full rounded-full"
          :class="!row.strong && 'opacity-45'"
          :style="{ width: `${(row.amount / max) * 100}%` }"
        />
      </div>
    </li>
  </ul>
</template>
