<script setup lang="ts">
import { Bell, Settings } from 'lucide-vue-next'

/** Sekme ekranlarının sağ üstü: zil (okunmamış sayısıyla) ve Ayarlar'a giden dişli. */
const { list } = useNotifications()
const unread = computed(() => list.data.value?.unreadCount ?? 0)
</script>

<template>
  <Button as-child variant="outline" size="icon" class="relative size-11 shrink-0 rounded-xl">
    <RouterLink
      :to="{ name: 'notifications' }"
      :aria-label="
        unread > 0 ? $t('notifications.openUnread', { count: unread }) : $t('notifications.title')
      "
    >
      <Bell class="size-5" aria-hidden="true" />
      <span
        v-if="unread > 0"
        class="bg-destructive absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold text-white dark:bg-red-700"
        aria-hidden="true"
      >
        {{ unread > 9 ? '9+' : unread }}
      </span>
    </RouterLink>
  </Button>
  <Button as-child variant="outline" size="icon" class="size-11 shrink-0 rounded-xl">
    <RouterLink :to="{ name: 'settings' }" :aria-label="$t('settings.title')">
      <Settings class="size-5" aria-hidden="true" />
    </RouterLink>
  </Button>
</template>
