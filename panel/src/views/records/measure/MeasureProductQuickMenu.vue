<script setup lang="ts">
import { ArrowLeft, Banknote, Ruler, SlidersHorizontal, X } from 'lucide-vue-next'
import { formatMeasurement } from '@shared/domain/measurement'
import { pricingRowModel } from '@shared/domain/pricingRowModel'
import { setProductSizeInRooms, type LayerEditCatalog } from '@shared/domain/layerEdits'
import {
  optionsOwner,
  productLayerLabels,
  productSizeChips,
  showsSizeChips,
  sizeEntryLayer,
} from '@shared/domain/product'
import { hasOptions, optionsSummary } from '@shared/domain/productOptions'
import {
  backQuickStep,
  initialQuickStep,
  otherLayerIds,
  type QuickStep,
} from '@shared/domain/productQuickSteps'
import type { Measurement, Room, Window } from '@shared/domain/types'
import LayerPreview from './LayerPreview.vue'
import MeasureNumberInput from './MeasureNumberInput.vue'

/**
 * Ürün hızlı menüsü (Web D7c, tablet `ProductQuickModal`, Teslim J7): tuvalde bir ürün katmanına tıklayınca fareye yakın açılır.
 * Üst üste birden çok ürün olsa da en üstteki ürünün menüsü doğrudan açılır (D7g); diğerleri başlık altında
 * "Diğer perde:" çipleri (adım mantığı shared `productQuickSteps`, tabletle ortak). Menü: Ölçü Gir (klavyeyle, bu kutuda) ·
 * Fiyat Gir · Seçenekler (yalnız seçeneği olan türde); son ikisi sağ panelin mevcut sayfalarını açar. Esc ve dışarı tıklama kapatır.
 */
const props = defineProps<{
  win: Window
  layerIds: readonly string[]
  /** Tıklamanın ekran konumu. */
  x: number
  y: number
  catalog: LayerEditCatalog
  ribbonSpacingCm: number | null
}>()
const emit = defineEmits<{
  close: []
  edit: [updater: (rooms: Room[]) => Room[]]
  openPricing: [layerId: string]
  openOptions: [layerId: string]
}>()

const step = ref<QuickStep>(initialQuickStep(props.layerIds) ?? { kind: 'menu', layerId: '' })

const MENU_WIDTH_PX = 320
/** Menünün en uzun hali (önizleme + üç kart + diğer perde satırı); alt kenardan taşmasın. */
const MENU_HEIGHT_PX = 480
const EDGE_PX = 8
const PREVIEW_AREA = { width: 292, height: 140 }
const root = ref<HTMLElement | null>(null)
const position = computed(() => ({
  left: `${Math.max(EDGE_PX, Math.min(props.x + EDGE_PX, window.innerWidth - MENU_WIDTH_PX - EDGE_PX))}px`,
  top: `${Math.max(EDGE_PX, Math.min(props.y + EDGE_PX, window.innerHeight - MENU_HEIGHT_PX))}px`,
}))

const layers = computed(() => props.win.productLayers)
const labels = computed(() => productLayerLabels(layers.value))
const activeLayer = computed(() => layers.value.find((l) => l.id === step.value.layerId) ?? null)
const labelOf = (id: string) => labels.value[layers.value.findIndex((l) => l.id === id)] ?? ''
const title = computed(() => labelOf(step.value.layerId))
const { t } = useI18n()
// Noktada başka perde de varsa (menü adımında) geçiş çipleri; yoksa satır çizilmez.
const otherIds = computed(() =>
  step.value.kind === 'menu'
    ? otherLayerIds(props.layerIds, step.value.layerId).filter((id) =>
        layers.value.some((l) => l.id === id),
      )
    : [],
)

// Ürün bu arada silindiyse (geri al vb.) menü kendiliğinden kapanır.
watch(
  () => [step.value, activeLayer.value] as const,
  ([, layer]) => {
    if (layer === null) emit('close')
  },
)

