<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import type { AccountStatus } from '@/types/api'
import { daysLeft, remainingDays } from '@/lib/account'
import {
  planAction,
  planLabelKey,
  recentPayments,
  showsExpiry,
  subscriptionTone,
} from '@/lib/accountCard'
import { api } from '@/lib/api'
import { formatDate, formatMoney } from '@/lib/format'

/** Abonelik kartı: paket, bitiş, kalan gün (sunucu saati), paket düğmesi ve son ödemeler. */
const props = defineProps<{ status: AccountStatus }>()

const auth = useAuthStore()
const { usage } = storeToRefs(auth)
const { payments, pending, billing } = usePayments()
const plans = useQuery({ queryKey: ['plans', 'list'], queryFn: () => api.plans.list() })

const planNames = computed(() => new Map((plans.data.value ?? []).map((p) => [p.code, p.name])))
// `days` uyarı eşiği için (0 = bitiş günü), `remaining` ekranda yazılan sayı.
const days = computed(() => daysLeft(props.status))
const remaining = computed(() => remainingDays(props.status))
const expiryShown = computed(
  () => usage.value !== null && showsExpiry(usage.value.planCode, remaining.value),
)
const tone = computed(() =>
  usage.value ? subscriptionTone(days.value, usage.value.status) : 'calm',
)
const toneClass = computed(
  () =>
    ({
      calm: '',
      warning: 'border-alert-warning-border',
      error: 'border-alert-error-border',
    })[tone.value],
)
const recent = computed(() => recentPayments(payments.data.value ?? []))

const retrying = ref(false)
async function retry(): Promise<void> {
  retrying.value = true
  await auth.reloadUsage()
  retrying.value = false
}
</script>

<template>
  <Card :class="['gap-4 p-5', toneClass]">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
        {{ $t('accountPage.subscription.title') }}
      </h2>
      <FirstHundredBadge
        v-if="billing.data.value?.isFirstHundred"
        :data-tip="$t('firstHundred.tip')"
      />
    </div>

    <div v-if="!usage" class="space-y-2">
      <p class="text-sm">{{ $t('accountPage.subscription.unavailable') }}</p>
      <Button variant="outline" :disabled="retrying" @click="retry">{{
        $t('common.retry')
      }}</Button>
    </div>

    <template v-else>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="space-y-1">
          <p class="text-foreground text-xl font-bold">{{ $t(planLabelKey(usage.planCode)) }}</p>
          <p v-if="expiryShown" class="text-muted-foreground text-sm">
            {{
              $t('accountPage.subscription.endsOn', {
                date: formatDate(usage.subscriptionEndsOn),
              })
            }}
          </p>
          <p v-if="expiryShown && remaining > 0" class="text-foreground text-sm font-semibold">
            {{ $t('accountPage.subscription.daysLeft', { count: remaining }) }}
          </p>
        </div>
        <Button v-if="!pending" :variant="tone === 'calm' ? 'outline' : 'default'" as-child>
          <RouterLink :to="{ name: 'packages' }">
            {{ $t(`accountPage.subscription.${planAction(usage.planCode, usage.status)}`) }}
          </RouterLink>
        </Button>
      </div>

      <p v-if="usage.status === 'read_only'" class="text-sm">{{ $t('home.readOnly') }}</p>
      <p v-else-if="usage.status === 'grace'" class="text-sm">
        {{
          $t('home.grace', {
            date: formatDate(usage.subscriptionEndsOn),
            readOnlyFrom: formatDate(usage.readOnlyFrom),
          })
        }}
      </p>
    </template>

    <PendingPaymentNotice
      v-if="pending"
      :notice="pending"
      :plan-name="planNames.get(pending.planCode) ?? pending.planCode"
    />

    <div class="space-y-2 border-t pt-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-foreground text-sm font-semibold">
          {{ $t('accountPage.subscription.recent') }}
        </h3>
        <RouterLink :to="{ name: 'payments' }" class="text-primary text-sm hover:underline">
          {{ $t('accountPage.subscription.seeAll') }}
        </RouterLink>
      </div>
      <div v-if="payments.isPending.value" class="space-y-3">
        <Skeleton v-for="i in 3" :key="i" class="h-5" />
      </div>
      <p v-else-if="payments.isError.value" class="text-muted-foreground text-sm">
        {{ $t('payments.loadError') }}
      </p>
      <p v-else-if="recent.length === 0" class="text-muted-foreground text-sm">
        {{ $t('accountPage.subscription.noPayments') }}
      </p>
      <ul v-else class="divide-y">
        <li
          v-for="notice in recent"
          :key="notice.id"
          class="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm"
        >
          <span class="tabular-nums">{{ formatDate(notice.createdAt) }}</span>
          <span class="mr-auto">{{ planNames.get(notice.planCode) ?? notice.planCode }}</span>
          <span class="font-medium tabular-nums">{{ formatMoney(notice.amountTry) }}</span>
          <PaymentStatusBadge :status="notice.status" />
        </li>
      </ul>
    </div>
  </Card>
</template>
