<script setup lang="ts">
import { Tablet } from 'lucide-vue-next'
import { useUnreadSupportReplies } from '@/composables/useNotifications'
import { useWaitingSupportCount } from '@/composables/useSupport'
import { PLAY_LIVE, PLAY_URL } from '@/lib/appLinks'
import { navGroups, type NavItem } from '@/lib/nav'

const route = useRoute()
const ui = useUiStore()
const { sidebarCollapsed: desktopCollapsed } = storeToRefs(ui)
const { t } = useI18n()
const auth = useAuthStore()
const pendingPayments = usePendingPaymentCount()
const pendingDeletions = usePendingDeletionCount()
const waitingSupport = useWaitingSupportCount()
const { count: newReplies } = useUnreadSupportReplies()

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

// Tablet uygulaması bağlantısı firmaya yöneliktir: firmasız yöneticide yok.
const showAppLink = computed(() => PLAY_LIVE && !auth.isCompanylessAdmin)
const appLinkLabel = computed(() => `${t('nav.tabletApp')} (${t('layout.opensInNewTab')})`)

function badgeCount(item: NavItem): number {
  if (item.badge === 'pendingPayments') return pendingPayments.value
  if (item.badge === 'pendingDeletions') return pendingDeletions.value
  if (item.badge === 'waitingSupport') return waitingSupport.value
  if (item.badge === 'newReplies') return newReplies.value
  return 0
}

function badgeLabel(item: NavItem): string {
  const key = item.badge === 'newReplies' ? 'nav.newReplyCount' : 'nav.pendingCount'
  return t(key, { count: badgeCount(item) })
}

/** Dar menüde yalnız nokta görünür: sayı erişilebilir ada yazılır. */
function collapsedLabel(item: NavItem): string {
  const label = t(item.labelKey)
  return badgeCount(item) > 0 ? `${label}, ${badgeLabel(item)}` : label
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
      class="border-sidebar-border flex h-18 shrink-0 items-center border-b"
      :class="[sidebarCollapsed ? 'justify-center px-2' : 'px-3', isDrawer && 'pr-12']"
    >
      <img
        v-if="!sidebarCollapsed"
        src="/wordmark.png"
        alt="Perde Studio"
        width="106"
        height="40"
        class="h-10 w-auto max-w-full min-w-0 flex-1 object-contain object-center brightness-0 invert"
      />
      <img
        v-else
        src="/logo-badge.png"
        alt="Perde Studio"
        width="44"
        height="44"
        class="size-11 max-w-none shrink-0 rounded-lg"
      />
    </div>

    <nav :aria-label="t('layout.mainNav')" class="min-h-0 flex-1 overflow-y-auto p-2 scheme-dark">
      <TooltipProvider :delay-duration="100">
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
                    :aria-label="collapsedLabel(item)"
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
                <TooltipContent side="right" class="text-sm font-medium">{{
                  collapsedLabel(item)
                }}</TooltipContent>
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
                  class="bg-alert-warning-border text-primary dark:text-primary-foreground inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold"
                  :aria-label="badgeLabel(item)"
                >
                  {{ badgeCount(item) }}
                </span>
              </RouterLink>
            </template>
          </div>
        </div>
      </TooltipProvider>
    </nav>

    <!-- Menünün altında sabit: liste kaysa da yerinde durur. -->
    <div v-if="showAppLink" class="border-sidebar-border shrink-0 border-t p-2">
      <TooltipProvider v-if="sidebarCollapsed" :delay-duration="100">
        <Tooltip>
          <TooltipTrigger as-child>
            <a
              :href="PLAY_URL"
              target="_blank"
              rel="noopener"
              :aria-label="appLinkLabel"
              :class="['flex items-center justify-center rounded-lg p-2', IDLE_CLASS]"
            >
              <Tablet class="size-5 shrink-0" aria-hidden="true" />
            </a>
          </TooltipTrigger>
          <TooltipContent side="right" class="text-sm font-medium">{{
            t('nav.tabletApp')
          }}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <a
        v-else
        :href="PLAY_URL"
        target="_blank"
        rel="noopener"
        :class="['flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium', IDLE_CLASS]"
      >
        <Tablet class="size-4.5 shrink-0" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block truncate">{{ t('nav.tabletApp') }}</span>
          <span class="block truncate text-xs font-normal">
            {{ t('nav.tabletAppHint') }}
          </span>
        </span>
        <span class="sr-only">({{ t('layout.opensInNewTab') }})</span>
      </a>
    </div>
  </div>
</template>
