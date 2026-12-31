<script setup lang="ts">
import { ChevronLeft, Plus, Trash2 } from 'lucide-vue-next'
import { formatPleatRatio, FREE_LIST_VARIANT_TYPES } from '@shared/domain/catalog'
import {
  removeProductLayerInRooms,
  setLayerIncludedInRooms,
  setLayerVariantInRooms,
  setMechanicalSegmentInRooms,
  setNoteInRooms,
  setRustikAttachmentsInRooms,
  type LayerEditCatalog,
} from '@shared/domain/layerEdits'
import { formatMeasurement } from '@shared/domain/measurement'
import { layerMissingSizes } from '@shared/domain/missing'
import { optionsFormRows } from '@shared/domain/optionsForm'
import {
  catalogDrift,
  formatMoney,
  formatMoneyAmount,
  formatQuantity,
  formatQuantityNumber,
} from '@shared/domain/pricing'
import {
  activePleatChoices,
  fabricPriceUnitText,
  pricingVariantChips,
} from '@shared/domain/pricingPanel'
import { pricingRowModel } from '@shared/domain/pricingRowModel'
import { secondStepOf } from '@shared/domain/pricingSteps'
import { isMechanicalLayer, rustikChoices } from '@shared/domain/product'
import { optionsSummary } from '@shared/domain/productOptions'
import {
  initialProductSection,
  productAmountText,
  productSectionAfterFabric,
  type ProductSectionKey,
} from '@shared/domain/quickProductPage'
import {
  quickProductChipOf,
  quickSizeSuggestions,
  type QuickSizeSuggestion,
} from '@shared/domain/quickProducts'
import type { Room } from '@shared/domain/types'
import type { useQuickMeasure } from '@/composables/useQuickMeasure'
import { useQuickProduct, type QuickProductPlace } from '@/composables/useQuickProduct'
import LayerCalcCard from '@/views/records/measure/LayerCalcCard.vue'
import MeasureNote from '@/views/records/measure/MeasureNote.vue'
import OptionsRows from '@/views/records/measure/OptionsRows.vue'
import RustikAttachments from '@/views/records/measure/RustikAttachments.vue'
import PleatTypeFormSheet from '@/views/settings/components/PleatTypeFormSheet.vue'
import VariantFormSheet from '@/views/settings/components/VariantFormSheet.vue'
import AllowanceSheet from './AllowanceSheet.vue'
import MeasureCatalog from './MeasureCatalog.vue'
import MeasureField from './MeasureField.vue'
import MeasureKeypad from './MeasureKeypad.vue'
import MeasureSection from './MeasureSection.vue'

/** Ürün sayfası (Hızlı Ölçü): ölçü, kumaş/model, pile ya da tür, fiyat, ek kalemler, seçenekler. En çok bir bölüm açıktır. */
const props = defineProps<{
  quick: ReturnType<typeof useQuickMeasure>
  place: QuickProductPlace
  layerId: string
  catalog: LayerEditCatalog
  /** Katalog sayfası açık (adresten). */
  choosing: boolean
  readOnly: boolean
}>()
const emit = defineEmits<{
  back: []
  /** Ürün sayfasından pencereye. */
  close: []
  choose: []
  /** Yeni eklenen ürünün sayfası. */
  open: [layerId: string]
}>()
const { t } = useI18n()

const item = useQuickProduct(
  props.quick,
  () => props.place,
  () => props.catalog,
  () => props.layerId,
  () => props.readOnly,
)
const { row, main, layer, parts, sizes, keypad, quantity, peerCount } = item
const { active, text, typed } = keypad
onBeforeUnmount(() => keypad.commit())
defineExpose({ commit: () => keypad.commit() })

type Section = ProductSectionKey | null
const section = ref<Section>(initialProductSection(row.value, layer.value))
function toggle(next: Section): void {
  keypad.close()
  section.value = section.value === next ? null : next
}

const win = computed(() => props.place.win)
const place = computed(() =>
  t('light.measure.item.place', { room: props.place.room.name, n: props.place.number }),
)
const usesFabric = computed(() => ['tul', 'fon', 'guneslik'].includes(main.value.type))
const edit = (updater: (rooms: Room[]) => Room[]) => props.quick.editRooms(updater)

// --- Ölçü ---

