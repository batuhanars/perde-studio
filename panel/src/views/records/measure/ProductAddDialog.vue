<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { fabricLabel, type Fabric } from '@shared/domain/catalog'
import {
  COMPONENT_STEP_TITLES,
  componentTargetChoices,
  firstComponentStep,
  stepAfterComponentLayer,
  type ComponentFlowStep,
} from '@shared/domain/componentFlow'
import {
  LAYER_COMPONENTS,
  componentDetailKind,
  componentTargets,
  componentUnavailableHint,
  componentUsesCatalog,
  layerComponentLabel,
  type ComponentDetail,
  type LayerComponent,
} from '@shared/domain/layerComponents'
import {
  addFonInRooms,
  addFonPairInRooms,
  addGuneslikInRooms,
  addLayerComponentInRooms,
  addMechanicalInRooms,
  addMechanicalToEmptyGlassesInRooms,
  addRustikInRooms,
  addTulInRooms,
  addWallpaperInRooms,
  type LayerEditCatalog,
} from '@shared/domain/layerEdits'
import { OPTION_LABELS, type TulGather } from '@shared/domain/productOptions'
import { bulkSwitchState, fonChoices, isProductTypeDisabled } from '@shared/domain/productPicker'
import {
  PRODUCT_GROUPS,
  PRODUCT_TYPES,
  isMechanicalType,
  type ProductType,
} from '@shared/domain/productTypes'
import type { CurtainSide, Room, Window } from '@shared/domain/types'
import { fonChoiceSample } from '@shared/drawing/productSample'
import CatalogPicker from './CatalogPicker.vue'
import ProductSampleCard from './ProductSampleCard.vue'
import RustikAttachments from './RustikAttachments.vue'

/**
 * Ürün Ekle (Web D4a4, tablet `ProductPicker`): tür seçimi, Fon > taraf, Rustik > perdeler, Bileşen > perde · detay · katalog.
 * Kural ve pasiflik shared'dan (`productPicker`, `componentFlow`, `layerComponents`); ekleme sonrası pencere kapanır.
 */
const props = defineProps<{
  open: boolean
  win: Window
  catalog: LayerEditCatalog
}>()
const emit = defineEmits<{ close: []; edit: [updater: (rooms: Room[]) => Room[]] }>()

type Mode = 'types' | 'fon' | 'rustik' | 'component'
const mode = ref<Mode>('types')
const bulkWanted = ref(false)
const rustikIds = ref<string[]>([])

const bulk = computed(() => bulkSwitchState(props.win, bulkWanted.value))
/** Bütün gruplar aynı ızgarada: kartlar aynı boyda, mekaniklerin yedisi geniş ekranda tek satır. */
const CARD_GRID_CLASS = 'grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-7'
const GATHER_SIDES: readonly TulGather[] = ['left', 'right', 'both']
const SIDES: readonly CurtainSide[] = ['left', 'right']

// Bileşen akışı durumu.
const component = ref<LayerComponent | null>(null)
const step = ref<ComponentFlowStep>('layer')
const targetId = ref<string | null>(null)
const detail = ref<ComponentDetail>(null)
const targets = computed(() =>
  component.value === null ? [] : componentTargets(props.win.productLayers, component.value),
)
const targetChoices = computed(() =>
  component.value === null ? [] : componentTargetChoices(props.win.productLayers, component.value),
)
const target = computed(() => targets.value.find((l) => l.id === targetId.value) ?? null)
const detailKind = computed(() =>
  component.value === null || target.value === null
    ? null
    : componentDetailKind(component.value, target.value),
)

function reset(): void {
  mode.value = 'types'
  bulkWanted.value = false
  rustikIds.value = []
  component.value = null
  targetId.value = null
  detail.value = null
}
function close(): void {
  reset()
  emit('close')
}
watch(
  () => props.open,
  (open) => {
    if (open) reset()
  },
)

function add(updater: (rooms: Room[]) => Room[]): void {
  emit('edit', updater)
  close()
}

