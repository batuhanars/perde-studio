<script setup lang="ts">
import { newCustomer, normalizeCustomerInput, type Customer } from '@shared/domain/customer'
import { newId } from '@shared/lib/id'
import BottomSheet from './BottomSheet.vue'

/** Yeni müşteri + iş: alanlar ve kurallar tam paneldeki müşteri formuyla aynı; kaydı çağıran yazar. */
const props = defineProps<{
  open: boolean
  /** Arama kutusunda yazılan: ada ya da telefona dolar. */
  initial: { name: string; phone: string }
  busy: boolean
  errorText: string | null
}>()
const emit = defineEmits<{ close: []; submit: [customer: Customer] }>()

const name = ref('')
const phone = ref('')
const address = ref('')
// Form açık kaldıkça aynı kimlik: tekrar deneme ikinci müşteri oluşturmaz.
let id = ''
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    id = newId()
    name.value = props.initial.name
    phone.value = props.initial.phone
    address.value = ''
  },
)

const input = computed(() => ({ name: name.value, phone: phone.value, address: address.value }))
const complete = computed(() => normalizeCustomerInput(input.value) !== null)

function submit(): void {
  if (props.busy) return
  const customer = newCustomer({ id, createdAt: new Date().toISOString(), ...input.value })
  if (customer) emit('submit', customer)
}
</script>

<template>
  <BottomSheet
    :open="open"
    :title="$t('records.customerForm.newTitle')"
    :description="$t('records.customerForm.description')"
    @close="$emit('close')"
  >
    <form class="space-y-4" @submit.prevent="submit">
      <div class="space-y-1.5">
        <Label for="new-job-name">{{ $t('records.customerForm.name') }}</Label>
        <Input
          id="new-job-name"
          :placeholder="$t('examples.name')"
          v-model="name"
          class="h-11"
          autocomplete="off"
        />
      </div>
      <div class="space-y-1.5">
        <Label for="new-job-phone">{{ $t('records.customerForm.phone') }}</Label>
        <Input
          id="new-job-phone"
          :placeholder="$t('examples.phone')"
          v-model="phone"
          type="tel"
          class="h-11"
          autocomplete="off"
        />
      </div>
      <div class="space-y-1.5">
        <Label for="new-job-address">{{ $t('records.customerForm.address') }}</Label>
        <Input
          id="new-job-address"
          :placeholder="$t('examples.address')"
          v-model="address"
          class="h-11"
          autocomplete="off"
        />
      </div>
      <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
      <Button type="submit" class="h-12 w-full" :disabled="!complete || busy">
        {{ busy ? $t('records.customerForm.creatingOrder') : $t('light.newJob.saveAndOpen') }}
      </Button>
    </form>
  </BottomSheet>
</template>
