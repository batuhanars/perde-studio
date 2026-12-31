<script setup lang="ts">
import { CalendarPlus, Plus } from 'lucide-vue-next'
import { dayTitle } from '@/lib/week'
import LightFab from './components/LightFab.vue'
import LightHeader from './components/LightHeader.vue'
import StartCard from './components/StartCard.vue'
import TodayNotices from './components/TodayNotices.vue'
import DayAgenda from './components/DayAgenda.vue'
import TodayInstallations from './components/TodayInstallations.vue'
import TodayJobs from './components/TodayJobs.vue'

/** Sade ana sayfa: uyarılar, bugünün takvim kayıtları, yaklaşan teslimler, alacaklar; sağ altta ekleme düğmesi. */
const auth = useAuthStore()
const { status } = storeToRefs(auth)
const { t } = useI18n()
const today = useToday()
const { canWrite } = useOwnerWrite()

const subtitle = computed(() =>
  [dayTitle(today.value), status.value?.companyName].filter(Boolean).join(' · '),
)

const actions = computed(() => [
  { key: 'job', label: t('records.customerForm.newOrder'), icon: Plus, to: { name: 'newJob' } },
  { key: 'appointment', label: t('light.entry.add'), icon: CalendarPlus },
])
const adding = ref(false)

const companyData = useCompanyData()
const setup = useSetup()
const router = useRouter()

// İlk kurulum boş firmada bir kez açılır; yalnız bu ekrandayken (bildirimle gidilen sayfa kesilmez).
watch(
  setup.shouldOpen,
  (open) => {
    if (open) void router.push({ name: 'setup' })
  },
  { immediate: true },
)
</script>

<template>
  <div>
    <LightHeader :title="t('light.today.title')" :subtitle="subtitle" />

    <!-- Alt boşluk: ekleme düğmesi son satırı örtmesin. -->
    <div class="space-y-4 p-4 [&_button]:min-h-11" :class="canWrite && 'pb-24'">
      <TodayInstallations />
      <TodayNotices />
      <StartCard v-if="setup.cardVisible.value" :card="setup.card.value" @close="setup.closeCard" />
      <!-- Başlangıç kartı dururken telefon kartı çıkmaz: "Ana Ekrana Ekle" onun içinde, bildirim daveti sonra. -->
      <PhoneSetupCard v-else-if="status && !companyData.isPending.value" />
      <template v-if="status">
        <DayAgenda
          v-model:adding="adding"
          scope="today"
          :day="today"
          :from="today"
          :to="today"
          :empty-text="t('light.today.noAgenda')"
        />
        <TodayJobs />
      </template>
    </div>

    <LightFab v-if="canWrite && status" :actions="actions" @select="adding = true" />
  </div>
</template>