const isLength = computed(() => sizes.value.height === null)
const needsSize = computed(() => layerMissingSizes(main.value, win.value.productLayers) > 0)
const optionalSize = computed(() => ['tul', 'guneslik', 'rustik'].includes(main.value.type))
const sizeSummary = computed(() =>
  isLength.value && sizes.value.width.value === null
    ? t('light.measure.item.empty')
    : row.value.size,
)
const derivedText = computed(() => {
  if (!sizes.value.width.fromWindow && !sizes.value.height?.fromWindow) return null
  return t(
    main.value.type === 'fon' ? 'light.measure.item.fromPeer' : 'light.measure.item.fromWindow',
  )
})
const suggestions = computed(() =>
  props.readOnly
    ? []
    : quickSizeSuggestions(win.value, main.value).filter(
        (s) =>
          (s.width !== null && s.width !== sizes.value.width.value) ||
          (s.height !== null && s.height !== sizes.value.height?.value),
      ),
)
const SUGGESTION_TEXT = {
  glass: 'light.measure.item.suggestGlass',
  total: 'light.measure.item.suggestTotal',
  height: 'light.measure.item.suggestHeight',
} as const
const suggestionText = (s: QuickSizeSuggestion) =>
  t(SUGGESTION_TEXT[s.kind], {
    width: formatMeasurement(s.width),
    height: formatMeasurement(s.height),
  })

// --- Kumaş, pile, tür, fiyat ---

const pricing = computed(() =>
  pricingRowModel(
    layer.value,
    props.catalog.fabrics,
    props.catalog.pleatTypes,
    props.catalog.productVariants,
  ),
)
const second = computed(() => secondStepOf(layer.value))
const pleats = computed(() => activePleatChoices(props.catalog.pleatTypes))
const pleatName = computed(
  () =>
    props.catalog.pleatTypes.find((p) => p.id === layer.value.pricing.pleatTypeId)?.name ??
    t(layer.value.type === 'guneslik' ? 'light.measure.item.optional' : 'light.measure.item.none'),
)
const variants = computed(() => pricingVariantChips(layer.value, props.catalog.productVariants))
const variantName = computed(
  () =>
    variants.value.find((v) => v.id === layer.value.pricing.variantId)?.name ??
    t('light.measure.item.optional'),
)
const unitText = computed(() => (quantity.value.unit === 'm2' ? 'm²' : quantity.value.unit))
const priceSummary = computed(() => {
  const { quantity: amount, unitPrice } = layer.value.pricing
  if (amount === null && unitPrice === null) return t('light.measure.item.empty')
  return `${formatQuantity(amount, quantity.value.unit)} × ${unitPrice === null ? '?' : formatMoney(unitPrice)}`
})
const fabric = computed(
  () => props.catalog.fabrics.find((f) => f.id === layer.value.pricing.fabricId) ?? null,
)
const drift = computed(() => !props.readOnly && catalogDrift(layer.value, fabric.value) !== null)

function pickFabric(fabricId: string | null): void {
  item.setFabric(fabricId)
  if (fabricId !== null) section.value = productSectionAfterFabric(layer.value)
  emit('back')
}
function pickPleat(id: string): void {
  const next = layer.value.pricing.pleatTypeId === id ? null : id
  item.setPleat(next)
  if (next !== null) section.value = 'price'
}
function pickVariant(id: string): void {
  const next = layer.value.pricing.variantId === id ? null : id
  item.change((rooms, w, l) => setLayerVariantInRooms(rooms, w, l.id, next, props.catalog))
}

// --- Yerinde ayar ekleme: ölçü ekranından çıkılmaz, eklenen hemen seçilir ---

const settingsWrite = useLightSettingsWrite()
const canAdd = computed(() => settingsWrite.canWrite.value && !props.readOnly)
const adding = ref<'pleat' | 'variant' | 'allowance' | null>(null)
function add(kind: 'pleat' | 'variant' | 'allowance'): void {
  keypad.close()
  adding.value = kind
}
const canAddVariant = computed(
  () => canAdd.value && FREE_LIST_VARIANT_TYPES.includes(layer.value.type),
)

