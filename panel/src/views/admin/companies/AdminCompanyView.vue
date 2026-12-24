<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/format'
import AdminCompanyChanges from './components/AdminCompanyChanges.vue'
import AdminCompanyDevices from './components/AdminCompanyDevices.vue'
import AdminCompanyCounts from './components/AdminCompanyCounts.vue'
import AdminCompanyNotices from './components/AdminCompanyNotices.vue'
import AdminCompanyProfile from './components/AdminCompanyProfile.vue'
import AdminTrialForm from './components/AdminTrialForm.vue'

const route = useRoute()
const companyId = computed(() => String(route.params.id))

const company = useQuery({
  queryKey: ['admin', 'company', companyId],
  queryFn: () => api.admin.company(companyId.value),
})
</script>

<template>
  <div class="space-y-6">
    <RouterLink
      :to="{ name: 'admin-companies' }"
      class="text-muted-foreground text-sm hover:underline"
    >
      {{ $t('admin.company.back') }}
    </RouterLink>

    <QueryState
      :pending="company.isPending.value"
      :failed="company.isError.value"
      :error-text="$t('admin.loadError')"
      @retry="company.refetch()"
    >
      <template v-if="company.data.value">
        <h1 class="text-foreground text-2xl font-bold tracking-tight break-words">
          {{ company.data.value.name }}
        </h1>
        <RouterLink
          :to="{ name: 'admin-logs', query: { company: company.data.value.id } }"
          class="text-primary inline-block text-sm font-medium underline"
        >
          {{ $t('logs.companyLink') }}
        </RouterLink>
        <AlertMessage v-if="company.data.value.deletion" variant="warning">
          {{
            $t('admin.company.deletionPending', {
              requested: formatDate(company.data.value.deletion.requestedAt),
              date: formatDate(company.data.value.deletion.deleteAfter),
            })
          }}
          <RouterLink :to="{ name: 'admin-deletions' }" class="font-medium underline">
            {{ $t('admin.company.deletionLink') }}
          </RouterLink>
        </AlertMessage>
        <AdminCompanyProfile :company="company.data.value" />
        <AdminCompanyCounts :counts="company.data.value.counts" />
        <AdminTrialForm :company="company.data.value" />
        <AdminCompanyNotices :notices="company.data.value.notices" />
        <AdminCompanyChanges :changes="company.data.value.changes" />
        <AdminCompanyDevices :company-id="company.data.value.id" />
      </template>
    </QueryState>
  </div>
</template>
