<script setup lang="ts">
import { Menu, Sun, Moon, LogOut } from 'lucide-vue-next'

const emit = defineEmits<{
  'open-mobile-menu': []
}>()

const authStore = useAuthStore()
const router = useRouter()
const { isDark, toggle: toggleTheme } = useTheme()
const { t } = useI18n()

async function handleLogout() {
  await authStore.logout()
  await router.push({ name: 'login' })
}
</script>

<template>
  <header
    class="border-border bg-background/95 flex h-16 shrink-0 items-center gap-3 border-b px-4 backdrop-blur-sm"
  >
    <button
      class="text-muted-foreground hover:bg-accent hover:text-accent-foreground flex size-9 items-center justify-center rounded-lg transition-colors lg:hidden"
      :title="t('layout.openMenu')"
      @click="emit('open-mobile-menu')"
    >
      <Menu class="size-5" />
    </button>

    <AppBreadcrumb />

    <div class="flex-1" />

    <div class="flex items-center gap-1">
      <button
        class="text-muted-foreground hover:bg-accent hover:text-accent-foreground flex size-9 items-center justify-center rounded-lg transition-colors"
        :title="t('theme.toggle')"
        @click="toggleTheme"
      >
        <Sun v-if="isDark" class="size-5" />
        <Moon v-else class="size-5" />
      </button>

      <Button variant="ghost" size="sm" :title="t('auth.logout')" @click="handleLogout">
        <LogOut class="size-4" />
        <span class="hidden sm:inline">{{ t('auth.logout') }}</span>
      </Button>
    </div>
  </header>
</template>
