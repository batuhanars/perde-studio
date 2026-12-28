<script setup lang="ts">
import {
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Moon,
  Package,
  Receipt,
  Smartphone,
  Sun,
  UserRound,
} from 'lucide-vue-next'
import BottomSheet from './BottomSheet.vue'

/** Hesap menüsü (alttan): kişi, firma, hesap sayfaları, tema, Tam Panel, Çıkış Yap. */
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const auth = useAuthStore()
const { user, status } = storeToRefs(auth)
const router = useRouter()
const { setView } = usePanelView()
const { isDark, toggle } = useTheme()

const { canInstall } = useInstall()
const guideOpen = ref(false)

const links = [
  { name: 'account', labelKey: 'nav.account', icon: UserRound },
  { name: 'packages', labelKey: 'nav.packages', icon: Package },
  { name: 'payments', labelKey: 'nav.payments', icon: Receipt },
  { name: 'support', labelKey: 'nav.support', icon: LifeBuoy },
]

async function useFullPanel(): Promise<void> {
  // Pencerenin geçmiş kaydının yerine yazılır (`replace` eski durumu korur, işaret silinir), sonra görünüm değişir.
  await router.replace({ name: 'home', force: true, state: { overlay: false } })
  emit('close')
  setView('full')
}

const { confirmSignOut } = usePendingMeasures()
async function logout(): Promise<void> {
  if (!(await confirmSignOut())) return
  await auth.logout()
  await router.push({ name: 'login' })
}
</script>

<template>
  <BottomSheet
    :open="open"
    :title="status?.fullName || user?.email || ''"
    :description="status?.companyName"
    @close="emit('close')"
  >
    <nav class="flex flex-col gap-1">
      <RouterLink
        v-for="link in links"
        :key="link.name"
        :to="{ name: link.name }"
        class="light-item"
      >
        <component :is="link.icon" class="size-5 shrink-0" aria-hidden="true" />
        {{ $t(link.labelKey) }}
      </RouterLink>
      <button v-if="canInstall" type="button" class="light-item" @click="guideOpen = true">
        <Smartphone class="size-5 shrink-0" aria-hidden="true" />
        {{ $t('install.title') }}
      </button>
      <button type="button" class="light-item" @click="toggle">
        <component :is="isDark ? Sun : Moon" class="size-5 shrink-0" aria-hidden="true" />
        {{ $t('theme.toggle') }}
      </button>
      <button type="button" class="light-item" @click="useFullPanel">
        <LayoutDashboard class="size-5 shrink-0" aria-hidden="true" />
        {{ $t('light.fullPanel') }}
      </button>
      <button type="button" class="light-item text-destructive" @click="logout">
        <LogOut class="size-5 shrink-0" aria-hidden="true" />
        {{ $t('auth.logout') }}
      </button>
    </nav>
    <InstallGuideDialog :open="guideOpen" @close="guideOpen = false" />
  </BottomSheet>
</template>