/** Kayıttan sonra şirket verisi ekrana bir an geç düşer: seçim ve öneri veri gelince yapılır. */
const addedPleat = ref<string | null>(null)
const addedVariant = ref<string | null>(null)
const allowanceAdded = ref(false)
watch(
  [pleats, variants, () => props.catalog.settings.fabricAllowanceCm, addedPleat, addedVariant],
  () => {
    if (pleats.value.some((pleat) => pleat.id === addedPleat.value)) {
      pickPleat(addedPleat.value!)
      addedPleat.value = null
    }
    if (variants.value.some((variant) => variant.id === addedVariant.value)) {
      pickVariant(addedVariant.value!)
      addedVariant.value = null
      section.value = 'price'
    }
  },
)
watch(
  [() => props.catalog.settings.fabricAllowanceCm, allowanceAdded],
  ([allowance, added]) => {
    if (!added || allowance === null) return
    allowanceAdded.value = false
    item.suggestAfterAllowance()
  },
  { flush: 'post' },
)

// --- Ek kalemler, seçenekler, diğer ---

const addonSummary = computed(() => {
  const { length } = layer.value.addons
  return length === 0
    ? t('light.measure.item.noAddon')
    : t('light.measure.item.addonCount', { n: length })
})
const hasOptions = computed(() => optionsFormRows(win.value, main.value).length > 0)
const curtains = computed(() =>
  main.value.type === 'rustik' ? rustikChoices(win.value.productLayers, main.value.id) : [],
)
const attached = computed(() =>
  main.value.type === 'rustik' ? [...main.value.attachedLayerIds] : [],
)
const curtainSummary = computed(
  () =>
    curtains.value
      .filter((choice) => attached.value.includes(choice.layer.id))
      .map((choice) => choice.label)
      .join(', ') || t('light.measure.item.none'),
)
const glasses = computed(() => win.value.widthSegments.filter((s) => s.kind === 'glass'))
const glassId = computed(() => (isMechanicalLayer(main.value) ? main.value.segmentId : null))
const otherSummary = computed(() =>
  layer.value.included ? (layer.value.note ?? '') : t('light.measure.notIncluded'),
)

const chip = computed(() => quickProductChipOf(win.value, main.value))
function addAnother(): void {
  keypad.close()
  if (chip.value === null) return
  const added = props.quick.addProduct(win.value.id, chip.value.key)
  if (added !== null) emit('open', added)
}
function remove(): void {
  const { label } = row.value
  const roomId = props.place.room.id
  keypad.active.value = null
  emit('close')
  item.change((rooms, w, l) => removeProductLayerInRooms(rooms, w, l.id), main.value)
  props.quick.offerUndo(t('light.measure.productDeleted', { name: label }), [roomId])
}

// --- Tutar ve tuş takımı ---