function pickType(type: ProductType): void {
  if (isProductTypeDisabled(props.win, type, bulk.value.on)) return
  const id = props.win.id
  if (type === 'fon') mode.value = 'fon'
  else if (type === 'rustik') mode.value = 'rustik'
  else if (type === 'tul') add((rooms) => addTulInRooms(rooms, id))
  else if (type === 'guneslik') add((rooms) => addGuneslikInRooms(rooms, id, props.catalog))
  else if (type === 'duvar_kagidi') add((rooms) => addWallpaperInRooms(rooms, id, props.catalog))
  else if (isMechanicalType(type)) {
    if (bulk.value.on) add((rooms) => addMechanicalToEmptyGlassesInRooms(rooms, id, type))
    else add((rooms) => addMechanicalInRooms(rooms, id, type))
  }
}

function startComponent(next: LayerComponent): void {
  component.value = next
  detail.value = null
  const list = componentTargets(props.win.productLayers, next)
  targetId.value = list.length === 1 ? list[0].id : null
  const kind = list.length === 1 ? componentDetailKind(next, list[0]) : null
  step.value = firstComponentStep(list, kind, next)
  mode.value = 'component'
}
function chooseTarget(id: string): void {
  targetId.value = id
  const chosen = targets.value.find((l) => l.id === id)
  if (chosen === undefined || component.value === null) return
  step.value = stepAfterComponentLayer(
    componentDetailKind(component.value, chosen),
    component.value,
  )
}
function finishComponent(nextDetail: ComponentDetail, pick: Fabric | null): void {
  const layerId = targetId.value
  const kind = component.value
  if (layerId === null || kind === null) return
  const picked =
    pick === null ? null : { label: fabricLabel(pick), unit: pick.unit, unitPrice: pick.unitPrice }
  add((rooms) => addLayerComponentInRooms(rooms, props.win.id, layerId, kind, nextDetail, picked))
}
function chooseDetail(next: ComponentDetail): void {
  detail.value = next
  if (component.value !== null && componentUsesCatalog(component.value)) step.value = 'catalog'
  else finishComponent(next, null)
}

const title = computed(() => {
  if (mode.value === 'fon') return 'Fon · Taraf'
  if (mode.value === 'rustik') return 'Rustik · Perdeler'
  if (mode.value === 'component' && component.value !== null)
    return `${layerComponentLabel(component.value)} · ${COMPONENT_STEP_TITLES[step.value]}`
  return 'Ürün Ekle'
})

const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)
</script>

