<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import {
  buildFabricInput,
  CATALOG_CATEGORIES,
  catalogCategoryInfo,
  fabricUnitLabel,
  moneyTextError,
  priceToText,
  UNIT_DISPLAY_ORDER,
  type CatalogCategory,
  type Fabric,
} from '@shared/domain/catalog'
import { findExistingBrand, modelSuggestions, type Brand } from '@shared/domain/brand'
import { createBrandNamed, resolveBrandChoice } from '@shared/domain/brandWrite'
import { createFabric, editFabric } from '@shared/domain/catalogWrite'
import type { FabricUnit } from '@shared/domain/types'
import { newId } from '@shared/lib/id'
import { brandWriteEntries } from '@shared/sync/brandWrite'
import { fabricWriteEntries } from '@shared/sync/catalogWrite'
import BrandCombo from './BrandCombo.vue'

/**
 * Katalog kaydı ekle / düzenle formu (Web D8 §2.6). `fabric` verilirse düzenleme, yoksa `initialCategory` grubunda
 * yeni kayıt. Kurallar tabletle aynı saf fonksiyonlardan (`createFabric` / `editFabric`): marka ve model zorunlu,
 * renk boşsa `null`, birim fiyat `parseMoney` (boş = girilmedi), mükerrer kayıt reddedilir.
 */
const props = defineProps<{
  open: boolean
  fabric?: Fabric | null
  initialCategory: CatalogCategory
  /** Mükerrer denetimi için firmanın tüm katalog kayıtları. */
  existing: readonly Fabric[]
  /** Marka listesi (combo ve model önerileri). */
  brands: readonly Brand[]
  /** Kaldırma formun içinde (telefon); tam panelde satır menüsünde. */
  removable?: boolean
}>()
const emit = defineEmits<{ 'update:open': [value: boolean]; saved: [fabric: Fabric] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const write = useCompanyWrite()
const removeFabric = useRemoveFabric()
const { writeErrorText } = useWriteError()
const { t } = useI18n()

const category = ref<CatalogCategory>('fabric')
const brand = ref('')
const model = ref('')
const color = ref('')
const unit = ref<FabricUnit>('mt')
const priceText = ref('')
const ruleError = ref<string | null>(null)

// Her açılışta alanlar kipe göre dolar; açıkken dışarıdan gelen veri yazılanı ezmez.
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    const source = props.fabric ?? null
    category.value = source?.category ?? props.initialCategory
    brand.value = source?.brand ?? ''
    model.value = source?.model ?? ''
    color.value = source?.color ?? ''
    unit.value = source?.unit ?? catalogCategoryInfo(category.value).defaultUnit
    priceText.value = priceToText(source?.unitPrice ?? null)
    ruleError.value = null
    write.reset()
  },
  { immediate: true },
)

const info = computed(() => catalogCategoryInfo(category.value))
// Düzenlenen kaydın birimi grupta izinli değilse çiplere eklenir, kayıt bozulmaz.
const unitOptions = computed<readonly FabricUnit[]>(() => {
  const own = props.fabric?.unit
  return own !== undefined && !info.value.allowedUnits.includes(own)
    ? UNIT_DISPLAY_ORDER.filter((u) => u === own || info.value.allowedUnits.includes(u))
    : info.value.allowedUnits
})

function selectCategory(next: CatalogCategory): void {
  category.value = next
  const nextInfo = catalogCategoryInfo(next)
  // Grup değişince birim izinli değilse izinlinin ilkine düşer (düzenlenen kaydın kendi birimi hariç).
  if (!nextInfo.allowedUnits.includes(unit.value) && unit.value !== props.fabric?.unit) {
    unit.value = nextInfo.defaultUnit
  }
  ruleError.value = null
}

const built = computed(() =>
  buildFabricInput({
    category: category.value,
    brand: brand.value,
    model: model.value,
    color: color.value,
    unit: unit.value,
    priceText: priceText.value,
  }),
)
// Seçili marka (yazılan ad "zaten var" eşleşiyorsa): model önerileri yalnız onun kayıtlarından (BC §3).
const modelOptions = computed(() =>
  modelSuggestions(
    props.existing,
    findExistingBrand(props.brands, brand.value) ?? null,
    category.value,
  ),
)
const priceError = computed(() => moneyTextError(priceText.value))
const errorText = computed(
  () => ruleError.value ?? (write.error.value ? writeErrorText(write.error.value) : null),
)

