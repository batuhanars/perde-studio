<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
import { Bell } from 'lucide-vue-next'
import { useNotifications } from '@/composables/useNotifications'
import { supportThreadKey } from '@/composables/useSupport'
import { formatDateTime } from '@/lib/format'
import type { AppNotification } from '@/types/api'

/** Üst çubuktaki zil (Web Bildirim N1). Yalnız firmaya bağlı kullanıcıda çizilir (`AppHeader`). */
const router = useRouter()
const queryClient = useQueryClient()
const { t } = useI18n()
const { list, markRead } = useNotifications()

const items = computed(() => list.data.value?.items ?? [])
const unread = computed(() => list.data.value?.unreadCount ?? 0)
const badgeText = computed(() => (unread.value > 9 ? '9+' : String(unread.value)))
const buttonLabel = computed(() =>
  unread.value > 0
    ? t('notifications.openUnread', { count: unread.value })
    : t('notifications.title'),
)

/** Penceredeki duyuru; `null` ise pencere kapalı. */
const announcement = ref<AppNotification | null>(null)

/**
 * Satır ilgili yere götürür: sipariş bildirimi siparişe, takvim hatırlatması takvime, abonelik bildirimi paketlere, destek cevabı talebe; duyuru
 * tam metniyle pencerede açılır. Bilinmeyen tür hiçbir yere götürmez.
 */
function open(item: AppNotification): void {
  if (item.readAt === null) markRead.mutate([item.id])
  switch (item.kind) {
    case 'delivery_due':
    case 'items_missing':
    case 'delivery_overdue':
      if (item.orderId !== null) void router.push({ name: 'order', params: { id: item.orderId } })
      return
    case 'subscription_expiring':
    case 'subscription_expired':
      void router.push({ name: 'packages' })
      return
    case 'agenda_today':
      void router.push({ name: 'calendar' })
      return
    case 'appointment_soon':
      void router.push({ name: 'calendar', query: item.refId ? { entry: item.refId } : {} })
      return
    case 'support_reply':
      if (item.refId !== null) {
        // Talep zaten açıksa bildirime basmak yeni cevabı getirir.
        void queryClient.invalidateQueries({ queryKey: supportThreadKey(item.refId) })
        void router.push({ name: 'support-thread', params: { id: item.refId } })
      }
      return
    case 'announcement':
      announcement.value = item
  }
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        class="text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring relative flex size-9 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-3"
        :aria-label="buttonLabel"
        :title="t('notifications.title')"
      >
        <Bell class="size-5" />
        <span
          v-if="unread > 0"
          class="bg-destructive absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold text-white dark:bg-red-700"
          aria-hidden="true"
        >
          {{ badgeText }}
        </span>
      </button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="end" :collision-padding="8" class="w-[min(22rem,calc(100vw-1rem))]">
      <div class="flex items-center justify-between gap-2">
        <p class="text-foreground px-2 py-1.5 text-sm font-semibold">
          {{ t('notifications.title') }}
        </p>
        <DropdownMenuItem
          v-if="unread > 0"
          class="text-muted-foreground text-xs"
          @select.prevent="markRead.mutate(null)"
        >
          {{ t('notifications.markAll') }}
        </DropdownMenuItem>
      </div>
      <DropdownMenuSeparator />

      <p v-if="list.isPending.value" class="text-muted-foreground px-2 py-6 text-center text-sm">
        {{ t('notifications.loading') }}
      </p>
      <!-- Eldeki liste varken başarısız yenileme listeyi gizlemez. -->
      <div v-else-if="list.isError.value && !list.data.value" class="space-y-1 py-4 text-center">
        <p class="text-destructive px-2 text-sm">{{ t('notifications.error') }}</p>
        <DropdownMenuItem class="justify-center" @select.prevent="list.refetch()">
          {{ t('notifications.retry') }}
        </DropdownMenuItem>
      </div>
      <p v-else-if="items.length === 0" class="text-muted-foreground px-2 py-6 text-center text-sm">
        {{ t('notifications.empty') }}
      </p>
      <div v-else class="max-h-[min(24rem,60vh)] overflow-y-auto">
        <DropdownMenuItem
          v-for="item in items"
          :key="item.id"
          class="items-start gap-2 py-2"
          :class="item.readAt === null ? 'bg-accent/50' : ''"
          @select="open(item)"
        >
          <span
            class="mt-1.5 size-2 shrink-0 rounded-full"
            :class="item.readAt === null ? 'bg-primary' : 'bg-transparent'"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1">
            <span v-if="item.readAt === null" class="sr-only">{{ t('notifications.unread') }}</span>
            <span
              class="text-foreground block text-sm break-words"
              :class="item.readAt === null ? 'font-semibold' : 'font-medium'"
            >
              {{ item.title }}
            </span>
            <span class="text-muted-foreground block text-sm break-words">{{ item.body }}</span>
            <span class="text-muted-foreground block text-xs">
              {{ formatDateTime(item.createdAt) }}
            </span>
          </span>
        </DropdownMenuItem>
      </div>
    </DropdownMenuContent>
  </DropdownMenu>

  <AlertDialog
    :open="announcement !== null"
    @update:open="(value: boolean) => !value && (announcement = null)"
  >
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle class="break-words">{{ announcement?.title }}</AlertDialogTitle>
        <AlertDialogDescription
          class="text-foreground max-h-[50vh] overflow-y-auto text-left break-words whitespace-pre-wrap"
        >
          {{ announcement?.body }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogAction>{{ t('notifications.close') }}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
