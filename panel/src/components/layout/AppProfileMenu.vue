<script setup lang="ts">
import { LogOut, UserRound } from 'lucide-vue-next'
import { getInitials } from '@/lib/format'
import { navGroups } from '@/lib/nav'

const authStore = useAuthStore()
const { user, status } = storeToRefs(authStore)
const router = useRouter()
const { t } = useI18n()

const displayName = computed(() => status.value?.fullName || user.value?.email || '')
const initials = computed(() => getInitials(displayName.value))

// Ayarlar ve Destek satırları sol menüdeki kayıtlardan gelir (ikon, ad, yol, görünürlük).
const items = navGroups.flatMap((g) => g.items)
const sharedItems = computed(() =>
  ['settings', 'support']
    .map((name) => items.find((i) => i.name === name)!)
    .filter((i) => !(i.companyOnly && authStore.isCompanylessAdmin)),
)

async function handleLogout() {
  await authStore.logout()
  await router.push({ name: 'login' })
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        class="focus-visible:ring-ring flex size-9 items-center justify-center rounded-full outline-none focus-visible:ring-3"
        :aria-label="t('layout.profileMenu')"
        :title="t('layout.profileMenu')"
      >
        <Avatar class="size-9">
          <AvatarFallback
            class="bg-sidebar-accent text-sidebar-accent-foreground text-sm font-semibold"
          >
            {{ initials }}
          </AvatarFallback>
        </Avatar>
      </button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="end" class="w-64">
      <div class="space-y-0.5 px-2 py-2">
        <p v-if="status?.fullName" class="text-foreground truncate text-sm font-semibold">
          {{ status.fullName }}
        </p>
        <p class="text-muted-foreground truncate text-xs">{{ user?.email }}</p>
        <p v-if="status?.companyName" class="text-muted-foreground truncate text-xs">
          {{ status.companyName }}
        </p>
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
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" @select="handleLogout">
        <LogOut />
        {{ t('auth.logout') }}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
