<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { SupportStatus } from '@/types/support'
import { Card } from '@/components/ui/card'
import { useArrivals } from '@/composables/useArrivals'
import { formatDateTime } from '@/lib/format'

/** Gelen kutusu: tek kart içinde satırlar. Dar ekranda satır iki sıraya iner. */
const props = defineProps<{
  rows: {
    id: string
    to: RouteLocationRaw
    subject: string
    meta: string
    status: SupportStatus
    date: string
    /** Okunmamış cevabı var (firma listesi). */
    unread?: boolean
  }[]
  /** Liste bu açılışta çekildi mi; süzgeç ve sayfa değişince bileşen `:key` ile yeniden kurulmalı. */
  settled: boolean
  /** Zaten bir kartın içinde: kendi kartını çizmez. */
  bare?: boolean
}>()

// Yeni ya da yeni iletili satır kısa süre vurgulanır (DR3); sırayı sunucu verir, kaydırma yapılmaz.
const { fresh } = useArrivals(() => props.rows, {
  id: (row) => row.id,
  stamp: (row) => row.date,
  settled: () => props.settled,
})
</script>

<template>
  <component :is="bare ? 'div' : Card" :class="bare ? undefined : 'gap-0 overflow-hidden p-0'">
    <TransitionGroup tag="ul" class="divide-y" move-class="support-move">
      <li
        v-for="row in rows"
        :key="row.id"
        :class="[
          fresh.has(row.id) && 'support-fresh',
          fresh.get(row.id) === 'new' && 'support-enter',
        ]"
      >
        <RouterLink
          :to="row.to"
          class="hover:bg-accent/50 focus-visible:ring-ring grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-inset md:flex"
        >
          <span
            class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 md:flex-1 md:flex-nowrap"
          >
            <span
              class="text-foreground max-w-full truncate text-sm"
              :class="row.unread ? 'font-bold' : 'font-medium'"
            >
              {{ row.subject }}
            </span>
            <Badge
              v-if="row.unread"
              class="bg-alert-warning-border text-primary dark:text-primary-foreground shrink-0"
            >
              {{ $t('support.newReply') }}
            </Badge>
            <Badge
              v-else-if="fresh.has(row.id)"
              class="bg-alert-warning-border text-primary dark:text-primary-foreground shrink-0"
            >
              {{ $t('support.newMark') }}
            </Badge>
          </span>
          <time
            :datetime="row.date"
            class="text-muted-foreground text-xs whitespace-nowrap md:order-last md:w-28 md:text-right"
          >
            {{ formatDateTime(row.date) }}
          </time>
          <span class="text-muted-foreground truncate text-xs md:w-2/5 md:max-w-80">
            {{ row.meta }}
          </span>
          <span class="justify-self-end md:w-32 md:text-right">
            <SupportStatusBadge :status="row.status" />
          </span>
        </RouterLink>
      </li>
    </TransitionGroup>
  </component>
</template>
