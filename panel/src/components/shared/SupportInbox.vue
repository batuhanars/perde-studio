<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { SupportStatus } from '@/types/support'
import { formatDateTime } from '@/lib/format'

/** Gelen kutusu: tek kart içinde satırlar. Dar ekranda satır iki sıraya iner. */
defineProps<{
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
}>()
</script>

<template>
  <Card class="gap-0 overflow-hidden p-0">
    <ul class="divide-y">
      <li v-for="row in rows" :key="row.id">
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
            <Badge v-if="row.unread" class="bg-alert-warning-border text-primary shrink-0">
              {{ $t('support.newReply') }}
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
    </ul>
  </Card>
</template>
