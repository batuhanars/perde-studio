<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import CallButton from '@/views/light/components/CallButton.vue'

const MAX_ROWS = 6

defineProps<{
  title: string
  rows: {
    key: string
    to: RouteLocationRaw
    title: string
    detail: string
    warning?: boolean
    /** Varsa satırın sağında "ara" düğmesi. */
    call?: { name: string; phone: string }
  }[]
  emptyText: string
}>()
</script>

<template>
  <Card class="min-w-0 gap-3 p-5">
    <h2 class="text-foreground text-sm font-semibold">{{ title }}</h2>
    <EmptyState v-if="rows.length === 0" bare :text="emptyText" />
    <ul v-else class="divide-y">
      <li
        v-for="row in rows.slice(0, MAX_ROWS)"
        :key="row.key"
        class="flex items-center gap-2 py-0.5"
      >
        <RouterLink
          :to="row.to"
          class="hover:bg-accent/50 flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 rounded-md px-1 py-2 text-sm pointer-coarse:min-h-11"
        >
          <span class="text-foreground min-w-0 break-words">{{ row.title }}</span>
          <span :class="row.warning ? 'text-alert-warning font-medium' : 'text-muted-foreground'">
            {{ row.detail }}
          </span>
        </RouterLink>
        <CallButton v-if="row.call" :name="row.call.name" :phone="row.call.phone" />
      </li>
    </ul>
    <p v-if="rows.length > MAX_ROWS" class="text-muted-foreground text-xs">
      {{ $t('report.more', { count: rows.length - MAX_ROWS }) }}
    </p>
  </Card>
</template>
