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
  isPaired,
  PAIR_PART_LABELS,
  productLayerLabels,
  productSizeChips,
  showsSizeChips,
  sizeEntryLayer,
} from '@shared/domain/product'
import { optionsFormRows } from '@shared/domain/optionsForm'
import { hasOptions as typeHasOptions, optionsSummary } from '@shared/domain/productOptions'
import { glassPositionText, panelUnits } from '@shared/domain/productPanel'
import { setNoteInRooms } from '@shared/domain/layerEdits'
import type { Measurement, ProductLayer, Room, Window } from '@shared/domain/types'
import { countGlasses } from '@shared/drawing/mechanicalRows'
import MeasureNote from './MeasureNote.vue'
import MeasurePricingBlock from './MeasurePricingBlock.vue'
import MeasureSizeRow from './MeasureSizeRow.vue'
import OptionsDialog from './OptionsDialog.vue'
import PricingSheet from './PricingSheet.vue'
import ProductAddDialog from './ProductAddDialog.vue'
import RustikAttachments from './RustikAttachments.vue'
import { EllipsisVertical, Minus } from 'lucide-vue-next'
import { TYPE_BADGE } from '@/lib/typeBadge'

/**
 * Sağ panelin "Ürünler" bölümü (Web D4a4): birimler (çiftli ürün tek birim) kart olarak; her kartta ölçü kutuları, Kumaş ve Fiyat,
 * Seçenekler, rustikte Perdeler, not, siparişe dahil, camı değiştir, kaldır. Bölüm düzeni `panelUnits` (shared), kurallar eylemlerde.
 */
