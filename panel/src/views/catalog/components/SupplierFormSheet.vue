<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import {
  createSupplier,
  editSupplier,
  filterTaxNumberInput,
  type Supplier,
  type SupplierInput,
} from '@shared/domain/supplier'
import { newId } from '@shared/lib/id'
import { supplierPayload } from '@shared/sync/supplierWrite'

/**
 * Tedarikçi formu (TD, yalnız yönetici): ad zorunlu, gerisi isteğe bağlı. Vergi numarası 10 (VKN) ya da 11 (TCKN)
 * hane. Vergi bilgisi hiçbir belgeye basılmaz. Marka formundan da açılır; kaydedince `saved` yeni kimliği verir.
 */
const props = defineProps<{
  open: boolean
  supplier: Supplier | null
  suppliers: readonly Supplier[]
  /** Yeni kayıtta alanları önceden doldurur (markanın eski tedarikçi bilgisi). */
  prefill?: Partial<SupplierInput>
}>()
const emit = defineEmits<{ 'update:open': [value: boolean]; saved: [id: string] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { t } = useI18n()

const empty = (): SupplierInput => ({
  name: '',
  contactName: '',
  phone: '',
  email: '',
  address: '',
  taxOffice: '',
  taxNumber: '',
  note: '',
})
const form = ref<SupplierInput>(empty())
const ruleError = ref<string | null>(null)

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    const source = props.supplier
    form.value = source
      ? {
          name: source.name,
          contactName: source.contactName ?? '',
          phone: source.phone ?? '',
          email: source.email ?? '',
          address: source.address ?? '',
          taxOffice: source.taxOffice ?? '',
          taxNumber: source.taxNumber ?? '',
          note: source.note ?? '',
        }
      : { ...empty(), ...props.prefill }
    ruleError.value = null
    write.reset()
  },
  { immediate: true },
)

const errorText = computed(
  () => ruleError.value ?? (write.error.value ? writeErrorText(write.error.value) : null),
)

/** Aynı adla başka kayıt: uyarı, engel değil. */
const sameNameWarning = computed(() => {
  const result = createSupplier(
    { ...empty(), name: form.value.name },
    props.suppliers.filter((s) => s.id !== props.supplier?.id),
    '',
    '',
  )
  return result.ok && result.sameName
    ? t('catalog.supplierForm.sameName', { name: result.sameName.name })
    : null
})

function setTaxNumber(value: string | number): void {
  form.value.taxNumber = filterTaxNumberInput(String(value))
  ruleError.value = null
}

async function save(): Promise<void> {
  if (write.isPending.value) return
  const previous = props.supplier
  const outcome =
    previous === null
      ? createSupplier(form.value, props.suppliers, new Date().toISOString(), newId())
      : editSupplier(previous, form.value, props.suppliers)
  if (!outcome.ok) {
    ruleError.value = t(`catalog.supplierForm.errors.${outcome.reason}`)
    return
  }
  const payload = supplierPayload(outcome.supplier, previous ?? undefined)
  if (payload.tables.suppliers !== undefined) {
    try {
      await write.mutateAsync(payload)
    } catch {
      return // hata formda gösterilir, girilenler durur
    }
  }
  notifySuccess(t(previous === null ? 'feedback.supplierAdded' : 'feedback.supplierSaved'))
  emit('saved', outcome.supplier.id)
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
      <form class="flex h-full flex-col" @submit.prevent.stop="save">
        <SheetHeader class="border-b p-6">
          <SheetTitle>{{
            supplier === null
              ? $t('catalog.supplierForm.newTitle')
              : $t('catalog.supplierForm.title')
          }}</SheetTitle>
          <SheetDescription>{{ $t('catalog.supplierForm.description') }}</SheetDescription>
        </SheetHeader>

        <div class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="space-y-1.5">
            <Label for="supplier-name">{{ $t('catalog.supplierForm.name') }}</Label>
            <Input
              id="supplier-name"
              v-model="form.name"
              :placeholder="$t('examples.supplier')"
              autocomplete="off"
              @input="ruleError = null"
            />
            <p v-if="sameNameWarning" class="text-destructive text-sm">{{ sameNameWarning }}</p>
          </div>
          <div class="space-y-1.5">
            <Label for="supplier-contact">{{ $t('catalog.supplierForm.contactName') }}</Label>
            <Input
              id="supplier-contact"
              v-model="form.contactName"
              :placeholder="$t('examples.name')"
              autocomplete="off"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="supplier-phone">{{ $t('catalog.supplierForm.phone') }}</Label>
            <Input
              id="supplier-phone"
              v-model="form.phone"
              type="tel"
              :placeholder="$t('examples.phone')"
              autocomplete="off"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="supplier-email">{{ $t('catalog.supplierForm.email') }}</Label>
            <Input
              id="supplier-email"
              v-model="form.email"
              type="email"
              :placeholder="$t('examples.email')"
              autocomplete="off"
              @input="ruleError = null"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="supplier-address">{{ $t('catalog.supplierForm.address') }}</Label>
            <Input
              id="supplier-address"
              v-model="form.address"
              :placeholder="$t('examples.address')"
              autocomplete="off"
            />
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <Label for="supplier-tax-office">{{ $t('catalog.supplierForm.taxOffice') }}</Label>
              <Input
                id="supplier-tax-office"
                v-model="form.taxOffice"
                :placeholder="$t('examples.taxOffice')"
                autocomplete="off"
              />
            </div>
            <div class="space-y-1.5">
              <Label for="supplier-tax-number">{{ $t('catalog.supplierForm.taxNumber') }}</Label>
              <Input
                id="supplier-tax-number"
                :model-value="form.taxNumber"
                inputmode="numeric"
                :placeholder="$t('examples.taxNumber')"
                autocomplete="off"
                @update:model-value="setTaxNumber"
              />
            </div>
          </div>
          <div class="space-y-1.5">
            <Label for="supplier-note">{{ $t('catalog.supplierForm.note') }}</Label>
            <Input
              id="supplier-note"
              v-model="form.note"
              :placeholder="$t('examples.note')"
              autocomplete="off"
            />
          </div>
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
