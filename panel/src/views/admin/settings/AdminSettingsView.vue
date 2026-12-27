<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import BankSettingsForm from './components/BankSettingsForm.vue'
import PlanSettingsCard from './components/PlanSettingsCard.vue'

const { t } = useI18n()
const tabItems = computed(() => [
  { value: 'bank' as const, label: t('admin.settings.bankTab') },
  { value: 'plans' as const, label: t('admin.settings.plansTab') },
])
const tab = useQueryTab(['bank', 'plans'])

const billing = useQuery({ queryKey: ['billing', 'info'], queryFn: () => api.billing.info() })
const plans = useQuery({ queryKey: ['admin', 'plans'], queryFn: () => api.admin.plans() })
</script>

<template>
  <div class="max-w-5xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('admin.settings.title') }}
    </h1>

    <FolderTabs v-model="tab" :items="tabItems">
      <Card class="gap-0 overflow-hidden p-0">
        <QueryState
          skeleton="fields"
          v-if="tab === 'bank'"
          padded
          :pending="billing.isPending.value"
          :failed="billing.isError.value"
          :error-text="$t('admin.loadError')"
          @retry="billing.refetch()"
        >
          <BankSettingsForm v-if="billing.data.value" :billing="billing.data.value" />
        </QueryState>
        <QueryState
          skeleton="fields"
          v-else
          padded
          :pending="plans.isPending.value"
          :failed="plans.isError.value"
          :error-text="$t('admin.loadError')"
          @retry="plans.refetch()"
        >
          <div class="divide-y">
            <PlanSettingsCard
              v-for="plan in plans.data.value?.filter((p) => p.code !== 'free')"
              :key="plan.code"
              :plan="plan"
            />
          </div>
        </QueryState>
      </Card>
    </FolderTabs>
  </div>
</template>
