<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { fabricUnitLabel, UNIT_DISPLAY_ORDER, type ProductVariant } from '@shared/domain/catalog'
import { createProductVariant } from '@shared/domain/catalogSettingsWrite'
import type { FabricUnit, ProductType } from '@shared/domain/types'
import { newId } from '@shared/lib/id'
import { variantWriteEntries } from '@shared/sync/catalogSettingsWrite'

/**
 * Yeni tür formu (Web D10b §3.3, tabletteki `ProductVariantFormBox`, yalnız ekleme): Ad (zorunlu) → Birim (yeni
 * türde m²) → Tür farkı (TL / birim, boş = ücretsiz). Kural `createProductVariant`; hata metni doğrulayıcının.
 * Mevcut türün düzenlemesi satır içindedir (`VariantRow`).
 */
const props = defineProps<{
  open: boolean
  productType: ProductType
  /** Mükerrer denetimi ve sıra için firmanın tüm türleri (arşivliler dahil). */
  existing: readonly ProductVariant[]
}>()
const emit = defineEmits<{ 'update:open': [value: boolean]; saved: [variant: ProductVariant] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const write = useCompanyWrite()
const { t } = useI18n()
const { writeErrorText } = useWriteError()

const name = ref('')
const unit = ref<FabricUnit>('m2')
const priceText = ref('')
const ruleError = ref<string | null>(null)

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    name.value = ''
    unit.value = 'm2'
    priceText.value = ''
    ruleError.value = null
    write.reset()
  },
  { immediate: true },
)

const errorText = computed(
  () => ruleError.value ?? (write.error.value ? writeErrorText(write.error.value) : null),
)

async function save(): Promise<void> {
  if (name.value.trim() === '' || write.isPending.value) return
  const outcome = createProductVariant(
    props.productType,
    name.value,
    priceText.value,
    unit.value,
    props.existing,
    newId(),
  )
  if (!outcome.ok) {
    ruleError.value = outcome.error
    return
  }
  try {
    await write.mutateAsync(variantWriteEntries(outcome.variant))
  } catch {
    return // hata formda gösterilir, girilenler durur
  }
  notifySuccess(t('feedback.variantAdded'))
  emit('update:open', false)
  emit('saved', outcome.variant)
}
</script>

<template>
  <Sheet :open="open" @update:open="(value) => emit('update:open', value)">
    <SheetContent
      side="right"
      class="gap-0 p-0"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <form class="flex h-full flex-col" @submit.prevent="save">
        <SheetHeader class="border-b p-6">
          <SheetTitle>{{ $t('settings.variants.newTitle') }}</SheetTitle>
          <SheetDescription>{{ $t('settings.variants.formDescription') }}</SheetDescription>
        </SheetHeader>

        <div class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="space-y-1.5">
            <Label for="variant-name">{{ $t('settings.variants.name') }}</Label>
            <Input
              id="variant-name"
              :placeholder="$t('examples.variant')"
              v-model="name"
              autocomplete="off"
              autofocus
              @input="ruleError = null"
            />
          </div>
          <div class="space-y-1.5">
            <Label>{{ $t('settings.variants.unit') }}</Label>
            <div class="flex gap-2">
              <Button
                v-for="option in UNIT_DISPLAY_ORDER"
                :key="option"
                type="button"
                size="sm"
                class="flex-1"
                :variant="option === unit ? 'default' : 'outline'"
                :aria-pressed="option === unit"
                @click="((unit = option), (ruleError = null))"
              >
                {{ fabricUnitLabel(option) }}
              </Button>
            </div>
          </div>
          <div class="space-y-1.5">
            <Label for="variant-price">{{
              $t('settings.variants.price', { unit: fabricUnitLabel(unit) })
            }}</Label>
            <Input
              id="variant-price"
              v-model="priceText"
              inputmode="decimal"
              autocomplete="off"
              @input="ruleError = null"
            />
          </div>
          <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
        </div>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('settings.variants.cancel') }}
          </Button>
          <Button type="submit" :disabled="name.trim() === '' || write.isPending.value">
            {{
              write.isPending.value ? $t('settings.variants.saving') : $t('settings.variants.save')
            }}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
