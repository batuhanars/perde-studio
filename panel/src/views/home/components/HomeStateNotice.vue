<script setup lang="ts">
import type { AccountStatus, AccountUsage } from '@/types/api'
import { remainingDays } from '@/lib/account'
import { formatDate } from '@/lib/format'

/** Deneme son bu kadar günde uyarı rengine geçer (ücretli abonelik şeridiyle aynı eşik). */
const TRIAL_WARNING_DAYS = 7

const props = defineProps<{ status: AccountStatus; usage: AccountUsage }>()

// Bitiş günü dahil kalan gün: kayıt günü 30 gün kaldı görünür.
const remaining = computed(() => remainingDays(props.status))
const trialVariant = computed(() => (remaining.value <= TRIAL_WARNING_DAYS ? 'warning' : 'info'))
</script>

<template>
  <AlertMessage v-if="usage.status === 'read_only'" variant="error">
    <p>{{ $t('home.readOnly') }}</p>
    <RouterLink :to="{ name: 'packages' }" class="font-medium underline">
      {{ $t('home.seePackages') }}
    </RouterLink>
  </AlertMessage>

  <AlertMessage v-else-if="usage.status === 'grace'" variant="warning">
    <p>
      {{
        $t('home.grace', {
          date: formatDate(usage.subscriptionEndsOn),
          readOnlyFrom: formatDate(usage.readOnlyFrom),
        })
      }}
    </p>
    <RouterLink :to="{ name: 'packages' }" class="font-medium underline">
      {{ $t('home.seePackages') }}
    </RouterLink>
  </AlertMessage>

  <AlertMessage v-else-if="usage.planCode === 'trial'" :variant="trialVariant">
    <p>
      {{ $t('home.trial', { days: remaining, date: formatDate(usage.subscriptionEndsOn) }) }}
    </p>
    <RouterLink :to="{ name: 'packages' }" class="font-medium underline">
      {{ $t('home.seePackages') }}
    </RouterLink>
  </AlertMessage>
</template>
