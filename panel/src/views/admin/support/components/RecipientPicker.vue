<script setup lang="ts">
import { Search, X } from 'lucide-vue-next'
import type { AccountState, AdminCompanyRow } from '@/types/api'
import { canReceive } from '@/lib/announcement'
import { foldTurkish } from '@/lib/cities'
import { Checkbox } from '@/components/ui/checkbox'

/** Firma seçimi: arama ve durum süzgeci yalnız listeyi daraltır, seçim durur. */
const props = defineProps<{ companies: AdminCompanyRow[]; mode: 'only' | 'except' }>()
const selected = defineModel<string[]>({ required: true })

const search = ref('')
const status = ref<AccountState | 'all'>('all')

const STATUSES = [
  { value: 'all', label: 'announcements.picker.statusAll' },
  { value: 'active', label: 'announcements.picker.statusActive' },
  { value: 'grace', label: 'announcements.picker.statusGrace' },
  { value: 'read_only', label: 'announcements.picker.statusReadOnly' },
] as const

const sorted = computed(() =>
  [...props.companies].sort((a, b) => a.name.localeCompare(b.name, 'tr')),
)
const listed = computed(() => {
  const query = foldTurkish(search.value.trim())
  return sorted.value.filter(
    (c) =>
      (status.value === 'all' || c.status === status.value) &&
      foldTurkish(`${c.name} ${c.city ?? ''}`).includes(query),
  )
})
const picked = computed(() => new Set(selected.value))
const chosen = computed(() => sorted.value.filter((c) => picked.value.has(c.id)))

function toggle(id: string, on: boolean): void {
  selected.value = on ? [...selected.value, id] : selected.value.filter((x) => x !== id)
}

function selectListed(): void {
  const ids = listed.value.filter(canReceive).map((c) => c.id)
  selected.value = [...new Set([...selected.value, ...ids])]
}
</script>

<template>
  <div class="min-w-0 space-y-3">
    <div v-if="chosen.length" class="space-y-1.5">
      <p class="text-foreground text-xs font-semibold">
        {{
          $t(
            mode === 'only'
              ? 'announcements.picker.selectedOnly'
              : 'announcements.picker.selectedExcept',
            { count: chosen.length },
          )
        }}
      </p>
      <ul class="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
        <li v-for="c in chosen" :key="c.id" class="max-w-full">
          <button
            type="button"
            class="bg-muted text-foreground focus-visible:ring-ring flex max-w-full items-center gap-1 rounded-full py-1 pr-2 pl-3 text-xs outline-none focus-visible:ring-2"
            :aria-label="$t('announcements.picker.remove', { name: c.name })"
            @click="toggle(c.id, false)"
          >
            <span class="min-w-0 truncate">{{ c.name }}</span>
            <X class="size-3.5 shrink-0" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </div>

    <div class="flex flex-col gap-2 sm:flex-row">
      <div class="relative min-w-0 flex-1">
        <Search
          class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          v-model="search"
          type="search"
          class="pl-9"
          :placeholder="$t('announcements.picker.search')"
          :aria-label="$t('announcements.picker.search')"
          @keydown.enter.prevent
        />
      </div>
      <Select v-model="status">
        <SelectTrigger class="w-full sm:w-44" :aria-label="$t('announcements.picker.status')">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="s in STATUSES" :key="s.value" :value="s.value">
            {{ $t(s.label) }}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>

    <div class="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" @click="selectListed">
        {{ $t('announcements.picker.selectListed') }}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        :disabled="!selected.length"
        @click="selected = []"
      >
        {{ $t('announcements.picker.clear') }}
      </Button>
    </div>

    <p v-if="!listed.length" class="text-muted-foreground rounded-lg border p-3 text-sm">
      {{ $t('announcements.picker.empty') }}
    </p>
    <ul v-else class="divide-border/60 max-h-56 divide-y overflow-y-auto rounded-lg border">
      <li v-for="c in listed" :key="c.id">
        <label class="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm">
          <Checkbox
            :model-value="picked.has(c.id)"
            :disabled="!canReceive(c) && !picked.has(c.id)"
            @update:model-value="(value) => toggle(c.id, value === true)"
          />
          <span class="min-w-0 flex-1">
            <span class="text-foreground block wrap-anywhere">{{ c.name }}</span>
            <span v-if="!canReceive(c)" class="text-muted-foreground block text-xs">
              {{ $t('announcements.picker.noOwner') }}
            </span>
          </span>
          <StatusBadge v-if="c.isTest" tone="neutral">
            {{ $t('announcements.picker.test') }}
          </StatusBadge>
        </label>
      </li>
    </ul>
  </div>
</template>
