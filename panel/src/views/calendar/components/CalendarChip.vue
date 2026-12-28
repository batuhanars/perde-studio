<script setup lang="ts">
import type { CalendarEntry } from '@shared/domain/calendarEntry'
import type { CalendarItem } from '../calendarItems'

const props = defineProps<{ item: CalendarItem }>()
const emit = defineEmits<{ open: [entry: CalendarEntry] }>()

const link = computed(() => {
  const { target } = props.item
  if (target.kind === 'order') return { name: 'order', params: { id: target.id } }
  return target.kind === 'supply' ? { name: 'supply' } : null
})

function openEntry(): void {
  if (props.item.target.kind === 'entry') emit('open', props.item.target.entry)
}
</script>

<template>
  <component
    :is="link ? 'RouterLink' : 'button'"
    v-bind="link ? { to: link } : { type: 'button' }"
    class="focus-visible:ring-ring flex w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-xs font-medium outline-none hover:underline focus-visible:ring-2 pointer-coarse:min-h-8"
    :class="[item.tone, item.done && 'opacity-60']"
    :data-tip="item.label"
    :aria-label="item.label"
    @click.stop="openEntry"
  >
    <component :is="item.icon" class="size-3 shrink-0" aria-hidden="true" />
    <span class="truncate" :class="item.done && 'line-through'">{{ item.text }}</span>
  </component>
</template>