<template>
  <Dialog :open="open" @update:open="(value) => !value && close()">
    <DialogContent
      class="canvas-light flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl sm:p-0"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <div class="border-b bg-white p-5 pr-12">
        <DialogTitle class="text-foreground text-lg font-semibold">{{ title }}</DialogTitle>
        <DialogDescription class="text-muted-foreground text-sm">
          {{ $t('records.measureEdit.add.description') }}
        </DialogDescription>
      </div>
      <div class="bg-surface-alt min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
        <template v-if="mode === 'types'">
          <label v-if="bulk.show" class="flex items-center justify-between gap-3">
            <span class="text-foreground text-sm font-semibold">
              {{ $t('records.measureEdit.add.bulk') }}
            </span>
            <Switch
              :model-value="bulk.on"
              :disabled="!bulk.available"
              :aria-label="$t('records.measureEdit.add.bulk')"
              @update:model-value="(on) => (bulkWanted = on === true)"
            />
          </label>
          <section v-for="group in PRODUCT_GROUPS" :key="group.group" class="space-y-2">
            <h4 class="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              {{ group.label }}
            </h4>
            <div :class="CARD_GRID_CLASS">
              <ProductSampleCard
                v-for="definition in PRODUCT_TYPES.filter((d) => d.group === group.group)"
                :key="definition.type"
                :label="definition.label"
                :sample="definition.type"
                :disabled="isProductTypeDisabled(win, definition.type, bulk.on)"
                @pick="pickType(definition.type)"
              />
            </div>
          </section>
          <section class="space-y-2">
            <h4 class="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              {{ $t('records.measureEdit.add.component') }}
            </h4>
            <div class="flex flex-wrap gap-2">
              <div v-for="entry in LAYER_COMPONENTS" :key="entry.component">
                <Button
                  type="button"
                  variant="outline"
                  :disabled="componentUnavailableHint(win.productLayers, entry.component) !== null"
                  @click="startComponent(entry.component)"
                >
                  {{ entry.label }}
                </Button>
                <p
                  v-if="componentUnavailableHint(win.productLayers, entry.component)"
                  class="text-muted-foreground mt-0.5 text-xs"
                >
                  {{ componentUnavailableHint(win.productLayers, entry.component) }}
                </p>
              </div>
            </div>
          </section>
        </template>

        <div v-else-if="mode === 'fon'" :class="CARD_GRID_CLASS">
          <ProductSampleCard
            v-for="choice in fonChoices(win)"
            :key="choice.label"
            :label="choice.label"
            :sample="fonChoiceSample(choice)"
            @pick="
              add((rooms) =>
                choice.kind === 'side'
                  ? addFonInRooms(rooms, win.id, choice.side)
                  : addFonPairInRooms(rooms, win.id, choice.segmentId),
              )
            "
          />
        </div>

        <div v-else-if="mode === 'rustik'" class="space-y-4">
          <RustikAttachments v-model="rustikIds" :layers="win.productLayers" />
          <Button
            type="button"
            @click="add((rooms) => addRustikInRooms(rooms, win.id, rustikIds, catalog))"
          >
            {{ $t('records.measureEdit.add.confirm') }}
          </Button>
        </div>

        <div v-else-if="mode === 'component'" class="space-y-3">
          <div v-if="step === 'layer'" class="flex flex-wrap gap-2">
            <Button
              v-for="choice in targetChoices"
              :key="choice.layer.id"
              type="button"
              variant="outline"
              @click="chooseTarget(choice.layer.id)"
            >
              {{ choice.label }}
            </Button>
          </div>

          <div v-else-if="step === 'detail'" class="flex flex-wrap gap-2">
            <template v-if="detailKind === 'gatherSide'">
              <Button
                v-for="side in GATHER_SIDES"
                :key="side"
                type="button"
                variant="outline"
                @click="chooseDetail(side)"
              >
                {{ OPTION_LABELS.gather[side] }}
              </Button>
            </template>
            <template v-else-if="detailKind === 'side'">
              <Button
                v-for="side in SIDES"
                :key="side"
                type="button"
                variant="outline"
                @click="chooseDetail(side)"
              >
                {{ OPTION_LABELS.side[side] }}
              </Button>
            </template>
            <template v-else-if="detailKind === 'color'">
              <input
                type="color"
                value="#ffffff"
                :aria-label="$t('records.measureEdit.add.ribbonColor')"
                class="h-9 w-14 cursor-pointer rounded-md border"
                @change="chooseDetail(($event.target as HTMLInputElement).value)"
              />
              <Button type="button" variant="outline" @click="chooseDetail(null)">
                {{ $t('records.measureEdit.add.noColor') }}
              </Button>
              <RecentColors class="w-full" @pick="chooseDetail" />
            </template>
            <Button v-else type="button" variant="outline" @click="chooseDetail(null)">
              {{ $t('records.measureEdit.add.confirm') }}
            </Button>
          </div>

          <div v-else-if="step === 'catalog'" class="space-y-3">
            <CatalogPicker
              :fabrics="catalog.fabrics"
              category="side_product"
              :selected-id="null"
              @pick="(fabric) => finishComponent(detail, fabric)"
              @clear="() => undefined"
            />
            <Button type="button" variant="outline" @click="finishComponent(detail, null)">
              {{ $t('records.measureEdit.add.noCatalog') }}
            </Button>
          </div>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
