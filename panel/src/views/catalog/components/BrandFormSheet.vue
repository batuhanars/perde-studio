<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import type { Brand } from '@shared/domain/brand'
import { createBrand, editBrand, type BrandInput } from '@shared/domain/brandWrite'
import { newId } from '@shared/lib/id'
import type { Fabric } from '@shared/domain/catalog'
import { brandWriteEntries } from '@shared/sync/brandWrite'

/**
 * Marka bilgileri formu (Teslim Revize BC §5, yalnız yönetici): ad zorunlu, tedarikçi firma adı / telefon / e-posta /
 * adres / not isteğe bağlı. Ad değişince markanın bütün kayıtlarının `brand` metni AYNI yazımda yeni ada çekilir
 * (sunucu tetiği "metin kazanır" kuralıyla çalışır). Başka bir markayla "zaten var" ad reddedilir, benzer ad uyarır.
 */
const props = defineProps<{
  open: boolean
  brand: Brand | null
  brands: readonly Brand[]
  fabrics: readonly Fabric[]
}>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { t } = useI18n()

const empty = (): BrandInput => ({
  name: '',
  supplierName: '',
  phone: '',
  email: '',
  address: '',
  note: '',
})
const form = ref<BrandInput>(empty())
const ruleError = ref<string | null>(null)
const similarWarning = ref<string | null>(null)

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    const source = props.brand
    form.value = source
      ? {
          name: source.name,
          supplierName: source.supplierName ?? '',
          phone: source.phone ?? '',
          email: source.email ?? '',
          address: source.address ?? '',
          note: source.note ?? '',
        }
      : empty()
    ruleError.value = null
    similarWarning.value = null
    write.reset()
  },
  { immediate: true },
)

const errorText = computed(
  () => ruleError.value ?? (write.error.value ? writeErrorText(write.error.value) : null),
)

async function save(): Promise<void> {
  const previous = props.brand
  if (write.isPending.value) return
  // Yeni marka (Teslim Revize BF2): `brand` null iken form boş açılır ve yeni satır yazar.
  const created =
    previous === null
      ? createBrand(form.value, props.brands, new Date().toISOString(), newId())
      : null
  const edited =
    previous === null ? null : editBrand(previous, form.value, props.brands, props.fabrics)
  const outcome = created ?? edited
  if (outcome === null) return
  if (!outcome.ok) {
    ruleError.value =
      outcome.reason === 'exists'
        ? created !== null && outcome.existing
          ? t('catalog.brand.exists', { name: outcome.existing.name })
          : t('catalog.brandForm.errors.exists')
        : t(`catalog.brandForm.errors.${outcome.reason}`)
    return
  }
  similarWarning.value =
    outcome.similar.length > 0
      ? t('catalog.brand.similar', { names: outcome.similar.map((b) => b.name).join(', ') })
      : null
  const rows =
    created?.ok === true
      ? brandWriteEntries(created.brand)
      : edited?.ok === true && previous !== null
        ? brandWriteEntries(edited.brand, previous, edited.fabrics, props.fabrics)
        : []
  try {
    await write.mutateAsync(rows)
  } catch {
    return // hata formda gösterilir, girilenler durur
  }
  notifySuccess(t(previous === null ? 'feedback.brandAdded' : 'feedback.brandSaved'))
  emit('update:open', false)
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
          <SheetTitle>{{
            brand === null ? $t('catalog.brandForm.newTitle') : $t('catalog.brandForm.title')
          }}</SheetTitle>
          <SheetDescription>{{
            brand === null
              ? $t('catalog.brandForm.newDescription')
              : $t('catalog.brandForm.description')
          }}</SheetDescription>
        </SheetHeader>

        <div class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="space-y-1.5">
            <Label for="brand-name">{{ $t('catalog.brandForm.name') }}</Label>
            <Input
              id="brand-name"
              :placeholder="$t('examples.brand')"
              v-model="form.name"
              autocomplete="off"
              @input="((ruleError = null), (similarWarning = null))"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="brand-supplier">{{ $t('catalog.brandForm.supplierName') }}</Label>
            <Input
              id="brand-supplier"
              :placeholder="$t('examples.supplier')"
              v-model="form.supplierName"
              autocomplete="off"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="brand-phone">{{ $t('catalog.brandForm.phone') }}</Label>
            <Input
              id="brand-phone"
              :placeholder="$t('examples.phone')"
              v-model="form.phone"
              type="tel"
              autocomplete="off"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="brand-email">{{ $t('catalog.brandForm.email') }}</Label>
            <Input
              id="brand-email"
              :placeholder="$t('examples.email')"
              v-model="form.email"
              type="email"
              autocomplete="off"
              @input="ruleError = null"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="brand-address">{{ $t('catalog.brandForm.address') }}</Label>
            <Input
              id="brand-address"
              :placeholder="$t('examples.address')"
              v-model="form.address"
              autocomplete="off"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="brand-note">{{ $t('catalog.brandForm.note') }}</Label>
            <Input
              id="brand-note"
              :placeholder="$t('examples.note')"
              v-model="form.note"
              autocomplete="off"
            />
          </div>
          <p v-if="similarWarning" class="text-destructive text-sm">{{ similarWarning }}</p>
          <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
        </div>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('catalog.form.cancel') }}
          </Button>
          <Button type="submit" :disabled="form.name.trim() === '' || write.isPending.value">
            {{ write.isPending.value ? $t('catalog.form.saving') : $t('catalog.form.save') }}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
