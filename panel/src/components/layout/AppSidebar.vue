<script setup lang="ts">
import { PanelLeftClose } from 'lucide-vue-next'
import { navGroups, type NavItem } from '@/lib/nav'

const route = useRoute()
const ui = useUiStore()
const { sidebarCollapsed: desktopCollapsed } = storeToRefs(ui)
const { t } = useI18n()
const auth = useAuthStore()
const pendingPayments = usePendingPaymentCount()
const pendingDeletions = usePendingDeletionCount()

// Yönetim öğeleri yalnız sistem yöneticisine; boş kalan grup gizlenir.
const visibleGroups = computed(() =>
  navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (i) => (!i.adminOnly || auth.isSystemAdmin) && !(i.companyOnly && auth.isCompanylessAdmin),
      ),
    }))
    .filter((g) => g.items.length > 0),
)

function badgeCount(item: NavItem): number {
  if (item.badge === 'pendingPayments') return pendingPayments.value
  if (item.badge === 'pendingDeletions') return pendingDeletions.value
  return 0
}

const props = withDefaults(defineProps<{ variant?: 'desktop' | 'drawer' }>(), {
  variant: 'desktop',
})

const isDrawer = computed(() => props.variant === 'drawer')
// Çekmecede daraltma yok: masaüstü tercihi yok sayılır.
const sidebarCollapsed = computed(() => !isDrawer.value && desktopCollapsed.value)

const ACTIVE_CLASS = 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
const IDLE_CLASS = 'text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'

function isActive(name: string): boolean {
  return route.name === name || route.meta.navName === name
}
</script>

<template>
  <div
    :class="[
      'bg-sidebar flex flex-col transition-all duration-300',
      isDrawer ? 'h-full w-full' : 'border-sidebar-border border-r',
      !isDrawer && (sidebarCollapsed ? 'w-16' : 'w-60'),
    ]"
  >
    <div
      class="border-sidebar-border flex h-18 shrink-0 items-center border-b px-3"
      :class="[sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5', isDrawer && 'pr-12']"
    >
      <template v-if="!sidebarCollapsed">
        <img
          src="/logo-badge.png"
          alt="Perde Studio"
          width="56"
          height="56"
          class="size-14 shrink-0 rounded-lg"
        />
        <img
          src="/wordmark.png"
          alt=""
          width="82"
          height="31"
          class="h-[31px] w-auto min-w-0 flex-1 object-contain object-left brightness-0 invert"
        />
      </template>
      <button
        v-if="sidebarCollapsed"
        :title="t('layout.toggleSidebar')"
        class="flex shrink-0 items-center justify-center rounded-lg"
        @click="ui.toggleSidebar()"
      >
        <img
          src="/logo-badge.png"
          alt="Perde Studio"
          width="44"
          height="44"
          class="size-11 rounded-lg"
        />
      </button>
      <button
        v-else-if="!isDrawer"
        :title="t('layout.toggleSidebar')"
        class="text-sidebar-muted hover:text-sidebar-foreground hover:bg-sidebar-accent flex size-7 shrink-0 items-center justify-center rounded-md transition-colors"
        @click="ui.toggleSidebar()"
      >
        <PanelLeftClose class="size-4" />
      </button>
    </div>

    <nav :aria-label="t('layout.mainNav')" class="flex-1 overflow-y-auto p-2">
      <TooltipProvider :delay-duration="300">
        <div
          v-for="(group, gi) in visibleGroups"
          :key="group.titleKey"
          :class="gi > 0 ? 'mt-4' : ''"
        >
          <p
            v-if="!sidebarCollapsed"
            class="text-sidebar-muted px-3 pt-1 pb-1.5 text-[11px] font-semibold tracking-wider uppercase"
          >
            {{ t(group.titleKey) }}
          </p>
          <div v-else-if="gi > 0" class="bg-sidebar-border mx-2 mb-3 h-px" aria-hidden="true" />
          <div class="space-y-0.5">
            <template v-for="item in group.items" :key="item.name">
              <Tooltip v-if="sidebarCollapsed">
                <TooltipTrigger as-child>
                  <RouterLink
                    :to="item.path"
                    :aria-label="t(item.labelKey)"
                    :class="[
                      'flex items-center justify-center rounded-lg p-2 transition-all duration-150',
                      isActive(item.name) ? ACTIVE_CLASS : IDLE_CLASS,
                    ]"
                  >
                    <span class="relative">
                      <component :is="item.icon" class="size-5 shrink-0" />
                      <span
                        v-if="badgeCount(item) > 0"
                        class="bg-alert-warning-border absolute -top-1 -right-1.5 size-2.5 rounded-full"
                        aria-hidden="true"
                      />
                    </span>
                  </RouterLink>
                </TooltipTrigger>
                <TooltipContent side="right">{{ t(item.labelKey) }}</TooltipContent>
              </Tooltip>

              <RouterLink
                v-else
                :to="item.path"
                :class="[
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150',
                  isActive(item.name) ? ACTIVE_CLASS : IDLE_CLASS,
                ]"
              >
                <component :is="item.icon" class="size-4.5 shrink-0" />
                <span class="min-w-0 flex-1 truncate">{{ t(item.labelKey) }}</span>
                <span
                  v-if="badgeCount(item) > 0"
                  class="bg-alert-warning-border text-primary inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold"
                  :aria-label="t('nav.pendingCount', { count: badgeCount(item) })"
                >
                  {{ badgeCount(item) }}
                </span>
              </RouterLink>
            </template>
          </div>
        </div>
      </TooltipProvider>
    </nav>
  </div>
</template>
