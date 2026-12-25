<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import { formatMoney } from '@/lib/format'
import PayBankInfo from './components/PayBankInfo.vue'
import PayForm from './components/PayForm.vue'

const route = useRoute()
const router = useRouter()
const { pending, billing, billingReady, payments } = usePayments()

const plansQuery = useQuery({ queryKey: ['plans', 'list'], queryFn: () => api.plans.list() })

const plan = computed(() => plansQuery.data.value?.find((p) => p.code === route.params.code))

// Bilinmeyen ya da ücretsiz paket için ödeme sayfası yok.
watch(
  () => [plansQuery.isSuccess.value, plan.value] as const,
  ([loaded, found]) => {
    if (loaded && (!found || found.priceTry <= 0)) void router.replace({ name: 'packages' })
  },
  { immediate: true },
)

const loading = computed(
  () => plansQuery.isPending.value || billing.isPending.value || payments.isPending.value,
)
const loadFailed = computed(
  () => plansQuery.isError.value || billing.isError.value || payments.isError.value,
)

function retry(): void {
  void plansQuery.refetch()
  void billing.refetch()
  void payments.refetch()
}
</script>

<template>
  <!-- Ödeme formu: okunur genişlikte kalır. -->
  <div class="max-w-2xl space-y-6">
    <RouterLink :to="{ name: 'packages' }" class="text-muted-foreground text-sm hover:underline">
      {{ $t('packages.pay.back') }}
    </RouterLink>

    <p v-if="loading" class="text-muted-foreground text-sm">{{ $t('common.loading') }}</p>

    <div v-else-if="loadFailed" class="space-y-3">
      <AlertMessage variant="error">{{ $t('packages.pay.loadError') }}</AlertMessage>
      <Button variant="outline" @click="retry">{{ $t('common.retry') }}</Button>
    </div>

    <template v-else-if="plan && billing.data.value">
      <h1 class="text-foreground text-2xl font-bold tracking-tight break-words">
        {{ $t('packages.pay.title', { plan: plan.name }) }}
      </h1>

      <PendingPaymentNotice v-if="pending" :notice="pending" :plan-name="plan.name" cancellable />

      <div v-else-if="!billingReady" class="space-y-3">
        <AlertMessage variant="info">{{ $t('packages.contactForPaymentHint') }}</AlertMessage>
        <Button as-child>
          <RouterLink :to="{ name: 'support', query: { new: '1', plan: plan.code } }">
            {{ $t('packages.contactForPayment') }}
          </RouterLink>
        </Button>
      </div>

      <template v-else>
        <PayBankInfo :billing="billing.data.value" :amount-label="formatMoney(plan.priceTry)" />
        <AlertMessage variant="info">{{ $t('packages.pay.warning') }}</AlertMessage>
        <PayForm :plan="plan" />
      </template>
    </template>
  </div>
</template>
