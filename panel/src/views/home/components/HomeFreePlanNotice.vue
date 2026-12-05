<script setup lang="ts">
import type { AccountUsage } from '@/types/api'

defineProps<{ usage: AccountUsage }>()
</script>

<template>
  <AlertMessage variant="info">
    <p>
      {{
        $t('home.freePlan', {
          used: usage.ordersCreated,
          limit: usage.orderLimit ?? '∞',
        })
      }}
    </p>
    <RouterLink :to="{ name: 'packages' }" class="font-medium underline">
      {{ $t('home.seePackages') }}
    </RouterLink>
  </AlertMessage>
</template>
