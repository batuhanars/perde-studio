<script setup lang="ts">
import { ACTIVITY_KINDS, ACTIVITY_SOURCES, ERROR_SOURCES, type LogFilter } from '@/types/logs'

const props = defineProps<{
  tab: 'activity' | 'errors'
  filter: LogFilter
  companies: { id: string; name: string }[]
  errorKinds: string[]
}>()
const emit = defineEmits<{ change: [patch: Record<string, string | undefined>] }>()

/** Seçim listesi boş değer taşıyamaz. */
const ALL = 'all'
const { t } = useI18n()

function select(key: 'company' | 'type' | 'source', current: () => string | null) {
  return computed({
    get: () => current() ?? ALL,
    set: (value: string) => emit('change', { [key]: value === ALL ? undefined : value }),
  })
}
const company = select('company', () => props.filter.companyId)
const kind = select('type', () => props.filter.kind)
const source = select('source', () => props.filter.source)

const kinds = computed(() =>
  props.tab === 'errors'
    ? props.errorKinds.map((value) => ({ value, label: value }))
    : ACTIVITY_KINDS.map((value) => ({ value, label: t(`logs.kind.${value}`) })),
)
const sources = computed(() => (props.tab === 'errors' ? ERROR_SOURCES : ACTIVITY_SOURCES))

const day = (key: 'from' | 'to', event: Event) =>
  emit('change', { [key]: (event.target as HTMLInputElement).value || undefined })
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
    <div class="space-y-1.5">
      <Label for="log-company">{{ $t('logs.filter.company') }}</Label>
      <Select v-model="company">
        <SelectTrigger id="log-company" class="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{{ $t('logs.filter.all') }}</SelectItem>
          <SelectItem v-for="c in companies" :key="c.id" :value="c.id">{{ c.name }}</SelectItem>
        </SelectContent>
      </Select>
    </div>
    <div class="space-y-1.5">
      <Label for="log-type">{{ $t('logs.filter.type') }}</Label>
      <Select v-model="kind">
        <SelectTrigger id="log-type" class="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{{ $t('logs.filter.all') }}</SelectItem>
          <SelectItem v-for="k in kinds" :key="k.value" :value="k.value">{{ k.label }}</SelectItem>
        </SelectContent>
      </Select>
    </div>
    <div class="space-y-1.5">
      <Label for="log-source">{{ $t('logs.filter.source') }}</Label>
      <Select v-model="source">
        <SelectTrigger id="log-source" class="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{{ $t('logs.filter.all') }}</SelectItem>
          <SelectItem v-for="s in sources" :key="s" :value="s">
            {{ $t(`logs.source.${s}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
    <div class="space-y-1.5">
      <Label for="log-from">{{ $t('logs.filter.from') }}</Label>
      <Input
        id="log-from"
        type="date"
        :model-value="filter.from ?? ''"
        @change="day('from', $event)"
      />
    </div>
    <div class="space-y-1.5">
      <Label for="log-to">{{ $t('logs.filter.to') }}</Label>
      <Input id="log-to" type="date" :model-value="filter.to ?? ''" @change="day('to', $event)" />
    </div>
  </div>
</template>
