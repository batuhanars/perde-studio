<script setup lang="ts">
import HomeInactiveBanner from './components/HomeInactiveBanner.vue'
import HomeReport from './components/HomeReport.vue'
import HomeSummary from './components/HomeSummary.vue'

const auth = useAuthStore()
const { status, usage, statusState } = storeToRefs(auth)
const { t } = useI18n()
const { current: deletion } = useAccountDeletion()
const { range } = useReportRange()
const companyData = useCompanyData()

// Başlangıç adımları ilk müşteri eklenene kadar görünür.
const showSteps = computed(
  () =>
    status.value?.active === true &&
    usage.value?.status === 'active' &&
    companyData.data.value?.customers.length === 0,
)
</script>

<template>
  <div class="space-y-6">
    <!-- Şerit yalnız kişi pasifse: aboneliği olmamak ücretsiz pakettir, pasiflik değil. -->
    <HomeInactiveBanner v-if="status && !status.active" />

    <DeletionPendingNotice v-if="deletion.data.value" :request="deletion.data.value" />

    <div v-if="statusState === 'loading'" class="space-y-6">
      <Skeleton class="h-8 w-64 max-w-full" />
      <LoadingSkeleton variant="report" />
    </div>

    <div v-else-if="statusState === 'error'" class="space-y-3">
      <AlertMessage variant="error">{{ t('home.statusError') }}</AlertMessage>
      <Button variant="outline" @click="auth.loadStatus()">{{ t('common.retry') }}</Button>
    </div>

    <HomeSummary v-else-if="status" :status="status" :usage="usage">
      <DateRangePicker align="end" :range="range" @update:range="$event && (range = $event)" />
    </HomeSummary>

    <p v-else-if="statusState === 'ready'" class="text-muted-foreground text-sm">
      {{ t('home.noCompany') }}
    </p>

    <WelcomeSteps v-if="showSteps" :title="t('welcomeSteps.homeTitle')" />

    <HomeReport v-if="status" />
  </div>
</template>
