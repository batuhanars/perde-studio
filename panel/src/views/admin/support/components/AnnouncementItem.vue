<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
import type { Announcement } from '@/types/support'
import { useAnnouncementRecipients } from '@/composables/useSupport'
import { possessive } from '@/lib/announcement'
import { formatDateTime } from '@/lib/format'

/** Geçmiş satırı: alıcı özeti ve okuyan sayısı; sayıya basınca firma listesi açılır. */
const props = defineProps<{ item: Announcement; busy: boolean }>()
defineEmits<{ reuse: []; retract: [] }>()

const { t } = useI18n()
const expanded = ref(false)
const recipients = useAnnouncementRecipients(
  computed(() => (expanded.value ? props.item.id : null)),
)

const NAMES_SHOWN = 3

const audienceText = computed(() => {
  const { audience, companyNames } = props.item
  if (audience === 'all') return t('announcements.historyItem.all')
  if (audience === 'test') return t('announcements.historyItem.test')
  const names = companyNames ?? []
  if (!names.length) return t(`announcements.historyItem.${audience}Unknown`)
  const first = names.slice(0, NAMES_SHOWN).join(', ')
  const rest = names.length - NAMES_SHOWN
  const listed =
    rest > 0 ? t('announcements.historyItem.andMore', { names: first, count: rest }) : first
  return t(`announcements.historyItem.${audience}`, { names: listed })
})

const readText = computed(() => {
  const { readCount, companyCount } = props.item
  if (readCount === null) {
    return t('announcements.historyItem.readUnknown', { total: companyCount })
  }
  if (readCount === 0) return t('announcements.historyItem.readNone', { total: companyCount })
  return t('announcements.historyItem.read', { total: companyCount, read: possessive(readCount) })
})
</script>

<template>
  <li class="space-y-2 px-5 py-4">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <p class="text-foreground flex min-w-0 flex-wrap items-center gap-2 font-medium">
        <span class="min-w-0 wrap-anywhere">{{ item.title }}</span>
        <StatusBadge v-if="item.audience === 'test'" tone="info">
          {{ $t('announcements.historyItem.testBadge') }}
        </StatusBadge>
      </p>
      <div class="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" @click="$emit('reuse')">
          {{ $t('announcements.reuse') }}
        </Button>
        <Button variant="outline" size="sm" :disabled="busy" @click="$emit('retract')">
          {{ $t('announcements.retract') }}
        </Button>
      </div>
    </div>
    <p class="text-foreground max-w-3xl text-sm wrap-anywhere whitespace-pre-wrap">
      {{ item.body }}
    </p>
    <p class="text-muted-foreground text-xs wrap-anywhere">
      {{ formatDateTime(item.createdAt) }} · {{ audienceText }}
    </p>
    <button
      v-if="item.readCount !== null"
      type="button"
      class="text-primary focus-visible:ring-ring flex min-h-8 items-center gap-1 rounded-xs text-sm font-medium outline-none focus-visible:ring-2"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ readText }}
      <ChevronDown class="size-4" :class="expanded && 'rotate-180'" aria-hidden="true" />
    </button>
    <p v-else class="text-muted-foreground text-xs">{{ readText }}</p>

    <QueryState
      v-if="expanded"
      skeleton="rows"
      :pending="recipients.isPending.value"
      :failed="recipients.isError.value && !recipients.data.value"
      :error-text="$t('announcements.historyItem.recipientsError')"
      @retry="recipients.refetch()"
    >
      <ul class="divide-border/60 max-h-72 max-w-xl divide-y overflow-y-auto rounded-lg border">
        <li
          v-for="r in recipients.data.value"
          :key="r.companyId"
          class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 text-sm"
        >
          <RouterLink
            :to="{ name: 'admin-company', params: { id: r.companyId } }"
            class="text-foreground min-w-0 font-medium wrap-anywhere underline"
          >
            {{ r.companyName ?? '—' }}
          </RouterLink>
          <span class="text-muted-foreground text-xs">
            <template v-if="r.read">
              {{ $t('announcements.historyItem.readLabel') }} · {{ formatDateTime(r.readAt!) }}
            </template>
            <template v-else>{{ $t('announcements.historyItem.unreadLabel') }}</template>
          </span>
        </li>
      </ul>
    </QueryState>
  </li>
</template>
