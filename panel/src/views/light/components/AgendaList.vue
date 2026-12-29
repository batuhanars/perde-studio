<script setup lang="ts">
import { Phone } from 'lucide-vue-next'
import type { AgendaRow } from './agendaRow'

/** Takvim kayıtlarının koyu listesi: saat, tür ve konu; müşterilide ara düğmesi, yapılanlar soluk. */
defineProps<{ rows: readonly AgendaRow[] }>()
defineEmits<{ open: [entryId: string] }>()
const { t } = useI18n()
</script>

<template>
  <ul class="light-agenda">
    <li v-for="row in rows" :key="row.entry.id" class="flex items-center gap-2">
      <button
        type="button"
        class="flex min-h-17 min-w-0 flex-1 items-center py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-white/60"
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
            <span v-if="row.done" class="block text-sm text-white/75">{{
              t('calendar.done')
            }}</span>
            <span v-else-if="row.customer?.address" class="block truncate text-sm text-white/75">
              {{ row.customer.address }}
            </span>
          </span>
        </span>
      </button>
      <Button
        v-if="row.customer?.phone"
        as-child
        variant="ghost"
        class="size-11 shrink-0 rounded-lg bg-white/10 text-white hover:bg-white/20 hover:text-white"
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
