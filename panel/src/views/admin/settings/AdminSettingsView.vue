<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import BankSettingsForm from './components/BankSettingsForm.vue'
import PlanSettingsCard from './components/PlanSettingsCard.vue'

const tab = ref<'bank' | 'plans'>('bank')

const billing = useQuery({ queryKey: ['billing', 'info'], queryFn: () => api.billing.info() })
const plans = useQuery({ queryKey: ['admin', 'plans'], queryFn: () => api.admin.plans() })
</script>

<template>
  <div class="mx-auto w-full max-w-4xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('admin.settings.title') }}
    </h1>

    <Tabs v-model="tab">
      <TabsList>
        <TabsTrigger value="bank">{{ $t('admin.settings.bankTab') }}</TabsTrigger>
        <TabsTrigger value="plans">{{ $t('admin.settings.plansTab') }}</TabsTrigger>
      </TabsList>

      <TabsContent value="bank" class="pt-4">
        <QueryState
          :pending="billing.isPending.value"
          :failed="billing.isError.value"
          :error-text="$t('admin.loadError')"
          @retry="billing.refetch()"
        >
          <BankSettingsForm v-if="billing.data.value" :billing="billing.data.value" />
        </QueryState>
      </TabsContent>

      <TabsContent value="plans" class="pt-4">
        <QueryState
          :pending="plans.isPending.value"
          :failed="plans.isError.value"
          :error-text="$t('admin.loadError')"
          @retry="plans.refetch()"
        >
          <div class="space-y-4">
            <PlanSettingsCard
              v-for="plan in plans.data.value?.filter((p) => p.code !== 'free')"
              :key="plan.code"
              :plan="plan"
            />
          </div>
        </QueryState>
      </TabsContent>
    </Tabs>
  </div>
</template>
