<script setup lang="ts">
import type { AccountStatus, AccountUsage } from '@/types/api'
import { daysLeft } from '@/lib/account'
import { formatDate } from '@/lib/format'
import HomeExpiryNotice from './HomeExpiryNotice.vue'
import HomeStateNotice from './HomeStateNotice.vue'

const EXPIRY_WARNING_DAYS = 7

const isFirstHundred = useFirstHundred()

const props = defineProps<{ status: AccountStatus; usage: AccountUsage | null }>()

// Abonelik kartı ve süre şeridi yalnız ücretli, süresi dolmamış hesapta.
const paid = computed(
  () => props.usage !== null && props.usage.status === 'active' && props.usage.planCode !== 'trial',
)
const days = computed(() => daysLeft(props.status))
// Süresiz pilot hesap (2099) doğal olarak eşiğin dışında kalır.
const expiring = computed(() => paid.value && days.value >= 0 && days.value <= EXPIRY_WARNING_DAYS)
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0 space-y-1">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 class="text-foreground min-w-0 text-2xl font-bold tracking-tight break-words">
            {{ status.companyName }}
          </h1>
          <FirstHundredBadge v-if="isFirstHundred" :data-tip="$t('firstHundred.tip')" />
        </div>
        <p v-if="paid" class="text-muted-foreground text-sm">
          {{ $t('home.subscriptionEnds') }}: {{ formatDate(status.subscriptionEndsOn) }}
        </p>
      </div>
      <!-- Sayfanın tarih aralığı. -->
      <slot />
    </div>

    <HomeExpiryNotice v-if="expiring" :status="status" :days="days" />

    <HomeStateNotice v-if="usage" :status="status" :usage="usage" />
  </section>
</template>