const props = defineProps<{
  win: Window
  rooms: Room[]
  catalog: LayerEditCatalog
  ribbonSpacingCm: number | null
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

defineExpose({
  /** Hızlı menüden (D7c) mevcut sayfaları açar. */
  openPricing: (layerId: string) => (pricingFor.value = layerId),
  openOptions: (layerId: string) => (optionsFor.value = layerId),
})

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
    contentClass: 'canvas-light',
  })
  if (ok) run((rooms, w) => removeProductLayerInRooms(rooms, w, layer.id))
}
function hasOptions(layer: ProductLayer): boolean {
  return typeHasOptions(layer.type) && optionsFormRows(props.win, layer).length > 0
}
function pricing(layer: ProductLayer) {
  return pricingRowModel(
    layer,
    props.catalog.fabrics,
    props.catalog.pleatTypes,
    props.catalog.productVariants,
  )
}
type CardUnit = (typeof units.value)[number]
/** Kart başlığı: tek üründe etiketi, çiftte bölme adı çıkarılmış ("Plise 1 · Üst" → "Plise 1"). */
function cardTitle(unit: CardUnit): string {
  const label = labels.value[unit[0].index]
  return unit.length > 1 && isPaired(unit[0].layer)
    ? label.replace(` · ${PAIR_PART_LABELS[unit[0].layer.pairPart]}`, '')
    : label
}
function partName(layer: ProductLayer): string {
  return isPaired(layer) ? PAIR_PART_LABELS[layer.pairPart] : ''
}
/** Not alanı yalnız not varken ya da ⋮ menüsünden istenince görünür (tablet `NoteMenuButton`). */
const noteOpen = ref(new Set<string>())
function openNote(layerId: string): void {
  noteOpen.value = new Set([...noteOpen.value, layerId])
}
/** "Camı Değiştir" seçilen ürünün cam seçicisi açık. */
const glassFor = ref<string | null>(null)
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
  <section class="space-y-1.5" :aria-label="$t('records.measureEdit.products.title')">
    <div class="flex items-center justify-between gap-2">
      <h3 class="text-text-label text-xs font-bold tracking-[0.1em] uppercase">
        {{ $t('records.measureEdit.products.heading', { n: units.length }) }}
      </h3>
    </div>
    <button
      v-if="!readOnly"
      type="button"
      class="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring h-[46px] w-full rounded-[10px] text-base font-bold outline-none focus-visible:ring-3"
      data-testid="add-product"
      @click="addOpen = true"
    >
      + {{ $t('records.measureEdit.products.add') }}
    </button>

    <p v-if="units.length === 0" class="text-muted-foreground text-sm">
      {{ $t('records.measureEdit.products.empty') }}
    </p>

    <!-- Bitişik bölme çifti tek kart (Revize T3/3): başlık, seçenekler, silme tek; bölmeler ince ayırıcıyla. Renkler tema değişkeni (D7d). -->
    <div
      v-for="unit in units"
      :key="unit[0].layer.id"
      class="border-row-border bg-row-bg text-foreground space-y-1 rounded-[10px] border py-1.5 pr-1.5 pl-2.5"
      data-testid="product-card"
    >
      <div class="flex min-h-8 items-center gap-2">
        <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span
            class="rounded px-2 py-0.5 text-[13px] font-bold tracking-[0.1em] whitespace-nowrap"
            :class="TYPE_BADGE[unit[0].layer.type]"
          >
            {{ cardTitle(unit) }}
          </span>
          <span
            v-if="unit.length === 1 && !unit[0].layer.included"
            class="bg-surface-alt text-text-secondary rounded px-2 py-0.5 text-xs font-bold"
          >
            {{ $t('records.measureEdit.products.notIncluded') }}
          </span>
          <span
            v-if="glassCount >= 2 && isMechanicalLayer(unit[0].layer)"
            class="text-text-secondary text-sm font-semibold"
          >
            {{ glassPositionText(win, unit[0].layer.segmentId) }}
          </span>
        </div>
        <Switch
          v-if="unit.length === 1"
          :model-value="unit[0].layer.included"
          :disabled="readOnly"
          :aria-label="`${labels[unit[0].index]} ${$t('records.measureEdit.pricing.included')}`"
          @update:model-value="(on) => setIncluded(unit[0].layer, on === true)"
        />
        <DropdownMenu v-if="!readOnly && unit.length === 1">
          <DropdownMenuTrigger as-child>
            <button
              type="button"
              class="text-text-label hover:bg-accent focus-visible:ring-ring grid size-9 shrink-0 place-items-center rounded-lg outline-none focus-visible:ring-2"
              :aria-label="`${labels[unit[0].index]} ${$t('records.measureEdit.products.menu')}`"
            >
              <EllipsisVertical class="size-[18px]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="canvas-light">
            <DropdownMenuItem @select="openNote(unit[0].layer.id)">
              {{
                unit[0].layer.note === null
                  ? $t('records.measureEdit.products.addNote')
                  : $t('records.measureEdit.products.editNote')
              }}
            </DropdownMenuItem>
            <DropdownMenuItem
              v-if="glassCount >= 2 && isMechanicalLayer(unit[0].layer)"
              @select="glassFor = unit[0].layer.id"
            >
              {{ $t('records.measureEdit.products.changeGlass') }}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          v-if="!readOnly"
          type="button"
          class="text-text-label hover:bg-accent focus-visible:ring-ring grid size-9 shrink-0 place-items-center rounded-lg outline-none focus-visible:ring-2"
          :aria-label="`${cardTitle(unit)} ${$t('records.measureEdit.products.remove')}`"
          data-testid="remove-product"
          @click="remove(unit[0].layer, cardTitle(unit))"
        >
          <Minus class="size-[18px]" />
        </button>
      </div>

      <div
        v-for="(item, partIndex) in unit"
        :key="item.layer.id"
        class="space-y-1"
        :class="partIndex > 0 ? 'border-row-border border-t pt-1.5' : ''"
      >
        <div v-if="unit.length > 1" class="flex min-h-8 items-center gap-2">
          <p class="text-text-secondary min-w-0 flex-1 text-sm font-bold">
            {{ partName(item.layer) }}
          </p>
          <span
            v-if="!item.layer.included"
            class="bg-surface-alt text-text-secondary rounded px-2 py-0.5 text-xs font-bold"
          >
            {{ $t('records.measureEdit.products.notIncluded') }}
          </span>
          <Switch
            :model-value="item.layer.included"
            :disabled="readOnly"
            :aria-label="`${labels[item.index]} ${$t('records.measureEdit.pricing.included')}`"
            @update:model-value="(on) => setIncluded(item.layer, on === true)"
          />
          <DropdownMenu v-if="!readOnly">
            <DropdownMenuTrigger as-child>
              <button
                type="button"
                class="text-text-label hover:bg-accent focus-visible:ring-ring grid size-9 shrink-0 place-items-center rounded-lg outline-none focus-visible:ring-2"
                :aria-label="`${labels[item.index]} ${$t('records.measureEdit.products.menu')}`"
              >
                <EllipsisVertical class="size-[18px]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" class="canvas-light">
              <DropdownMenuItem @select="openNote(item.layer.id)">
                {{
                  item.layer.note === null
                    ? $t('records.measureEdit.products.addNote')
                    : $t('records.measureEdit.products.editNote')
                }}
              </DropdownMenuItem>
              <DropdownMenuItem
                v-if="glassCount >= 2 && isMechanicalLayer(item.layer)"
                @select="glassFor = item.layer.id"
              >
                {{ $t('records.measureEdit.products.changeGlass') }}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <!-- Çiftte ölçü tektir (Revize AM): ölçü kutuları yalnız ilk bölmede. -->
        <MeasureSizeRow
          v-if="showsSizeChips(item.layer)"
          :layer="item.layer"
          :label="labels[item.index]"
          :sizes="sizes(item.layer)"
          :disabled="readOnly"
          @size="(axis, value) => setSize(item.layer, axis, value)"
        />

        <select
          v-if="glassFor === item.layer.id && isMechanicalLayer(item.layer) && glassCount >= 2"
          :value="item.layer.segmentId ?? ''"
          :aria-label="`${labels[item.index]} ${$t('records.measureEdit.products.glass')}`"
          class="border-input bg-background text-foreground h-9 w-full rounded-md border px-2 text-sm"
          @change="setGlass(item.layer, ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="segment in glassSegments" :key="segment.id" :value="segment.id">
            {{ glassLabel(segment.id) }}
          </option>
        </select>

        <button
          v-if="item.layer.type === 'rustik' && !readOnly"
          type="button"
          class="border-row-border bg-surface-alt text-text-secondary focus-visible:ring-ring flex min-h-10 w-full items-center justify-center rounded-[10px] border text-sm font-bold outline-none focus-visible:ring-3"
          @click="rustikFor = item.layer.id"
        >
          {{ $t('records.measureEdit.rustik.button') }}
        </button>

        <MeasureNote
          v-if="item.layer.note !== null || noteOpen.has(item.layer.id)"
          :model-value="item.layer.note"
          :label="`${labels[item.index]} ${$t('records.measureEdit.note')}`"
          :disabled="readOnly"
          @commit="(text) => setNote(item.layer, text)"
        />

        <MeasurePricingBlock
          :layer="item.layer"
          :label="labels[item.index]"
          :pricing="pricing(item.layer)"
          :read-only="readOnly"
          @open="pricingFor = item.layer.id"
        />
      </div>

      <!-- Seçenekler (L5): düğme + altında özet; salt okunurda düğme yok, özet görünür. -->
      <button
        v-if="hasOptions(unit[0].layer) && !readOnly"
        type="button"
        class="border-row-border bg-surface-alt text-text-secondary focus-visible:ring-ring flex min-h-10 w-full items-center justify-center rounded-[10px] border text-sm font-bold outline-none focus-visible:ring-3"
        data-testid="product-options"
        @click="optionsFor = unit[0].layer.id"
      >
        {{ $t('records.measureEdit.options.button') }}
      </button>
      <p v-if="optionsSummary(unit[0].layer)" class="text-text-secondary text-[13px]">
        {{ optionsSummary(unit[0].layer) }}
      </p>
    </div>

    <ProductAddDialog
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
    <OptionsDialog
      :open="optionsFor !== null"
      :win="win"
      :layer-id="optionsFor"
      :label="labelOf(optionsFor)"
      :catalog="catalog"
      :ribbon-spacing-cm="ribbonSpacingCm"
      :read-only="readOnly"
      @close="optionsFor = null"
      @edit="(updater) => emit('edit', updater)"
    />
    <Sheet :open="rustikFor !== null" @update:open="(v) => !v && (rustikFor = null)">
      <SheetContent side="right" class="canvas-light w-full gap-0 p-0 sm:max-w-lg">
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
