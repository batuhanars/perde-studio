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
  <div class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('payments.title') }}</h1>

    <Card v-if="payments.isPending.value" class="gap-0 overflow-hidden p-0">
      <LoadingSkeleton variant="table" />
    </Card>

    <div v-else-if="payments.isError.value" class="space-y-3">
      <AlertMessage variant="error">{{ $t('payments.loadError') }}</AlertMessage>
      <Button variant="outline" @click="payments.refetch()">{{ $t('common.retry') }}</Button>
    </div>

    <EmptyState v-else-if="!payments.data.value?.length" :text="$t('payments.empty')" />

    <PaymentsTable v-else :notices="payments.data.value" :plan-names="planNames" />
  </div>
</template>
