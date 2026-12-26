<script setup lang="ts">
import { ENDING_SOON_DAYS } from '@/lib/adminOverview'
import { daysBetween, istanbulToday } from '@/lib/dates'
import { formatDate } from '@/lib/format'

/** Abonelik bitişi + kalan gün. Yaklaşan bitiş kehribar, geçmiş bitiş kırmızı; uzak bitişte yalnız tarih. */
const props = defineProps<{ endsOn: string }>()

const left = computed(() => daysBetween(istanbulToday(), props.endsOn))
</script>

<template>
  <span class="block whitespace-nowrap">
    <span class="block">{{ formatDate(endsOn) }}</span>
    <span v-if="left < 0" class="text-alert-error block text-xs font-semibold">
      {{ $t('admin.ends.past', { days: -left }) }}
    </span>
    <!-- Bitiş günü dahil: firmanın kendi ekranındaki sayıyla aynı. -->
    <span
      v-else-if="left <= ENDING_SOON_DAYS"
      class="text-alert-warning block text-xs font-semibold"
    >
      {{ $t('admin.ends.left', { days: left + 1 }) }}
    </span>
  </span>
</template>
