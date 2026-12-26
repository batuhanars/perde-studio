<script setup lang="ts">
import type { AdminCompanyRow } from '@/types/api'
import { formatDateShort } from '@/lib/format'

/** Kısa firma listesi: sağda bitiş (kalan günle) ya da kayıt tarihi. Uzun liste kartın içinde kayar. */
defineProps<{
  title: string
  companies: AdminCompanyRow[]
  emptyText: string
  show: 'ends' | 'created'
}>()
</script>

<template>
  <Card class="min-w-0 gap-0 overflow-hidden p-0">
    <div class="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
      <h2 class="text-foreground text-sm font-semibold">{{ title }}</h2>
      <RouterLink
        :to="{ name: 'admin-companies' }"
        class="text-muted-foreground text-xs font-medium hover:underline"
      >
        {{ $t('report.seeAll') }}
      </RouterLink>
    </div>
    <EmptyState v-if="companies.length === 0" bare :text="emptyText" />
    <ul v-else class="divide-border/60 max-h-90 divide-y overflow-y-auto border-t">
      <li v-for="c in companies" :key="c.id">
        <RouterLink
          :to="{ name: 'admin-company', params: { id: c.id } }"
          class="hover:bg-muted/50 flex items-center gap-3 px-5 py-2.5 transition-colors"
        >
          <InitialsBadge :name="c.name" />
          <span class="min-w-0 flex-1">
            <span class="text-foreground block truncate text-sm font-semibold">{{ c.name }}</span>
            <span class="text-muted-foreground block truncate text-xs">
              {{ c.city ?? '—' }} · {{ c.ownerName ?? '—' }}
            </span>
          </span>
          <AdminEndsOn
            v-if="show === 'ends'"
            :ends-on="c.subscriptionEndsOn"
            class="text-right text-sm"
          />
          <span v-else class="text-muted-foreground shrink-0 text-xs tabular-nums">
            {{ formatDateShort(c.createdAt) }}
          </span>
        </RouterLink>
      </li>
    </ul>
  </Card>
</template>