const amount = computed(() => productAmountText(row.value.layers))
const FIELD_LABELS = {
  width: 'light.measure.item.widthShort',
  height: 'light.measure.item.heightShort',
  quantity: 'light.measure.item.quantityShort',
  price: 'light.measure.item.priceShort',
} as const
const keypadTitle = computed(() => {
  const field = active.value?.field
  if (!field) return ''
  const label =
    field === 'width' && isLength.value ? 'light.measure.item.lengthShort' : FIELD_LABELS[field]
  return `${row.value.label}: ${t(label)}`
})
const isActive = (field: string) => active.value?.field === field
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <header class="flex min-h-16 shrink-0 items-center gap-2 border-b px-4 py-2">
      <Button
        variant="ghost"
        size="icon"
        class="-ml-2 size-11"
        :aria-label="$t('light.back')"
        @click="choosing ? $emit('back') : $emit('close')"
      >
        <ChevronLeft class="size-6" aria-hidden="true" />
      </Button>
      <div class="min-w-0 flex-1">
        <h1 class="text-xl font-bold tracking-tight break-words">
          {{
            !choosing
              ? row.label
              : usesFabric
                ? $t('light.measure.catalog.fabricTitle')
                : $t('light.measure.catalog.modelTitle')
          }}
        </h1>
        <p class="text-muted-foreground text-sm break-words">
          {{ choosing ? row.label : place }}
        </p>
      </div>
      <Button
        v-if="!choosing && !readOnly"
        variant="ghost"
        size="icon"
        class="text-muted-foreground -mr-2 size-11"
        :aria-label="$t('light.measure.item.delete', { name: row.label })"
        @click="remove"
      >
        <Trash2 class="size-5" aria-hidden="true" />
      </Button>
    </header>

    <MeasureCatalog
      v-if="choosing"
      :layer="layer"
      :catalog="catalog"
      :read-only="readOnly"
      @pick="pickFabric"
    />

    <template v-else>
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
        <MeasureSection
          :title="$t('light.measure.item.size')"
          :summary="sizeSummary"
          :attention="needsSize"
          :open="section === 'size'"
          @toggle="toggle('size')"
        >
          <div class="flex gap-2">
            <MeasureField
              stacked
              :label="$t(isLength ? 'light.measure.item.length' : 'light.measure.item.width')"
              :value="
                isActive('width')
                  ? text
                  : sizes.width.value === null
                    ? ''
                    : formatMeasurement(sizes.width.value)
              "
              :active="isActive('width')"
              :fresh="!typed"
              :derived="sizes.width.fromWindow"
              :optional="optionalSize"
              :disabled="readOnly"
              @open="item.openField('width')"
            />
            <MeasureField
              v-if="sizes.height !== null"
              stacked
              :label="$t('light.measure.item.height')"
              :value="
                isActive('height')
                  ? text
                  : sizes.height.value === null
                    ? ''
                    : formatMeasurement(sizes.height.value)
              "
              :active="isActive('height')"
              :fresh="!typed"
              :derived="sizes.height.fromWindow"
              :optional="optionalSize"
              :disabled="readOnly"
              @open="item.openField('height')"
            />
          </div>
          <p v-if="derivedText" class="text-muted-foreground text-sm">{{ derivedText }}</p>
          <div v-if="suggestions.length > 0" class="flex flex-wrap gap-2">
            <Button
              v-for="suggestion in suggestions"
              :key="suggestion.kind + suggestion.width"
              variant="secondary"
              class="h-11 px-3 tabular-nums"
              @click="item.useSuggestion(suggestion)"
            >
              {{ suggestionText(suggestion) }}
            </Button>
          </div>
        </MeasureSection>

        <div
          v-if="parts.length > 0"
          class="bg-muted mt-4 flex gap-1 rounded-lg p-1"
          role="group"
          :aria-label="$t('light.measure.item.part')"
        >
          <button
            v-for="part in parts"
            :key="part.id"
            type="button"
            class="focus-visible:ring-ring min-h-11 flex-1 rounded-md font-semibold outline-none focus-visible:ring-3"
            :class="part.id === layer.id && 'bg-card shadow-xs'"
            :aria-pressed="part.id === layer.id"
            @click="item.selectPart(part.id)"
          >
            {{ part.label }}
          </button>
        </div>

        <MeasureSection
          link
          :title="$t(usesFabric ? 'light.measure.item.fabric' : 'light.measure.item.model')"
          :summary="pricing.fabricName ?? $t('light.measure.item.none')"
          @toggle="(keypad.close(), $emit('choose'))"
        />

        <MeasureSection
          v-if="second === 'variant'"
          :title="$t('light.measure.item.variant')"
          :summary="variantName"
          :open="section === 'variant'"
          @toggle="toggle('variant')"
        >
          <div class="flex flex-wrap gap-2">
            <Button
              v-for="variant in variants"
              :key="variant.id"
              :variant="variant.id === layer.pricing.variantId ? 'default' : 'outline'"
              class="h-auto min-h-11 px-4 whitespace-normal"
              :aria-pressed="variant.id === layer.pricing.variantId"
              :disabled="readOnly"
              @click="pickVariant(variant.id)"
            >
              {{ variant.name }}
            </Button>
          </div>
          <Button
            v-if="canAddVariant"
            variant="outline"
            class="h-12 w-full border-dashed"
            @click="add('variant')"
          >
            <Plus aria-hidden="true" />{{ $t('settings.variants.add') }}
          </Button>
        </MeasureSection>

        <MeasureSection
          v-if="second === 'pleat'"
          :title="$t('light.measure.item.pleat')"
          :summary="pleatName"
          :open="section === 'pleat'"
          @toggle="toggle('pleat')"
        >
          <p v-if="pleats.length === 0" class="text-muted-foreground text-sm">
            {{ $t(canAdd ? 'light.measure.item.noPleat' : 'light.measure.item.noPleatManual') }}
          </p>
          <div class="flex flex-wrap gap-2">
            <Button
              v-for="pleat in pleats"
              :key="pleat.id"
              :variant="pleat.id === layer.pricing.pleatTypeId ? 'default' : 'outline'"
              class="h-auto min-h-11 px-4 whitespace-normal"
              :aria-pressed="pleat.id === layer.pricing.pleatTypeId"
              :disabled="readOnly"
              @click="pickPleat(pleat.id)"
            >
              {{ pleat.name }}
              <span class="opacity-75">{{ formatPleatRatio(pleat.ratio) }}</span>
            </Button>
          </div>
          <Button
            v-if="canAdd"
            variant="outline"
            class="h-12 w-full border-dashed"
            @click="add('pleat')"
          >
            <Plus aria-hidden="true" />{{ $t('settings.pleat.add') }}
          </Button>
        </MeasureSection>

        <MeasureSection
          :title="$t('light.measure.item.price')"
          :summary="priceSummary"
          :open="section === 'price'"
          @toggle="toggle('price')"
        >
          <div class="flex gap-2">
            <MeasureField
              stacked
              optional
              :label="$t('light.measure.item.quantity', { unit: unitText })"
              :value="
                isActive('quantity')
                  ? text
                  : layer.pricing.quantity === null
                    ? ''
                    : formatQuantityNumber(layer.pricing.quantity, quantity.unit)
              "
              :active="isActive('quantity')"
              :fresh="!typed"
              :derived="!layer.pricing.quantityManual"
              :disabled="readOnly"
              @open="item.openField('quantity')"
            />
            <MeasureField
              stacked
              optional
              :label="$t('light.measure.item.unitPrice')"
              :value="
                isActive('price')
                  ? text
                  : layer.pricing.unitPrice === null
                    ? ''
                    : formatMoneyAmount(layer.pricing.unitPrice)
              "
              :active="isActive('price')"
              :fresh="!typed"
              :disabled="readOnly"
              @open="item.openField('price')"
            />
          </div>
          <template v-if="quantity.missing === 'allowance'">
            <p class="text-muted-foreground text-sm">
              {{ $t('light.measure.item.noAllowance') }}
            </p>
            <Button
              v-if="canAdd"
              variant="outline"
              class="h-12 w-full border-dashed"
              @click="add('allowance')"
            >
              {{ $t('light.measure.item.enterAllowance') }}
            </Button>
          </template>
          <p v-else-if="quantity.hint" class="text-muted-foreground text-sm">{{ quantity.hint }}</p>
          <Button
            v-if="quantity.showReset && !readOnly && quantity.missing !== 'allowance'"
            variant="secondary"
            class="h-11"
            @click="(keypad.close(), item.resetQuantity())"
          >
            {{
              quantity.suggested === null
                ? $t('light.measure.item.resetPlain')
                : $t('light.measure.item.reset', {
                    value: formatQuantity(quantity.suggested, quantity.unit),
                  })
            }}
          </Button>
          <div v-if="drift && fabric" class="flex items-center gap-3 text-sm">
            <span class="text-muted-foreground min-w-0 flex-1">
              {{
                $t('records.measureEdit.pricing.catalogChanged', {
                  text: fabricPriceUnitText(fabric),
                })
              }}
            </span>
            <Button
              variant="outline"
              class="h-11"
              @click="(keypad.close(), item.setFabric(fabric.id))"
            >
              {{ $t('records.measureEdit.pricing.catalogUpdate') }}
            </Button>
          </div>
        </MeasureSection>

        <MeasureSection
          :title="$t('light.measure.item.addons')"
          :summary="addonSummary"
          :open="section === 'addons'"
          @toggle="toggle('addons')"
        >
          <LayerCalcCard
            :key="layer.id"
            data-light-wrapped
            :window-id="win.id"
            :layer="layer"
            :read-only="readOnly"
            @edit="edit"
          />
        </MeasureSection>

        <MeasureSection
          v-if="main.type === 'rustik'"
          :title="$t('light.measure.item.curtains')"
          :summary="curtainSummary"
          :open="section === 'curtains'"
          @toggle="toggle('curtains')"
        >
          <RustikAttachments
            data-light-wrapped
            :layers="win.productLayers"
            :rustik-id="main.id"
            :model-value="attached"
            :disabled="readOnly"
            @update:model-value="
              (ids) => edit((rooms) => setRustikAttachmentsInRooms(rooms, win.id, main.id, ids))
            "
          />
        </MeasureSection>

        <MeasureSection
          v-if="hasOptions"
          :title="$t('light.measure.item.options')"
          :summary="optionsSummary(main) || $t('light.measure.item.none')"
          :open="section === 'options'"
          @toggle="toggle('options')"
        >
          <OptionsRows
            stacked
            :win="win"
            :layer="main"
            :catalog="catalog"
            :read-only="readOnly"
            @edit="edit"
          />
        </MeasureSection>

        <MeasureSection
          :title="$t('light.measure.item.other')"
          :summary="otherSummary"
          :open="section === 'other'"
          @toggle="toggle('other')"
        >
          <MeasureNote
            :key="layer.id"
            :model-value="layer.note"
            :label="$t('light.measure.item.note')"
            :disabled="readOnly"
            @commit="
              (note) =>
                item.change((rooms, w, l) =>
                  setNoteInRooms(rooms, w, { kind: 'product', layerId: l.id }, note),
                )
            "
          />
          <label class="flex min-h-11 items-center justify-between gap-3 font-semibold">
            {{ $t('light.measure.item.included') }}
            <Switch
              :model-value="layer.included"
              :disabled="readOnly"
              @update:model-value="
                (on) =>
                  item.change((rooms, w, l) => setLayerIncludedInRooms(rooms, w, l.id, on === true))
              "
            />
          </label>
          <div v-if="isMechanicalLayer(main) && glasses.length > 1" class="space-y-1.5">
            <p class="text-sm font-semibold">{{ $t('light.measure.item.glass') }}</p>
            <div class="flex flex-wrap gap-2">
              <Button
                v-for="(glass, index) in glasses"
                :key="glass.id"
                :variant="glass.id === glassId ? 'default' : 'outline'"
                class="h-11 px-4"
                :aria-pressed="glass.id === glassId"
                :disabled="readOnly"
                @click="
                  edit((rooms) => setMechanicalSegmentInRooms(rooms, win.id, main.id, glass.id))
                "
              >
                {{ $t('light.measure.item.glassN', { n: index + 1 }) }}
              </Button>
            </div>
          </div>
          <Button
            v-if="chip && !readOnly"
            variant="secondary"
            class="h-12 w-full"
            @click="addAnother"
          >
            {{ $t('light.measure.item.another', { name: chip.label }) }}
          </Button>
        </MeasureSection>

        <div v-if="peerCount > 0" class="space-y-1.5 pt-4">
          <Button variant="secondary" class="h-12 w-full" @click="item.applyToPeers()">
            {{
              $t(main.type === 'fon' ? 'light.measure.item.applyFon' : 'light.measure.item.apply', {
                n: peerCount,
              })
            }}
          </Button>
          <p class="text-muted-foreground text-sm">
            {{
              $t(
                usesFabric
                  ? 'light.measure.item.applyHintFabric'
                  : 'light.measure.item.applyHintModel',
              )
            }}
          </p>
        </div>
      </div>

      <PleatTypeFormSheet
        :open="adding === 'pleat'"
        :existing="catalog.pleatTypes"
        @update:open="adding = null"
        @saved="(pleat) => (addedPleat = pleat.id)"
      />
      <VariantFormSheet
        :open="adding === 'variant'"
        :product-type="layer.type"
        :existing="catalog.productVariants"
        @update:open="adding = null"
        @saved="(variant) => (addedVariant = variant.id)"
      />
      <AllowanceSheet
        v-if="adding === 'allowance'"
        :settings="catalog.settings"
        @close="adding = null"
        @saved="allowanceAdded = true"
      />

      <MeasureKeypad
        v-if="active"
        :title="keypadTitle"
        @key="keypad.press"
        @next="item.next()"
        @skip="item.skip()"
        @close="keypad.close()"
      />
      <footer
        v-else
        class="flex shrink-0 items-center gap-3 border-t px-4 pt-2 pb-[calc(0.6rem+env(safe-area-inset-bottom))]"
      >
        <p class="min-w-0 flex-1">
          <span class="text-muted-foreground block text-sm">
            {{ $t('light.measure.item.amount') }}
          </span>
          <b class="text-xl tabular-nums" data-testid="amount">{{ amount }}</b>
        </p>
        <Button class="h-12 px-8" @click="$emit('close')">
          {{ $t('light.measure.item.ok') }}
        </Button>
      </footer>
    </template>
  </div>
</template>
