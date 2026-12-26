<script setup lang="ts">
import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { SupportStatus } from '@/types/support'
import { useArrivals } from '@/composables/useArrivals'
import { formatDateTime, formatMessageTime } from '@/lib/format'
import { readSupportDraft } from '@/lib/supportDraft'

/** E-posta düzeninde gelen kutusu: kim, konu, son iletinin başı. Bir `Card` içinde durur. */
export interface SupportInboxRow {
  id: string
  to: RouteLocationRaw
  /** Yazışılan taraf (yönetici listesinde firma adı); yoksa yuvarlakta `icon` görünür. */
  name?: string
  icon?: Component
  meta: string
  subject: string
  messageCount: number
  /** Son iletinin başı. */
  preview: string
  /** Cevap formunun taslak anahtarı; yarım kalan cevap varsa önizleme yerine o görünür. */
  draftKey: string
  status: SupportStatus
  date: string
  /** Okunmamış cevabı var (firma listesi). */
  unread?: boolean
}

const props = defineProps<{
  rows: SupportInboxRow[]
  /** Liste bu açılışta çekildi mi; süzgeç ve sayfa değişince bileşen `:key` ile yeniden kurulmalı. */
  settled: boolean
}>()

const auth = useAuthStore()
const items = computed(() =>
  props.rows.map((row) => ({ ...row, draft: readSupportDraft(auth.user?.id, row.draftKey) })),
)

// Yeni ya da yeni iletili satır kısa süre vurgulanır (DR3); sırayı sunucu verir, kaydırma yapılmaz.
const { fresh } = useArrivals(() => props.rows, {
  id: (row) => row.id,
  stamp: (row) => row.date,
  settled: () => props.settled,
})
</script>

<template>
  <TransitionGroup tag="ul" class="divide-y" move-class="support-move">
    <li
      v-for="row in items"
      :key="row.id"
      :class="[
        fresh.has(row.id) && 'support-fresh',
        fresh.get(row.id) === 'new' && 'support-enter',
      ]"
    >
      <RouterLink
        :to="row.to"
        class="hover:bg-accent/50 focus-visible:ring-ring flex items-start gap-3 px-4 py-3.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-inset"
      >
        <InitialsBadge v-if="row.name" :name="row.name" />
        <span
          v-else
          class="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full"
          aria-hidden="true"
        >
          <component :is="row.icon" class="size-4" />
        </span>

        <span class="min-w-0 flex-1">
          <span class="flex items-baseline justify-between gap-3">
            <span class="text-muted-foreground min-w-0 truncate text-xs">
              <template v-if="row.name">
                <span class="text-foreground text-sm font-semibold">{{ row.name }}</span>
                ·
              </template>
              {{ row.meta }}
            </span>
            <time
              :datetime="row.date"
              :data-tip="formatDateTime(row.date)"
              class="text-muted-foreground shrink-0 text-xs whitespace-nowrap tabular-nums"
            >
              {{ formatMessageTime(row.date) }}
            </time>
          </span>

          <span class="mt-0.5 flex items-center gap-2">
            <span
              class="text-foreground min-w-0 truncate text-sm"
              :class="row.unread ? 'font-bold' : 'font-medium'"
            >
              {{ row.subject }}
            </span>
            <span
              v-if="row.messageCount > 1"
              class="text-muted-foreground shrink-0 text-xs tabular-nums"
              :data-tip="$t('support.messageCount', { count: row.messageCount })"
            >
              ({{ row.messageCount }})
            </span>
            <Badge
              v-if="row.unread || fresh.has(row.id)"
              class="bg-alert-warning-border text-primary dark:text-primary-foreground shrink-0"
            >
              {{ $t(row.unread ? 'support.newReply' : 'support.newMark') }}
            </Badge>
          </span>

          <span class="mt-1 flex items-center justify-between gap-3">
            <span class="text-muted-foreground min-w-0 truncate text-xs">
              <template v-if="row.draft">
                <span class="text-destructive font-medium">{{ $t('support.draft') }}</span>
                {{ row.draft }}
              </template>
              <template v-else>{{ row.preview }}</template>
            </span>
            <SupportStatusBadge :status="row.status" class="shrink-0" />
          </span>
        </span>
      </RouterLink>
    </li>
  </TransitionGroup>
</template>
