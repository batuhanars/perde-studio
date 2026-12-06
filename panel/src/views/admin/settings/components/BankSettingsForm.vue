<script setup lang="ts">
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import type { BillingInfo } from '@/types/api'
import { api } from '@/lib/api'
import { formatIban } from '@/lib/format'

const IBAN_PATTERN = /^TR\d{24}$/

const props = defineProps<{ billing: BillingInfo }>()

const { t } = useI18n()
const { messageFor } = useErrorMessage()
const queryClient = useQueryClient()

const holder = ref(props.billing.accountHolder)
const bankName = ref(props.billing.bankName)
const iban = ref(formatIban(props.billing.iban))
const ibanError = ref<string | null>(null)

const save = useMutation({
  mutationFn: () =>
    api.admin.updateBilling({
      accountHolder: holder.value,
      bankName: bankName.value,
      iban: iban.value,
    }),
  onSettled: () => queryClient.invalidateQueries({ queryKey: ['billing', 'info'] }),
})

function normalizedIban(): string {
  return iban.value.replace(/\s+/g, '').toUpperCase()
}

// Alandan çıkınca dörderli gruplanmış gösterim.
function tidyIban(): void {
  iban.value = formatIban(normalizedIban())
}

async function submit(): Promise<void> {
  const value = normalizedIban()
  // Boş IBAN geçerli: firmalar ödeme bildirimi açamaz.
  ibanError.value =
    value !== '' && !IBAN_PATTERN.test(value) ? t('admin.settings.ibanInvalid') : null
  if (ibanError.value) return
  try {
    await save.mutateAsync()
    tidyIban()
    toast.success(t('admin.settings.saved'))
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
  }
}
</script>

<template>
  <Card class="gap-4 p-5">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <div class="space-y-1.5">
        <Label for="bank-holder">{{ $t('admin.settings.holder') }}</Label>
        <Input id="bank-holder" v-model="holder" maxlength="160" autocomplete="off" />
      </div>
      <div class="space-y-1.5">
        <Label for="bank-name">{{ $t('admin.settings.bankName') }}</Label>
        <Input id="bank-name" v-model="bankName" maxlength="160" autocomplete="off" />
      </div>
      <div class="space-y-1.5">
        <Label for="bank-iban">{{ $t('admin.settings.iban') }}</Label>
        <Input
          id="bank-iban"
          v-model="iban"
          autocomplete="off"
          class="font-mono"
          :class="ibanError ? 'border-destructive' : ''"
          @blur="tidyIban"
        />
        <p v-if="ibanError" class="text-destructive text-xs">{{ ibanError }}</p>
        <p v-else class="text-muted-foreground text-xs">{{ $t('admin.settings.ibanHint') }}</p>
      </div>
      <Button type="submit" :disabled="save.isPending.value">{{
        $t('admin.settings.save')
      }}</Button>
    </form>
  </Card>
</template>
