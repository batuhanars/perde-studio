<script setup lang="ts">
import type { QuickField } from '@shared/domain/quickMeasure'

/** Ölçü tuş takımı: sayı, Sonraki, Boş geç ve alana göre değişen son tuş. Ölçü bitince pencere işleri. */
const props = defineProps<{
  title: string
  field: QuickField
  /** Etkin parça silinebilir bir duvar mı ("Duvar yok"). */
  canDropWall: boolean
  canCopyLeft: boolean
}>()
const emit = defineEmits<{
  key: [key: string]
  next: []
  skip: []
  dropWall: []
  sameAsLeft: []
  close: []
  note: []
  copy: []
  addWindow: []
}>()
const { t } = useI18n()

interface Key {
  id: string
  label: string
  press: () => void
  text?: boolean
  primary?: boolean
}
const digit = (id: string): Key => ({ id, label: id, press: () => emit('key', id) })

const lastKey = computed<Key>(() => {
  if (props.canDropWall)
    return {
      id: 'wall',
      label: t('light.measure.noWall'),
      text: true,
      press: () => emit('dropWall'),
    }
  if (props.canCopyLeft)
    return {
      id: 'left',
      label: t('light.measure.sameAsLeft'),
      text: true,
      press: () => emit('sameAsLeft'),
    }
  return digit('00')
})
const keys = computed<Key[]>(() => [
  ...['1', '2', '3'].map(digit),
  { id: 'back', label: t('light.measure.erase'), text: true, press: () => emit('key', 'back') },
  ...['4', '5', '6'].map(digit),
  { id: 'skip', label: t('light.measure.skip'), text: true, press: () => emit('skip') },
  ...['7', '8', '9'].map(digit),
  {
    id: 'next',
    label: t('light.measure.next'),
    text: true,
    primary: true,
    press: () => emit('next'),
  },
  digit(','),
  digit('0'),
  lastKey.value,
])
</script>

<template>
  <div
    class="bg-muted shrink-0 border-t px-2.5 pt-1 pb-[calc(0.6rem+env(safe-area-inset-bottom))]"
    data-testid="keypad"
  >
    <div class="flex min-h-11 items-center gap-2 px-1">
      <p class="min-w-0 flex-1 truncate font-semibold" aria-live="polite">{{ title }}</p>
      <Button variant="ghost" class="text-primary h-11 px-2" @click="$emit('close')">
        {{ $t('light.measure.close') }}
      </Button>
    </div>

    <div v-if="field.kind === 'done'" class="grid grid-cols-3 gap-2">
      <Button variant="outline" class="h-12 px-1" @click="$emit('note')">
        {{ $t('light.measure.note') }}
      </Button>
      <Button variant="outline" class="h-12 px-1" @click="$emit('copy')">
        {{ $t('light.measure.copy') }}
      </Button>
      <Button class="h-12 px-1" @click="$emit('addWindow')">
        {{ $t('light.measure.addWindow') }}
      </Button>
    </div>

    <div v-else class="grid auto-rows-[3rem] grid-cols-4 gap-1.5">
      <button
        v-for="key in keys"
        :key="key.id"
        type="button"
        class="focus-visible:ring-ring touch-manipulation rounded-lg shadow-xs outline-none focus-visible:ring-3"
        :class="[
          key.text
            ? 'text-base leading-tight font-semibold'
            : 'text-2xl font-semibold tabular-nums',
          key.primary
            ? 'bg-primary text-primary-foreground row-span-2 active:opacity-80'
            : 'bg-card text-foreground active:bg-accent',
        ]"
        @click="key.press()"
      >
        {{ key.label }}
      </button>
    </div>
  </div>
</template>
