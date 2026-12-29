<script setup lang="ts">
import { CalendarPlus, Plus } from 'lucide-vue-next'
import LightFab from './components/LightFab.vue'
import LightHeader from './components/LightHeader.vue'
import TodayNotices from './components/TodayNotices.vue'
import TodayAgenda from './components/TodayAgenda.vue'
import TodayJobs from './components/TodayJobs.vue'

/** Sade ana sayfa: uyarılar, bugünün takvim kayıtları, yaklaşan teslimler, alacaklar; sağ altta ekleme düğmesi. */
const auth = useAuthStore()
const { status } = storeToRefs(auth)
const { t } = useI18n()
const today = useToday()
const { canWrite } = useOwnerWrite()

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

const actions = computed(() => [
  { key: 'job', label: t('records.customerForm.newOrder'), icon: Plus, to: { name: 'newJob' } },
  { key: 'appointment', label: t('light.entry.add'), icon: CalendarPlus },
])
const adding = ref(false)
</script>

<template>
  <div>
    <LightHeader :title="t('light.today.title')" :subtitle="subtitle" />

    <!-- Alt boşluk: ekleme düğmesi son satırı örtmesin. -->
    <div class="space-y-4 p-4" :class="canWrite && 'pb-24'">
      <TodayNotices />
      <PhoneSetupCard v-if="status" />
      <template v-if="status">
        <TodayAgenda v-model:adding="adding" />
        <TodayJobs />
      </template>
    </div>

    <LightFab v-if="canWrite && status" :actions="actions" @select="adding = true" />
  </div>
</template>
