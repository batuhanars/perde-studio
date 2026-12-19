<script setup lang="ts">
import { pricingRowModel } from '@shared/domain/pricingRowModel'
import type { LayerEditCatalog } from '@shared/domain/layerEdits'
import {
  removeProductLayerInRooms,
  setLayerIncludedInRooms,
  setMechanicalSegmentInRooms,
  setProductSizeInRooms,
  setRustikAttachmentsInRooms,
} from '@shared/domain/layerEdits'
import {
  glassOrdinal,
  isMechanicalLayer,
  productLayerLabels,
  productSizeChips,
  showsSizeChips,
  sizeEntryLayer,
} from '@shared/domain/product'
import { formatMeasurement } from '@shared/domain/measurement'
import { optionsFormRows } from '@shared/domain/optionsForm'
import { optionsSummary } from '@shared/domain/productOptions'
import { glassPositionText, panelUnits } from '@shared/domain/productPanel'
import { catalogNoun } from '@shared/domain/productTypes'
import { setNoteInRooms } from '@shared/domain/layerEdits'
import type { Measurement, ProductLayer, Room, Window } from '@shared/domain/types'
import { countGlasses } from '@shared/drawing/mechanicalRows'
import MeasureNote from './MeasureNote.vue'
import MeasureNumberInput from './MeasureNumberInput.vue'
import OptionsSheet from './OptionsSheet.vue'
import PricingSheet from './PricingSheet.vue'
import ProductAddSheet from './ProductAddSheet.vue'
import RustikAttachments from './RustikAttachments.vue'

/**
 * Sağ panelin "Ürünler" bölümü (Web D4a4): birimler (çiftli ürün tek birim) kart olarak; her kartta ölçü kutuları, Kumaş ve Fiyat,
 * Seçenekler, rustikte Perdeler, not, siparişe dahil, camı değiştir, kaldır. Bölüm düzeni `panelUnits` (shared), kurallar eylemlerde.
 */
const props = defineProps<{
  win: Window
  rooms: Room[]
  catalog: LayerEditCatalog
  readOnly: boolean
}>()
const emit = defineEmits<{ edit: [updater: (rooms: Room[]) => Room[]] }>()
const { confirm } = useConfirm()
const { t } = useI18n()

const labels = computed(() => productLayerLabels(props.win.productLayers))
const units = computed(() => panelUnits(props.win.productLayers))
const glassCount = computed(() => countGlasses(props.win.widthSegments))
const glassSegments = computed(() => props.win.widthSegments.filter((s) => s.kind === 'glass'))

const addOpen = ref(false)
const pricingFor = ref<string | null>(null)
const optionsFor = ref<string | null>(null)
const rustikFor = ref<string | null>(null)

function run(updater: (rooms: Room[], windowId: string) => Room[]): void {
  if (props.readOnly) return
  emit('edit', (rooms) => updater(rooms, props.win.id))
}

function sizes(layer: ProductLayer) {
  return productSizeChips(layer, props.win)
}
function setSize(layer: ProductLayer, axis: 'width' | 'height', value: Measurement): void {
  const entry = sizeEntryLayer(props.win.productLayers, layer)
  run((rooms, w) => setProductSizeInRooms(rooms, w, entry.id, axis, value, props.catalog))
}
function chipValue(chip: { value: Measurement; fromWindow: boolean }): Measurement {
  return chip.fromWindow ? null : chip.value
}
function setIncluded(layer: ProductLayer, on: boolean): void {
  run((rooms, w) => setLayerIncludedInRooms(rooms, w, layer.id, on))
}
function setNote(layer: ProductLayer, text: string): void {
  run((rooms, w) => setNoteInRooms(rooms, w, { kind: 'product', layerId: layer.id }, text))
}
function setGlass(layer: ProductLayer, segmentId: string): void {
  run((rooms, w) => setMechanicalSegmentInRooms(rooms, w, layer.id, segmentId))
}
async function remove(layer: ProductLayer, label: string): Promise<void> {
  const ok = await confirm({
    title: t('records.measureEdit.products.removeTitle', { name: label }),
    description: t('records.measureEdit.products.removeBody'),
    confirmLabel: t('records.measureEdit.products.remove'),
    cancelLabel: t('records.order.hold.cancelLabel'),
    variant: 'destructive',
  })
  if (ok) run((rooms, w) => removeProductLayerInRooms(rooms, w, layer.id))
}
function hasOptions(layer: ProductLayer): boolean {
  return optionsFormRows(props.win, layer).length > 0
}
function pricing(layer: ProductLayer) {
  return pricingRowModel(
    layer,
    props.catalog.fabrics,
    props.catalog.pleatTypes,
    props.catalog.productVariants,
  )
}
function pricingTitle(layer: ProductLayer): string {
  return catalogNoun(layer.type).pricingButton
}
function pricingButtonText(layer: ProductLayer): string {
  return pricing(layer).fabricName ?? catalogNoun(layer.type).noneSelected
}
function glassLabel(segmentId: string): string {
  return `Cam ${glassOrdinal(props.win.widthSegments, segmentId) ?? ''}`
}
const layerById = (id: string | null) => props.win.productLayers.find((l) => l.id === id) ?? null
const labelOf = (id: string | null) => {
  const index = props.win.productLayers.findIndex((l) => l.id === id)
  return index === -1 ? '' : labels.value[index]
}
const rustikIds = computed(() => {
  const layer = layerById(rustikFor.value)
  return layer !== null && layer.type === 'rustik' ? [...layer.attachedLayerIds] : []
})
</script>

