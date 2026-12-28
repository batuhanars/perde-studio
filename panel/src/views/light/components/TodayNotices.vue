<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import HomeExpiryNotice from '@/views/home/components/HomeExpiryNotice.vue'
import HomeInactiveBanner from '@/views/home/components/HomeInactiveBanner.vue'
import HomeStateNotice from '@/views/home/components/HomeStateNotice.vue'

/** Ana sayfadaki uyarılar (aynı bileşenler) + bekleyen ödeme ve ilk müşteriye kadar başlangıç adımları. */
const auth = useAuthStore()
const { status, usage, statusState } = storeToRefs(auth)
const { t } = useI18n()
const { current: deletion } = useAccountDeletion()
const { days, expiring } = useExpiryNotice(status, usage)
const showSteps = useWelcomeSteps()

const { pending } = usePayments()
const plans = useQuery({ queryKey: ['plans', 'list'], queryFn: () => api.plans.list() })
const planName = computed(
  () => plans.data.value?.find((p) => p.code === pending.value?.planCode)?.name ?? '',
)
</script>

<template>
  <div class="space-y-3 empty:hidden">
    <HomeInactiveBanner v-if="status && !status.active" />
    <DeletionPendingNotice v-if="deletion.data.value" :request="deletion.data.value" />

    <LoadingSkeleton v-if="statusState === 'loading'" variant="card" />
    <div v-else-if="statusState === 'error'" class="space-y-3">
      <AlertMessage variant="error">{{ t('home.statusError') }}</AlertMessage>
      <Button variant="outline" class="h-11" @click="auth.loadStatus()">
        {{ t('common.retry') }}
      </Button>
    </div>
    <p v-else-if="statusState === 'ready' && !status" class="text-muted-foreground text-sm">
      {{ t('home.noCompany') }}
    </p>

    <HomeExpiryNotice v-if="status && expiring" :status="status" :days="days" />
    <HomeStateNotice v-if="status && usage" :status="status" :usage="usage" />
    <PendingPaymentNotice v-if="pending" :notice="pending" :plan-name="planName" />
    <WelcomeSteps v-if="showSteps" :title="t('welcomeSteps.homeTitle')" />
  </div>
</template>
