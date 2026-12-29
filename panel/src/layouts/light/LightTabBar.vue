<script setup lang="ts">
import {
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  PackageSearch,
} from 'lucide-vue-next'

const route = useRoute()
const tabs = [
  { name: 'home', labelKey: 'light.tabs.today', icon: CalendarCheck },
  { name: 'jobs', labelKey: 'light.tabs.jobs', icon: ClipboardList },
  { name: 'calendar', labelKey: 'light.tabs.calendar', icon: CalendarDays },
  { name: 'supply', labelKey: 'light.tabs.supply', icon: PackageSearch },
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
      <component :is="tab.icon" class="size-5" aria-hidden="true" />
      <span class="max-w-full truncate">{{ $t(tab.labelKey) }}</span>
    </RouterLink>
  </nav>
</template>
