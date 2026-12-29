<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { hexToHsv, hsvToHex } from '@shared/lib/colorMath'

/**
 * Renk seçici, tabletteki `ColorPickerModal` ile aynı düzen: son kullanılanlar, doygunluk-parlaklık alanı, ton şeridi.
 * Renk seçilmeden Tamam pasiftir; Temizle (`clearable`) `null` yollar.
 */
const props = defineProps<{
  open: boolean
  title: string
  value: string | null
  clearable?: boolean
  contentClass?: string
}>()
const emit = defineEmits<{ close: []; select: [hex: string | null] }>()

const KEY_STEP = 0.02
const HUE_KEY_STEP = 5
const HUE_MAX = 360
const HUE_GRADIENT = `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 360]
  .map((stop) => hsvToHex(stop, 1, 1))
  .join(', ')})`

const hue = ref(0)
const color = ref<{ s: number; v: number } | null>(null)

watch(
  () => props.open,
  (open) => {
    if (!open) return
    const initial = props.value === null ? null : hexToHsv(props.value)
    hue.value = initial?.h ?? 0
    color.value = initial === null ? null : { s: initial.s, v: initial.v }
  },
  { immediate: true },
)

const hueColor = computed(() => hsvToHex(hue.value, 1, 1))
const hex = computed(() =>
  color.value === null ? null : hsvToHex(hue.value, color.value.s, color.value.v),
)

const clamp = (value: number, max = 1): number => Math.min(max, Math.max(0, value))

/** Basınca yakalanır: parmak ya da fare alanın dışına taşsa da sürükleme sürer. */
function pointerRatio(event: PointerEvent): { x: number; y: number } | null {
  const target = event.currentTarget as HTMLElement
  if (event.type === 'pointerdown') target.setPointerCapture(event.pointerId)
  else if (!target.hasPointerCapture(event.pointerId)) return null
  const box = target.getBoundingClientRect()
  return {
    x: clamp((event.clientX - box.left) / box.width),
    y: clamp((event.clientY - box.top) / box.height),
  }
}
function pickArea(event: PointerEvent): void {
  const at = pointerRatio(event)
  if (at) color.value = { s: at.x, v: 1 - at.y }
}
function setHue(next: number): void {
  hue.value = clamp(next, HUE_MAX)
  color.value = color.value ?? { s: 1, v: 1 }
}
function pickHue(event: PointerEvent): void {
  const at = pointerRatio(event)
  if (at) setHue(at.x * HUE_MAX)
}
function moveArea(s: number, v: number): void {
  const from = color.value ?? { s: 1, v: 1 }
  color.value = { s: clamp(from.s + s * KEY_STEP), v: clamp(from.v + v * KEY_STEP) }
}
</script>

<template>
  <Dialog :open="open" @update:open="(next) => !next && emit('close')">
    <DialogContent class="sm:max-w-md" :class="contentClass">
      <DialogTitle>{{ title }}</DialogTitle>
      <DialogDescription class="sr-only">{{ $t('colorPicker.description') }}</DialogDescription>

      <RecentColors :selected="value" @pick="(picked) => emit('select', picked)" />

      <div
        role="slider"
        tabindex="0"
        :aria-label="$t('colorPicker.area')"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round((color?.s ?? 0) * 100)"
        :aria-valuetext="hex ?? $t('colorPicker.none')"
        class="focus-visible:ring-ring relative aspect-[1.6] w-full cursor-crosshair touch-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        :style="{
          backgroundImage: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueColor})`,
        }"
        @pointerdown="pickArea"
        @pointermove="pickArea"
        @keydown.left.prevent="moveArea(-1, 0)"
        @keydown.right.prevent="moveArea(1, 0)"
        @keydown.up.prevent="moveArea(0, 1)"
        @keydown.down.prevent="moveArea(0, -1)"
      >
        <span
          v-if="color !== null"
          class="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-white shadow"
          :style="{
            left: `${color.s * 100}%`,
            top: `${(1 - color.v) * 100}%`,
            backgroundColor: hex ?? undefined,
          }"
        />
      </div>

      <div
        role="slider"
        tabindex="0"
        :aria-label="$t('colorPicker.hue')"
        aria-valuemin="0"
        :aria-valuemax="HUE_MAX"
        :aria-valuenow="Math.round(hue)"
        class="focus-visible:ring-ring relative h-11 w-full cursor-pointer touch-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        :style="{ backgroundImage: HUE_GRADIENT }"
        @pointerdown="pickHue"
        @pointermove="pickHue"
        @keydown.left.prevent="setHue(hue - HUE_KEY_STEP)"
        @keydown.right.prevent="setHue(hue + HUE_KEY_STEP)"
      >
        <span
          class="pointer-events-none absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-white shadow"
          :style="{ left: `${(hue / HUE_MAX) * 100}%`, backgroundColor: hueColor }"
        />
      </div>

      <div class="flex items-center gap-3">
        <span
          class="border-line-strong size-12 rounded-xl border bg-white"
          :style="{ backgroundColor: hex ?? undefined }"
        />
        <span class="text-muted-foreground text-sm font-semibold">
          {{ hex ?? $t('colorPicker.none') }}
        </span>
      </div>

      <div class="flex gap-3">
        <Button
          v-if="clearable"
          type="button"
          variant="outline"
          class="h-11 flex-1"
          @click="emit('select', null)"
        >
          {{ $t('colorPicker.clear') }}
        </Button>
        <Button
          type="button"
          class="h-11 flex-1"
          :disabled="hex === null"
          @click="emit('select', hex)"
        >
          {{ $t('colorPicker.confirm') }}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
