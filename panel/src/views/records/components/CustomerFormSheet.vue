<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { customerToRow, type CustomerRow } from '@shared/persistence/rows'
import { newCustomer, normalizeCustomerInput, type Customer } from '@shared/domain/customer'
import { newId } from '@shared/lib/id'

/**
 * Müşteri ekle / düzenle formu (Web D2 §4b). `customer` verilirse düzenleme, yoksa yeni müşteri. Kurallar tabletle
 * aynı saf fonksiyondan (`normalizeCustomerInput`): ad ve telefon zorunlu, adres isteğe bağlı; kırpılarak kaydedilir.
 * Telefon biçimi doğrulanmaz (tabletle aynı, kayıt ham metin); yalnız boş olamaz.
 */
const props = defineProps<{ open: boolean; customer?: Customer | null }>()
const emit = defineEmits<{ 'update:open': [value: boolean]; saved: [customerId: string] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const write = useCompanyWrite()
const { t } = useI18n()
const { writeErrorText } = useWriteError()

const name = ref('')
const phone = ref('')
const address = ref('')

// Her açılışta alanlar kipe göre dolar; açıkken dışarıdan gelen veri yazılanı ezmez.
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    name.value = props.customer?.name ?? ''
    phone.value = props.customer?.phone ?? ''
    address.value = props.customer?.address ?? ''
    write.reset()
  },
  { immediate: true },
)

const fields = computed(() =>
  normalizeCustomerInput({ name: name.value, phone: phone.value, address: address.value }),
)
const errorText = computed(() => (write.error.value ? writeErrorText(write.error.value) : null))

async function save(): Promise<void> {
  const input = fields.value
  if (input === null || write.isPending.value) return
  const record: Customer | null =
    props.customer != null
      ? { ...props.customer, ...input }
      : newCustomer({
          id: newId(),
          createdAt: new Date().toISOString(),
          name: name.value,
          phone: phone.value,
          address: address.value,
        })
  if (record === null) return
  const row: CustomerRow = customerToRow(record)
  try {
    // Düzenlemede yalnız değişen sütunlar gider (before); yeni müşteri tam satır.
    const before = props.customer != null ? customerToRow(props.customer) : undefined
    await write.mutateAsync([{ table: 'customers', id: record.id, row, before }])
  } catch {
    return // hata formda gösterilir, girilenler durur
  }
  notifySuccess(t(props.customer != null ? 'feedback.customerSaved' : 'feedback.customerAdded'))
  emit('update:open', false)
  emit('saved', record.id)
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
            {{
              customer ? $t('records.customerForm.editTitle') : $t('records.customerForm.newTitle')
            }}
          </SheetTitle>
          <SheetDescription>{{ $t('records.customerForm.description') }}</SheetDescription>
        </SheetHeader>

        <div class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="space-y-1.5">
            <Label for="customer-name">{{ $t('records.customerForm.name') }}</Label>
            <Input
              id="customer-name"
              :placeholder="$t('examples.name')"
              v-model="name"
              autocomplete="off"
              autofocus
            />
          </div>
          <div class="space-y-1.5">
            <Label for="customer-phone">{{ $t('records.customerForm.phone') }}</Label>
            <Input
              id="customer-phone"
              :placeholder="$t('examples.phone')"
              v-model="phone"
              type="tel"
              autocomplete="off"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="customer-address">{{ $t('records.customerForm.address') }}</Label>
            <textarea
              id="customer-address"
              :placeholder="$t('examples.address')"
              v-model="address"
              rows="3"
              class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-3 md:text-sm"
            />
          </div>
          <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
        </div>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('records.customerForm.cancel') }}
          </Button>
          <Button type="submit" :disabled="fields === null || write.isPending.value">
            {{
              write.isPending.value
                ? $t('records.customerForm.saving')
                : $t('records.customerForm.save')
            }}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
