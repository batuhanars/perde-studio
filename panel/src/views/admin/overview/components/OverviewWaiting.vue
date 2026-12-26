<script setup lang="ts">
import { Banknote, ChevronRight, MessagesSquare, Trash2 } from 'lucide-vue-next'
import { useWaitingSupportCount } from '@/composables/useSupport'

/** Yöneticiyi bekleyen işler; sayılar sol menü rozetleriyle aynı kaynaktan. */
const payments = usePendingPaymentCount()
const support = useWaitingSupportCount()
const deletions = usePendingDeletionCount()

const items = computed(() => [
  { name: 'admin-payments', key: 'payments', icon: Banknote, count: payments.value },
  { name: 'admin-support', key: 'support', icon: MessagesSquare, count: support.value },
  { name: 'admin-deletions', key: 'deletions', icon: Trash2, count: deletions.value },
])
</script>

<template>
  <Card class="min-w-0 gap-0 overflow-hidden p-0">
    <h2 class="text-foreground px-5 pt-5 pb-3 text-sm font-semibold">
      {{ $t('admin.overview.waiting') }}
    </h2>
    <ul class="divide-border/60 divide-y border-t">
      <li v-for="item in items" :key="item.name">
        <RouterLink
          :to="{ name: item.name }"
          class="hover:bg-muted/50 flex items-center gap-3 px-5 py-3.5 transition-colors"
        >
          <span
            class="flex size-9 shrink-0 items-center justify-center rounded-lg"
            :class="
              item.count > 0
                ? 'bg-alert-warning-bg text-alert-warning'
                : 'bg-muted text-muted-foreground'
            "
            aria-hidden="true"
          >
            <component :is="item.icon" class="size-4" />
          </span>
          <span class="text-foreground min-w-0 flex-1 text-sm font-medium">
            {{ $t(`admin.overview.wait.${item.key}`) }}
          </span>
          <span
            class="text-base font-bold tabular-nums"
            :class="item.count > 0 ? 'text-foreground' : 'text-muted-foreground'"
          >
            {{ item.count }}
          </span>
          <ChevronRight class="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
        </RouterLink>
      </li>
    </ul>
  </Card>
</template>
