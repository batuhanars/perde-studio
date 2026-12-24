<script setup lang="ts">
import type { Component } from 'vue'
import { ArrowDownRight, ArrowUpRight } from 'lucide-vue-next'

/** Rapor kartı: etiket + ikon, büyük rakam, isteğe bağlı değişim ve mini çizgi; ek satırlar slotta. */
defineProps<{
  label: string
  value: number
  format: (value: number) => string
  icon: Component
  /** Yüzde değişim; `null` = kıyas yok. */
  delta?: number | null
  deltaLabel?: string
  trend?: number[]
  /** Mini çizginin rengi, asıl grafikteki seriyle aynı yuva. */
  slotColor?: 1 | 2
}>()
</script>

<template>
  <Card class="h-full gap-0 p-5">
    <div class="flex items-center justify-between gap-3">
      <p class="text-muted-foreground min-w-0 text-sm font-medium">{{ label }}</p>
      <span
        class="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg"
        aria-hidden="true"
      >
        <component :is="icon" class="size-4" />
      </span>
    </div>
    <p class="text-foreground mt-2 text-2xl font-bold tracking-tight tabular-nums">
      <AnimatedNumber :value="value" :format="format" />
    </p>
    <p
      v-if="delta !== undefined && delta !== null"
      class="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs"
    >
      <span
        class="inline-flex items-center gap-0.5 font-semibold tabular-nums"
        :class="
          delta > 0
            ? 'text-alert-success'
            : delta < 0
              ? 'text-alert-error'
              : 'text-muted-foreground'
        "
      >
        <ArrowUpRight v-if="delta > 0" class="size-3.5" aria-hidden="true" />
        <ArrowDownRight v-else-if="delta < 0" class="size-3.5" aria-hidden="true" />
        %{{ Math.abs(delta) }}
        <span v-if="delta !== 0" class="sr-only">
          {{ $t(delta > 0 ? 'report.compare.up' : 'report.compare.down') }}
        </span>
      </span>
      <span class="text-muted-foreground">{{ deltaLabel }}</span>
    </p>
    <div v-if="$slots.default" class="text-muted-foreground mt-1 space-y-1 text-xs"><slot /></div>
    <div
      v-if="trend"
      class="mt-auto pt-3"
      :class="slotColor === 2 ? 'text-chart-2' : 'text-chart-1'"
    >
      <SparkLine :points="trend" />
    </div>
  </Card>
</template>
