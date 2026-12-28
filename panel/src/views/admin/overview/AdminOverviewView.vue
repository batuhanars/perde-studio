<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { Banknote, BadgeCheck, Building2, Hourglass } from 'lucide-vue-next'
import type { PaymentStatus } from '@/types/api'
import { approvedInMonth, companyCounts, endingSoon } from '@/lib/adminOverview'
import { api } from '@/lib/api'
import { istanbulToday } from '@/lib/dates'
import { formatMoney, formatNumber } from '@/lib/format'
import { CAMPAIGN } from '@/lib/campaign'
import { followups } from '@/lib/companyUsage'
import OverviewCampaign from './components/OverviewCampaign.vue'
import OverviewFollowups from './components/OverviewFollowups.vue'
import OverviewCompanyList from './components/OverviewCompanyList.vue'
import OverviewProvinces from './components/OverviewProvinces.vue'
import OverviewWaiting from './components/OverviewWaiting.vue'
import OverviewWebDevices from './components/OverviewWebDevices.vue'

/** Yönetici açılış ekranı: sayılar, bekleyen işler, bitişi yaklaşan ve yeni firmalar, il haritası. */
const RECENT_COUNT = 6

const companies = useQuery({
  queryKey: ['admin', 'companies', ''],
  queryFn: () => api.admin.companies(''),
})
const notices = useAdminNotices(ref<PaymentStatus | 'all'>('all'))

const usage = useCompanyUsage()

const today = istanbulToday()
/** Test firmaları yalnız Firmalar listesinde görünür; bu ekranın hiçbir sayısına girmez. */
const rows = computed(() => (companies.data.value ?? []).filter((c) => !c.isTest))
const counts = computed(() => companyCounts(rows.value))
const approved = computed(() => approvedInMonth(notices.data.value ?? [], today))
const ending = computed(() => endingSoon(rows.value, today))
const endingTrials = computed(
  () => ending.value.filter((c) => c.status === 'active' && c.planCode === 'trial').length,
)
const toFollow = computed(() => followups(rows.value, usage.byCompany.value, today))
/** Liste sunucudan en yeni kayıt önce gelir. */
const recent = computed(() => rows.value.slice(0, RECENT_COUNT))

const whole = (value: number) => formatNumber(Math.round(value))

function retry(): void {
  void companies.refetch()
  void notices.refetch()
  void usage.query.refetch()
}
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('nav.home') }}</h1>

    <QueryState
      skeleton="report"
      :pending="companies.isPending.value || notices.isPending.value || usage.query.isPending.value"
      :failed="companies.isError.value || notices.isError.value || usage.query.isError.value"
      :error-text="$t('admin.loadError')"
      @retry="retry"
    >
      <div class="space-y-6">
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            :label="$t('admin.overview.total')"
            :value="counts.total"
            :format="whole"
            :icon="Building2"
          >
            <p>{{ $t('admin.overview.ended', { count: counts.ended }) }}</p>
          </StatCard>
          <StatCard
            :label="$t('admin.overview.trial')"
            :value="counts.trial"
            :format="whole"
            :icon="Hourglass"
          >
            <p>{{ $t('admin.overview.endingCount', { count: endingTrials }) }}</p>
          </StatCard>
          <StatCard
            :label="$t('admin.overview.paying')"
            :value="counts.paying"
            :format="whole"
            :icon="BadgeCheck"
          >
            <p>{{ $t('admin.overview.unlimited', { count: counts.unlimited }) }}</p>
          </StatCard>
          <StatCard
            :label="$t('admin.overview.approved')"
            :value="approved.amount"
            :format="formatMoney"
            :icon="Banknote"
          >
            <p>{{ $t('admin.overview.approvedCount', { count: approved.count }) }}</p>
          </StatCard>
        </div>

        <OverviewCampaign v-if="CAMPAIGN" :campaign="CAMPAIGN" />

        <div class="grid gap-6 lg:grid-cols-2">
          <OverviewWaiting />
          <OverviewFollowups :items="toFollow" />
          <OverviewCompanyList
            :title="$t('admin.overview.ending')"
            :companies="ending"
            :empty-text="$t('admin.overview.noEnding')"
            show="ends"
          />
          <OverviewCompanyList
            :title="$t('admin.overview.recent')"
            :companies="recent"
            :empty-text="$t('admin.companies.empty')"
            show="created"
          />
        </div>

        <OverviewWebDevices />

        <OverviewProvinces :companies="rows" />
      </div>
    </QueryState>
  </div>
</template>
