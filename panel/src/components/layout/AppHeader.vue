<script setup lang="ts">
import { Menu, Sun, Moon, PanelLeftClose, PanelLeftOpen } from 'lucide-vue-next'
import { quickLinks } from '@/lib/nav'
import { useAuthStore } from '@/stores/auth'

const emit = defineEmits<{
  'open-mobile-menu': []
}>()

const route = useRoute()
const auth = useAuthStore()
const ui = useUiStore()
const { sidebarCollapsed } = storeToRefs(ui)
// Bildirimler firmaya bağlıdır: firmasız yöneticide zil de sorgu da yok.
const hasCompany = computed(() => Boolean(auth.status?.companyId))
const router = useRouter()
const { appOnly, isScreenClosed } = usePanelView()
const visibleQuickLinks = computed(() =>
  quickLinks.filter(
    (l) => !(l.companyOnly && auth.isCompanylessAdmin) && !isScreenClosed(router.resolve(l.path)),
  ),
)
const { isDark, toggle: toggleTheme } = useTheme()
const { t } = useI18n()
</script>

<template>
  <header
    class="touch-area border-border bg-background/95 flex h-18 shrink-0 items-center gap-3 border-b px-4 backdrop-blur-sm"
  >
    <button
      class="text-muted-foreground hover:bg-accent hover:text-accent-foreground hidden size-9 items-center justify-center rounded-lg transition-colors lg:flex"
      :data-tip="t(sidebarCollapsed ? 'layout.expandSidebar' : 'layout.collapseSidebar')"
      :aria-label="t(sidebarCollapsed ? 'layout.expandSidebar' : 'layout.collapseSidebar')"
      :aria-expanded="!sidebarCollapsed"
      @click="ui.toggleSidebar()"
    >
      <PanelLeftOpen v-if="sidebarCollapsed" class="size-5" />
      <PanelLeftClose v-else class="size-5" />
    </button>

    <button
      class="text-muted-foreground hover:bg-accent hover:text-accent-foreground flex size-9 items-center justify-center rounded-lg transition-colors lg:hidden"
      :data-tip="t('layout.openMenu')"
      :aria-label="t('layout.openMenu')"
      @click="emit('open-mobile-menu')"
    >
      <Menu class="size-5" />
    </button>

    <!-- 1024 px ve altında sayfa başlığı, üstünde hızlı bağlantılar. -->
    <nav
      v-if="visibleQuickLinks.length > 0"
      :aria-label="t('layout.quickLinks')"
      class="hidden items-center gap-1 min-[1025px]:flex"
    >
      <RouterLink
        v-for="link in visibleQuickLinks"
        :key="link.name"
        :to="link.path"
        :class="[
          'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
          route.name === link.name
            ? 'bg-accent text-accent-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
        ]"
      >
        {{ t(link.labelKey) }}
      </RouterLink>
    </nav>
    <AppBreadcrumb class="min-[1025px]:hidden" />

    <div class="flex-1" />

    <div class="flex items-center gap-2">
      <AppNotifications v-if="hasCompany && !appOnly" />

      <button
        class="text-muted-foreground hover:bg-accent hover:text-accent-foreground flex size-9 items-center justify-center rounded-lg transition-colors"
        :data-tip="t('theme.toggle')"
        :aria-label="t('theme.toggle')"
        @click="toggleTheme"
      >
        <Sun v-if="isDark" class="size-5" />
        <Moon v-else class="size-5" />
      </button>

      <AppProfileMenu />
    </div>
  </header>
</template>
