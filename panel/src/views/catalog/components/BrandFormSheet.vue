<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { Plus } from 'lucide-vue-next'
import type { Brand } from '@shared/domain/brand'
import { createBrand, editBrand, type BrandInput } from '@shared/domain/brandWrite'
import { newId } from '@shared/lib/id'
import type { Fabric } from '@shared/domain/catalog'
import { brandWriteEntries } from '@shared/sync/brandWrite'
import { buildPushPayloadFromRows } from '@shared/sync/pushPayload'
import { withSupplierLink } from '@shared/sync/supplierWrite'
import type { SupplierInput } from '@shared/domain/supplier'
import SupplierFormSheet from './SupplierFormSheet.vue'

/**
 * Marka bilgileri formu (Teslim Revize BC §5, yalnız yönetici): ad zorunlu, tedarikçi seçimi (TD) ve not isteğe
 * bağlı. Markanın tedarikçi firma adı / telefon / e-posta / adres alanları elle girilmez: bağlı tedarikçiden sunucu
 * aynalar. Ad değişince markanın bütün kayıtlarının `brand` metni AYNI yazımda yeni ada çekilir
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

const supplierData = useSupplierData()
const suppliers = computed(() => supplierData.data.value?.suppliers ?? [])
const previousSupplierId = computed(() =>
  props.brand === null
    ? null
    : (supplierData.data.value?.brandSupplierIds.get(props.brand.id) ?? null),
)
const NO_SUPPLIER = 'none'
const supplierChoice = ref(NO_SUPPLIER)
const supplierId = computed(() =>
  supplierChoice.value === NO_SUPPLIER ? null : supplierChoice.value,
)
const newSupplierOpen = ref(false)
/** Arşivdekiler seçilemez; markanın bağlı olduğu arşivde olsa da listede durur. */
const choices = computed(() =>
  suppliers.value
    .filter((s) => s.archivedAt === null || s.id === previousSupplierId.value)
    .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
)
const selected = computed(() => suppliers.value.find((s) => s.id === supplierId.value) ?? null)
const selectedDetails = computed(() =>
  [selected.value?.contactName, selected.value?.phone, selected.value?.email]
    .filter(Boolean)
    .join(' · '),
)

/** Tedarikçiye bağlanmamış markada elle girilmiş eski bilgi (tedarikçi açarken alanlara aktarılır). */
const legacy = computed(() => {
  const source = props.brand
  if (source === null || previousSupplierId.value !== null) return ''
  return [source.supplierName, source.phone, source.email, source.address]
    .filter(Boolean)
    .join(' · ')
})
const supplierPrefill = computed((): Partial<SupplierInput> => {
  const source = props.brand
  if (legacy.value === '' || source === null) return {}
  return {
    name: source.supplierName ?? source.name,
    phone: source.phone ?? '',
    email: source.email ?? '',
    address: source.address ?? '',
  }
})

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
    form.value = source ? { ...empty(), name: source.name, note: source.note ?? '' } : empty()
    supplierChoice.value = previousSupplierId.value ?? NO_SUPPLIER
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
  const brand = created?.ok === true ? created.brand : edited?.ok === true ? edited.brand : null
  if (brand === null) return
  const rows =
    previous === null
      ? brandWriteEntries(brand)
      : brandWriteEntries(
          // Tedarikçi alanları formda yok: markadaki değerler olduğu gibi kalır (aynalama sunucuda).
          {
            ...brand,
            supplierName: previous.supplierName,
            phone: previous.phone,
            email: previous.email,
            address: previous.address,
          },
          previous,
          edited?.ok === true ? edited.fabrics : [],
          props.fabrics,
        )
  const built = buildPushPayloadFromRows(rows)
  const linkChanged = supplierId.value !== previousSupplierId.value
  try {
    await write.mutateAsync(
      linkChanged && built.ok ? withSupplierLink(built.payload, brand.id, supplierId.value) : rows,
    )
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
            <Label for="brand-supplier">{{ $t('catalog.brandForm.supplier') }}</Label>
            <Select v-model="supplierChoice">
              <SelectTrigger id="brand-supplier" class="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem :value="NO_SUPPLIER">{{
                  $t('catalog.brandForm.noSupplier')
                }}</SelectItem>
                <SelectItem v-for="s in choices" :key="s.id" :value="s.id">
                  {{ s.name }}
                </SelectItem>
              </SelectContent>
            </Select>
            <p v-if="selectedDetails" class="text-muted-foreground text-sm">
              {{ selectedDetails }}
            </p>
            <p v-else-if="legacy && supplierId === null" class="text-muted-foreground text-sm">
              {{ $t('catalog.brandForm.legacy', { info: legacy }) }}
            </p>
            <Button type="button" variant="outline" size="sm" @click="newSupplierOpen = true">
              <Plus aria-hidden="true" />{{ $t('catalog.supplierForm.newButton') }}
            </Button>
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
  <!-- Marka formundan sonra gelmeli: sonra yazılan pencere üstte açılır. -->
  <SupplierFormSheet
    v-model:open="newSupplierOpen"
    :supplier="null"
    :suppliers="suppliers"
    :prefill="supplierPrefill"
    @saved="(id) => (supplierChoice = id)"
  />
</template>
