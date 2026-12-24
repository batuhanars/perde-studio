<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  setLayerChainSideInRooms,
  setLayerOptionsInRooms,
  type LayerEditCatalog,
} from '@shared/domain/layerEdits'
import { optionsFormRows, type ChipChoice, type OptionsAction } from '@shared/domain/optionsForm'
import type { Room, Window } from '@shared/domain/types'
import { productCanvasMeasure } from '@shared/drawing/productLayerGeometry'
import LayerPreview from './LayerPreview.vue'

/**
 * Ürün seçenekleri (Web D4a4, düzen Teslim BR: solda canlı önizleme, sağda satırlar): tabletle AYNI bildirimsel model (`optionsFormRows`, shared) çizilir; kural yazılmaz. Her
 * etkileşim hazır bir `OptionsAction` verir (yama ya da zincir yönü), anında düzenleyiciye gider.
 */
const props = defineProps<{
  open: boolean
  win: Window
  layerId: string | null
  label: string
  catalog: LayerEditCatalog
  ribbonSpacingCm: number | null
  readOnly: boolean
}>()
const emit = defineEmits<{ close: []; edit: [updater: (rooms: Room[]) => Room[]] }>()
const { confirm } = useConfirm()

const layer = computed(() => props.win.productLayers.find((l) => l.id === props.layerId) ?? null)
const measure = computed(() =>
  layer.value === null ? null : productCanvasMeasure(layer.value, props.win),
)
/** Önizleme alanı (dp); kutuya oranı korunarak sığar. */
const PREVIEW_AREA = { width: 256, height: 320 }
const chipClass = (on: boolean): string[] => [
  'flex min-h-10 min-w-16 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold outline-none focus-visible:ring-2 disabled:opacity-60',
  on
    ? 'border-primary bg-primary text-primary-foreground'
    : 'border-line-strong hover:bg-accent bg-white',
]
const rows = computed(() => (layer.value ? optionsFormRows(props.win, layer.value) : []))

function perform(action: OptionsAction | null): void {
  const id = props.layerId
  if (action === null || id === null || props.readOnly) return
  emit('edit', (rooms) =>
    action.kind === 'patch'
      ? setLayerOptionsInRooms(rooms, props.win.id, id, action.patch, props.catalog)
      : setLayerChainSideInRooms(rooms, props.win.id, id, action.side),
  )
}

async function choose(choice: ChipChoice): Promise<void> {
  if (choice.confirm) {
    const ok = await confirm({
      title: choice.confirm.title,
      description: choice.confirm.message,
      confirmLabel: choice.confirm.confirmLabel,
      cancelLabel: 'Vazgeç',
      variant: 'destructive',
      contentClass: 'canvas-light',
    })
    if (!ok) return
  }
  perform(choice.action)
}

const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)
</script>