<template>
  <section class="space-y-3" :aria-label="$t('records.measureEdit.products.title')">
    <div class="flex items-center justify-between gap-2">
      <h3 class="text-text-label text-xs font-bold tracking-[0.1em] uppercase">
        {{ $t('records.measureEdit.products.heading', { n: units.length }) }}
      </h3>
      <Button
        type="button"
        class="h-[46px] rounded-xl px-4 font-bold"
        :disabled="readOnly"
        @click="addOpen = true"
      >
        + {{ $t('records.measureEdit.products.add') }}
      </Button>
    </div>

    <p v-if="units.length === 0" class="text-muted-foreground text-sm">
      {{ $t('records.measureEdit.products.empty') }}
    </p>

    <div
      v-for="(unit, unitIndex) in units"
      :key="unitIndex"
      class="space-y-2"
      :class="unit.length > 1 ? 'rounded-xl border border-dashed p-1.5' : ''"
    >
      <Card v-for="item in unit" :key="item.layer.id" class="gap-2 p-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{{ labels[item.index] }}</Badge>
            <Badge v-if="!item.layer.included" variant="outline">
              {{ $t('records.measureEdit.products.notIncluded') }}
            </Badge>
            <span
              v-if="isMechanicalLayer(item.layer) && glassCount >= 2"
              class="text-muted-foreground text-sm"
            >
              {{ glassPositionText(win, item.layer.segmentId) }}
            </span>
          </div>
          <div class="flex items-center gap-1">
            <Switch
              :model-value="item.layer.included"
              :disabled="readOnly"
              :aria-label="`${labels[item.index]} ${$t('records.measureEdit.pricing.included')}`"
              @update:model-value="(on) => setIncluded(item.layer, on === true)"
            />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              :disabled="readOnly"
              :aria-label="`${labels[item.index]} ${$t('records.measureEdit.products.remove')}`"
              @click="remove(item.layer, labels[item.index])"
            >
              {{ $t('records.measureEdit.products.remove') }}
            </Button>
          </div>
        </div>

        <div v-if="showsSizeChips(item.layer)" class="grid grid-cols-2 gap-2">
          <div class="space-y-1">
            <p class="text-muted-foreground text-xs font-bold uppercase">
              {{
                item.layer.type === 'rustik'
                  ? $t('records.measureEdit.products.length')
                  : $t('records.measureEdit.width')
              }}
            </p>
            <MeasureNumberInput
              :model-value="chipValue(sizes(item.layer).width)"
              :label="`${labels[item.index]} ${item.layer.type === 'rustik' ? $t('records.measureEdit.products.length') : $t('records.measureEdit.width')}`"
              :disabled="readOnly"
              suffix="cm"
              @commit="(value) => setSize(item.layer, 'width', value)"
            />
            <p v-if="sizes(item.layer).width.fromWindow" class="text-muted-foreground text-xs">
              {{ $t('records.measureEdit.products.fromWindow') }}:
              {{ formatMeasurement(sizes(item.layer).width.value) }}
            </p>
          </div>
          <div v-if="sizes(item.layer).height !== null" class="space-y-1">
            <p class="text-muted-foreground text-xs font-bold uppercase">
              {{ $t('records.measureEdit.products.height') }}
            </p>
            <MeasureNumberInput
              :model-value="chipValue(sizes(item.layer).height!)"
              :label="`${labels[item.index]} ${$t('records.measureEdit.products.height')}`"
              :disabled="readOnly"
              suffix="cm"
              @commit="(value) => setSize(item.layer, 'height', value)"
            />
            <p v-if="sizes(item.layer).height!.fromWindow" class="text-muted-foreground text-xs">
              {{ $t('records.measureEdit.products.fromWindow') }}:
              {{ formatMeasurement(sizes(item.layer).height!.value) }}
            </p>
          </div>
        </div>

        <select
          v-if="isMechanicalLayer(item.layer) && glassCount >= 2"
          :value="item.layer.segmentId ?? ''"
          :disabled="readOnly"
          :aria-label="`${labels[item.index]} ${$t('records.measureEdit.products.glass')}`"
          class="border-input bg-background h-9 rounded-md border px-2 text-sm"
          @change="setGlass(item.layer, ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="segment in glassSegments" :key="segment.id" :value="segment.id">
            {{ glassLabel(segment.id) }}
          </option>
        </select>

        <Button
          type="button"
          variant="outline"
          class="h-auto justify-between py-2 text-left whitespace-normal"
          @click="pricingFor = item.layer.id"
        >
          <span>
            <span class="text-muted-foreground block text-xs">{{ pricingTitle(item.layer) }}</span>
            <span class="font-semibold">{{ pricingButtonText(item.layer) }}</span>
          </span>
          <span class="text-muted-foreground text-xs">{{ pricing(item.layer).amountLine }}</span>
        </Button>

        <div class="flex flex-wrap gap-2">
          <Button
            v-if="hasOptions(item.layer)"
            type="button"
            size="sm"
            variant="outline"
            @click="optionsFor = item.layer.id"
          >
            {{ $t('records.measureEdit.options.button') }}
          </Button>
          <Button
            v-if="item.layer.type === 'rustik'"
            type="button"
            size="sm"
            variant="outline"
            @click="rustikFor = item.layer.id"
          >
            {{ $t('records.measureEdit.rustik.button') }}
          </Button>
        </div>
        <p v-if="optionsSummary(item.layer)" class="text-muted-foreground text-xs">
          {{ optionsSummary(item.layer) }}
        </p>

        <MeasureNote
          :model-value="item.layer.note"
          :label="`${labels[item.index]} ${$t('records.measureEdit.note')}`"
          :disabled="readOnly"
          @commit="(text) => setNote(item.layer, text)"
        />
      </Card>
    </div>

    <ProductAddSheet
      :open="addOpen"
      :win="win"
      :catalog="catalog"
      @close="addOpen = false"
      @edit="(updater) => emit('edit', (rooms) => updater(rooms))"
    />
    <PricingSheet
      :open="pricingFor !== null"
      :rooms="rooms"
      :win="win"
      :layer-id="pricingFor"
      :label="labelOf(pricingFor)"
      :catalog="catalog"
      :read-only="readOnly"
      @close="pricingFor = null"
      @edit="(updater) => emit('edit', updater)"
    />
    <OptionsSheet
      :open="optionsFor !== null"
      :win="win"
      :layer-id="optionsFor"
      :label="labelOf(optionsFor)"
      :catalog="catalog"
      :read-only="readOnly"
      @close="optionsFor = null"
      @edit="(updater) => emit('edit', updater)"
    />
    <Sheet :open="rustikFor !== null" @update:open="(v) => !v && (rustikFor = null)">
      <SheetContent side="right" class="w-full gap-0 p-0 sm:max-w-lg">
        <SheetHeader class="border-b p-6">
          <SheetTitle
            >{{ labelOf(rustikFor) }} · {{ $t('records.measureEdit.rustik.button') }}</SheetTitle
          >
          <SheetDescription>{{ $t('records.measureEdit.rustik.description') }}</SheetDescription>
        </SheetHeader>
        <div class="p-6">
          <RustikAttachments
            v-if="rustikFor"
            :layers="win.productLayers"
            :rustik-id="rustikFor"
            :model-value="rustikIds"
            :disabled="readOnly"
            @update:model-value="
              (ids) => run((rooms, w) => setRustikAttachmentsInRooms(rooms, w, rustikFor!, ids))
            "
          />
        </div>
      </SheetContent>
    </Sheet>
  </section>
</template>
