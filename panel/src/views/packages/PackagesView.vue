<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import PackageCard from './components/PackageCard.vue'

const route = useRoute()
const { usage } = storeToRefs(useAuthStore())

const welcome = computed(() => route.query.welcome === '1')
const {
  data: plans,
  isPending,
  isError,
  refetch,
} = useQuery({
  queryKey: ['plans', 'list'],
  queryFn: () => api.plans.list(),
})

const sortedPlans = computed(() => [...(plans.value ?? [])].sort((a, b) => a.sort - b.sort))
</script>

<template>
  <div class="mx-auto w-full max-w-5xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('packages.title') }}</h1>

    <AlertMessage v-if="welcome" variant="success">{{ $t('packages.welcome') }}</AlertMessage>

    <p v-if="isPending" class="text-muted-foreground text-sm">{{ $t('common.loading') }}</p>

    <div v-else-if="isError" class="space-y-3">
      <AlertMessage variant="error">{{ $t('packages.loadError') }}</AlertMessage>
      <Button variant="outline" @click="refetch()">{{ $t('common.retry') }}</Button>
    </div>

    <div v-else class="grid gap-4 md:grid-cols-3">
      <PackageCard
        v-for="plan in sortedPlans"
        :key="plan.code"
        :plan="plan"
        :current="usage?.planCode === 'free' && plan.code === 'free'"
      />
    </div>
  </div>
</template>
