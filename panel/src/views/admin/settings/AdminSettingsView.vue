<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import PlanSettingsCard from './components/PlanSettingsCard.vue'

const plans = useQuery({ queryKey: ['admin', 'plans'], queryFn: () => api.admin.plans() })
</script>

<template>
  <div class="max-w-5xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('admin.settings.title') }}
    </h1>

    <section class="space-y-3">
      <h2 class="text-foreground text-base font-semibold">{{ $t('admin.settings.plansTitle') }}</h2>
      <Card class="gap-0 overflow-hidden p-0">
        <QueryState
          skeleton="fields"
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
    </section>
  </div>
</template>
