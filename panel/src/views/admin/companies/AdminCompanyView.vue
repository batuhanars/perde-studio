<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { Megaphone, ScrollText } from 'lucide-vue-next'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/format'
import AdminCompanyChanges from './components/AdminCompanyChanges.vue'
import AdminCompanyDevices from './components/AdminCompanyDevices.vue'
import AdminCompanyCounts from './components/AdminCompanyCounts.vue'
import AdminCompanyNotes from './components/AdminCompanyNotes.vue'
import AdminCompanyNotices from './components/AdminCompanyNotices.vue'
import AdminCompanyProfile from './components/AdminCompanyProfile.vue'
import AdminCompanyWebDevices from './components/AdminCompanyWebDevices.vue'
import AdminTrialForm from './components/AdminTrialForm.vue'
import AnnouncementDialog from '../support/components/AnnouncementDialog.vue'

const { t } = useI18n()
const route = useRoute()
const companyId = computed(() => String(route.params.id))

const company = useQuery({
  queryKey: ['admin', 'company', companyId],
  queryFn: () => api.admin.company(companyId.value),
})

const announcing = ref(false)
const announcementPreset = computed(() => ({
  audience: 'only' as const,
  companyIds: [companyId.value],
}))

const tab = useQueryTab(['notes', 'notices', 'changes', 'devices'])
const tabItems = computed(() => [
  { value: 'notes' as const, label: t('admin.notes.title') },
  { value: 'notices' as const, label: t('admin.company.notices') },
  { value: 'changes' as const, label: t('admin.company.changes') },
  { value: 'devices' as const, label: t('admin.company.devices.title') },
])
</script>

<template>
  <div class="space-y-6">
    <BackLink :to="{ name: 'admin-companies' }">
      {{ $t('admin.company.back') }}
    </BackLink>

    <QueryState
      skeleton="detail"
      :pending="company.isPending.value"
      :failed="company.isError.value"
      :error-text="$t('admin.loadError')"
      @retry="company.refetch()"
    >
      <template v-if="company.data.value">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex min-w-0 items-center gap-4">
            <InitialsBadge :name="company.data.value.name" large />
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 class="text-foreground text-2xl font-bold tracking-tight break-words">
                  {{ company.data.value.name }}
                </h1>
                <AdminPlanBadge
                  :plan-code="company.data.value.planCode"
                  :status="company.data.value.status"
                />
              </div>
              <p class="text-muted-foreground text-sm">
                {{ company.data.value.city ?? '—' }} ·
                <span class="font-mono">{{ company.data.value.paymentReference }}</span>
              </p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <Button variant="outline" @click="announcing = true">
              <Megaphone aria-hidden="true" />{{ $t('announcements.toCompany') }}
            </Button>
            <Button as-child variant="outline">
              <RouterLink :to="{ name: 'admin-logs', query: { company: company.data.value.id } }">
                <ScrollText aria-hidden="true" />{{ $t('logs.companyLink') }}
              </RouterLink>
            </Button>
          </div>
          <AnnouncementDialog
            :key="companyId"
            v-model:open="announcing"
            :preset="announcementPreset"
          />
        </div>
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
        <AdminCompanyCounts :company="company.data.value" />
        <div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <FolderTabs v-model="tab" :items="tabItems" class="min-w-0">
            <Card class="gap-0 overflow-hidden p-0">
              <AdminCompanyNotes v-if="tab === 'notes'" :company-id="company.data.value.id" />
              <AdminCompanyNotices
                v-else-if="tab === 'notices'"
                :notices="company.data.value.notices"
              />
              <AdminCompanyChanges
                v-else-if="tab === 'changes'"
                :changes="company.data.value.changes"
              />
              <template v-else>
                <h3 class="text-foreground px-5 pt-5 pb-2 text-sm font-semibold">
                  {{ $t('admin.company.devices.tablet') }}
                </h3>
                <AdminCompanyDevices :company-id="company.data.value.id" />
                <h3 class="text-foreground border-t px-5 pt-5 pb-2 text-sm font-semibold">
                  {{ $t('admin.company.devices.web') }}
                </h3>
                <AdminCompanyWebDevices :company-id="company.data.value.id" />
              </template>
            </Card>
          </FolderTabs>
          <div class="grid gap-6 md:grid-cols-2 xl:grid-cols-1">
            <AdminCompanyProfile :company="company.data.value" />
            <AdminTrialForm :company="company.data.value" />
          </div>
        </div>
      </template>
    </QueryState>
  </div>
</template>
