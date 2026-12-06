<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import { daysLeft } from '@/lib/account'
import PackageCard, { type SelectState } from './components/PackageCard.vue'
import PackageSubscriptionInfo from './components/PackageSubscriptionInfo.vue'

const route = useRoute()
const { usage } = storeToRefs(useAuthStore())
const { pending, billing, billingReady } = usePayments()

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

const { status } = storeToRefs(useAuthStore())

// Deneme sürüyor: ücretli kartlarda "kalan süre korunur" notu, deneme kartında kalan gün.
const trialActive = computed(
  () => usage.value?.planCode === 'trial' && usage.value.status === 'active',
)
const trialInfo = computed(() =>
  trialActive.value && usage.value && status.value
    ? { days: daysLeft(status.value) + 1, endsOn: usage.value.subscriptionEndsOn }
    : null,
)

// Deneme kartı yalnız deneme sürerken çizilir.
const sortedPlans = computed(() =>
  [...(plans.value ?? [])]
    .filter((p) => p.code !== 'trial' || trialActive.value)
    .sort((a, b) => a.sort - b.sort),
)
const pendingPlanName = computed(
  () => sortedPlans.value.find((p) => p.code === pending.value?.planCode)?.name ?? '',
)

const selectState = computed<SelectState>(() => {
  if (pending.value) return 'pending'
  // Banka bilgisi yüklenene kadar düğme kapalı kalır.
  return billing.isSuccess.value && billingReady.value ? 'ready' : 'no-billing'
})
</script>

<template>
  <div class="mx-auto w-full max-w-5xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('packages.title') }}</h1>

    <AlertMessage v-if="welcome" variant="success">{{ $t('packages.welcome') }}</AlertMessage>

    <PendingPaymentNotice v-if="pending" :notice="pending" :plan-name="pendingPlanName" />

    <PackageSubscriptionInfo v-if="usage" :usage="usage" />

    <p v-if="isPending" class="text-muted-foreground text-sm">{{ $t('common.loading') }}</p>

    <div v-else-if="isError" class="space-y-3">
      <AlertMessage variant="error">{{ $t('packages.loadError') }}</AlertMessage>
      <Button variant="outline" @click="refetch()">{{ $t('common.retry') }}</Button>
    </div>

    <div
      v-else
      :class="['grid gap-4', sortedPlans.length > 2 ? 'md:grid-cols-3' : 'md:grid-cols-2']"
    >
      <PackageCard
        v-for="plan in sortedPlans"
        :key="plan.code"
        :plan="plan"
        :current="plan.code === 'trial' ? trialActive : usage?.planCode === plan.code"
        :trial="plan.code === 'trial' ? trialInfo : undefined"
        :keep-trial-note="trialActive && plan.code !== 'trial'"
        :select-state="selectState"
      />
    </div>
  </div>
</template>
