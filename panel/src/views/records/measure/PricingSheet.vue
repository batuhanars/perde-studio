<script setup lang="ts">
import { toast } from 'vue-sonner'
import { formatPleatRatio, type Fabric } from '@shared/domain/catalog'
import type { LayerEditCatalog } from '@shared/domain/layerEdits'
import {
  applyPricingToPeersInRooms,
  resetLayerQuantityInRooms,
  setLayerFabricInRooms,
  setLayerIncludedInRooms,
  setLayerPleatInRooms,
  setLayerQuantityInRooms,
  setLayerUnitPriceInRooms,
  setLayerVariantInRooms,
} from '@shared/domain/layerEdits'
import { canApplyPricingToPeers } from '@shared/domain/pricingPeers'
import {
  activePleatChoices,
  fabricPriceUnitText,
  pricingCatalogScope,
  pricingStepTitles,
  pricingVariantChips,
} from '@shared/domain/pricingPanel'
import {
  catalogDrift,
  formatQuantity,
  layerQuantityUnit,
  suggestedQuantity,
} from '@shared/domain/pricing'
import { secondStepOf } from '@shared/domain/pricingSteps'
import { productTypeLabel } from '@shared/domain/productTypes'
import type { QuantityUnit, Room, Window } from '@shared/domain/types'
import CatalogPicker from './CatalogPicker.vue'
import LayerCalcCard from './LayerCalcCard.vue'
import MeasureNumberInput from './MeasureNumberInput.vue'

/**
 * "Kumaş ve Fiyat" (Web D4a4, tablet `PricingModal`): katalog, tür/pile, miktar (önerilen/elle), birim fiyat, siparişe dahil,
 * Hepsine Uygula ve Hesap kartı (ek kalemler). Her değişiklik anında düzenleyiciye gider (otomatik yazma). Kurallar shared'da.
 */
const props = defineProps<{
  open: boolean
  rooms: Room[]
  win: Window
  layerId: string | null
  label: string
  catalog: LayerEditCatalog
  readOnly: boolean
}>()
const emit = defineEmits<{ close: []; edit: [updater: (rooms: Room[]) => Room[]] }>()
const { t } = useI18n()

const layer = computed(() => props.win.productLayers.find((l) => l.id === props.layerId) ?? null)
const scope = computed(() => (layer.value ? pricingCatalogScope(layer.value) : null))
const titles = computed(() => (layer.value ? pricingStepTitles(layer.value) : null))
const second = computed(() => (layer.value ? secondStepOf(layer.value) : null))
const variantChips = computed(() =>
  layer.value ? pricingVariantChips(layer.value, props.catalog.productVariants) : [],
)
const pleats = computed(() => activePleatChoices(props.catalog.pleatTypes))
const selectedFabric = computed(
  () => props.catalog.fabrics.find((f) => f.id === layer.value?.pricing.fabricId) ?? null,
)
const drift = computed(() =>
  layer.value === null || props.readOnly ? null : catalogDrift(layer.value, selectedFabric.value),
)
const unit = computed(() => (layer.value ? layerQuantityUnit(layer.value) : 'm2'))
const suggested = computed(() =>
  layer.value
    ? suggestedQuantity(layer.value, props.win, props.catalog.pleatTypes, props.catalog.settings)
    : null,
)
const canApplyToPeers = computed(
  () => layer.value !== null && canApplyPricingToPeers(props.win, layer.value, props.readOnly),
)

function run(updater: (rooms: Room[], windowId: string, layerId: string) => Room[]): void {
  const id = props.layerId
  if (id === null || props.readOnly) return
  emit('edit', (rooms) => updater(rooms, props.win.id, id))
}

function pickFabric(fabric: Fabric): void {
  run((rooms, w, l) => setLayerFabricInRooms(rooms, w, l, fabric.id, props.catalog).rooms)
}
function refreshFabric(): void {
  if (selectedFabric.value !== null) pickFabric(selectedFabric.value)
}
function clearFabric(): void {
  run((rooms, w, l) => setLayerFabricInRooms(rooms, w, l, null, props.catalog).rooms)
}
function pickVariant(id: string | null): void {
  run((rooms, w, l) => setLayerVariantInRooms(rooms, w, l, id, props.catalog))
}
function pickPleat(id: string | null): void {
  run((rooms, w, l) => setLayerPleatInRooms(rooms, w, l, id, props.catalog))
}
function setQuantity(value: number | null): void {
  run((rooms, w, l) => setLayerQuantityInRooms(rooms, w, l, value, props.catalog))
}
function resetQuantity(): void {
  run((rooms, w, l) => resetLayerQuantityInRooms(rooms, w, l, props.catalog))
}
function setPrice(value: number | null): void {
  run((rooms, w, l) => setLayerUnitPriceInRooms(rooms, w, l, value, props.catalog))
}
function setIncluded(on: boolean): void {
  run((rooms, w, l) => setLayerIncludedInRooms(rooms, w, l, on))
}
function applyToPeers(): void {
  const id = props.layerId
  if (id === null || layer.value === null) return
  const preview = applyPricingToPeersInRooms(props.rooms, props.win.id, id, props.catalog)
  if (preview.count === 0) return
  emit('edit', (rooms) => applyPricingToPeersInRooms(rooms, props.win.id, id, props.catalog).rooms)
  toast.success(
    t('records.measureEdit.pricing.applied', {
      count: preview.count,
      name: productTypeLabel(layer.value.type),
    }),
  )
}

