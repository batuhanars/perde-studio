<script setup lang="ts">
import type { FollowupCompany } from '@/lib/companyUsage'

/** Aranması gereken firmalar: girmeyenler ve sipariş açmayanlar. Satır firmanın notlarına götürür. */
defineProps<{ items: FollowupCompany[] }>()
</script>

<template>
  <Card class="min-w-0 gap-0 overflow-hidden p-0">
    <div class="px-5 pt-5 pb-3">
      <h2 class="text-foreground text-sm font-semibold">{{ $t('admin.followup.title') }}</h2>
    </div>
    <EmptyState v-if="items.length === 0" bare :text="$t('admin.followup.empty')" />
    <ul v-else class="divide-border/60 max-h-90 divide-y overflow-y-auto border-t">
      <li v-for="item in items" :key="item.company.id">
        <RouterLink
          :to="{ name: 'admin-company', params: { id: item.company.id } }"
          class="hover:bg-muted/50 flex items-center gap-3 px-5 py-2.5 transition-colors"
        >
          <InitialsBadge :name="item.company.name" />
          <span class="min-w-0 flex-1">
            <span class="text-foreground block truncate text-sm font-semibold">
              {{ item.company.name }}
            </span>
            <span class="text-muted-foreground block truncate text-xs">
              {{ item.company.ownerName ?? '—' }} · {{ item.company.ownerPhone ?? '—' }}
            </span>
          </span>
          <StatusBadge :tone="item.reason === 'no_order' ? 'info' : 'warning'" class="shrink-0">
            {{ $t(`admin.followup.${item.reason}`, { days: item.days }) }}
          </StatusBadge>
        </RouterLink>
      </li>
    </ul>
  </Card>
</template>
