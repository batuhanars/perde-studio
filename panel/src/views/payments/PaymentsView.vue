<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import PaymentsTable from './components/PaymentsTable.vue'

const { payments } = usePayments()
const { data: plans } = useQuery({
  queryKey: ['plans', 'list'],
  queryFn: () => api.plans.list(),
})

const planNames = computed(() => new Map((plans.value ?? []).map((p) => [p.code, p.name])))
</script>

<template>
  <div class="mx-auto w-full max-w-4xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('payments.title') }}</h1>

    <p v-if="payments.isPending.value" class="text-muted-foreground text-sm">
      {{ $t('common.loading') }}
    </p>

    <div v-else-if="payments.isError.value" class="space-y-3">
      <AlertMessage variant="error">{{ $t('payments.loadError') }}</AlertMessage>
      <Button variant="outline" @click="payments.refetch()">{{ $t('common.retry') }}</Button>
    </div>

    <p v-else-if="!payments.data.value?.length" class="text-muted-foreground text-sm">
      {{ $t('payments.empty') }}
    </p>

    <PaymentsTable v-else :notices="payments.data.value" :plan-names="planNames" />
  </div>
</template>
