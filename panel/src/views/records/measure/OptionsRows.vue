<script setup lang="ts">
import {
  setLayerChainSideInRooms,
  setLayerOptionsInRooms,
  type LayerEditCatalog,
} from '@shared/domain/layerEdits'
import { optionsFormRows, type ChipChoice, type OptionsAction } from '@shared/domain/optionsForm'
import type { ProductLayer, Room, Window } from '@shared/domain/types'

/**
 * Seçenek satırları: tabletle AYNI bildirimsel model (`optionsFormRows`, shared) çizilir; kural yazılmaz. Her etkileşim hazır
 * bir `OptionsAction` verir (yama ya da zincir yönü), anında düzenleyiciye gider. `stacked`: telefonda başlık üstte.
 */
const props = defineProps<{
  win: Window
  layer: ProductLayer
  catalog: LayerEditCatalog
  readOnly: boolean
  stacked?: boolean
}>()
const emit = defineEmits<{ edit: [updater: (rooms: Room[]) => Room[]] }>()
const { confirm } = useConfirm()

const chipClass = (on: boolean) => [
  props.stacked ? 'min-h-11' : 'min-h-10',
  'flex min-w-16 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold outline-none focus-visible:ring-2 disabled:opacity-60',
  on
    ? 'border-primary bg-primary text-primary-foreground'
    : ['border-line-strong hover:bg-accent', props.stacked ? 'bg-card' : 'bg-white'],
]
const rows = computed(() => optionsFormRows(props.win, props.layer))

function perform(action: OptionsAction | null): void {
  const { id } = props.layer
  if (action === null || props.readOnly) return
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
      contentClass: props.stacked ? undefined : 'canvas-light',
    })
    if (!ok) return
  }
  perform(choice.action)
}
</script>

<template>
  <template v-for="(row, index) in rows" :key="index">
    <p v-if="row.kind === 'info'" class="text-muted-foreground text-sm">{{ row.text }}</p>
    <div v-else :class="stacked ? 'space-y-1.5' : 'flex items-start gap-4'">
      <span
        class="text-foreground text-sm font-semibold"
        :class="stacked ? 'block' : 'flex min-h-10 w-28 shrink-0 items-center'"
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
            class="h-11 w-14 cursor-pointer rounded-md border bg-white"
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
            class="size-11 text-lg"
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
            class="size-11 text-lg"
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
          :class="stacked ? 'h-11' : 'bg-white'"
          @change="perform(row.set(($event.target as HTMLInputElement).value))"
        />
      </div>
    </div>
  </template>
  <p v-if="rows.length === 0" class="text-muted-foreground text-sm">
    {{ $t('records.measureEdit.options.none') }}
  </p>
</template>
