<script setup lang="ts">
import { Phone } from 'lucide-vue-next'
import type { AgendaRow } from './agendaRow'

/** Takvim kayıtlarının listesi (uygulamadaki gibi düz zemin, çizgiyle ayrık): saat, tür ve konu; müşterilide ara düğmesi, yapılanlar soluk. */
defineProps<{ rows: readonly AgendaRow[] }>()
defineEmits<{ open: [entryId: string] }>()
const { t } = useI18n()
</script>

<template>
  <ul class="light-agenda">
    <li v-for="row in rows" :key="row.entry.id" class="flex min-h-16 items-center gap-2">
      <button
        type="button"
        class="focus-visible:ring-ring flex min-h-17 min-w-0 flex-1 items-center rounded-lg py-2 text-left outline-none focus-visible:ring-3"
        @click="$emit('open', row.entry.id)"
      >
        <span class="flex min-w-0 flex-1 items-center gap-3" :class="row.done && 'opacity-60'">
          <span class="w-15 shrink-0 text-xl font-bold tabular-nums">
            {{ row.entry.time ?? '—' }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-semibold break-words">
              {{ t(`calendar.type.${row.entry.kind}`) }} · {{ row.subject }}
            </span>
            <span v-if="row.done" class="text-muted-foreground block text-sm">{{
              t('calendar.done')
            }}</span>
            <span
              v-else-if="row.customer?.address"
              class="text-muted-foreground block truncate text-sm"
            >
              {{ row.customer.address }}
            </span>
          </span>
        </span>
      </button>
      <Button
        v-if="row.customer?.phone"
        as-child
        variant="outline"
        class="text-primary size-11 shrink-0 rounded-xl"
      >
        <a
          :href="`tel:${row.customer.phone}`"
          :aria-label="t('light.contact.callName', { name: row.customer.name })"
        >
          <Phone aria-hidden="true" />
        </a>
      </Button>
    </li>
  </ul>
</template>
