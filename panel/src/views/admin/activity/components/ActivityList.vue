<script setup lang="ts">
import type { ActivityRow } from '@/types/logs'
import { formatDate, formatDateTime } from '@/lib/format'

defineProps<{ rows: ActivityRow[] }>()

const { t } = useI18n()

/** Düz Türkçe cümle: "#12 numaralı işi sildi". */
function sentence(row: ActivityRow): string {
  const text = t(`logs.sentence.${row.kind}`, {
    number: row.orderNumber ?? '?',
    days: row.detail.days ?? '?',
    date: formatDate(row.detail.new_ends_on),
  })
  if (row.kind === 'subscription_extended' && row.detail.type) {
    return `${text} (${t(`logs.changeType.${row.detail.type}`)})`
  }
  if (row.kind === 'sign_in' && row.detail.app_version) {
    return `${text} (${t('logs.version', { version: row.detail.app_version })})`
  }
  return text
}

function person(row: ActivityRow): string {
  if (row.actor === 'member') return row.memberName ?? '—'
  return t(`logs.actor.${row.actor}`)
}
</script>

<template>
  <Card class="gap-0 p-0">
    <ul class="divide-border divide-y">
      <li v-for="row in rows" :key="row.id" class="space-y-1 px-4 py-3">
        <p class="text-foreground text-sm font-medium break-words">{{ sentence(row) }}</p>
        <p class="text-muted-foreground text-xs break-words">
          <span class="tabular-nums">{{ formatDateTime(row.at) }}</span>
          · {{ row.companyName ?? '—' }} · {{ person(row) }}
          <template v-if="row.source">· {{ $t(`logs.source.${row.source}`) }}</template>
        </p>
      </li>
    </ul>
  </Card>
</template>
