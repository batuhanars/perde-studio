<script setup lang="ts">
import type { AccountStatus } from '@/types/api'
import { formatDate } from '@/lib/format'

defineProps<{ status: AccountStatus; days: number }>()
</script>

<template>
  <AlertMessage variant="warning">
    <p>
      {{
        days === 0
          ? $t('home.expiresToday', { date: formatDate(status.subscriptionEndsOn) })
          : $t('home.expiresSoon', { days, date: formatDate(status.subscriptionEndsOn) })
      }}
    </p>
    <RouterLink :to="{ name: 'packages' }" class="font-medium underline">
      {{ $t('home.seePackages') }}
    </RouterLink>
  </AlertMessage>
</template>