<template>
  <Dialog :open="open" @update:open="(value) => !value && emit('close')">
    <DialogContent
      class="canvas-light flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl sm:p-0"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <div class="border-b bg-white p-5 pr-12">
        <DialogTitle class="text-foreground text-lg font-semibold">
          {{ label }} · {{ $t('records.measureEdit.options.title') }}
        </DialogTitle>
        <DialogDescription class="text-muted-foreground text-sm">
          {{ $t('records.measureEdit.options.description') }}
        </DialogDescription>
      </div>
      <div class="flex min-h-0 flex-1 flex-col sm:min-h-[24rem] sm:flex-row">
        <div
          v-if="layer"
          class="flex shrink-0 flex-col border-b bg-white p-4 sm:w-72 sm:border-r sm:border-b-0"
        >
          <LayerPreview
            class="h-36 sm:h-80"
            :win="win"
            :layer="layer"
            :ribbon-spacing-cm="ribbonSpacingCm"
            :width="PREVIEW_AREA.width"
            :height="PREVIEW_AREA.height"
          />
          <p v-if="measure" class="text-muted-foreground pt-2 text-center font-semibold">
            {{ measure }}
          </p>
        </div>
        <div class="bg-surface-alt min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
          <template v-for="(row, index) in rows" :key="index">
            <p v-if="row.kind === 'info'" class="text-muted-foreground text-sm">{{ row.text }}</p>
            <div v-else class="flex items-start gap-4">
              <span
                class="text-foreground flex min-h-10 w-28 shrink-0 items-center text-sm font-semibold"
              >
                {{ row.kind === 'switch' || row.kind === 'trim' ? row.label : row.title }}
              </span>
              <div class="flex min-h-10 min-w-0 flex-1 flex-wrap items-center gap-2">
                <template v-if="row.kind === 'color'">
                  <input
                    type="color"
                    :value="row.value ?? '#ffffff'"
                    :disabled="readOnly"
                    :aria-label="row.dialogTitle"
                    class="h-9 w-14 cursor-pointer rounded-md border bg-white"
                    @change="perform(row.set(($event.target as HTMLInputElement).value))"
                  />
                  <Button
                    v-if="row.value !== null"
                    type="button"
                    size="sm"
                    variant="outline"
                    :disabled="readOnly"
                    @click="perform(row.set(null))"
                  >
                    {{ $t('records.measureEdit.options.clear') }}
                  </Button>
                  <RecentColors
                    class="w-full"
                    :disabled="readOnly"
                    :selected="row.value"
                    @pick="(hex) => perform(row.set(hex))"
                  />
                </template>

                <template v-else-if="row.kind === 'chips'">
                  <button
                    v-for="choice in row.choices"
                    :key="choice.key"
                    type="button"
                    :disabled="readOnly"
                    :aria-pressed="choice.selected"
                    :class="chipClass(choice.selected)"
                    @click="choose(choice)"
                  >
                    <span
                      v-if="choice.swatch"
                      class="border-line-strong size-4 rounded-full border"
                      :style="{ backgroundColor: choice.swatch }"
                    />
                    {{ choice.label }}
                  </button>
                </template>

                <Switch
                  v-else-if="row.kind === 'switch'"
                  :model-value="row.on"
                  :disabled="readOnly"
                  :aria-label="row.label"
                  @update:model-value="perform(row.action)"
                />

                <template v-else-if="row.kind === 'stepper'">
                  <Button
                    type="button"
                    variant="outline"
                    class="size-10 text-lg"
                    :aria-label="row.decreaseLabel"
                    :disabled="readOnly || row.decrease === null"
                    @click="perform(row.decrease)"
                  >
                    −
                  </Button>
                  <span class="w-10 text-center text-lg font-semibold tabular-nums">
                    {{ row.value }}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    class="size-10 text-lg"
                    :aria-label="row.increaseLabel"
                    :disabled="readOnly"
                    @click="perform(row.increase)"
                  >
                    +
                  </Button>
                </template>

                <template v-else-if="row.kind === 'trim'">
                  <Switch
                    :model-value="row.value !== null"
                    :disabled="readOnly"
                    :aria-label="row.label"
                    @update:model-value="(on) => on !== true && perform(row.set(null))"
                  />
                  <button
                    v-for="side in row.sides"
                    :key="side.side"
                    type="button"
                    :disabled="readOnly"
                    :aria-pressed="row.value === side.side"
                    :class="chipClass(row.value === side.side)"
                    @click="perform(row.set(side.side))"
                  >
                    {{ side.label }}
                  </button>
                </template>

                <Input
                  v-else-if="row.kind === 'text'"
                  :model-value="row.value"
                  :placeholder="row.placeholder"
                  :aria-label="row.accessibilityLabel"
                  :disabled="readOnly"
                  class="bg-white"
                  @change="perform(row.set(($event.target as HTMLInputElement).value))"
                />
              </div>
            </div>
          </template>
          <p v-if="rows.length === 0" class="text-muted-foreground text-sm">
            {{ $t('records.measureEdit.options.none') }}
          </p>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
