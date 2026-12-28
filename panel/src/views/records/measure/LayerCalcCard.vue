<script setup lang="ts">
import { layerCalcLines } from '@shared/domain/layerCalc'
import {
  addLayerAddonInRooms,
  removeLayerAddonInRooms,
  updateLayerAddonInRooms,
} from '@shared/domain/layerEdits'
import { parseMoney, parseNum } from '@shared/domain/measurement'
import { formatMoney } from '@shared/domain/pricing'
import type { LayerAddon, ProductLayer, QuantityUnit, Room } from '@shared/domain/types'

/** Hesap kartı: ürün satırı, ek kalemler (ekle, düzenle, kaldır) ve toplam. Kurallar shared'da. */
const props = defineProps<{ windowId: string; layer: ProductLayer; readOnly: boolean }>()
const emit = defineEmits<{ edit: [updater: (rooms: Room[]) => Room[]] }>()

const calc = computed(() => layerCalcLines(props.layer))

function run(updater: (rooms: Room[]) => Room[]): void {
  if (!props.readOnly) emit('edit', updater)
}

// Ek kalem formu: `null` kapalı, `'new'` yeni, aksi halde düzenlenen kalemin kimliği.
const addonForm = ref<'new' | string | null>(null)
const addonName = ref('')
const addonUnit = ref<QuantityUnit>('adet')
const addonQuantity = ref('')
const addonPrice = ref('')
const addonError = ref(false)
const ADDON_UNITS: QuantityUnit[] = ['adet', 'mt', 'm2']

function openAddonForm(addon: LayerAddon | null): void {
  addonForm.value = addon === null ? 'new' : addon.id
  addonName.value = addon?.name ?? ''
  addonUnit.value = addon?.unit ?? 'adet'
  addonQuantity.value =
    addon?.quantity === null || addon === null ? '' : String(addon.quantity).replace('.', ',')
  addonPrice.value =
    addon?.unitPrice === null || addon === null ? '' : String(addon.unitPrice).replace('.', ',')
  addonError.value = false
}
function saveAddon(): void {
  const quantity = addonQuantity.value.trim() === '' ? null : parseNum(addonQuantity.value)
  const unitPrice = addonPrice.value.trim() === '' ? null : parseMoney(addonPrice.value)
  const invalid =
    addonName.value.trim() === '' ||
    (addonQuantity.value.trim() !== '' && quantity === null) ||
    (addonPrice.value.trim() !== '' && unitPrice === null)
  if (invalid) {
    addonError.value = true
    return
  }
  const input = { name: addonName.value, unit: addonUnit.value, quantity, unitPrice }
  const form = addonForm.value
  if (form === 'new')
    run((rooms) => addLayerAddonInRooms(rooms, props.windowId, props.layer.id, input))
  else if (form !== null)
    run((rooms) => updateLayerAddonInRooms(rooms, props.windowId, props.layer.id, form, input))
  addonForm.value = null
}
function removeAddon(id: string): void {
  run((rooms) => removeLayerAddonInRooms(rooms, props.windowId, props.layer.id, id))
}
function unitLabel(value: QuantityUnit): string {
  return value === 'm2' ? 'm²' : value
}
</script>

<template>
  <div class="space-y-2">
    <ul class="space-y-2 rounded-lg border p-3 text-sm">
      <li
        v-for="line in calc.lines"
        :key="line.addonId ?? 'base'"
        class="flex items-start justify-between gap-2"
        :class="line.counted ? '' : 'text-muted-foreground'"
      >
        <div class="min-w-0">
          <p class="text-foreground font-semibold break-words">
            {{ line.addonId === null ? line.name : `+ ${line.name}` }}
          </p>
          <p class="text-xs">{{ line.quantityText }} × {{ line.priceText }}</p>
        </div>
        <div class="flex items-center gap-1">
          <span class="font-semibold tabular-nums">{{ line.totalText }}</span>
          <template v-if="line.addonId !== null && !readOnly">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              @click="openAddonForm(layer.addons.find((a) => a.id === line.addonId) ?? null)"
            >
              {{ $t('records.measureEdit.pricing.edit') }}
            </Button>
            <Button type="button" size="sm" variant="ghost" @click="removeAddon(line.addonId)">
              {{ $t('records.measureEdit.pricing.remove') }}
            </Button>
          </template>
        </div>
      </li>
      <li class="flex items-baseline justify-between border-t pt-2">
        <span class="text-foreground font-bold">{{ $t('records.measureEdit.pricing.total') }}</span>
        <span class="text-foreground font-bold tabular-nums">{{ formatMoney(calc.total) }}</span>
      </li>
    </ul>

    <Button
      v-if="addonForm === null && !readOnly"
      type="button"
      variant="outline"
      @click="openAddonForm(null)"
    >
      {{ $t('records.measureEdit.pricing.addAddon') }}
    </Button>
    <form
      v-else-if="addonForm !== null"
      class="space-y-2 rounded-lg border p-3"
      @submit.prevent="saveAddon"
    >
      <Input
        v-model="addonName"
        :placeholder="$t('records.measureEdit.pricing.addonName')"
        :aria-label="$t('records.measureEdit.pricing.addonName')"
      />
      <div class="grid grid-cols-3 gap-2">
        <select
          v-model="addonUnit"
          :aria-label="$t('records.measureEdit.pricing.addonUnit')"
          class="border-input bg-background h-9 rounded-md border px-2 text-sm"
        >
          <option v-for="u in ADDON_UNITS" :key="u" :value="u">{{ unitLabel(u) }}</option>
        </select>
        <Input
          v-model="addonQuantity"
          inputmode="decimal"
          :placeholder="$t('records.measureEdit.pricing.quantity')"
          :aria-label="$t('records.measureEdit.pricing.quantity')"
        />
        <Input
          v-model="addonPrice"
          inputmode="decimal"
          :placeholder="$t('records.measureEdit.pricing.unitPrice')"
          :aria-label="$t('records.measureEdit.pricing.unitPrice')"
        />
      </div>
      <p v-if="addonError" class="text-destructive text-xs" role="alert">
        {{ $t('records.measureEdit.pricing.addonInvalid') }}
      </p>
      <div class="flex gap-2">
        <Button type="submit" size="sm">{{ $t('records.measureEdit.pricing.addonSave') }}</Button>
        <Button type="button" size="sm" variant="outline" @click="addonForm = null">
          {{ $t('records.measureEdit.pricing.addonCancel') }}
        </Button>
      </div>
    </form>
  </div>
</template>
