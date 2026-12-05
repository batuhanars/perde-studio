<script setup lang="ts">
import type { AccountStatus, AccountUsage } from '@/types/api'
import { ROLE_LABEL_KEYS } from '@/lib/account'
import { formatDate } from '@/lib/format'
import HomeFreePlanNotice from './HomeFreePlanNotice.vue'

defineProps<{ status: AccountStatus; usage: AccountUsage | null }>()
</script>

<template>
  <section class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight break-words">
      {{ status.companyName }}
    </h1>

    <HomeFreePlanNotice v-if="usage?.planCode === 'free'" :usage="usage" />

    <dl :class="['grid gap-4', usage?.planCode === 'paid' ? 'sm:grid-cols-3' : 'sm:grid-cols-2']">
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
      <Card v-if="usage?.planCode === 'paid'" class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('home.subscriptionEnds') }}</dt>
        <dd class="text-foreground text-base font-semibold">
          {{ formatDate(status.subscriptionEndsOn) }}
        </dd>
      </Card>
    </dl>
  </section>
</template>