const sizeLayer = computed(() =>
  activeLayer.value === null ? null : sizeEntryLayer(layers.value, activeLayer.value),
)
const chips = computed(() =>
  sizeLayer.value === null ? null : productSizeChips(sizeLayer.value, props.win),
)
const sizeText = computed(() => {
  const c = chips.value
  if (c === null) return ''
  return c.height === null
    ? formatMeasurement(c.width.value)
    : `${formatMeasurement(c.width.value)} × ${formatMeasurement(c.height.value)}`
})
const pricing = computed(() =>
  activeLayer.value === null
    ? null
    : pricingRowModel(
        activeLayer.value,
        props.catalog.fabrics,
        props.catalog.pleatTypes,
        props.catalog.productVariants,
      ),
)
const pricingEmpty = computed(() => {
  const p = activeLayer.value?.pricing
  return (
    p !== undefined &&
    p.fabricId === null &&
    p.variantId === null &&
    p.unitPrice === null &&
    p.quantity === null
  )
})
// Miktar ölçüden kendiliğinden dolar; kart birim fiyat girilene kadar "eksik" renginde kalır (tabletle aynı).
const priceMissing = computed(() => activeLayer.value?.pricing.unitPrice === null)
const pricingLines = computed(() =>
  pricingEmpty.value
    ? [t('records.measureEdit.quick.notEntered')]
    : [pricing.value?.fabricName, pricing.value?.quickCalc].filter(
        (line): line is string => typeof line === 'string' && line !== '',
      ),
)
const optionsTarget = computed(() =>
  activeLayer.value === null ? null : optionsOwner(layers.value, activeLayer.value),
)
const optionsLines = computed(() => [
  optionsTarget.value === null
    ? ''
    : (optionsSummary(optionsTarget.value) ?? t('records.measureEdit.quick.notSelected')),
])
const showOptions = computed(
  () => optionsTarget.value !== null && hasOptions(optionsTarget.value.type),
)

const backStep = computed(() => backQuickStep(step.value))
const canGoBack = computed(() => backStep.value !== null)
function back(): void {
  if (backStep.value !== null) step.value = backStep.value
}

function setSize(axis: 'width' | 'height', value: Measurement): void {
  const entry = sizeLayer.value
  if (entry === null) return
  emit('edit', (rooms) =>
    setProductSizeInRooms(rooms, props.win.id, entry.id, axis, value, props.catalog),
  )
}
const chipValue = (chip: { value: Measurement; fromWindow: boolean }): Measurement =>
  chip.fromWindow ? null : chip.value

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  emit('close')
}
useEventListener(document, 'pointerdown', (event: PointerEvent) => {
  if (root.value && !root.value.contains(event.target as Node)) emit('close')
})
useEventListener(document, 'keydown', onKeydown, { capture: true })
onMounted(() => root.value?.focus())
</script>

