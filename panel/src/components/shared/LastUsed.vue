<script setup lang="ts">
import { IDLE_DAYS, daysSince } from '@/lib/companyUsage'
import { istanbulToday } from '@/lib/dates'

/** Son kullanım: bugün / dün / N gün önce / hiç. Uzun süredir girmeyen kehribar. */
const props = defineProps<{ at: string | null | undefined }>()

const { t } = useI18n()
const days = computed(() => daysSince(props.at, istanbulToday()))
const text = computed(() => {
  if (days.value === null) return t('admin.usage.never')
  if (days.value === 0) return t('admin.usage.today')
  if (days.value === 1) return t('admin.usage.yesterday')
  return t('admin.usage.daysAgo', { days: days.value })
})
</script>

<template>
  <span :class="(days === null || days >= IDLE_DAYS) && 'text-alert-warning font-semibold'">
    {{ text }}
  </span>
</template>