async function save(): Promise<void> {
  const result = built.value
  if (!result.ok || write.isPending.value) return
  const at = new Date().toISOString()
  const previous = props.fabric ?? undefined
  // Marka kararı: mevcut markaya bağla (ad onunkiyle yazılır) ya da aynı yazımda yeni marka satırı aç (BC §2.5).
  const choice = resolveBrandChoice(props.brands, result.input.brand, null)
  if (choice === null) return
  const created =
    choice.kind === 'new' ? createBrandNamed(choice.name, props.brands, at, newId()) : null
  if (created !== null && !created.ok) return
  const brandRow = choice.kind === 'existing' ? choice.brand : created!.ok ? created!.brand : null
  if (brandRow === null) return
  const input = { ...result.input, brand: brandRow.name, brandId: brandRow.id }
  const outcome = previous
    ? editFabric(previous, input, props.existing, at)
    : createFabric(input, props.existing, at, newId())
  if (!outcome.ok) {
    ruleError.value = t(`catalog.errors.${outcome.reason}`)
    return
  }
  try {
    const entries = fabricWriteEntries(outcome.fabric, previous)
    await write.mutateAsync(
      created?.ok ? [...brandWriteEntries(created.brand), ...entries] : entries,
    )
  } catch {
    return // hata formda gösterilir, girilenler durur
  }
  notifySuccess(t(previous ? 'feedback.productSaved' : 'feedback.productAdded'))
  emit('update:open', false)
  emit('saved', outcome.fabric)
}

async function remove(): Promise<void> {
  if (props.fabric && (await removeFabric(props.fabric))) emit('update:open', false)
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
          <SheetTitle>
            {{ fabric ? $t('catalog.form.editTitle') : info.newLabel }}
          </SheetTitle>
          <SheetDescription>{{ $t('catalog.form.description') }}</SheetDescription>
        </SheetHeader>

        <div class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="space-y-1.5">
            <Label>{{ $t('catalog.form.category') }}</Label>
            <div class="flex flex-wrap gap-2">
              <Button
                v-for="option in CATALOG_CATEGORIES"
                :key="option.category"
                type="button"
                size="sm"
                :variant="option.category === category ? 'default' : 'outline'"
                :aria-pressed="option.category === category"
                @click="selectCategory(option.category)"
              >
                {{ option.label }}
              </Button>
            </div>
          </div>
          <div class="space-y-1.5">
            <Label for="fabric-brand">{{ $t('catalog.form.brand') }}</Label>
            <BrandCombo
              id="fabric-brand"
              v-model="brand"
              :brands="brands"
              @input="ruleError = null"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="fabric-model">{{ $t('catalog.form.model') }}</Label>
            <Input
              id="fabric-model"
              :placeholder="$t('examples.model')"
              v-model="model"
              autocomplete="off"
              list="fabric-model-options"
              @input="ruleError = null"
            />
            <datalist id="fabric-model-options">
              <option v-for="name in modelOptions" :key="name" :value="name" />
            </datalist>
          </div>
          <div class="space-y-1.5">
            <Label for="fabric-color">{{ $t('catalog.form.color') }}</Label>
            <Input
              id="fabric-color"
              :placeholder="$t('examples.color')"
              v-model="color"
              autocomplete="off"
              @input="ruleError = null"
            />
          </div>
          <div class="space-y-1.5">
            <Label>{{ $t('catalog.form.unit') }}</Label>
            <div class="flex gap-2">
              <Button
                v-for="option in unitOptions"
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
            <Label for="fabric-price">{{ $t('catalog.form.price') }}</Label>
            <Input id="fabric-price" v-model="priceText" inputmode="decimal" autocomplete="off" />
            <p v-if="priceError" class="text-destructive text-sm">{{ priceError }}</p>
          </div>
          <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
          <Button
            v-if="removable && fabric"
            type="button"
            variant="destructive-outline"
            class="w-full"
            @click="remove"
          >
            {{ $t('catalog.remove.action') }}
          </Button>
        </div>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('catalog.form.cancel') }}
          </Button>
          <Button type="submit" :disabled="!built.ok || write.isPending.value">
            {{ write.isPending.value ? $t('catalog.form.saving') : $t('catalog.form.save') }}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