function unitLabel(value: QuantityUnit): string {
  return value === 'm2' ? 'm²' : value
}
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)
</script>

<template>
  <Sheet :open="open" @update:open="(value) => !value && emit('close')">
    <SheetContent
      side="right"
      class="canvas-light w-full gap-0 p-0 sm:max-w-lg"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <SheetHeader class="border-b p-6">
        <SheetTitle>{{ label }} · {{ $t('records.measureEdit.pricing.title') }}</SheetTitle>
        <SheetDescription>{{ $t('records.measureEdit.pricing.description') }}</SheetDescription>
      </SheetHeader>
      <div v-if="layer && scope && titles" class="flex-1 space-y-6 overflow-y-auto p-6">
        <section class="space-y-2">
          <h4 class="text-foreground font-bold">{{ titles.catalog }}</h4>
          <CatalogPicker
            :fabrics="catalog.fabrics"
            :category="scope.category"
            :units="scope.fabricUnits"
            :selected-id="layer.pricing.fabricId"
            :disabled="readOnly"
            @pick="pickFabric"
            @clear="clearFabric"
          />
          <div
            v-if="drift && selectedFabric"
            class="text-muted-foreground flex items-center justify-between gap-3 text-sm"
          >
            <span>{{
              $t('records.measureEdit.pricing.catalogChanged', {
                text: fabricPriceUnitText(selectedFabric),
              })
            }}</span>
            <button
              type="button"
              class="border-primary text-primary rounded-lg border px-3 py-1.5 font-semibold"
              @click="refreshFabric"
            >
              {{ $t('records.measureEdit.pricing.catalogUpdate') }}
            </button>
          </div>
        </section>

        <section v-if="second === 'variant'" class="space-y-2">
          <h4 class="text-foreground font-bold">{{ titles.variant }}</h4>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="variant in variantChips"
              :key="variant.id"
              type="button"
              :disabled="readOnly"
              :aria-pressed="layer.pricing.variantId === variant.id"
              class="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-60"
              :class="
                layer.pricing.variantId === variant.id
                  ? 'border-primary bg-primary/10'
                  : 'bg-card hover:bg-accent'
              "
              @click="pickVariant(layer.pricing.variantId === variant.id ? null : variant.id)"
            >
              {{ variant.name }}
            </button>
          </div>
        </section>

        <section v-if="second === 'pleat'" class="space-y-2">
          <h4 class="text-foreground font-bold">{{ titles.pleat }}</h4>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="pleat in pleats"
              :key="pleat.id"
              type="button"
              :disabled="readOnly"
              :aria-pressed="layer.pricing.pleatTypeId === pleat.id"
              class="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-60"
              :class="
                layer.pricing.pleatTypeId === pleat.id
                  ? 'border-primary bg-primary/10'
                  : 'bg-card hover:bg-accent'
              "
              @click="pickPleat(layer.pricing.pleatTypeId === pleat.id ? null : pleat.id)"
            >
              {{ pleat.name }}
              <span class="text-muted-foreground text-xs">{{ formatPleatRatio(pleat.ratio) }}</span>
            </button>
          </div>
        </section>

        <section class="grid grid-cols-2 gap-3">
          <div class="space-y-1">
            <p class="text-muted-foreground text-xs font-bold uppercase">
              {{ $t('records.measureEdit.pricing.quantity') }} ({{ unitLabel(unit) }})
            </p>
            <MeasureNumberInput
              :model-value="layer.pricing.quantity"
              :label="$t('records.measureEdit.pricing.quantity')"
              :disabled="readOnly"
              @commit="setQuantity"
            />
            <p class="text-muted-foreground text-xs">
              {{ $t('records.measureEdit.pricing.suggested') }}:
              {{ formatQuantity(suggested, unit) }}
            </p>
            <Button
              v-if="layer.pricing.quantityManual"
              type="button"
              size="sm"
              variant="outline"
              :disabled="readOnly"
              @click="resetQuantity"
            >
              {{ $t('records.measureEdit.pricing.resetQuantity') }}
            </Button>
          </div>
          <div class="space-y-1">
            <p class="text-muted-foreground text-xs font-bold uppercase">
              {{ $t('records.measureEdit.pricing.unitPrice') }} (TL)
            </p>
            <MeasureNumberInput
              mode="money"
              :model-value="layer.pricing.unitPrice"
              :label="$t('records.measureEdit.pricing.unitPrice')"
              :disabled="readOnly"
              @commit="setPrice"
            />
          </div>
        </section>

        <label class="flex items-center justify-between gap-3">
          <span class="text-foreground text-sm font-semibold">
            {{ $t('records.measureEdit.pricing.included') }}
          </span>
          <Switch
            :model-value="layer.included"
            :disabled="readOnly"
            :aria-label="$t('records.measureEdit.pricing.included')"
            @update:model-value="(on) => setIncluded(on === true)"
          />
        </label>

        <Button v-if="canApplyToPeers" type="button" variant="outline" @click="applyToPeers">
          {{ $t('records.measureEdit.pricing.applyToPeers') }}
        </Button>

        <section class="space-y-2">
          <h4 class="text-foreground font-bold">{{ $t('records.measureEdit.pricing.calc') }}</h4>
          <LayerCalcCard
            :window-id="win.id"
            :layer="layer"
            :read-only="readOnly"
            @edit="(updater) => emit('edit', updater)"
          />
        </section>
      </div>
    </SheetContent>
  </Sheet>
</template>
