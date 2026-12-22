<script setup lang="ts">
import {
  setLayerChainSideInRooms,
  setLayerOptionsInRooms,
  type LayerEditCatalog,
} from '@shared/domain/layerEdits'
import { optionsFormRows, type ChipChoice, type OptionsAction } from '@shared/domain/optionsForm'
import type { Room, Window } from '@shared/domain/types'

/**
 * Ürün seçenekleri (Web D4a4): tabletle AYNI bildirimsel model (`optionsFormRows`, shared) çizilir; kural yazılmaz. Her
 * etkileşim hazır bir `OptionsAction` verir (yama ya da zincir yönü), anında düzenleyiciye gider.
 */
const props = defineProps<{
  open: boolean
  win: Window
  layerId: string | null
  label: string
  catalog: LayerEditCatalog
  readOnly: boolean
}>()
const emit = defineEmits<{ close: []; edit: [updater: (rooms: Room[]) => Room[]] }>()
const { confirm } = useConfirm()

const layer = computed(() => props.win.productLayers.find((l) => l.id === props.layerId) ?? null)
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
  <Sheet :open="open" @update:open="(value) => !value && emit('close')">
    <SheetContent
      side="right"
      class="canvas-light w-full gap-0 p-0 sm:max-w-lg"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <SheetHeader class="border-b p-6">
        <SheetTitle>{{ label }} · {{ $t('records.measureEdit.options.title') }}</SheetTitle>
        <SheetDescription>{{ $t('records.measureEdit.options.description') }}</SheetDescription>
      </SheetHeader>
      <div class="flex-1 space-y-5 overflow-y-auto p-6">
        <template v-for="(row, index) in rows" :key="index">
          <div v-if="row.kind === 'color'" class="space-y-1">
            <p class="text-foreground text-sm font-bold">{{ row.title }}</p>
            <div class="flex items-center gap-2">
              <input
                type="color"
                :value="row.value ?? '#ffffff'"
                :disabled="readOnly"
                :aria-label="row.dialogTitle"
                class="h-9 w-14 cursor-pointer rounded-md border"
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
            </div>
            <RecentColors
              :disabled="readOnly"
              :selected="row.value"
              @pick="(hex) => perform(row.set(hex))"
            />
          </div>

          <div v-else-if="row.kind === 'chips'" class="space-y-1">
            <p class="text-foreground text-sm font-bold">{{ row.title }}</p>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="choice in row.choices"
                :key="choice.key"
                type="button"
                :disabled="readOnly"
                :aria-pressed="choice.selected"
                class="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-60"
                :class="
                  choice.selected ? 'border-primary bg-primary/10' : 'bg-card hover:bg-accent'
                "
                @click="choose(choice)"
              >
                {{ choice.label }}
              </button>
            </div>
          </div>

          <label v-else-if="row.kind === 'switch'" class="flex items-center justify-between gap-3">
            <span class="text-foreground text-sm font-semibold">{{ row.label }}</span>
            <Switch
              :model-value="row.on"
              :disabled="readOnly"
              :aria-label="row.label"
              @update:model-value="perform(row.action)"
            />
          </label>

          <div v-else-if="row.kind === 'stepper'" class="flex items-center justify-between gap-3">
            <span class="text-foreground text-sm font-bold">{{ row.title }}</span>
            <div class="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                :aria-label="row.decreaseLabel"
                :disabled="readOnly || row.decrease === null"
                @click="perform(row.decrease)"
              >
                −
              </Button>
              <span class="w-6 text-center font-semibold tabular-nums">{{ row.value }}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                :aria-label="row.increaseLabel"
                :disabled="readOnly"
                @click="perform(row.increase)"
              >
                +
              </Button>
            </div>
          </div>

          <div v-else-if="row.kind === 'trim'" class="space-y-1">
            <label class="flex items-center justify-between gap-3">
              <span class="text-foreground text-sm font-semibold">{{ row.label }}</span>
              <Switch
                :model-value="row.value !== null"
                :disabled="readOnly"
                :aria-label="row.label"
                @update:model-value="(on) => on !== true && perform(row.set(null))"
              />
            </label>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="side in row.sides"
                :key="side.side"
                type="button"
                :disabled="readOnly"
                :aria-pressed="row.value === side.side"
                class="rounded-lg border px-3 py-1.5 text-sm font-semibold disabled:opacity-60"
                :class="
                  row.value === side.side
                    ? 'border-primary bg-primary/10'
                    : 'bg-card hover:bg-accent'
                "
                @click="perform(row.set(side.side))"
              >
                {{ side.label }}
              </button>
            </div>
          </div>

          <div v-else-if="row.kind === 'text'" class="space-y-1">
            <p class="text-foreground text-sm font-bold">{{ row.title }}</p>
            <Input
              :model-value="row.value"
              :placeholder="row.placeholder"
              :aria-label="row.accessibilityLabel"
              :disabled="readOnly"
              @change="perform(row.set(($event.target as HTMLInputElement).value))"
            />
          </div>

          <p v-else-if="row.kind === 'info'" class="text-muted-foreground text-sm">
            {{ row.text }}
          </p>
        </template>
        <p v-if="rows.length === 0" class="text-muted-foreground text-sm">
          {{ $t('records.measureEdit.options.none') }}
        </p>
      </div>
    </SheetContent>
  </Sheet>
</template>
