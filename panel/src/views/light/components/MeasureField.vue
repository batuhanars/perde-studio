<script setup lang="ts">
/** Ölçü alanı: dokununca alttaki tuş takımı açılır (telefon klavyesi açılmaz). Boş ölçü `?`. */
const props = defineProps<{
  label: string
  value: string
  active: boolean
  /** Etkin ve henüz yazılmadı: ilk rakam değeri değiştirir. */
  fresh: boolean
  wall?: boolean
  small?: boolean
  disabled?: boolean
}>()
defineEmits<{ open: [] }>()

const field = ref<HTMLButtonElement | null>(null)
watch(
  () => props.active,
  (active) => {
    // Tuş takımı yerini aldıktan sonra.
    if (active) void nextTick(() => field.value?.scrollIntoView({ block: 'center' }))
  },
  { immediate: true, flush: 'post' },
)
</script>

<template>
  <button
    ref="field"
    type="button"
    class="focus-visible:ring-ring flex h-12 min-w-0 flex-1 items-center gap-2 rounded-lg border px-3 text-left outline-none focus-visible:ring-3 disabled:opacity-70"
    :class="[active ? 'border-primary ring-primary ring-2' : 'border-input', wall && 'bg-muted']"
    :aria-label="`${label}: ${value === '' ? $t('light.measure.empty') : value}`"
    :aria-pressed="active"
    :disabled="disabled"
    @click="$emit('open')"
  >
    <span :class="small ? 'text-muted-foreground text-sm font-medium' : 'font-semibold'">
      {{ label }}
    </span>
    <span
      class="ml-auto rounded px-1 text-2xl leading-none font-bold tabular-nums"
      :class="[
        value === '' && !active && 'text-amber-700 dark:text-amber-400',
        active && fresh && value !== '' && 'bg-primary/20',
      ]"
    >
      {{ value === '' ? (active ? '' : '?') : value
      }}<span
        v-if="active && (!fresh || value === '')"
        class="bg-primary ml-0.5 inline-block h-6 w-0.5 align-[-3px] motion-safe:animate-pulse"
        aria-hidden="true"
      />
    </span>
  </button>
</template>
