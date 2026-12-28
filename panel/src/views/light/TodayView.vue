<script setup lang="ts">
import { getInitials } from '@/lib/format'
import LightHeader from './components/LightHeader.vue'
import NewJobButton from './components/NewJobButton.vue'
import AccountMenu from './components/AccountMenu.vue'
import TodayNotices from './components/TodayNotices.vue'
import TodayAgenda from './components/TodayAgenda.vue'
import TodayJobs from './components/TodayJobs.vue'

/** Sade ana sayfa: uyarılar, bugünün randevuları, yaklaşan teslimler, alacaklar. */
const auth = useAuthStore()
const { status, user } = storeToRefs(auth)
const { t } = useI18n()
const today = useToday()
const shopLogo = useShopLogo()

const dayName = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  weekday: 'long',
  timeZone: 'UTC',
})
const subtitle = computed(() =>
  [dayName.format(new Date(`${today.value}T00:00:00Z`)), status.value?.companyName]
    .filter(Boolean)
    .join(' · '),
)
const initials = computed(() => getInitials(status.value?.fullName || user.value?.email || ''))

const menuOpen = ref(false)
</script>

<template>
  <div>
    <LightHeader :title="t('light.today.title')" :subtitle="subtitle">
      <NewJobButton />
      <button
        type="button"
        class="focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border outline-none focus-visible:ring-3"
        :class="shopLogo ? 'bg-white' : 'bg-sidebar-accent text-sidebar-accent-foreground'"
        :aria-label="t('layout.profileMenu')"
        @click="menuOpen = true"
      >
        <img v-if="shopLogo" :src="shopLogo" alt="" class="size-full object-contain p-1" />
        <span v-else class="text-sm font-semibold">{{ initials }}</span>
      </button>
    </LightHeader>

    <div class="space-y-6 p-4">
      <TodayNotices />
      <PhoneSetupCard v-if="status" />
      <template v-if="status">
        <TodayAgenda />
        <TodayJobs />
      </template>
    </div>

    <AccountMenu :open="menuOpen" @close="menuOpen = false" />
  </div>
</template>