<template>
  <div
    ref="root"
    role="dialog"
    tabindex="-1"
    :aria-label="title"
    class="bg-card text-card-foreground fixed z-50 flex max-h-[80vh] flex-col overflow-hidden rounded-xl border shadow-xl outline-none"
    :style="{ ...position, width: `${MENU_WIDTH_PX}px` }"
    data-testid="product-quick-menu"
  >
    <div class="border-line-soft flex items-center gap-2 border-b p-3">
      <button
        v-if="canGoBack"
        type="button"
        class="border-line-strong hover:bg-accent grid size-9 place-items-center rounded-lg border outline-none focus-visible:ring-2"
        :aria-label="$t('records.measureEdit.quick.back')"
        @click="back"
      >
        <ArrowLeft class="size-4" />
      </button>
      <p class="min-w-0 flex-1 truncate text-base font-bold">{{ title }}</p>
      <button
        type="button"
        class="border-line-strong hover:bg-accent grid size-9 place-items-center rounded-lg border outline-none focus-visible:ring-2"
        :aria-label="$t('records.measureEdit.quick.close')"
        @click="emit('close')"
      >
        <X class="size-4" />
      </button>
    </div>

    <div
      v-if="otherIds.length > 0"
      class="border-line-soft flex flex-wrap items-center gap-2 border-b px-3 py-2"
      data-testid="quick-other-layers"
    >
      <span class="text-muted-foreground text-sm">{{
        $t('records.measureEdit.quick.otherLayer')
      }}</span>
      <button
        v-for="id in otherIds"
        :key="id"
        type="button"
        class="border-line-soft hover:bg-accent rounded-full border-[1.5px] px-3 py-1 text-sm font-bold outline-none focus-visible:ring-2"
        data-testid="quick-layer"
        @click="step = { kind: 'menu', layerId: id }"
      >
        {{ labelOf(id) }}
      </button>
    </div>

    <div v-if="step.kind === 'menu' && activeLayer" class="grid gap-2 overflow-y-auto p-3">
      <LayerPreview
        class="bg-white"
        :win="win"
        :layer="activeLayer"
        :ribbon-spacing-cm="ribbonSpacingCm"
        :width="PREVIEW_AREA.width"
        :height="PREVIEW_AREA.height"
      />
      <button
        type="button"
        class="border-line-soft hover:bg-accent flex items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left outline-none focus-visible:ring-2"
        data-testid="quick-size"
        @click="step = { kind: 'size', layerId: activeLayer.id }"
      >
        <Ruler class="text-primary size-5 shrink-0" />
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-bold">{{ $t('records.measureEdit.quick.size') }}</span>
          <span class="text-muted-foreground block text-sm">{{ sizeText }}</span>
        </span>
      </button>
      <button
        type="button"
        class="flex items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left outline-none focus-visible:ring-2"
        :class="
          priceMissing
            ? 'border-eksik-border bg-eksik-bg hover:bg-eksik-bg-alt'
            : 'border-line-soft hover:bg-accent'
        "
        data-testid="quick-pricing"
        @click="emit('openPricing', activeLayer.id)"
      >
        <Banknote
          class="size-5 shrink-0"
          :class="priceMissing ? 'text-eksik-text' : 'text-primary'"
        />
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-bold">{{ $t('records.measureEdit.quick.pricing') }}</span>
          <span
            v-for="line in pricingLines"
            :key="line"
            class="block text-sm"
            :class="priceMissing ? 'text-eksik-text font-semibold' : 'text-muted-foreground'"
          >
            {{ line }}
          </span>
        </span>
      </button>
      <button
        v-if="showOptions && optionsTarget"
        type="button"
        class="border-line-soft hover:bg-accent flex items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left outline-none focus-visible:ring-2"
        data-testid="quick-options"
        @click="emit('openOptions', optionsTarget.id)"
      >
        <SlidersHorizontal class="text-primary size-5 shrink-0" />
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-bold">{{ $t('records.measureEdit.quick.options') }}</span>
          <span
            v-for="line in optionsLines"
            :key="line"
            class="text-muted-foreground block text-sm"
          >
            {{ line }}
          </span>
        </span>
      </button>
    </div>

    <div v-else-if="step.kind === 'size' && activeLayer && chips" class="space-y-3 p-3">
      <div class="space-y-1">
        <p class="text-muted-foreground text-xs font-bold uppercase">
          {{
            chips.height === null
              ? $t('records.measureEdit.products.length')
              : $t('records.measureEdit.width')
          }}
        </p>
        <MeasureNumberInput
          :model-value="chipValue(chips.width)"
          :label="`${title} ${chips.height === null ? $t('records.measureEdit.products.length') : $t('records.measureEdit.width')}`"
          suffix="cm"
          @commit="(value) => setSize('width', value)"
        />
      </div>
      <div v-if="chips.height !== null && showsSizeChips(sizeLayer!)" class="space-y-1">
        <p class="text-muted-foreground text-xs font-bold uppercase">
          {{ $t('records.measureEdit.products.height') }}
        </p>
        <MeasureNumberInput
          :model-value="chipValue(chips.height)"
          :label="`${title} ${$t('records.measureEdit.products.height')}`"
          suffix="cm"
          @commit="(value) => setSize('height', value)"
        />
      </div>
    </div>
  </div>
</template>
