<script setup lang="ts">
import { LogOut, Smartphone, Tablet, UserRound } from 'lucide-vue-next'
import { PLAY_LIVE, PLAY_URL } from '@/lib/appLinks'
import { getInitials } from '@/lib/format'
import { navGroups } from '@/lib/nav'

const authStore = useAuthStore()
const { user, status } = storeToRefs(authStore)
const router = useRouter()
const { t } = useI18n()

const shopLogo = useShopLogo()
const isFirstHundred = useFirstHundred()
const displayName = computed(() => status.value?.fullName || user.value?.email || '')
const initials = computed(() => getInitials(displayName.value))

// Ayarlar ve Destek satırları sol menüdeki kayıtlardan gelir (ikon, ad, yol, görünürlük).
const items = navGroups.flatMap((g) => g.items)
const { canUseLight, isScreenClosed, setView } = usePanelView()
const sharedItems = computed(() =>
  ['settings', 'support']
    .map((name) => items.find((i) => i.name === name)!)
    .filter(
      (i) =>
        !(i.companyOnly && authStore.isCompanylessAdmin) && !isScreenClosed(router.resolve(i.path)),
    ),
)

// Tablet uygulaması firmaya yöneliktir: firmasız yöneticide yok.
const showAppLink = computed(() => PLAY_LIVE && !authStore.isCompanylessAdmin)

// Yalnız telefonda: sade görünüme dönüş.
async function useLightView() {
  setView('light')
  await router.push({ name: 'home' })
}

const { confirmSignOut } = usePendingMeasures()
async function handleLogout() {
  if (!(await confirmSignOut())) return
  await authStore.logout()
  await router.push({ name: 'login' })
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        class="focus-visible:ring-ring flex size-9 items-center justify-center outline-none focus-visible:ring-3"
        :class="shopLogo ? 'rounded-lg' : 'rounded-full'"
        :aria-label="t('layout.profileMenu')"
        :data-tip="t('layout.profileMenu')"
      >
        <!-- Zemin koyu temada da beyaz: koyu yazılı şeffaf logolar kaybolmasın. -->
        <span
          v-if="shopLogo"
          class="flex size-9 items-center justify-center overflow-hidden rounded-lg border bg-white"
        >
          <img :src="shopLogo" alt="" class="size-full object-contain p-0.5" />
        </span>
        <Avatar v-else class="size-9">
          <AvatarFallback
            class="bg-sidebar-accent text-sidebar-accent-foreground text-sm font-semibold"
          >
            {{ initials }}
          </AvatarFallback>
        </Avatar>
      </button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="end" class="w-64">
      <div
        v-if="shopLogo"
        class="mx-2 mt-2 flex h-20 items-center justify-center overflow-hidden rounded-lg border bg-white p-2"
      >
        <img :src="shopLogo" :alt="t('settings.shop.logoAlt')" class="size-full object-contain" />
      </div>
      <div class="space-y-0.5 px-2 py-2">
        <p v-if="status?.fullName" class="text-foreground truncate text-sm font-semibold">
          {{ status.fullName }}
        </p>
        <p class="text-muted-foreground truncate text-xs">{{ user?.email }}</p>
        <p v-if="status?.companyName" class="text-muted-foreground truncate text-xs">
          {{ status.companyName }}
        </p>
        <FirstHundredBadge v-if="isFirstHundred" class="mt-1.5" />
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuItem as-child>
        <RouterLink :to="{ name: 'account' }">
          <UserRound />
          {{ t('nav.account') }}
        </RouterLink>
      </DropdownMenuItem>
      <DropdownMenuItem v-for="item in sharedItems" :key="item.name" as-child>
        <RouterLink :to="item.path">
          <component :is="item.icon" />
          {{ t(item.labelKey) }}
        </RouterLink>
      </DropdownMenuItem>
      <DropdownMenuItem v-if="showAppLink" as-child>
        <a :href="PLAY_URL" target="_blank" rel="noopener">
          <Tablet />
          {{ t('nav.tabletApp') }}
          <span class="sr-only">({{ t('layout.opensInNewTab') }})</span>
        </a>
      </DropdownMenuItem>
      <DropdownMenuItem v-if="canUseLight" @select="useLightView">
        <Smartphone />
        {{ t('light.lightView') }}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" @select="handleLogout">
        <LogOut />
        {{ t('auth.logout') }}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
