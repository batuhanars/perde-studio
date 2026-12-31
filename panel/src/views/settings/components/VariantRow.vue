<script setup lang="ts">
import { EllipsisVertical } from 'lucide-vue-next'
import { fabricUnitLabel, priceToText, UNIT_DISPLAY_ORDER } from '@shared/domain/catalog'
import type { FabricUnit } from '@shared/domain/types'

/**
 * Tek tür satırı (Web D10b §3.3, tabletteki `VariantRow`): Ad · Birim · Tutar. Kayıt anı tabletle aynı: ad ya da
 * tutar alanından çıkınca ve birim seçilince. `onSave` hata metni döner (`null` = kaydedildi); hata satırın
 * altında kalır, alan yazıldığı gibi durur. Tutar boş = ücretsiz. Aynı satırın kayıtları sıraya girer: ikincisi
 * birincinin tazelemesi bitince, güncel veriyle çalışır (blur + birim tıklaması arka arkaya gelebilir).
 */
const props = defineProps<{
  /** Satırın kimliği (erişilebilirlik etiketleri). */
  label: string
  /** Jaluzide ad düzenlenir; plisede sabit yazı. */
  editableName: boolean
  name: string
  unit: FabricUnit
  unitPrice: number | null
  canWrite: boolean
  removable?: boolean
  onSave: (name: string, priceText: string, unit: FabricUnit) => Promise<string | null>
}>()
const emit = defineEmits<{ remove: [] }>()

const nameDraft = ref(props.name)
const priceDraft = ref(priceToText(props.unitPrice))
const unitDraft = ref<FabricUnit>(props.unit)
const error = ref<string | null>(null)

// Kayıtlı değer dışarıdan değişirse (kaydetme, yenileme) taslak ona döner.
watch(
  () => [props.name, props.unitPrice, props.unit] as const,
  () => {
    nameDraft.value = props.name
    priceDraft.value = priceToText(props.unitPrice)
    unitDraft.value = props.unit
    error.value = null
  },
)

let queue: Promise<void> = Promise.resolve()

function commit(nextUnit: FabricUnit = unitDraft.value): void {
  if (!props.canWrite) return
  const name = nameDraft.value
  const price = priceDraft.value
  queue = queue.then(async () => {
    const failure = await props.onSave(name, price, nextUnit)
    error.value = failure
    if (failure !== null) unitDraft.value = props.unit
    await nextTick()
  })
}

function selectUnit(next: FabricUnit): void {
  if (!props.canWrite || next === unitDraft.value) return
  unitDraft.value = next
  commit(next)
}

defineExpose({ commit: () => commit() })
</script>

<template>
  <div class="space-y-1.5 rounded-xl border px-3 py-2">
    <div class="flex flex-wrap items-center gap-3">
      <div class="min-w-40 flex-[1_1_30%]">
        <Input
          v-if="editableName"
          v-model="nameDraft"
          autocomplete="off"
          :disabled="!canWrite"
          :aria-label="$t('settings.variants.nameLabel', { label })"
          @input="error = null"
          @blur="commit()"
          @keydown.enter.prevent="commit()"
        />
        <span v-else class="font-semibold">{{ name }}</span>
      </div>

      <div
        class="bg-muted relative flex gap-1 rounded-xl border p-1"
        role="radiogroup"
        :aria-label="label"
      >
        <ActiveIndicator :class="['bg-primary dark:bg-primary', !canWrite && 'opacity-50']" />
        <Button
          v-for="option in UNIT_DISPLAY_ORDER"
          :key="option"
          type="button"
          size="sm"
          variant="ghost"
          class="relative"
          :class="
            option === unitDraft &&
            'text-primary-foreground hover:text-primary-foreground hover:bg-transparent dark:hover:bg-transparent'
          "
          :data-state="option === unitDraft ? 'checked' : 'unchecked'"
          :disabled="!canWrite"
          role="radio"
          :aria-checked="option === unitDraft"
          :aria-label="$t('settings.variants.unitLabel', { label, unit: fabricUnitLabel(option) })"
          @click="selectUnit(option)"
        >
          {{ fabricUnitLabel(option) }}
        </Button>
      </div>

      <div class="flex min-w-48 flex-[1_1_20%] items-center gap-2">
        <Input
          v-model="priceDraft"
          inputmode="decimal"
          autocomplete="off"
          class="flex-1"
          :disabled="!canWrite"
          :placeholder="$t('settings.variants.free')"
          :aria-label="$t('settings.variants.priceLabel', { label })"
          @input="error = null"
          @blur="commit()"
          @keydown.enter.prevent="commit()"
        />
        <span class="text-muted-foreground w-20 text-sm font-medium whitespace-nowrap">
          TL / {{ fabricUnitLabel(unitDraft) }}
        </span>
      </div>

      <DropdownMenu v-if="canWrite && removable">
        <DropdownMenuTrigger as-child>
          <Button
            variant="ghost"
            size="icon"
            :aria-label="$t('settings.variants.rowMenu', { label })"
          >
            <EllipsisVertical class="size-[18px]" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" @select="emit('remove')">
            {{ $t('settings.variants.remove.action') }}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <p v-if="error" class="text-destructive text-sm font-medium">{{ error }}</p>
  </div>
</template>
