<script setup lang="ts">
import { Bell, CalendarDays, ChartColumn, ClipboardList, PackageSearch } from 'lucide-vue-next'

const route = useRoute()
const { list } = useNotifications()
const unread = computed(() => list.data.value?.unreadCount ?? 0)

const tabs = [
  { name: 'home', labelKey: 'light.tabs.today', icon: CalendarDays },
  { name: 'jobs', labelKey: 'light.tabs.jobs', icon: ClipboardList },
  { name: 'supply', labelKey: 'light.tabs.supply', icon: PackageSearch },
  { name: 'notifications', labelKey: 'notifications.title', icon: Bell },
  { name: 'report', labelKey: 'light.tabs.report', icon: ChartColumn },
]
// İş sayfası İşler sekmesinin altındadır.
const active = computed(() =>
  route.name === 'order' || route.name === 'newJob' ? 'jobs' : route.name,
)
</script>

<template>
  <nav
    :aria-label="$t('layout.mainNav')"
    class="bg-card grid shrink-0 grid-cols-5 border-t pb-[env(safe-area-inset-bottom)]"
  >
    <RouterLink
      v-for="tab in tabs"
      :key="tab.name"
      :to="{ name: tab.name }"
      class="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-xs font-medium"
      :class="active === tab.name ? 'text-primary' : 'text-muted-foreground'"
      :aria-current="active === tab.name ? 'page' : undefined"
    >
      <span class="relative">
        <component :is="tab.icon" class="size-5" aria-hidden="true" />
        <span
          v-if="tab.name === 'notifications' && unread > 0"
          class="bg-destructive absolute -top-1.5 -right-3 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold text-white dark:bg-red-700"
        >
          {{ unread > 9 ? '9+' : unread }}
        </span>
      </span>
      <span class="max-w-full truncate">{{ $t(tab.labelKey) }}</span>
    </RouterLink>
  </nav>
</template>
