<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { LayerEditCatalog } from '@shared/domain/layerEdits'
import type { Room, Window } from '@shared/domain/types'
import { productCanvasMeasure } from '@shared/drawing/productLayerGeometry'
import LayerPreview from './LayerPreview.vue'
import OptionsRows from './OptionsRows.vue'

/** Ürün seçenekleri (Web D4a4, düzen Teslim BR): solda canlı önizleme, sağda satırlar (`OptionsRows`). */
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

const layer = computed(() => props.win.productLayers.find((l) => l.id === props.layerId) ?? null)
const measure = computed(() =>
  layer.value === null ? null : productCanvasMeasure(layer.value, props.win),
)
/** Önizleme alanı (dp); kutuya oranı korunarak sığar. */
const PREVIEW_AREA = { width: 256, height: 320 }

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
          <OptionsRows
            v-if="layer"
            :win="win"
            :layer="layer"
            :catalog="catalog"
            :read-only="readOnly"
            @edit="(updater) => emit('edit', updater)"
          />
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
