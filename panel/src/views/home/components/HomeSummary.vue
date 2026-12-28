<script setup lang="ts">
import type { AccountStatus, AccountUsage } from '@/types/api'
import { formatDate } from '@/lib/format'
import HomeExpiryNotice from './HomeExpiryNotice.vue'
import HomeStateNotice from './HomeStateNotice.vue'

const isFirstHundred = useFirstHundred()

const props = defineProps<{ status: AccountStatus; usage: AccountUsage | null }>()

const { paid, days, expiring } = useExpiryNotice(
  () => props.status,
  () => props.usage,
)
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
