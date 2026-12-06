<script setup lang="ts">
import type { AccountStatus, AccountUsage } from '@/types/api'
import { ROLE_LABEL_KEYS, daysLeft } from '@/lib/account'
import { formatDate } from '@/lib/format'
import HomeExpiryNotice from './HomeExpiryNotice.vue'
import HomeStateNotice from './HomeStateNotice.vue'

const EXPIRY_WARNING_DAYS = 7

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
  <section class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight break-words">
      {{ status.companyName }}
    </h1>

    <HomeExpiryNotice v-if="expiring" :status="status" :days="days" />

    <HomeStateNotice v-if="usage" :status="status" :usage="usage" />

    <dl :class="['grid gap-4', paid ? 'sm:grid-cols-3' : 'sm:grid-cols-2']">
      <Card class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('home.person') }}</dt>
        <dd class="text-foreground text-base font-semibold break-words">{{ status.fullName }}</dd>
      </Card>
      <Card class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('home.role') }}</dt>
        <dd class="text-foreground text-base font-semibold">
          {{ $t(ROLE_LABEL_KEYS[status.role]) }}
        </dd>
      </Card>
      <Card v-if="paid" class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('home.subscriptionEnds') }}</dt>
        <dd class="text-foreground text-base font-semibold">
          {{ formatDate(status.subscriptionEndsOn) }}
        </dd>
      </Card>
    </dl>
  </section>
</template>
